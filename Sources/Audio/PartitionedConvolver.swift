import Accelerate
import Foundation
import os

final class PartitionedConvolver: @unchecked Sendable {
    let blockSize = 512
    let fftSize = 1024
    let log2n: vDSP_Length = 10
    let maxPartitions = 80

    private var lock = os_unfair_lock_s()
    private let fftSetup: FFTSetup?

    // Partitioned IR spectra (scaled by 0.5 for unity zrip convolution)
    private var irLeftReal: [[Float]] = []
    private var irLeftImag: [[Float]] = []
    private var irRightReal: [[Float]] = []
    private var irRightImag: [[Float]] = []
    private var numPartitions: Int = 1

    // Input history circular buffers
    private var fdlReal: [[Float]] = []
    private var fdlImag: [[Float]] = []
    private var fdlIndex: Int = 0

    // Working scratch buffers (zero allocation on audio thread)
    private var inputBuffer: [Float]
    private var inputFill: Int = 0
    private var overlapLeft: [Float]
    private var overlapRight: [Float]
    private var outQueueLeft: [Float]
    private var outQueueRight: [Float]
    private var outReadIdx: Int = 0
    private var outAvail: Int = 0

    private var blockReal: [Float]
    private var blockImag: [Float]
    private var accumLReal: [Float]
    private var accumLImag: [Float]
    private var accumRReal: [Float]
    private var accumRImag: [Float]
    private var timeLeft: [Float]
    private var timeRight: [Float]

    var wetMix: Float = 0.65

    init() {
        self.fftSetup = vDSP_create_fftsetup(10, FFTRadix(kFFTRadix2))
        let halfN = 512
        self.inputBuffer = [Float](repeating: 0, count: 1024)
        self.overlapLeft = [Float](repeating: 0, count: 512)
        self.overlapRight = [Float](repeating: 0, count: 512)
        self.outQueueLeft = [Float](repeating: 0, count: 4096)
        self.outQueueRight = [Float](repeating: 0, count: 4096)
        self.blockReal = [Float](repeating: 0, count: halfN)
        self.blockImag = [Float](repeating: 0, count: halfN)
        self.accumLReal = [Float](repeating: 0, count: halfN)
        self.accumLImag = [Float](repeating: 0, count: halfN)
        self.accumRReal = [Float](repeating: 0, count: halfN)
        self.accumRImag = [Float](repeating: 0, count: halfN)
        self.timeLeft = [Float](repeating: 0, count: 1024)
        self.timeRight = [Float](repeating: 0, count: 1024)

        loadImpulseResponse(left: [1.0], right: [1.0])
    }

    deinit {
        if let setup = fftSetup {
            vDSP_destroy_fftsetup(setup)
        }
    }

    func loadImpulseResponse(left: [Float], right: [Float]) {
        let len = min(max(left.count, right.count), maxPartitions * blockSize)
        let partitions = max(1, (len + blockSize - 1) / blockSize)
        let halfN = fftSize / 2

        var newLReal: [[Float]] = []
        var newLImag: [[Float]] = []
        var newRReal: [[Float]] = []
        var newRImag: [[Float]] = []

        for p in 0..<partitions {
            let start = p * blockSize
            var padL = [Float](repeating: 0, count: fftSize)
            var padR = [Float](repeating: 0, count: fftSize)
            for i in 0..<blockSize {
                let idx = start + i
                if idx < left.count { padL[i] = left[idx] }
                if idx < right.count { padR[i] = right[idx] }
            }

            let specL = AcousticDSP.forwardRealFFT(padL, fftSize: fftSize)
            let specR = AcousticDSP.forwardRealFFT(padR, fftSize: fftSize)
            newLReal.append(specL.real)
            newLImag.append(specL.imag)
            newRReal.append(specR.real)
            newRImag.append(specR.imag)
        }

        let newFDLReal = Array(repeating: [Float](repeating: 0, count: halfN), count: partitions)
        let newFDLImag = Array(repeating: [Float](repeating: 0, count: halfN), count: partitions)

        os_unfair_lock_lock(&lock)
        irLeftReal = newLReal
        irLeftImag = newLImag
        irRightReal = newRReal
        irRightImag = newRImag
        numPartitions = partitions
        fdlReal = newFDLReal
        fdlImag = newFDLImag
        fdlIndex = 0
        inputFill = 0
        outReadIdx = 0
        outAvail = 0
        overlapLeft = [Float](repeating: 0, count: blockSize)
        overlapRight = [Float](repeating: 0, count: blockSize)
        os_unfair_lock_unlock(&lock)
    }

