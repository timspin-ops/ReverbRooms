import Accelerate
import Foundation

struct AnalysisResult {
    let rt60: Float
    let edt: Float
    let clarityC50: Float
    let bandRT60: [Float]
    let etcEnvelope: [Float]
    let reflections: [ReflectionPeak]
    let spectrumDb: [Float]
    let acousticTag: String
}

struct SpotPressure: Identifiable, Equatable, Sendable {
    let id = UUID()
    let name: String
    let x: Double
    let y: Double
    let z: Double
    let db: Float
    let relativeDb: Float
    let pressure01: Float
}

enum AcousticDSP {
    // MARK: - Farina Logarithmic Sine Sweep

    static func generateLogSweep(
        sampleRate: Double,
        duration: Double = 3.0,
        fStart: Double = 40.0,
        fEnd: Double = 18_000.0
    ) -> (sweep: [Float], inverse: [Float]) {
        let count = max(1024, Int(duration * sampleRate))
        var sweep = [Float](repeating: 0, count: count)
        var inverse = [Float](repeating: 0, count: count)

        let w1 = 2.0 * Double.pi * fStart
        let w2 = 2.0 * Double.pi * fEnd
        let ratio = w2 / w1
        let lnRatio = log(ratio)
        let k = (duration * w1) / lnRatio
        let l = duration / lnRatio

        let fadeInSamples = min(count / 10, Int(0.03 * sampleRate))
        let fadeOutSamples = min(count / 10, Int(0.05 * sampleRate))

        for i in 0..<count {
            let t = Double(i) / sampleRate
            let phase = k * (exp(t / l) - 1.0)
            var sample = sin(phase)

            if i < fadeInSamples {
                let win = 0.5 * (1.0 - cos(Double.pi * Double(i) / Double(max(1, fadeInSamples))))
                sample *= win
            } else if i > count - fadeOutSamples {
                let rem = count - 1 - i
                let win = 0.5 * (1.0 - cos(Double.pi * Double(rem) / Double(max(1, fadeOutSamples))))
                sample *= win
            }

            sweep[i] = Float(sample * 0.75)
        }

        // Time-reversed sweep with -6 dB/octave amplitude compensation
        for i in 0..<count {
            let revIdx = count - 1 - i
            let t = Double(revIdx) / sampleRate
            let decayCompensation = exp(-t / l)
            inverse[i] = sweep[revIdx] * Float(decayCompensation)
        }

        // Normalize inverse energy for clean deconvolution scaling
        var energy: Float = 0
        vDSP_svesq(sweep, 1, &energy, vDSP_Length(count))
        if energy > 1e-6 {
            var norm = 1.0 / sqrt(energy)
            vDSP_vsmul(inverse, 1, &norm, &inverse, 1, vDSP_Length(count))
        }

        return (sweep, inverse)
    }

    // MARK: - FFT Helpers (vDSP_fft_zrip with safe direct packing)

    struct SplitSpectrum {
        var real: [Float]
        var imag: [Float]
        let fftSize: Int
        let log2n: vDSP_Length
    }

    static func forwardRealFFT(_ signal: [Float], fftSize: Int) -> SplitSpectrum {
        let log2n = vDSP_Length(round(log2(Double(fftSize))))
        let n = 1 << Int(log2n)
        let halfN = n / 2

        var padded = [Float](repeating: 0, count: n)
        let copyCount = min(signal.count, n)
        if copyCount > 0 {
            padded.replaceSubrange(0..<copyCount, with: signal[0..<copyCount])
        }

        var real = [Float](repeating: 0, count: halfN)
        var imag = [Float](repeating: 0, count: halfN)
        for k in 0..<halfN {
            real[k] = padded[2 * k]
            imag[k] = padded[2 * k + 1]
        }

        if let setup = vDSP_create_fftsetup(log2n, FFTRadix(kFFTRadix2)) {
            real.withUnsafeMutableBufferPointer { rBuf in
                imag.withUnsafeMutableBufferPointer { iBuf in
                    var split = DSPSplitComplex(realp: rBuf.baseAddress!, imagp: iBuf.baseAddress!)
                    vDSP_fft_zrip(setup, &split, 1, log2n, FFTDirection(FFT_FORWARD))
                }
            }
            vDSP_destroy_fftsetup(setup)
        }

        // Convert vDSP 2*DFT to true 1*DFT
        var half: Float = 0.5
        vDSP_vsmul(real, 1, &half, &real, 1, vDSP_Length(halfN))
        vDSP_vsmul(imag, 1, &half, &imag, 1, vDSP_Length(halfN))

        return SplitSpectrum(real: real, imag: imag, fftSize: n, log2n: log2n)
    }

