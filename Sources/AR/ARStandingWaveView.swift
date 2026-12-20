import ARKit
import AVFoundation
import SceneKit
import SwiftUI

struct ARRoomConfig: Identifiable, Sendable {
    let id: String
    let name: String
    let lengthM: Double
    let widthM: Double
    let heightM: Double
    let geometry: String
    let rt60: Double

    var axialModes: [Int] {
        let l = max(1.5, min(40.0, lengthM))
        let w = max(1.5, min(40.0, widthM))
        let speed = 343.0
        var freqs: [Int] = []
        for n in 1...3 {
            freqs.append(Int((Double(n) * speed / (2.0 * l)).rounded()))
            freqs.append(Int((Double(n) * speed / (2.0 * w)).rounded()))
        }
        let filtered = freqs.filter { $0 >= 35 && $0 <= 300 }
        let uniqueSorted = Array(Set(filtered)).sorted()
        return uniqueSorted.isEmpty ? [55, 82, 110, 165] : Array(uniqueSorted.prefix(5))
    }

    var mapURL: URL {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
        let dir = docs.appendingPathComponent("ARWorldMaps", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let safeID = id.replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: ":", with: "_")
        return dir.appendingPathComponent("\(safeID).arworldmap")
    }

    var hasSavedMap: Bool {
        FileManager.default.fileExists(atPath: mapURL.path)
    }
}

enum ARDisplayScale: String, CaseIterable {
    case walkInRoom = "In Room"
    case tabletop = "Tabletop"
}

@MainActor
final class ARTonePlayer: ObservableObject {
    @Published var isPlaying = false
    @Published var isMicLive = false
    var onMicLevel: ((Float) -> Void)?

    private var engine: AVAudioEngine?
    private var sourceNode: AVAudioSourceNode?
    private var micEngine: AVAudioEngine?
    private var phase: Double = 0
    private var targetFrequency: Double = 110

    func updateFrequency(_ hz: Double) {
        targetFrequency = max(35, min(320, hz))
    }

    func toggle(frequency: Double) {
        updateFrequency(frequency)
        if isPlaying {
            stop()
        } else {
            stopMic()
            start()
        }
    }

    func toggleMic() {
        if isMicLive {
            stopMic()
        } else {
            stop()
            startMic()
        }
    }

    private func startMic() {
        stopMic()
        let eng = AVAudioEngine()
        let input = eng.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { return }

        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let data = buffer.floatChannelData?[0] else { return }
            let count = Int(buffer.frameLength)
            if count == 0 { return }
            var sumSq: Float = 0
            for i in 0..<count {
                let s = data[i]
                sumSq += s * s
            }
            let rms = sqrtf(sumSq / Float(count))
            let boosted = min(1.0, max(0.0, rms * 8.5))
            Task { @MainActor [weak self] in
                self?.onMicLevel?(boosted)
            }
        }
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
            try AVAudioSession.sharedInstance().setActive(true)
            eng.prepare()
            try eng.start()
            self.micEngine = eng
            self.isMicLive = true
        } catch {
            input.removeTap(onBus: 0)
            self.isMicLive = false
        }
    }

    func stopMic() {
        if let eng = micEngine {
            eng.inputNode.removeTap(onBus: 0)
            eng.stop()
        }
        micEngine = nil
        isMicLive = false
        onMicLevel?(0)
    }

    private func start() {
        stop()
        let eng = AVAudioEngine()
        let format = eng.outputNode.inputFormat(forBus: 0)
        let sampleRate = format.sampleRate > 0 ? format.sampleRate : 48000

        let node = AVAudioSourceNode { [weak self] _, _, frameCount, audioBufferList -> OSStatus in
            guard let self else { return noErr }
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
            let freq = self.targetFrequency
            let phaseInc = (2.0 * Double.pi * freq) / sampleRate
            var localPhase = self.phase

            for frame in 0..<Int(frameCount) {
                let sample = Float(sin(localPhase) * 0.16)
                localPhase += phaseInc
                if localPhase > 2.0 * Double.pi {
                    localPhase -= 2.0 * Double.pi
                }
                for buffer in abl {
                    let ptr = buffer.mData?.assumingMemoryBound(to: Float.self)
                    ptr?[frame] = sample
                }
            }
            self.phase = localPhase
            return noErr
        }

        eng.attach(node)
        eng.connect(node, to: eng.mainMixerNode, format: format)
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
            try AVAudioSession.sharedInstance().setActive(true)
            try eng.start()
            self.engine = eng
            self.sourceNode = node
            self.isPlaying = true
        } catch {
            self.isPlaying = false
        }
    }

    func stop() {
        engine?.stop()
        if let sourceNode {
            engine?.detach(sourceNode)
        }
        engine = nil
        sourceNode = nil
        isPlaying = false
    }
}

