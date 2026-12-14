import Accelerate
import AVFoundation
import Foundation
import os

final class LockFreeRingBuffer: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var storage: [Float]
    private var readIdx = 0
    private var writeIdx = 0
    private var available = 0

    init(capacity: Int = 16384) {
        self.storage = [Float](repeating: 0, count: capacity)
    }

    func push(_ ptr: UnsafePointer<Float>, count: Int) {
        os_unfair_lock_lock(&lock)
        let cap = storage.count
        for i in 0..<count {
            storage[writeIdx] = ptr[i]
            writeIdx = (writeIdx + 1) % cap
            if available < cap {
                available += 1
            } else {
                readIdx = (readIdx + 1) % cap
            }
        }
        os_unfair_lock_unlock(&lock)
    }

    func pop(into dest: UnsafeMutablePointer<Float>, count: Int) {
        os_unfair_lock_lock(&lock)
        let cap = storage.count
        for i in 0..<count {
            if available > 0 {
                dest[i] = storage[readIdx]
                readIdx = (readIdx + 1) % cap
                available -= 1
            } else {
                dest[i] = 0
            }
        }
        os_unfair_lock_unlock(&lock)
    }
}

final class AtomicBoolFlag: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var value: Bool = false

    func get() -> Bool {
        os_unfair_lock_lock(&lock)
        let v = value
        os_unfair_lock_unlock(&lock)
        return v
    }

    func set(_ newValue: Bool) {
        os_unfair_lock_lock(&lock)
        value = newValue
        os_unfair_lock_unlock(&lock)
    }
}

final class AtomicFloatValue: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var value: Float

    init(_ initial: Float = 0) { self.value = initial }

    func get() -> Float {
        os_unfair_lock_lock(&lock)
        let v = value
        os_unfair_lock_unlock(&lock)
        return v
    }

    func set(_ newValue: Float) {
        os_unfair_lock_lock(&lock)
        value = newValue
        os_unfair_lock_unlock(&lock)
    }
}

final class RoomToneBuffer: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var samples: [Float] = []
    private var readIdx = 0

    func load(_ newSamples: [Float]?) {
        os_unfair_lock_lock(&lock)
        samples = newSamples ?? []
        readIdx = 0
        os_unfair_lock_unlock(&lock)
    }

    func mix(outLeft: UnsafeMutablePointer<Float>, outRight: UnsafeMutablePointer<Float>, count: Int, gain: Float) {
        guard gain > 0.002 else { return }
        os_unfair_lock_lock(&lock)
        let n = samples.count
        guard n > 0 else {
            os_unfair_lock_unlock(&lock)
            return
        }
        for i in 0..<count {
            let s = samples[readIdx] * gain
            outLeft[i] += s
            outRight[i] += s
            readIdx = (readIdx + 1) % n
        }
        os_unfair_lock_unlock(&lock)
    }
}

final class StereoTakeAccumulator: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var active = false
    private var left: [Float] = []
    private var right: [Float] = []

    func start() {
        os_unfair_lock_lock(&lock)
        left.removeAll(keepingCapacity: true)
        right.removeAll(keepingCapacity: true)
        active = true
        os_unfair_lock_unlock(&lock)
    }

    func stop() -> (left: [Float], right: [Float]) {
        os_unfair_lock_lock(&lock)
        active = false
        let out = (left, right)
        left.removeAll(keepingCapacity: false)
        right.removeAll(keepingCapacity: false)
        os_unfair_lock_unlock(&lock)
        return out
    }

    func append(left lPtr: UnsafePointer<Float>, right rPtr: UnsafePointer<Float>, count: Int) {
        os_unfair_lock_lock(&lock)
        guard active else {
            os_unfair_lock_unlock(&lock)
            return
        }
        for i in 0..<count {
            left.append(lPtr[i])
            right.append(rPtr[i])
        }
        os_unfair_lock_unlock(&lock)
    }
}

final class SampleAccumulator: @unchecked Sendable {
    private var lock = os_unfair_lock_s()
    private var samples: [Float]