    static func inverseRealFFT(_ spectrum: SplitSpectrum) -> [Float] {
        let n = spectrum.fftSize
        let halfN = n / 2
        var real = spectrum.real
        var imag = spectrum.imag

        if let setup = vDSP_create_fftsetup(spectrum.log2n, FFTRadix(kFFTRadix2)) {
            real.withUnsafeMutableBufferPointer { rBuf in
                imag.withUnsafeMutableBufferPointer { iBuf in
                    var split = DSPSplitComplex(realp: rBuf.baseAddress!, imagp: iBuf.baseAddress!)
                    vDSP_fft_zrip(setup, &split, 1, spectrum.log2n, FFTDirection(FFT_INVERSE))
                }
            }
            vDSP_destroy_fftsetup(setup)
        }

        var output = [Float](repeating: 0, count: n)
        let scale = 1.0 / Float(n)
        for k in 0..<halfN {
            output[2 * k] = real[k] * scale
            output[2 * k + 1] = imag[k] * scale
        }
        return output
    }

    // MARK: - Sweep Deconvolution & Near-Field Calibration

    static func deconvolve(recorded: [Float], inverse: [Float], sampleRate: Double) -> [Float] {
        let minLen = recorded.count + inverse.count
        var fftSize = 1
        while fftSize < minLen { fftSize <<= 1 }

        let recSpec = forwardRealFFT(recorded, fftSize: fftSize)
        let invSpec = forwardRealFFT(inverse, fftSize: fftSize)

        let halfN = fftSize / 2
        var prodReal = [Float](repeating: 0, count: halfN)
        var prodImag = [Float](repeating: 0, count: halfN)

        // DC and Nyquist (packed in real[0] and imag[0])
        prodReal[0] = recSpec.real[0] * invSpec.real[0]
        prodImag[0] = recSpec.imag[0] * invSpec.imag[0]

        for k in 1..<halfN {
            let ar = recSpec.real[k], ai = recSpec.imag[k]
            let br = invSpec.real[k], bi = invSpec.imag[k]
            prodReal[k] = ar * br - ai * bi
            prodImag[k] = ar * bi + ai * br
        }

        let fullIR = inverseRealFFT(SplitSpectrum(real: prodReal, imag: prodImag, fftSize: fftSize, log2n: recSpec.log2n))

        // Locate direct-sound peak (compensating Bluetooth A2DP latency automatically)
        var peakVal: Float = 0
        var peakIdx: vDSP_Length = 0
        let searchLimit = min(fullIR.count, recorded.count)
        vDSP_maxmgvi(fullIR, 1, &peakVal, &peakIdx, vDSP_Length(searchLimit))

        let preSamples = Int(0.002 * sampleRate) // 2 ms pre-peak
        let postSamples = Int(1.8 * sampleRate) // 1.8 s IR tail
        let start = max(0, Int(peakIdx) - preSamples)
        let end = min(fullIR.count, start + preSamples + postSamples)
        var sliced = Array(fullIR[start..<end])

        // Normalize peak to 0.9
        var maxMag: Float = 0
        vDSP_maxmgv(sliced, 1, &maxMag, vDSP_Length(sliced.count))
        if maxMag > 1e-6 {
            var norm = 0.9 / maxMag
            vDSP_vsmul(sliced, 1, &norm, &sliced, 1, vDSP_Length(sliced.count))
        }
        return sliced
    }