final class ARStandingWaveController: NSObject, ObservableObject, ARSCNViewDelegate, ARSessionDelegate {
    @Published var statusText = "Move phone slowly to find the floor, then tap to place"
    @Published var isLockedToSavedMap = false
    @Published var hasSavedMap = false
    @Published var isPlaced = false

    let config: ARRoomConfig
    weak var arView: ARSCNView?
    private var fieldRoot: SCNNode?
    private var waveNodes: [SCNNode] = []
    private var currentFrequency: Double = 110
    private var currentScale: ARDisplayScale = .walkInRoom
    private var savedMapLoaded = false

    init(config: ARRoomConfig) {
        self.config = config
        self.hasSavedMap = config.hasSavedMap
        super.init()
    }

    func startSession(in view: ARSCNView) {
        self.arView = view
        view.delegate = self
        view.session.delegate = self
        view.automaticallyUpdatesLighting = true
        view.scene = SCNScene()

        let tap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
        view.addGestureRecognizer(tap)

        let arConfig = ARWorldTrackingConfiguration()
        arConfig.planeDetection = [.horizontal]
        arConfig.environmentTexturing = .automatic
        if ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) {
            arConfig.sceneReconstruction = .mesh
        }

        if config.hasSavedMap,
           let data = try? Data(contentsOf: config.mapURL),
           let worldMap = try? NSKeyedUnarchiver.unarchivedObject(ofClass: ARWorldMap.self, from: data) {
            arConfig.initialWorldMap = worldMap
            savedMapLoaded = true
            statusText = "Saved room map found — pan slowly to relocalize"
        } else {
            statusText = "Pan slowly to find the floor, then tap to place waves"
        }