    init(capacity: Int) {
        self.samples = []
        self.samples.reserveCapacity(capacity)
    }

    func append(_ chunk: [Float]) {
        os_unfair_lock_lock(&lock)
        samples.append(contentsOf: chunk)
        os_unfair_lock_unlock(&lock)
    }

    func drain() -> [Float] {
        os_unfair_lock_lock(&lock)
        let out = samples
        samples.removeAll(keepingCapacity: false)
        os_unfair_lock_unlock(&lock)
        return out
    }
}

final class AudioScratchBuffers: @unchecked Sendable {
    let capacity: Int
    let monoIn: UnsafeMutablePointer<Float>
    let micChunk: UnsafeMutablePointer<Float>

    init(capacity: Int = 4096) {
        self.capacity = capacity
        self.monoIn = UnsafeMutablePointer<Float>.allocate(capacity: capacity)
        self.monoIn.initialize(repeating: 0, count: capacity)
        self.micChunk = UnsafeMutablePointer<Float>.allocate(capacity: capacity)
        self.micChunk.initialize(repeating: 0, count: capacity)
    }

    deinit {
        monoIn.deallocate()
        micChunk.deallocate()
    }
}

@MainActor
final class AudioEngineManager: ObservableObject {
    @Published var outputRouteName: String = "iPhone Speaker"
    @Published var isBluetoothRoute: Bool = false
    @Published var isRecordingSweep: Bool = false
    @Published var captureProgress: Double = 0.0
    @Published var isLiveMonitoring: Bool = false
    @Published var isLiveMicEnabled: Bool = false
    @Published var inputLevel: Float = 0.0
    @Published var liveSpectrum: [Float] = [Float](repeating: 0, count: 48)
    @Published var liveWaveform: [Float] = [Float](repeating: 0, count: 64)
    @Published var statusMessage: String = "Ready"
    @Published var wetMix: Float = 0.65 {
        didSet { convolver.wetMix = wetMix }
    }
    @Published var roomToneMix: Float = 0.30 {
        didSet { roomToneMixAtomic.set(roomToneMix) }
    }
    @Published var isRecordingTake: Bool = false
    @Published var recordedTakeWAV: Data? = nil

    private var engine = AVAudioEngine()
    private var playerNode = AVAudioPlayerNode()
    private var sourceNode: AVAudioSourceNode?
    private let convolver = PartitionedConvolver()
    private let auditionGen = AuditionSoundGenerator()
    private let micRingBuffer = LockFreeRingBuffer()
    private let liveMicFlag = AtomicBoolFlag()
    private let roomToneBuffer = RoomToneBuffer()
    private let roomToneMixAtomic = AtomicFloatValue(0.30)
    private let takeAccumulator = StereoTakeAccumulator()
    private let scratchBuffers = AudioScratchBuffers()
    private var activeSampleRate: Double = 48_000

    nonisolated(unsafe) private var routeObserver: NSObjectProtocol?