    static func applyCalibration(roomIR: [Float], calibrationIR: [Float]) -> [Float] {
        guard !roomIR.isEmpty, !calibrationIR.isEmpty else { return roomIR }

        let targetLen = max(roomIR.count, calibrationIR.count)
        var fftSize = 1
        while fftSize < targetLen { fftSize <<= 1 }

        let roomSpec = forwardRealFFT(roomIR, fftSize: fftSize)
        let calSpec = forwardRealFFT(calibrationIR, fftSize: fftSize)
        let halfN = fftSize / 2

        // Mean calibration power for Wiener regularization
        var magSqSum: Float = 0
        for k in 1..<halfN {
            magSqSum += calSpec.real[k] * calSpec.real[k] + calSpec.imag[k] * calSpec.imag[k]
        }
        let meanPower = max(1e-8, magSqSum / Float(max(1, halfN - 1)))
        let lambda = meanPower * 0.035

        var outReal = [Float](repeating: 0, count: halfN)
        var outImag = [Float](repeating: 0, count: halfN)

        // DC & Nyquist
        let dcDen = calSpec.real[0] * calSpec.real[0] + lambda
        outReal[0] = (roomSpec.real[0] * calSpec.real[0]) / dcDen
        let nyDen = calSpec.imag[0] * calSpec.imag[0] + lambda
        outImag[0] = (roomSpec.imag[0] * calSpec.imag[0]) / nyDen

        for k in 1..<halfN {
            let hr = roomSpec.real[k], hi = roomSpec.imag[k]
            let cr = calSpec.real[k], ci = calSpec.imag[k]
            let den = cr * cr + ci * ci + lambda
            // (H * conj(C)) / (|C|^2 + lambda)
            outReal[k] = (hr * cr + hi * ci) / den
            outImag[k] = (hi * cr - hr * ci) / den
        }

        let cleaned = inverseRealFFT(SplitSpectrum(real: outReal, imag: outImag, fftSize: fftSize, log2n: roomSpec.log2n))
        var sliced = Array(cleaned.prefix(roomIR.count))

        // Re-align peak and normalize
        var peakVal: Float = 0
        var peakIdx: vDSP_Length = 0
        vDSP_maxmgvi(sliced, 1, &peakVal, &peakIdx, vDSP_Length(min(sliced.count, 4096)))
        if peakIdx > 96 {
            let shift = Int(peakIdx) - 96
            sliced = Array(sliced.dropFirst(shift)) + [Float](repeating: 0, count: shift)
        }
        var maxMag: Float = 0
        vDSP_maxmgv(sliced, 1, &maxMag, vDSP_Length(sliced.count))
        if maxMag > 1e-6 {
            var norm = 0.9 / maxMag
            vDSP_vsmul(sliced, 1, &norm, &sliced, 1, vDSP_Length(sliced.count))
        }
        return sliced
    }

    // MARK: - Room Acoustic Analysis