    func process(input: UnsafePointer<Float>, outLeft: UnsafeMutablePointer<Float>, outRight: UnsafeMutablePointer<Float>, frameCount: Int) {
        os_unfair_lock_lock(&lock)
        defer { os_unfair_lock_unlock(&lock) }

        let mix = max(0, min(1, wetMix))
        let dryGain = 1.0 - mix * 0.45
        let wetGain = mix

        for i in 0..<frameCount {
            let dry = input[i]
            inputBuffer[inputFill] = dry
            inputFill += 1

            if inputFill == blockSize {
                processBlock()
                inputFill = 0
            }

            var wetL: Float = 0
            var wetR: Float = 0
            if outAvail > 0 {
                wetL = outQueueLeft[outReadIdx]
                wetR = outQueueRight[outReadIdx]
                outReadIdx = (outReadIdx + 1) % outQueueLeft.count
                outAvail -= 1
            }

            outLeft[i] = max(-0.98, min(0.98, dry * dryGain + wetL * wetGain))
            outRight[i] = max(-0.98, min(0.98, dry * dryGain + wetR * wetGain))
        }
    }

    private func processBlock() {
        guard let setup = fftSetup else { return }
        let halfN = fftSize / 2

        // Zero-pad second half of inputBuffer and pack into blockReal/blockImag
        for k in 0..<(blockSize / 2) {
            blockReal[k] = inputBuffer[2 * k]
            blockImag[k] = inputBuffer[2 * k + 1]
        }
        for k in (blockSize / 2)..<halfN {
            blockReal[k] = 0
            blockImag[k] = 0
        }

        blockReal.withUnsafeMutableBufferPointer { rBuf in
            blockImag.withUnsafeMutableBufferPointer { iBuf in
                var split = DSPSplitComplex(realp: rBuf.baseAddress!, imagp: iBuf.baseAddress!)
                vDSP_fft_zrip(setup, &split, 1, log2n, FFTDirection(FFT_FORWARD))
            }
        }

        // Store in frequency delay line
        for k in 0..<halfN {
            fdlReal[fdlIndex][k] = blockReal[k]
            fdlImag[fdlIndex][k] = blockImag[k]
        }

        // Clear accumulators
        for k in 0..<halfN {
            accumLReal[k] = 0
            accumLImag[k] = 0
            accumRReal[k] = 0
            accumRImag[k] = 0
        }

        // Multiply-accumulate across partitions
        for p in 0..<numPartitions {
            let slot = (fdlIndex - p + numPartitions) % numPartitions
            let xr = fdlReal[slot]
            let xi = fdlImag[slot]
            let hlr = irLeftReal[p]
            let hli = irLeftImag[p]
            let hrr = irRightReal[p]
            let hri = irRightImag[p]

            // DC & Nyquist
            accumLReal[0] += xr[0] * hlr[0]
            accumLImag[0] += xi[0] * hli[0]
            accumRReal[0] += xr[0] * hrr[0]
            accumRImag[0] += xi[0] * hri[0]

            for k in 1..<halfN {
                let xrk = xr[k], xik = xi[k]
                accumLReal[k] += xrk * hlr[k] - xik * hli[k]
                accumLImag[k] += xrk * hli[k] + xik * hlr[k]
                accumRReal[k] += xrk * hrr[k] - xik * hri[k]
                accumRImag[k] += xrk * hri[k] + xik * hrr[k]
            }
        }

        fdlIndex = (fdlIndex + 1) % numPartitions

        // Inverse FFT for Left & Right
        accumLReal.withUnsafeMutableBufferPointer { rBuf in
            accumLImag.withUnsafeMutableBufferPointer { iBuf in
                var split = DSPSplitComplex(realp: rBuf.baseAddress!, imagp: iBuf.baseAddress!)
                vDSP_fft_zrip(setup, &split, 1, log2n, FFTDirection(FFT_INVERSE))
            }
        }
        accumRReal.withUnsafeMutableBufferPointer { rBuf in
            accumRImag.withUnsafeMutableBufferPointer { iBuf in
                var split = DSPSplitComplex(realp: rBuf.baseAddress!, imagp: iBuf.baseAddress!)
                vDSP_fft_zrip(setup, &split, 1, log2n, FFTDirection(FFT_INVERSE))
            }
        }

        // Exact zrip unity scaling: IR was 0.5*DFT, Input was 2*DFT -> product 1*DFT, inv = N -> divide by 2*N?
        // Wait: zrip_inv(2 * DFT(x*h)) = 2 * N * (x*h), so scale = 1 / (2 * N).
        let scale = 1.0 / (2.0 * Float(fftSize))
        for k in 0..<halfN {
            timeLeft[2 * k] = accumLReal[k] * scale
            timeLeft[2 * k + 1] = accumLImag[k] * scale
            timeRight[2 * k] = accumRReal[k] * scale
            timeRight[2 * k + 1] = accumRImag[k] * scale
        }

        // Overlap-add and push blockSize samples to output queue
        let qCap = outQueueLeft.count
        var writeIdx = (outReadIdx + outAvail) % qCap
        for i in 0..<blockSize {
            let lSample = timeLeft[i] + overlapLeft[i]
            let rSample = timeRight[i] + overlapRight[i]
            overlapLeft[i] = timeLeft[blockSize + i]
            overlapRight[i] = timeRight[blockSize + i]

            if outAvail < qCap {
                outQueueLeft[writeIdx] = lSample
                outQueueRight[writeIdx] = rSample
                writeIdx = (writeIdx + 1) % qCap
                outAvail += 1
            }
        }
    }
}