    init() {
        configureSession()
        refreshRouteInfo()
        routeObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                self?.refreshRouteInfo()
            }
        }
    }

    deinit {
        if let obs = routeObserver {
            NotificationCenter.default.removeObserver(obs)
        }
    }

    func configureSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            // Explicitly use .allowBluetoothA2DP (never .allowBluetooth HFP) so speaker stays full-bandwidth
            try session.setCategory(
                .playAndRecord,
                mode: .measurement,
                options: [.allowBluetoothA2DP, .defaultToSpeaker]
            )
            try session.setPreferredIOBufferDuration(512.0 / 48_000.0)
            try session.setActive(true)
            activeSampleRate = session.sampleRate > 0 ? session.sampleRate : 48_000
        } catch {
            statusMessage = "Audio session error: \(error.localizedDescription)"
        }
    }

    func refreshRouteInfo() {
        let session = AVAudioSession.sharedInstance()
        let outputs = session.currentRoute.outputs
        if let first = outputs.first {
            outputRouteName = first.portName
            isBluetoothRoute = (first.portType == .bluetoothA2DP || first.portType == .bluetoothLE)
        } else {
            outputRouteName = "iPhone Speaker"
            isBluetoothRoute = false
        }
    }

    func requestMicPermission() async -> Bool {
        if #available(iOS 17.0, *) {
            return await AVAudioApplication.requestRecordPermission()
        } else {
            return await withCheckedContinuation { cont in
                AVAudioSession.sharedInstance().requestRecordPermission { granted in
                    cont.resume(returning: granted)
                }
            }
        }
    }

    // MARK: - Sweep Capture (Calibration & Room Positions)

    func runSweepCapture(
        isCalibration: Bool,
        calibrationIR: [Float]?,
        completion: @escaping (_ ir: [Float], _ analysis: AnalysisResult, _ sampleRate: Double) -> Void
    ) {
        guard !isRecordingSweep else { return }

        Task {
            let granted = await requestMicPermission()
            guard granted else {
                statusMessage = "Microphone permission required."
                return
            }

            stopLiveMonitoring()
            configureSession()

            isRecordingSweep = true
            captureProgress = 0
            statusMessage = isCalibration ? "Capturing near-field speaker profile..." : "Recording room sweep..."

            let captureEngine = AVAudioEngine()
            let player = AVAudioPlayerNode()
            captureEngine.attach(player)

            let input = captureEngine.inputNode
            let inputFormat = input.outputFormat(forBus: 0)
            let sampleRate = inputFormat.sampleRate > 0 ? inputFormat.sampleRate : 48_000
            activeSampleRate = sampleRate

            let sweepDuration = isCalibration ? 2.0 : 3.0
            let tailWait = isCalibration ? 0.8 : 2.2
            let totalDuration = sweepDuration + tailWait
            let (sweep, inverse) = AcousticDSP.generateLogSweep(sampleRate: sampleRate, duration: sweepDuration)

            guard let playFormat = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 1),
                  let pcmBuffer = AVAudioPCMBuffer(pcmFormat: playFormat, frameCapacity: AVAudioFrameCount(sweep.count)) else {
                isRecordingSweep = false
                statusMessage = "Failed to allocate sweep buffer."
                return
            }

            pcmBuffer.frameLength = AVAudioFrameCount(sweep.count)
            if let ch = pcmBuffer.floatChannelData?[0] {
                for i in 0..<sweep.count { ch[i] = sweep[i] }
            }

            captureEngine.connect(player, to: captureEngine.mainMixerNode, format: playFormat)

            let accumulator = SampleAccumulator(capacity: Int(totalDuration * sampleRate))

            input.installTap(onBus: 0, bufferSize: 1024, format: inputFormat) { [weak self] buffer, _ in
                guard let ch = buffer.floatChannelData?[0] else { return }
                let count = Int(buffer.frameLength)
                var chunk = [Float](repeating: 0, count: count)
                for i in 0..<count { chunk[i] = ch[i] }

                accumulator.append(chunk)

                let visual = Self.extractLiveVisuals(from: chunk)
                Task { @MainActor [weak self] in
                    self?.inputLevel = visual.rms
                    self?.liveWaveform = visual.wave
                    self?.liveSpectrum = visual.bars
                }
            }

            do {
                try captureEngine.start()
                player.scheduleBuffer(pcmBuffer, at: nil, options: [], completionHandler: nil)
                player.play()
            } catch {
                input.removeTap(onBus: 0)
                isRecordingSweep = false
                statusMessage = "Capture start failed: \(error.localizedDescription)"
                return
            }

            let startTime = Date()
            while Date().timeIntervalSince(startTime) < totalDuration {
                let elapsed = Date().timeIntervalSince(startTime)
                captureProgress = min(1.0, elapsed / totalDuration)
                try? await Task.sleep(nanoseconds: 50_000_000)
            }

            player.stop()
            input.removeTap(onBus: 0)
            captureEngine.stop()

            let captured = accumulator.drain()

            statusMessage = "Deconvolving impulse response..."

            let result = await Task.detached(priority: .userInitiated) { () -> ([Float], AnalysisResult) in
                var ir = AcousticDSP.deconvolve(recorded: captured, inverse: inverse, sampleRate: sampleRate)
                if !isCalibration, let calIR = calibrationIR {
                    ir = AcousticDSP.applyCalibration(roomIR: ir, calibrationIR: calIR)
                }
                let analysis = AcousticDSP.analyze(ir: ir, sampleRate: sampleRate)
                return (ir, analysis)
            }.value

            isRecordingSweep = false
            captureProgress = 1.0
            inputLevel = 0
            statusMessage = isCalibration ? "Hardware calibration complete." : String(format: "Captured (RT60 %.2fs)", result.1.rt60)
            completion(result.0, result.1, sampleRate)
        }
    }

    func runTransientCapture(
        isOutdoor: Bool,
        duration: Double = 5.5,
        completion: @escaping (_ ir: [Float], _ analysis: AnalysisResult, _ sampleRate: Double) -> Void
    ) {
        guard !isRecordingSweep else { return }

        Task {
            let granted = await requestMicPermission()
            guard granted else {
                statusMessage = "Microphone permission required."
                return
            }

            stopLiveMonitoring()
            configureSession()

            isRecordingSweep = true
            captureProgress = 0
            statusMessage = isOutdoor ? "Clap slate or pop balloon now (wind filter active)..." : "Clap sharp transient now..."

            let captureEngine = AVAudioEngine()
            let input = captureEngine.inputNode
            let inputFormat = input.outputFormat(forBus: 0)
            let sampleRate = inputFormat.sampleRate > 0 ? inputFormat.sampleRate : 48_000
            activeSampleRate = sampleRate

            let accumulator = SampleAccumulator(capacity: Int(duration * sampleRate))
            input.installTap(onBus: 0, bufferSize: 1024, format: inputFormat) { [weak self] buffer, _ in
                guard let ch = buffer.floatChannelData?[0] else { return }
                let count = Int(buffer.frameLength)
                var chunk = [Float](repeating: 0, count: count)
                for i in 0..<count { chunk[i] = ch[i] }
                accumulator.append(chunk)
                let visual = Self.extractLiveVisuals(from: chunk)
                Task { @MainActor [weak self] in
                    self?.inputLevel = visual.rms
                    self?.liveWaveform = visual.wave
                    self?.liveSpectrum = visual.bars
                }
            }

            do {
                try captureEngine.start()
            } catch {
                input.removeTap(onBus: 0)
                isRecordingSweep = false
                statusMessage = "Transient capture failed: \(error.localizedDescription)"
                return
            }

            let startTime = Date()
            while Date().timeIntervalSince(startTime) < duration {
                let elapsed = Date().timeIntervalSince(startTime)
                captureProgress = min(1.0, elapsed / duration)
                try? await Task.sleep(nanoseconds: 50_000_000)
            }

            input.removeTap(onBus: 0)
            captureEngine.stop()
            let captured = accumulator.drain()

            statusMessage = "Slicing transient & noise-floor gate..."
            let result = await Task.detached(priority: .userInitiated) { () -> ([Float], AnalysisResult) in
                let ir = AcousticDSP.extractTransientIR(recorded: captured, sampleRate: sampleRate, isOutdoor: isOutdoor)
                let analysis = AcousticDSP.analyze(ir: ir, sampleRate: sampleRate)
                return (ir, analysis)
            }.value

            isRecordingSweep = false
            captureProgress = 1.0
            inputLevel = 0
            statusMessage = String(format: "Transient captured (RT60 %.2fs)", result.1.rt60)
            completion(result.0, result.1, sampleRate)
        }
    }

    func captureRoomTone(
        duration: Double = 5.0,
        completion: @escaping (_ samples: [Float], _ sampleRate: Double) -> Void
    ) {
        guard !isRecordingSweep else { return }

        Task {
            let granted = await requestMicPermission()
            guard granted else {
                statusMessage = "Microphone permission required."
                return
            }

            stopLiveMonitoring()
            configureSession()

            isRecordingSweep = true
            captureProgress = 0
            statusMessage = "Recording 5s ambient Room Tone..."

            let captureEngine = AVAudioEngine()
            let input = captureEngine.inputNode
            let inputFormat = input.outputFormat(forBus: 0)
            let sampleRate = inputFormat.sampleRate > 0 ? inputFormat.sampleRate : 48_000
            activeSampleRate = sampleRate

            let accumulator = SampleAccumulator(capacity: Int(duration * sampleRate))
            input.installTap(onBus: 0, bufferSize: 1024, format: inputFormat) { [weak self] buffer, _ in
                guard let ch = buffer.floatChannelData?[0] else { return }
                let count = Int(buffer.frameLength)
                var chunk = [Float](repeating: 0, count: count)
                for i in 0..<count { chunk[i] = ch[i] }
                accumulator.append(chunk)
                let visual = Self.extractLiveVisuals(from: chunk)
                Task { @MainActor [weak self] in
                    self?.inputLevel = visual.rms
                    self?.liveWaveform = visual.wave
                    self?.liveSpectrum = visual.bars
                }
            }

            do {
                try captureEngine.start()
            } catch {
                input.removeTap(onBus: 0)
                isRecordingSweep = false
                statusMessage = "Room Tone capture failed: \(error.localizedDescription)"
                return
            }

            let startTime = Date()
            while Date().timeIntervalSince(startTime) < duration {
                let elapsed = Date().timeIntervalSince(startTime)
                captureProgress = min(1.0, elapsed / duration)
                try? await Task.sleep(nanoseconds: 50_000_000)
            }

            input.removeTap(onBus: 0)
            captureEngine.stop()
            let captured = accumulator.drain()

            isRecordingSweep = false
            captureProgress = 1.0
            inputLevel = 0
            statusMessage = "Room Tone saved (\(String(format: "%.1fs", Double(captured.count) / sampleRate)))"
            completion(captured, sampleRate)
        }
    }

    func loadRoomTone(_ samples: [Float]?) {
        roomToneBuffer.load(samples)
    }

    func startTakeRecording() {
        if !isLiveMonitoring {
            startLiveMonitoring()
        }
        takeAccumulator.start()
        recordedTakeWAV = nil
        isRecordingTake = true
        statusMessage = "Recording live stereo take..."
    }

    func stopTakeRecording() {
        let take = takeAccumulator.stop()
        isRecordingTake = false
        guard !take.left.isEmpty else {
            statusMessage = "Take stopped (no audio)."
            return
        }
        recordedTakeWAV = AcousticDSP.encodeWAV(left: take.left, right: take.right, sampleRate: activeSampleRate)
        let dur = Double(take.left.count) / max(1, activeSampleRate)
        statusMessage = String(format: "Take ready (%.1fs stereo WAV)", dur)
    }

    // MARK: - Live Convolution Room Engine

    func updateRoomIR(
        room: RoomProfile,
        decayScale: Float,
        damping: Float,
        stereoWidth: Float
    ) {
        let sr = room.sampleRate > 0 ? room.sampleRate : activeSampleRate
        let positions = room.positions
        let lx = room.listenerX
        let ly = room.listenerY
        let conv = self.convolver
        Task.detached(priority: .userInitiated) {
            let stereo = AcousticDSP.interpolateStereoIR(
                positions: positions,
                listenerX: lx,
                listenerY: ly,
                decayScale: decayScale,
                damping: damping,
                stereoWidth: stereoWidth,
                sampleRate: sr
            )
            conv.loadImpulseResponse(left: stereo.left, right: stereo.right)
        }
    }

    func startLiveMonitoring() {
        guard !isLiveMonitoring else { return }
        configureSession()

        engine = AVAudioEngine()
        let outFormat = engine.outputNode.inputFormat(forBus: 0)
        let sr = outFormat.sampleRate > 0 ? outFormat.sampleRate : 48_000
        activeSampleRate = sr

        guard let stereoFormat = AVAudioFormat(standardFormatWithSampleRate: sr, channels: 2) else { return }

        let conv = self.convolver
        let audGen = self.auditionGen
        let ring = self.micRingBuffer
        let micFlag = self.liveMicFlag
        let rtBuf = self.roomToneBuffer
        let rtMix = self.roomToneMixAtomic
        let takeAcc = self.takeAccumulator
        let scratch = self.scratchBuffers

        let src = AVAudioSourceNode(format: stereoFormat) { _, _, frameCount, audioBufferList -> OSStatus in
            let n = min(scratch.capacity, Int(frameCount))
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
            guard abl.count >= 2,
                  let outL = abl[0].mData?.assumingMemoryBound(to: Float.self),
                  let outR = abl[1].mData?.assumingMemoryBound(to: Float.self) else {
                return noErr
            }

            let monoInPtr = scratch.monoIn
            let micChunkPtr = scratch.micChunk
            audGen.read(into: monoInPtr, count: n)

            if micFlag.get() {
                ring.pop(into: micChunkPtr, count: n)
                for i in 0..<n { monoInPtr[i] += micChunkPtr[i] * 0.85 }
            }
            conv.process(input: monoInPtr, outLeft: outL, outRight: outR, frameCount: n)
            rtBuf.mix(outLeft: outL, outRight: outR, count: n, gain: rtMix.get() * 0.25)
            takeAcc.append(left: outL, right: outR, count: n)
            return noErr
        }

        self.sourceNode = src
        engine.attach(src)
        engine.connect(src, to: engine.mainMixerNode, format: stereoFormat)

        if isLiveMicEnabled {
            installLiveMicTap()
        }

        do {
            try engine.start()
            isLiveMonitoring = true
            statusMessage = "Live Room active"
        } catch {
            statusMessage = "Live engine error: \(error.localizedDescription)"
        }
    }

    func stopLiveMonitoring() {
        guard isLiveMonitoring else { return }
        engine.inputNode.removeTap(onBus: 0)
        engine.stop()
        if let src = sourceNode {
            engine.detach(src)
            sourceNode = nil
        }
        isLiveMonitoring = false
        liveMicFlag.set(false)
    }

    func setLiveMic(_ enabled: Bool) {
        isLiveMicEnabled = enabled
        liveMicFlag.set(enabled)
        guard isLiveMonitoring else { return }
        engine.inputNode.removeTap(onBus: 0)
        if enabled {
            installLiveMicTap()
        }
    }

    func triggerAudition(_ preset: AuditionPreset) {
        if !isLiveMonitoring {
            startLiveMonitoring()
        }
        auditionGen.trigger(preset, sampleRate: activeSampleRate)
    }

    private func installLiveMicTap() {
        let input = engine.inputNode
        let fmt = input.outputFormat(forBus: 0)
        let ring = self.micRingBuffer
        input.installTap(onBus: 0, bufferSize: 512, format: fmt) { buffer, _ in
            guard let ch = buffer.floatChannelData?[0] else { return }
            ring.push(ch, count: Int(buffer.frameLength))
        }
    }

    private nonisolated static func extractLiveVisuals(from samples: [Float]) -> (rms: Float, wave: [Float], bars: [Float]) {
        guard !samples.isEmpty else {
            return (0, [Float](repeating: 0, count: 64), [Float](repeating: 0, count: 48))
        }
        var rms: Float = 0
        vDSP_rmsqv(samples, 1, &rms, vDSP_Length(samples.count))
        let normLevel = min(1.0, rms * 5.0)

        var wave = [Float](repeating: 0, count: 64)
        let strideStep = max(1, samples.count / 64)
        for i in 0..<64 {
            let idx = min(samples.count - 1, i * strideStep)
            wave[i] = max(-1, min(1, samples[idx] * 2.5))
        }

        // Quick 48-bar pseudo-spectrum from FFT of first 512 samples
        var bars = [Float](repeating: 0, count: 48)
        let spec = AcousticDSP.forwardRealFFT(Array(samples.prefix(512)), fftSize: 512)
        for b in 0..<48 {
            let k = 1 + (b * 240) / 48
            let mag = hypot(spec.real[k], spec.imag[k])
            bars[b] = min(1.0, max(0.04, log10(1.0 + mag * 4.0) * 0.45))
        }
        return (normLevel, wave, bars)
    }
}