    static func analyze(ir: [Float], sampleRate: Double) -> AnalysisResult {
        guard !ir.isEmpty else {
            return AnalysisResult(
                rt60: 0.4, edt: 0.3, clarityC50: 8.0,
                bandRT60: [0.4, 0.4, 0.4, 0.35, 0.3, 0.25],
                etcEnvelope: [Float](repeating: -80, count: 120),
                reflections: [],
                spectrumDb: [Float](repeating: -40, count: 64),
                acousticTag: "Empty"
            )
        }

        // Peak align for analysis
        var peakVal: Float = 0
        var peakIdx: vDSP_Length = 0
        vDSP_maxmgvi(ir, 1, &peakVal, &peakIdx, vDSP_Length(min(ir.count, Int(0.1 * sampleRate))))
        let tail = Array(ir[Int(peakIdx)...])
        let n = tail.count

        // Schroeder backward integration
        var sq = [Float](repeating: 0, count: n)
        vDSP_vsq(tail, 1, &sq, 1, vDSP_Length(n))

        var schroeder = [Float](repeating: 0, count: n)
        var running: Double = 0
        for i in stride(from: n - 1, through: 0, by: -1) {
            running += Double(sq[i])
            schroeder[i] = Float(running)
        }

        let totalEnergy = max(1e-12, schroeder[0])
        var edcDb = [Float](repeating: -80, count: n)
        for i in 0..<n {
            let db = 10.0 * log10(max(1e-8, schroeder[i] / totalEnergy))
            edcDb[i] = max(-80, db)
        }

        let edt = estimateDecayTime(edcDb: edcDb, startDb: 0, endDb: -10, scaleFactor: 6.0, sampleRate: sampleRate)
        let rt60 = estimateDecayTime(edcDb: edcDb, startDb: -5, endDb: -25, scaleFactor: 3.0, sampleRate: sampleRate)

        // C50 (early 50ms vs late energy)
        let split50 = min(n, Int(0.05 * sampleRate))
        var earlyE: Float = 0
        var lateE: Float = 0
        if split50 > 0 {
            vDSP_sve(sq, 1, &earlyE, vDSP_Length(split50))
        }
        if n > split50 {
            sq.withUnsafeBufferPointer { buf in
                vDSP_sve(buf.baseAddress! + split50, 1, &lateE, vDSP_Length(n - split50))
            }
        }
        let c50 = 10.0 * log10(max(1e-6, earlyE) / max(1e-6, lateE))

        // ETC envelope (120 points over first 0.6s)
        let etcSamples = min(n, Int(0.6 * sampleRate))
        let binCount = 120
        let step = max(1, etcSamples / binCount)
        var etcEnv = [Float](repeating: -80, count: binCount)
        let peakSq = max(1e-9, peakVal * peakVal)
        for b in 0..<binCount {
            let s = b * step
            let e = min(etcSamples, s + step)
            var localMax: Float = 0
            if e > s {
                for j in s..<e {
                    if sq[j] > localMax { localMax = sq[j] }
                }
            }
            etcEnv[b] = max(-80, min(0, 10.0 * log10(max(1e-8, localMax / peakSq))))
        }

        // Top 5 early reflections after direct sound (3 ms ... 180 ms)
        let minReflIdx = Int(0.003 * sampleRate)
        let maxReflIdx = min(n - 2, Int(0.180 * sampleRate))
        var peaks: [ReflectionPeak] = []
        if maxReflIdx > minReflIdx {
            var candidates: [(idx: Int, db: Float)] = []
            for i in (minReflIdx + 1)..<maxReflIdx {
                let mag = abs(tail[i])
                if mag > abs(tail[i - 1]) && mag >= abs(tail[i + 1]) {
                    let db = 20.0 * log10(max(1e-5, mag / max(1e-5, peakVal)))
                    if db > -36 {
                        candidates.append((i, db))
                    }
                }
            }
            candidates.sort { $0.db > $1.db }
            for cand in candidates {
                let tSec = Float(cand.idx) / Float(sampleRate)
                let tMs = tSec * 1000.0
                if peaks.allSatisfy({ abs($0.timeMs - tMs) > 4.5 }) {
                    peaks.append(ReflectionPeak(
                        timeMs: tMs,
                        distanceMeters: tSec * 343.0,
                        amplitudeDb: cand.db
                    ))
                    if peaks.count >= 5 { break }
                }
            }
            peaks.sort { $0.timeMs < $1.timeMs }
        }

        // Log-spaced 64-bin spectrum
        let spec = computeLogSpectrum(ir: tail, sampleRate: sampleRate, bins: 64)

        // 6-band RT60 estimate derived from spectral tilt + broadband RT60
        let bandCenters: [Float] = [125, 250, 500, 1000, 2000, 4000]
        let logDenom: Float = log10(Float(18000.0 / 40.0))
        var bandRT60: [Float] = []
        for fc in bandCenters {
            let normIdx = Int(min(Float(63), max(Float(0), (log10(fc / Float(40.0)) / logDenom) * Float(63.0))))
            let bandDb = spec[normIdx]
            let tiltFactor = max(0.55, min(1.45, 1.0 + (bandDb + 24.0) * 0.015))
            bandRT60.append(max(0.12, min(4.5, rt60 * tiltFactor)))
        }

        let tag = classifyTag(rt60: rt60, spectrumDb: spec)
        return AnalysisResult(
            rt60: rt60,
            edt: edt,
            clarityC50: c50,
            bandRT60: bandRT60,
            etcEnvelope: etcEnv,
            reflections: peaks,
            spectrumDb: spec,
            acousticTag: tag
        )
    }