        view.session.run(arConfig, options: [.resetTracking, .removeExistingAnchors])
    }

    func pauseSession() {
        arView?.session.pause()
    }

    func update(frequency: Double, scale: ARDisplayScale) {
        currentFrequency = frequency
        let scaleChanged = scale != currentScale
        currentScale = scale
        if scaleChanged, let root = fieldRoot {
            rebuildWaveGeometry(inside: root)
        } else {
            updateWaveAnimationParams()
        }
    }

    func applyMicLevel(_ level: Float) {
        guard !waveNodes.isEmpty else { return }
        let lv = max(0.0, min(1.0, level))
        for (idx, node) in waveNodes.enumerated() {
            let isAntiNode = (idx % 2 == 0)
            let baseOpacity: CGFloat = isAntiNode ? 0.28 : 0.08
            let peakBoost: CGFloat = isAntiNode ? 0.72 : 0.28
            node.opacity = min(1.0, baseOpacity + CGFloat(lv) * peakBoost)
            let scaleY: Float = 1.0 + lv * (isAntiNode ? 0.16 : 0.06)
            node.scale = SCNVector3(1.0, scaleY, 1.0)
        }
    }

    func saveWorldMap() {
        guard let session = arView?.session else { return }
        statusText = "Saving room map…"
        session.getCurrentWorldMap { [weak self] worldMap, error in
            guard let self else { return }
            DispatchQueue.main.async {
                if let error {
                    self.statusText = "Could not save map: \(error.localizedDescription)"
                    return
                }
                guard let worldMap else {
                    self.statusText = "Keep scanning a bit more before saving"
                    return
                }
                do {
                    let data = try NSKeyedArchiver.archivedData(withRootObject: worldMap, requiringSecureCoding: true)
                    try data.write(to: self.config.mapURL, options: .atomic)
                    self.hasSavedMap = true
                    self.statusText = "Room map saved — reopen AR anytime to revisit"
                } catch {
                    self.statusText = "Save failed: \(error.localizedDescription)"
                }
            }
        }
    }

    func placeAtCenter() {
        guard let view = arView else { return }
        let center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
        placeStandingWaves(at: center, in: view)
    }

    @objc private func handleTap(_ gesture: UITapGestureRecognizer) {
        guard let view = gesture.view as? ARSCNView else { return }
        let pt = gesture.location(in: view)
        placeStandingWaves(at: pt, in: view)
    }

    private func placeStandingWaves(at screenPoint: CGPoint, in view: ARSCNView) {
        let query = view.raycastQuery(from: screenPoint, allowing: .estimatedPlane, alignment: .horizontal)
        guard let q = query, let result = view.session.raycast(q).first else {
            statusText = "No surface yet — tilt slightly toward the floor"
            return
        }

        let anchor = ARAnchor(name: "reverbrooms-field", transform: result.worldTransform)
        view.session.add(anchor: anchor)

        fieldRoot?.removeFromParentNode()
        let root = SCNNode()
        root.simdTransform = result.worldTransform
        view.scene.rootNode.addChildNode(root)
        self.fieldRoot = root
        self.isPlaced = true
        rebuildWaveGeometry(inside: root)
        statusText = currentScale == .tabletop
            ? "Tabletop model placed — walk around to inspect"
            : "Waves anchored in room — walk through nodes & booms"
    }

    private func rebuildWaveGeometry(inside root: SCNNode) {
        root.childNodes.forEach { $0.removeFromParentNode() }
        waveNodes.removeAll()

        let baseL = Float(max(2.0, min(14.0, config.lengthM)))
        let baseW = Float(max(2.0, min(12.0, config.widthM)))
        let baseH = Float(max(2.0, min(6.0, config.heightM)))
        let scaleFactor: Float = currentScale == .tabletop ? (0.55 / max(baseL, baseW)) : 1.0

        let L = baseL * scaleFactor
        let W = baseW * scaleFactor
        let H = baseH * scaleFactor

        // Subtle architectural wireframe outline matching geometry family
        let outlineNode = makeOutlineNode(width: W, height: H, length: L, geometryType: config.geometry)
        root.addChildNode(outlineNode)

        // Standing-wave anti-node planes (warm terracotta) & quiet nodes (stone)
        let wavelength = Float(343.0 / max(35.0, currentFrequency))
        let halfWaves = max(2, min(8, Int((baseL / max(0.4, wavelength / 2.0)).rounded())))

        for i in 0..<halfWaves {
            let t = Float(i) / Float(max(1, halfWaves - 1))
            let zPos = (t - 0.5) * L
            let isAntiNode = (i % 2 == 0)

            let plane = SCNPlane(width: CGFloat(W * 0.94), height: CGFloat(H * 0.88))
            let mat = SCNMaterial()
            mat.isDoubleSided = true
            mat.lightingModel = .constant
            if isAntiNode {
                // High-pressure "boom" zone (warm architectural terracotta)
                mat.diffuse.contents = UIColor(red: 0.612, green: 0.259, blue: 0.129, alpha: 0.34)
            } else {
                // Low-pressure quiet node (soft stone)
                mat.diffuse.contents = UIColor(red: 0.92, green: 0.90, blue: 0.86, alpha: 0.11)
            }
            mat.writesToDepthBuffer = false
            plane.materials = [mat]

            let node = SCNNode(geometry: plane)
            node.position = SCNVector3(0, H * 0.48, zPos)

            // Gentle standing-wave breathing pulse
            let duration = max(0.28, min(1.4, 24.0 / currentFrequency))
            let fadeIn = SCNAction.fadeOpacity(to: isAntiNode ? 0.95 : 0.45, duration: duration)
            let fadeOut = SCNAction.fadeOpacity(to: isAntiNode ? 0.25 : 0.08, duration: duration)
            fadeIn.timingMode = .easeInEaseOut
            fadeOut.timingMode = .easeInEaseOut
            let seq = SCNAction.sequence([fadeIn, fadeOut])
            let delay = SCNAction.wait(duration: isAntiNode ? 0 : duration)
            node.runAction(SCNAction.sequence([delay, SCNAction.repeatForever(seq)]))

            root.addChildNode(node)
            waveNodes.append(node)
        }

        // Source point marker (terracotta sphere)
        let dot = SCNSphere(radius: CGFloat(currentScale == .tabletop ? 0.025 : 0.08))
        let dotMat = SCNMaterial()
        dotMat.lightingModel = .constant
        dotMat.diffuse.contents = UIColor(red: 0.612, green: 0.259, blue: 0.129, alpha: 0.95)
        dot.materials = [dotMat]
        let dotNode = SCNNode(geometry: dot)
        dotNode.position = SCNVector3(0, currentScale == .tabletop ? 0.04 : 1.15, 0)
        root.addChildNode(dotNode)
    }

    private func updateWaveAnimationParams() {
        guard let root = fieldRoot else { return }
        rebuildWaveGeometry(inside: root)
    }

    private func makeOutlineNode(width W: Float, height H: Float, length L: Float, geometryType: String) -> SCNNode {
        let container = SCNNode()
        let lineMat = SCNMaterial()
        lineMat.lightingModel = .constant
        lineMat.diffuse.contents = UIColor(red: 0.965, green: 0.953, blue: 0.933, alpha: 0.55)

        if geometryType == "dome" || geometryType == "circle" {
            let ring = SCNTorus(ringRadius: CGFloat(max(W, L) * 0.48), pipeRadius: CGFloat(currentScale == .tabletop ? 0.004 : 0.012))
            ring.materials = [lineMat]
            let ringNode = SCNNode(geometry: ring)
            ringNode.position = SCNVector3(0, 0.02, 0)
            container.addChildNode(ringNode)
        } else {
            let box = SCNBox(width: CGFloat(W), height: CGFloat(H), length: CGFloat(L), chamferRadius: 0)
            let edgeMat = SCNMaterial()
            edgeMat.lightingModel = .constant
            edgeMat.diffuse.contents = UIColor(red: 0.965, green: 0.953, blue: 0.933, alpha: 0.14)
            edgeMat.fillMode = .lines
            edgeMat.isDoubleSided = true
            box.materials = [edgeMat]
            let boxNode = SCNNode(geometry: box)
            boxNode.position = SCNVector3(0, H * 0.5, 0)
            container.addChildNode(boxNode)
        }
        return container
    }

    func session(_ session: ARSession, cameraDidChangeTrackingState camera: ARCamera) {
        DispatchQueue.main.async {
            switch camera.trackingState {
            case .normal:
                if self.savedMapLoaded && !self.isLockedToSavedMap {
                    self.isLockedToSavedMap = true
                    self.statusText = "Locked to saved room map"
                }
            case .limited(let reason):
                if reason == .relocalizing {
                    self.statusText = "Aligning to saved room… pan slowly"
                }
            case .notAvailable:
                self.statusText = "Camera tracking unavailable"
            }
        }
    }

    func renderer(_ renderer: SCNSceneRenderer, didAdd node: SCNNode, for anchor: ARAnchor) {
        guard anchor.name == "reverbrooms-field", fieldRoot == nil else { return }
        DispatchQueue.main.async {
            let root = SCNNode()
            node.addChildNode(root)
            self.fieldRoot = root
            self.isPlaced = true
            self.rebuildWaveGeometry(inside: root)
        }
    }
}