enum AuditionPreset: String, CaseIterable, Identifiable {
    case pluckedChord = "Chord"
    case percussionHit = "Snare"
    case vocalSwell = "Voice"

    var id: String { rawValue }
}

final class AuditionSoundGenerator: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var buffer: [Float] = []
    private var cursor: Int = 0

    func trigger(_ preset: AuditionPreset, sampleRate: Double) {
        let samples = Self.synthesize(preset, sampleRate: sampleRate)
        os_unfair_lock_lock(&lock)
        buffer = samples
        cursor = 0
        os_unfair_lock_unlock(&lock)
    }

    func read(into dest: UnsafeMutablePointer<Float>, count: Int) {
        os_unfair_lock_lock(&lock)
        defer { os_unfair_lock_unlock(&lock) }

        for i in 0..<count {
            if cursor < buffer.count {
                dest[i] = buffer[cursor]
                cursor += 1
            } else {
                dest[i] = 0
            }
        }
    }

    private static func synthesize(_ preset: AuditionPreset, sampleRate: Double) -> [Float] {
        switch preset {
        case .pluckedChord:
            let count = Int(sampleRate * 0.55)
            let freqs: [Double] = [220.0, 277.18, 329.63, 440.0, 554.37]
            var out = [Float](repeating: 0, count: count)
            for (nIdx, f) in freqs.enumerated() {
                let offset = nIdx * Int(0.022 * sampleRate)
                for i in offset..<count {
                    let t = Double(i - offset) / sampleRate
                    let env = exp(-t * 6.2) * min(1.0, t / 0.004)
                    let s = sin(2.0 * .pi * f * t) + 0.35 * sin(4.0 * .pi * f * t) * exp(-t * 10.0)
                    out[i] += Float(s * env * 0.22)
                }
            }
            return out

        case .percussionHit:
            let count = Int(sampleRate * 0.16)
            var out = [Float](repeating: 0, count: count)
            var state: UInt64 = 0x12345678ABCDEF
            for i in 0..<count {
                let t = Double(i) / sampleRate
                state = state &* 6364136223846793005 &+ 1
                let noise = Float(Double(state >> 33) / Double(1 << 31) * 2.0 - 1.0)
                let body = Float(sin(2.0 * .pi * 185.0 * t * exp(-t * 14.0)) * exp(-t * 28.0))
                let snap = noise * Float(exp(-t * 36.0))
                out[i] = (body * 0.55 + snap * 0.55) * 0.75
            }
            return out

        case .vocalSwell:
            let count = Int(sampleRate * 0.65)
            var out = [Float](repeating: 0, count: count)
            for i in 0..<count {
                let t = Double(i) / sampleRate
                let env = sin(.pi * (Double(i) / Double(count)))
                let vib = 1.0 + 0.012 * sin(2.0 * .pi * 5.2 * t)
                let f0 = 261.63 * vib
                let s = 0.6 * sin(2.0 * .pi * f0 * t)
                    + 0.3 * sin(2.0 * .pi * f0 * 2.0 * t)
                    + 0.18 * sin(2.0 * .pi * f0 * 3.0 * t)
                out[i] = Float(s * env * 0.42)
            }
            return out
        }
    }
}