    static func computeLogSpectrum(ir: [Float], sampleRate: Double, bins: Int = 64) -> [Float] {
        let fftSize = 8192
        let spec = forwardRealFFT(Array(ir.prefix(fftSize)), fftSize: fftSize)
        let halfN = fftSize / 2
        var magDb = [Float](repeating: -80, count: halfN)
        var maxMag: Float = 1e-6

        var mags = [Float](repeating: 0, count: halfN)
        for k in 1..<halfN {
            let m = hypot(spec.real[k], spec.imag[k])
            mags[k] = m
            if m > maxMag { maxMag = m }
        }
        for k in 1..<halfN {
            magDb[k] = max(-80, 20.0 * log10(max(1e-5, mags[k] / maxMag)))
        }

        var result = [Float](repeating: -80, count: bins)
        let fMin = 40.0
        let fMax = min(18_000.0, sampleRate * 0.45)
        for b in 0..<bins {
            let frac0 = Double(b) / Double(bins)
            let frac1 = Double(b + 1) / Double(bins)
            let f0 = fMin * pow(fMax / fMin, frac0)
            let f1 = fMin * pow(fMax / fMin, frac1)
            let k0 = max(1, Int(f0 * Double(fftSize) / sampleRate))
            let k1 = min(halfN - 1, max(k0, Int(f1 * Double(fftSize) / sampleRate)))
            var sum: Float = 0
            for k in k0...k1 { sum += magDb[k] }
            result[b] = sum / Float(k1 - k0 + 1)
        }
        return result
    }

    static func classifyTag(rt60: Float, spectrumDb: [Float]) -> String {
        let lowAvg = spectrumDb.prefix(16).reduce(0, +) / Float(max(1, min(16, spectrumDb.count)))
        let highAvg = spectrumDb.suffix(16).reduce(0, +) / Float(max(1, min(16, spectrumDb.count)))
        let bright = highAvg > lowAvg - 6

        if rt60 < 0.35 { return bright ? "Tight Booth" : "Dry Studio" }
        if rt60 < 0.75 { return bright ? "Live Room" : "Warm Lounge" }
        if rt60 < 1.35 { return bright ? "Tiled Hall" : "Wood Chamber" }
        return bright ? "Concrete Atrium" : "Cathedral"
    }

    private static func estimateDecayTime(
        edcDb: [Float],
        startDb: Float,
        endDb: Float,
        scaleFactor: Float,
        sampleRate: Double
    ) -> Float {
        let iStart = edcDb.firstIndex(where: { $0 <= startDb }) ?? 0
        let iEnd = edcDb[iStart...].firstIndex(where: { $0 <= endDb })
        if let endIdx = iEnd, endIdx > iStart {
            let dt = Float(endIdx - iStart) / Float(sampleRate)
            return max(0.12, min(5.0, dt * scaleFactor))
        }
        return 0.45
    }

    // MARK: - Spatial Interpolation, Shaping & Stereo Decorrelation