private struct ARViewContainer: UIViewRepresentable {
    let controller: ARStandingWaveController

    func makeUIView(context: Context) -> ARSCNView {
        let view = ARSCNView(frame: .zero)
        controller.startSession(in: view)
        return view
    }

    func updateUIView(_ uiView: ARSCNView, context: Context) {}

    static func dismantleUIView(_ uiView: ARSCNView, coordinator: ()) {
        uiView.session.pause()
    }
}

struct ARStandingWaveScreen: View {
    let config: ARRoomConfig
    @Environment(\.dismiss) private var dismiss
    @StateObject private var controller: ARStandingWaveController
    @StateObject private var tone = ARTonePlayer()
    @State private var selectedFreq: Double
    @State private var displayScale: ARDisplayScale = .walkInRoom

    init(config: ARRoomConfig) {
        self.config = config
        _controller = StateObject(wrappedValue: ARStandingWaveController(config: config))
        let initial = Double(config.axialModes.first ?? 110)
        _selectedFreq = State(initialValue: initial)
    }

    var body: some View {
        ZStack {
            ARViewContainer(controller: controller)
                .ignoresSafeArea()

            VStack(spacing: 12) {
                // Top Editorial Bar
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(config.name)
                            .font(.custom("Georgia", size: 19))
                            .foregroundStyle(Color(red: 0.965, green: 0.953, blue: 0.933))
                            .lineLimit(1)
                        Text(controller.statusText)
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color(red: 0.86, green: 0.83, blue: 0.78))
                            .lineLimit(1)
                    }
                    Spacer()
                    Button {
                        tone.stop()
                        controller.pauseSession()
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(Color(red: 0.102, green: 0.098, blue: 0.090))
                            .frame(width: 34, height: 34)
                            .background(Color(red: 0.965, green: 0.953, blue: 0.933).opacity(0.92))
                            .clipShape(Circle())
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Color(red: 0.102, green: 0.098, blue: 0.090).opacity(0.72))
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .padding(.horizontal, 14)
                .padding(.top, 8)

                Spacer()

                // Bottom Editorial Controls
                VStack(spacing: 12) {
                    HStack {
                        Picker("Scale", selection: $displayScale) {
                            ForEach(ARDisplayScale.allCases, id: \.self) { s in
                                Text(s.rawValue).tag(s)
                            }
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: displayScale) { _, newScale in
                            controller.update(frequency: selectedFreq, scale: newScale)
                        }

                        Button {
                            controller.placeAtCenter()
                        } label: {
                            Text(controller.isPlaced ? "Re-place" : "Place Here")
                                .font(.system(size: 12, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Color(red: 0.102, green: 0.098, blue: 0.090))
                                .foregroundStyle(Color(red: 0.965, green: 0.953, blue: 0.933))
                                .clipShape(Capsule())
                        }
                    }

                    // Mode Frequency Chips
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(config.axialModes, id: \.self) { hz in
                                let active = Int(selectedFreq.rounded()) == hz
                                Button {
                                    selectedFreq = Double(hz)
                                    tone.updateFrequency(selectedFreq)
                                    controller.update(frequency: selectedFreq, scale: displayScale)
                                } label: {
                                    Text("\(hz) Hz")
                                        .font(.system(size: 12, weight: .semibold, design: .monospaced))
                                        .padding(.horizontal, 11)
                                        .padding(.vertical, 6)
                                        .background(active ? Color(red: 0.612, green: 0.259, blue: 0.129) : Color.black.opacity(0.06))
                                        .foregroundStyle(active ? .white : Color(red: 0.102, green: 0.098, blue: 0.090))
                                        .clipShape(Capsule())
                                }
                            }
                        }
                    }

                    HStack(spacing: 10) {
                        Text("\(Int(selectedFreq.rounded())) Hz")
                            .font(.system(size: 12, weight: .semibold, design: .monospaced))
                            .frame(width: 52, alignment: .leading)
                            .foregroundStyle(Color(red: 0.102, green: 0.098, blue: 0.090))

                        Slider(value: $selectedFreq, in: 35...300, step: 1)
                            .tint(Color(red: 0.612, green: 0.259, blue: 0.129))
                            .onChange(of: selectedFreq) { _, newHz in
                                tone.updateFrequency(newHz)
                                controller.update(frequency: newHz, scale: displayScale)
                            }
                    }

                    HStack(spacing: 8) {
                        Button {
                            tone.onMicLevel = { lv in
                                controller.applyMicLevel(lv)
                            }
                            tone.toggleMic()
                        } label: {
                            Label(tone.isMicLive ? "Stop Mic" : "Mic Live", systemImage: tone.isMicLive ? "mic.fill" : "mic")
                                .font(.system(size: 12.5, weight: .semibold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .background(tone.isMicLive ? Color(red: 0.173, green: 0.400, blue: 0.310) : Color(red: 0.20, green: 0.20, blue: 0.19))
                                .foregroundStyle(.white)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }

                        Button {
                            tone.toggle(frequency: selectedFreq)
                        } label: {
                            Label(tone.isPlaying ? "Stop Tone" : "Play Tone", systemImage: tone.isPlaying ? "stop.fill" : "waveform")
                                .font(.system(size: 12.5, weight: .semibold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .background(tone.isPlaying ? Color(red: 0.651, green: 0.196, blue: 0.196) : Color(red: 0.612, green: 0.259, blue: 0.129))
                                .foregroundStyle(.white)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }

                        Button {
                            controller.saveWorldMap()
                        } label: {
                            Label(controller.hasSavedMap ? "Update Map" : "Save Map", systemImage: "bookmark")
                                .font(.system(size: 12.5, weight: .semibold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .background(Color(red: 0.102, green: 0.098, blue: 0.090))
                                .foregroundStyle(Color(red: 0.965, green: 0.953, blue: 0.933))
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }
                    }
                }
                .padding(14)
                .background(Color(red: 0.965, green: 0.953, blue: 0.933).opacity(0.95))
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .overlay(
                    RoundedRectangle(cornerRadius: 14)
                        .stroke(Color(red: 0.847, green: 0.820, blue: 0.773), lineWidth: 1)
                )
                .padding(.horizontal, 14)
                .padding(.bottom, 16)
            }
        }
        .onDisappear {
            tone.stop()
            tone.stopMic()
            controller.pauseSession()
        }
    }
}