    static func interpolateStereoIR(
        positions: [CapturePosition],
        listenerX: Double,
        listenerY: Double,
        decayScale: Float,
        damping: Float,
        stereoWidth: Float,
        sampleRate: Double
    ) -> (left: [Float], right: [Float]) {
        guard !positions.isEmpty else {
            let dry: [Float] = [1.0]
            return (dry, dry)
        }

        let maxLen = min(Int(sampleRate * 1.6), positions.map(\.irSamples.count).max() ?? 1)
        var mono = [Float](repeating: 0, count: maxLen)

        var weights: [Float] = []
        for pos in positions {
            let dx = Float(pos.x - listenerX)
            let dy = Float(pos.y - listenerY)
            let dist = max(0.03, sqrt(dx * dx + dy * dy))
            weights.append(1.0 / (dist * dist))
        }
        let weightSum = max(1e-6, weights.reduce(0, +))

        for (idx, pos) in positions.enumerated() {
            let w = weights[idx] / weightSum
            let count = min(maxLen, pos.irSamples.count)
            for i in 0..<count {
                mono[i] += pos.irSamples[i] * w
            }
        }

        // Apply exponential decay scaling and wall high-frequency damping
        let alpha = max(0.05, min(1.0, 1.0 - damping * 0.88))
        var lpState: Float = 0
        let decayRate = (1.0 - decayScale) * 4.5
        for i in 0..<maxLen {
            let t = Float(i) / Float(sampleRate)
            let env = exp(-decayRate * t)
            // Keep first 3 ms dry/crisp, damp tail
            let x = mono[i] * env
            if i > Int(0.003 * sampleRate) {
                lpState = lpState + alpha * (x - lpState)
                mono[i] = lpState
            } else {
                mono[i] = x
                lpState = x
            }
        }

        // Build stereo channels with subtle early-reflection Haas offset & late polarity decorrelation
        let haasDelay = Int(Float(sampleRate) * 0.00055 * stereoWidth)
        let crossfadeStart = Int(0.012 * sampleRate)
        var left = mono
        var right = [Float](repeating: 0, count: maxLen)
        for i in 0..<maxLen {
            let srcIdx = i - haasDelay
            let delayed = (srcIdx >= 0 && srcIdx < maxLen) ? mono[srcIdx] : 0
            let blend = i > crossfadeStart ? (1.0 - stereoWidth * 0.35) : 1.0
            let sideFlip: Float = (i > crossfadeStart && (i / 17) % 2 == 1) ? (1.0 - stereoWidth * 0.5) : 1.0
            right[i] = delayed * blend * sideFlip
        }

        return (left, right)
    }

    // MARK: - Outdoor / Transient IR Capture & Pure-Model Standing-Wave Measurement

    static func extractTransientIR(recorded: [Float], sampleRate: Double, isOutdoor: Bool) -> [Float] {
        let n = recorded.count
        guard n > 512 else { return [Float](repeating: 0, count: max(512, Int(sampleRate * 0.5))) }
        var sig = [Float](repeating: 0, count: n)
        if isOutdoor {
            let rc = 1.0 / (2.0 * Double.pi * 80.0)
            let dt = 1.0 / sampleRate
            let alpha = Float(rc / (rc + dt))
            var prevX = recorded[0]
            var prevY: Float = 0
            for i in 0..<n {
                prevY = alpha * (prevY + recorded[i] - prevX)
                prevX = recorded[i]
                sig[i] = prevY
            }
        } else {
            sig = recorded
        }

        let aStart = min(n - 1, Int(sampleRate * 0.05))
        let aEnd = min(n, Int(sampleRate * 0.35))
        var sumSq: Float = 0
        for i in aStart..<aEnd { sumSq += sig[i] * sig[i] }
        let ambientRms = sqrt(sumSq / Float(max(1, aEnd - aStart)))
        let thresh = max(0.08, ambientRms * 6.0)

        var onsetIdx = -1
        var peakVal: Float = 0
        let win15 = Int(sampleRate * 0.015)
        for i in aStart..<n {
            let a = abs(sig[i])
            if onsetIdx < 0 && a >= thresh { onsetIdx = i }
            if onsetIdx >= 0 && i < onsetIdx + win15 {
                if a > peakVal { peakVal = a }
            }
            if onsetIdx >= 0 && i >= onsetIdx + win15 { break }
        }
        if onsetIdx < 0 {
            var maxIdx = 0
            for i in 0..<n where abs(sig[i]) > abs(sig[maxIdx]) { maxIdx = i }
            onsetIdx = maxIdx
            peakVal = max(1e-4, abs(sig[maxIdx]))
        }

        let pre = Int(sampleRate * 0.002)
        let startIdx = max(0, onsetIdx - pre)
        let maxLen = min(Int(sampleRate * 3.5), n - startIdx)
        var ir = [Float](repeating: 0, count: max(512, maxLen))
        let gain: Float = peakVal > 1e-4 ? (0.92 / peakVal) : 1.0

        let win = max(64, Int(sampleRate * 0.04))
        let floorGate = max(1e-4, ambientRms * gain * 1.45)
        var fadeStart = maxLen
        var idx = Int(sampleRate * 0.12)
        while idx + win < maxLen {
            var wSq: Float = 0
            for k in 0..<win {
                let v = sig[startIdx + idx + k] * gain
                wSq += v * v
            }
            if sqrt(wSq / Float(win)) <= floorGate {
                fadeStart = idx
                break
            }
            idx += win
        }
        let fadeLen = max(1, Int(sampleRate * 0.18))
        for i in 0..<maxLen {
            var v = sig[startIdx + i] * gain
            if i > fadeStart {
                let g = max(0, 1.0 - Float(i - fadeStart) / Float(fadeLen))
                v *= g * g
            }
            ir[i] = v
        }
        return ir
    }

    private static func goertzelMagDb(samples: [Float], freqHz: Double, sampleRate: Double) -> Float {
        let n = min(samples.count, Int(sampleRate * 1.2))
        guard n >= 64 else { return -60 }
        let omega = (2.0 * Double.pi * freqHz) / sampleRate
        let coeff = 2.0 * cos(omega)
        var q0 = 0.0, q1 = 0.0, q2 = 0.0
        for i in 0..<n {
            q0 = coeff * q1 - q2 + Double(samples[i])
            q2 = q1
            q1 = q0
        }
        let power = max(1e-12, q1 * q1 + q2 * q2 - q1 * q2 * coeff)
        let mag = sqrt(power) / (Double(n) * 0.5)
        return Float(20.0 * log10(max(1e-6, mag)))
    }

    static func measureSpotPressures(
        positions: [CapturePosition],
        freqHz: Float,
        sampleRate: Double
    ) -> [SpotPressure] {
        guard !positions.isEmpty else { return [] }
        let targetF = Double(max(30, min(2000, freqHz)))
        let midRefs: [Double] = [450, 720, 1150, 1750]

        var raw: [(CapturePosition, Float, Float)] = []
        for pos in positions {
            let db = goertzelMagDb(samples: pos.irSamples, freqHz: targetF, sampleRate: sampleRate)
            var midSum: Float = 0
            for mf in midRefs {
                midSum += goertzelMagDb(samples: pos.irSamples, freqHz: mf, sampleRate: sampleRate)
            }
            let relDb = db - (midSum / Float(midRefs.count))
            raw.append((pos, db, relDb))
        }
        let rels = raw.map(\.2)
        let minR = rels.min() ?? -10
        let maxR = rels.max() ?? 0
        let span = max(3.0, maxR - minR)

        return raw.map { pos, db, relDb in
            let normRel = (relDb - minR) / span
            let absBoost = max(0, min(1, (relDb + 8.0) / 16.0))
            let p01 = max(0.08, min(1.0, normRel * 0.6 + absBoost * 0.4))
            return SpotPressure(name: pos.name, x: pos.x, y: pos.y, z: pos.z, db: db, relativeDb: relDb, pressure01: p01)
        }
    }

    // MARK: - Demo Room IR Synthesizer

    static func synthesizeDemoIR(
        rt60: Float,
        brightness: Float,
        predelayMs: Float,
        sampleRate: Double,
        seed: UInt64
    ) -> [Float] {
        let len = min(Int(sampleRate * 1.8), max(Int(sampleRate * 0.6), Int(Double(rt60) * sampleRate * 1.1)))
        var ir = [Float](repeating: 0, count: len)
        ir[0] = 0.92 // Direct sound

        // Deterministic PRNG for repeatable demo acoustics
        var state = seed &+ 0x9E3779B97F4A7C15
        func nextUnit() -> Float {
            state = state &* 6364136223846793005 &+ 1442695040888963407
            let v = Double((state >> 33)) / Double(1 << 31)
            return Float(v * 2.0 - 1.0)
        }

        // Distinct early reflections
        let preSamples = Int(Double(predelayMs) * 0.001 * sampleRate)
        let reflectionOffsetsMs: [Float] = [6, 13, 21, 31, 44, 58]
        for (idx, ms) in reflectionOffsetsMs.enumerated() {
            let rIdx = preSamples + Int(Double(ms) * 0.001 * sampleRate)
            if rIdx < len {
                let amp = 0.42 / Float(idx + 1)
                ir[rIdx] += amp * (idx % 2 == 0 ? 1.0 : -0.85)
            }
        }

        // Exponentially decaying velvet/noise tail with air absorption filter
        let tau = Double(rt60) / 6.907755
        var lp: Float = 0
        let cutoffCoeff = max(0.08, min(0.95, brightness))
        for i in preSamples..<len {
            let t = Double(i - preSamples) / sampleRate
            let env = Float(exp(-t / tau)) * 0.24
            let white = nextUnit()
            lp = lp + cutoffCoeff * (white - lp)
            ir[i] += lp * env
        }

        var maxMag: Float = 0
        vDSP_maxmgv(ir, 1, &maxMag, vDSP_Length(len))
        if maxMag > 1e-6 {
            var norm = 0.9 / maxMag
            vDSP_vsmul(ir, 1, &norm, &ir, 1, vDSP_Length(len))
        }
        return ir
    }

    // MARK: - Stereo 16-bit WAV Export

    static func encodeWAV(left: [Float], right: [Float], sampleRate: Double) -> Data {
        let frames = min(left.count, right.count)
        let numChannels: UInt16 = 2
        let bitsPerSample: UInt16 = 16
        let byteRate = UInt32(sampleRate) * UInt32(numChannels) * UInt32(bitsPerSample / 8)
        let blockAlign = numChannels * (bitsPerSample / 8)
        let dataSize = UInt32(frames * Int(blockAlign))
        let riffSize = 36 + dataSize

        var data = Data(capacity: Int(44 + dataSize))
        func appendASCII(_ s: String) { data.append(contentsOf: s.utf8) }
        func appendU32(_ v: UInt32) {
            var le = v.littleEndian
            data.append(Data(bytes: &le, count: 4))
        }
        func appendU16(_ v: UInt16) {
            var le = v.littleEndian
            data.append(Data(bytes: &le, count: 2))
        }

        appendASCII("RIFF")
        appendU32(riffSize)
        appendASCII("WAVE")
        appendASCII("fmt ")
        appendU32(16)
        appendU16(1) // PCM
        appendU16(numChannels)
        appendU32(UInt32(sampleRate))
        appendU32(byteRate)
        appendU16(blockAlign)
        appendU16(bitsPerSample)
        appendASCII("data")
        appendU32(dataSize)

        for i in 0..<frames {
            let l = Int16(max(-1.0, min(1.0, left[i])) * 32767.0)
            let r = Int16(max(-1.0, min(1.0, right[i])) * 32767.0)
            var lLE = l.littleEndian
            var rLE = r.littleEndian
            data.append(Data(bytes: &lLE, count: 2))
            data.append(Data(bytes: &rLE, count: 2))
        }
        return data
    }
}
