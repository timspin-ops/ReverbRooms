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
    private var cloudSystems: [SCNParticleSystem] = []
    private var currentFrequency: Double = 110
    private var currentScale: ARDisplayScale = .walkInRoom
    private var showAllModes = false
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

        // Auto-place a visible wavefront field directly in front of the camera so the user never sees an empty screen
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { [weak self] in
            guard let self, !self.isPlaced, let arView = self.arView else { return }
            self.placeInFrontOfCamera(in: arView)
        }
    }

    func pauseSession() {
        arView?.session.pause()
    }

    func update(frequency: Double, scale: ARDisplayScale, allModes: Bool = false) {
        currentFrequency = frequency
        showAllModes = allModes
        let scaleChanged = scale != currentScale
        currentScale = scale
        if scaleChanged, let root = fieldRoot {
            rebuildWaveGeometry(inside: root)
        } else {
            updateWaveAnimationParams()
        }
    }

    func applyMicLevel(_ level: Float) {
        let lv = max(0.0, min(1.0, level))
        let basePuff: CGFloat = currentScale == .tabletop ? 0.14 : 0.72
        for (idx, ps) in cloudSystems.enumerated() {
            let boost = CGFloat(lv) * (idx == 0 ? 0.48 : 0.30)
            ps.particleSize = basePuff + boost
            ps.birthRate = CGFloat(currentScale == .tabletop ? 18 : 26) + CGFloat(lv) * 32.0
        }
        for node in waveNodes {
            node.opacity = min(1.0, 0.55 + CGFloat(lv) * 0.45)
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

    private func placeInFrontOfCamera(in view: ARSCNView) {
        if let pov = view.pointOfView {
            // Place at natural chest/eye level directly ahead (not near the floor!) so you walk right through the cloud
            let t = pov.simdTransform
            let forward = -SIMD3<Float>(t.columns.2.x, 0, t.columns.2.z)
            let len = simd_length(forward)
            let dir = len > 0.001 ? forward / len : SIMD3<Float>(0, 0, -1)
            let pos = SIMD3<Float>(t.columns.3.x, t.columns.3.y - 0.12, t.columns.3.z) + dir * 1.35
            var placed = matrix_identity_float4x4
            placed.columns.3 = SIMD4<Float>(pos.x, pos.y, pos.z, 1)
            fieldRoot?.removeFromParentNode()
            let root = SCNNode()
            root.simdTransform = placed
            view.scene.rootNode.addChildNode(root)
            self.fieldRoot = root
            self.isPlaced = true
            rebuildWaveGeometry(inside: root)
            statusText = "Sound cloud floating ahead — walk right through it"
        }
    }

    private func placeStandingWaves(at screenPoint: CGPoint, in view: ARSCNView) {
        let query = view.raycastQuery(from: screenPoint, allowing: .estimatedPlane, alignment: .horizontal)
        guard let q = query, let result = view.session.raycast(q).first else {
            // Fallback: place in front of camera instead of failing with nothing shown!
            placeInFrontOfCamera(in: view)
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

    private func colorForFrequency(_ hz: Double) -> UIColor {
        if hz < 120 {
            return UIColor(red: 0.722, green: 0.290, blue: 0.165, alpha: 0.36) // deep terracotta sub/bass
        } else if hz < 220 {
            return UIColor(red: 0.851, green: 0.584, blue: 0.247, alpha: 0.32) // warm amber low-mid
        } else {
            return UIColor(red: 0.231, green: 0.541, blue: 0.447, alpha: 0.28) // calm sage/teal upper-mid
        }
    }

    private func makeWavefrontShell(width W: Float, length L: Float, heightY: Float, freqHz: Double, color: UIColor) -> SCNNode {
        let segX = 24
        let segZ = 24
        let wavelength = Float(343.0 / max(35.0, freqHz))
        let kW = Float.pi * max(1.0, (W / max(0.35, wavelength * 0.5)).rounded()) / max(0.4, W)
        let kL = Float.pi * max(1.0, (L / max(0.35, wavelength * 0.5)).rounded()) / max(0.4, L)
        let amp: Float = currentScale == .tabletop ? 0.045 : 0.24

        var vertices: [SCNVector3] = []
        vertices.reserveCapacity((segX + 1) * (segZ + 1))
        for iz in 0...segZ {
            let fz = Float(iz) / Float(segZ)
            let z = (fz - 0.5) * L
            for ix in 0...segX {
                let fx = Float(ix) / Float(segX)
                let x = (fx - 0.5) * W
                // Smooth organic wavefront blob deformation across the room footprint
                let env = sin(fx * Float.pi) * sin(fz * Float.pi)
                let wave = cos(kW * (x + W * 0.5)) * cos(kL * (z + L * 0.5))
                let y = heightY + wave * amp * (0.35 + 0.65 * env)
                vertices.append(SCNVector3(x, y, z))
            }
        }

        var indices: [Int32] = []
        indices.reserveCapacity(segX * segZ * 6)
        let stride = segX + 1
        for iz in 0..<segZ {
            for ix in 0..<segX {
                let i0 = Int32(iz * stride + ix)
                let i1 = i0 + 1
                let i2 = i0 + Int32(stride)
                let i3 = i2 + 1
                indices.append(contentsOf: [i0, i2, i1, i1, i2, i3])
            }
        }

        let src = SCNGeometrySource(vertices: vertices)
        let elem = SCNGeometryElement(indices: indices, primitiveType: .triangles)
        let geom = SCNGeometry(sources: [src], elements: [elem])
        let mat = SCNMaterial()
        mat.lightingModel = .constant
        mat.isDoubleSided = true
        mat.transparencyMode = .aOne
        mat.diffuse.contents = color.withAlphaComponent(0.50)
        mat.emission.contents = color.withAlphaComponent(0.35)
        mat.writesToDepthBuffer = false
        geom.materials = [mat]

        // Pair with a crisp high-contrast wireframe contour overlay so 3D hills & valleys pop in ANY room lighting
        let wireGeom = SCNGeometry(sources: [src], elements: [elem])
        let wireMat = SCNMaterial()
        wireMat.lightingModel = .constant
        wireMat.isDoubleSided = true
        wireMat.fillMode = .lines
        wireMat.diffuse.contents = color.withAlphaComponent(0.95)
        wireMat.emission.contents = color.withAlphaComponent(0.55)
        wireMat.writesToDepthBuffer = false
        wireGeom.materials = [wireMat]

        let group = SCNNode()
        group.addChildNode(SCNNode(geometry: geom))
        group.addChildNode(SCNNode(geometry: wireGeom))
        return group
    }

    private static func makeSoftCloudSprite() -> UIImage {
        let size = CGSize(width: 128, height: 128)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let center = CGPoint(x: size.width * 0.5, y: size.height * 0.5)
            let colors = [
                UIColor(white: 1.0, alpha: 0.92).cgColor,
                UIColor(white: 1.0, alpha: 0.42).cgColor,
                UIColor(white: 1.0, alpha: 0.10).cgColor,
                UIColor(white: 1.0, alpha: 0.0).cgColor
            ] as CFArray
            let locations: [CGFloat] = [0.0, 0.35, 0.72, 1.0]
            guard let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: locations) else { return }
            cg.drawRadialGradient(grad, startCenter: center, startRadius: 0, endCenter: center, endRadius: size.width * 0.5, options: [])
        }
    }

    private func makeCloudEmitter(width W: Float, height H: Float, length L: Float, color: UIColor, freqHz: Double, sprite: UIImage) -> (SCNNode, SCNParticleSystem) {
        let ps = SCNParticleSystem()
        ps.particleImage = sprite
        ps.particleColor = color.withAlphaComponent(0.32)
        ps.blendMode = .additive
        ps.birthRate = CGFloat(currentScale == .tabletop ? 18 : 26)
        ps.particleLifeSpan = 4.6
        ps.particleLifeSpanVariation = 1.6
        ps.particleSize = currentScale == .tabletop ? 0.16 : 0.78
        ps.particleSizeVariation = currentScale == .tabletop ? 0.06 : 0.28
        ps.particleVelocity = currentScale == .tabletop ? 0.015 : 0.08
        ps.particleVelocityVariation = currentScale == .tabletop ? 0.01 : 0.06
        ps.spreadingAngle = 180
        ps.emissionDuration = 1000
        ps.warmupDuration = 3.2 // Cloud is ALREADY full & lush the instant AR opens!
        ps.isLightingEnabled = false
        ps.isAffectedByGravity = false
        ps.isAffectedByPhysicsFields = false

        // Smooth fade-in and fade-out over each cloud puff's lifetime
        let alphaAnim = CAKeyframeAnimation()
        alphaAnim.values = [0.0, 0.48, 0.40, 0.0]
        alphaAnim.keyTimes = [0.0, 0.22, 0.72, 1.0]
        let prop = SCNParticlePropertyController(animation: alphaAnim)
        ps.propertyControllers = [.opacity: prop]

        // Emit evenly through a soft 3D volumetric box matching the room's acoustic envelope
        ps.emitterShape = SCNBox(width: CGFloat(W), height: CGFloat(H), length: CGFloat(L), chamferRadius: CGFloat(min(W, L) * 0.28))
        ps.birthLocation = .volume

        let node = SCNNode()
        node.position = SCNVector3(0, 0, 0)
        node.addParticleSystem(ps)

        // Gentle breathing drift synced softly to frequency
        let dur = max(0.8, min(2.4, 90.0 / max(35.0, freqHz)))
        let sway = SCNAction.moveBy(x: 0, y: CGFloat(currentScale == .tabletop ? 0.012 : 0.08), z: 0, duration: dur)
        sway.timingMode = .easeInEaseOut
        node.runAction(SCNAction.repeatForever(SCNAction.sequence([sway, sway.reversed()])))
        return (node, ps)
    }

    private func rebuildWaveGeometry(inside root: SCNNode) {
        root.childNodes.forEach { $0.removeFromParentNode() }
        waveNodes.removeAll()
        cloudSystems.removeAll()

        let baseL = Float(max(2.2, min(8.0, config.lengthM)))
        let baseW = Float(max(2.0, min(6.5, config.widthM)))
        let baseH = Float(max(1.8, min(3.2, config.heightM)))
        let scaleFactor: Float = currentScale == .tabletop ? (0.58 / max(baseL, baseW)) : 0.65

        let L = baseL * scaleFactor
        let W = baseW * scaleFactor
        let H = baseH * scaleFactor

        let sprite = Self.makeSoftCloudSprite()
        let freqsToRender: [Double] = showAllModes
            ? config.axialModes.prefix(3).map { Double($0) }
            : [currentFrequency]

        for (idx, hz) in freqsToRender.enumerated() {
            let color = colorForFrequency(hz)
            let offsetZ = showAllModes ? (Float(idx) - 1.0) * (L * 0.18) : 0.0
            let (cloudNode, ps) = makeCloudEmitter(width: W, height: H, length: L, color: color, freqHz: hz, sprite: sprite)
            cloudNode.position = SCNVector3(0, 0, offsetZ)
            root.addChildNode(cloudNode)
            waveNodes.append(cloudNode)
            cloudSystems.append(ps)
        }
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

@MainActor
final class MetalCloudState: ObservableObject {
    @Published var statusText = "Initializing Metal sound cloud…"
    @Published var hasSavedMap = false
    @Published var isLockedToSavedMap = false
    let renderer: MetalSoundCloudRenderer

    init(config: ARRoomConfig) {
        self.hasSavedMap = config.hasSavedMap
        let r = MetalSoundCloudRenderer(config: config)
        self.renderer = r
        r.onStatus = { [weak self] msg in
            DispatchQueue.main.async { self?.statusText = msg }
        }
        r.onHasMapChanged = { [weak self] has in
            DispatchQueue.main.async { self?.hasSavedMap = has }
        }
        r.onMapLocked = { [weak self] locked in
            DispatchQueue.main.async { self?.isLockedToSavedMap = locked }
        }
    }
}

struct ARStandingWaveScreen: View {
    let config: ARRoomConfig
    @Environment(\.dismiss) private var dismiss
    @StateObject private var cloud: MetalCloudState
    @StateObject private var tone = ARTonePlayer()
    @State private var selectedFreq: Double
    @State private var displayScale: ARDisplayScale = .walkInRoom
    @State private var showAllModes = true

    init(config: ARRoomConfig) {
        self.config = config
        _cloud = StateObject(wrappedValue: MetalCloudState(config: config))
        let initial = Double(config.axialModes.first ?? 110)
        _selectedFreq = State(initialValue: initial)
    }

    var body: some View {
        ZStack {
            MetalSoundCloudView(renderer: cloud.renderer)
                .ignoresSafeArea()

            VStack(spacing: 12) {
                // Top Editorial Bar
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(config.name)
                            .font(.custom("Georgia", size: 19))
                            .foregroundStyle(Color(red: 0.965, green: 0.953, blue: 0.933))
                            .lineLimit(1)
                        Text(cloud.statusText)
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color(red: 0.86, green: 0.83, blue: 0.78))
                            .lineLimit(1)
                    }
                    Spacer()
                    Button {
                        tone.stop()
                        tone.stopMic()
                        cloud.renderer.pause()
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
                            cloud.renderer.update(frequency: selectedFreq, scale: newScale, allModes: showAllModes)
                        }

                        Button {
                            cloud.renderer.placeAheadOfCamera()
                        } label: {
                            Text("Re-center")
                                .font(.system(size: 12, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Color(red: 0.102, green: 0.098, blue: 0.090))
                                .foregroundStyle(Color(red: 0.965, green: 0.953, blue: 0.933))
                                .clipShape(Capsule())
                        }
                    }

                    // Mode Frequency Chips (starts in lush All Modes!)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            Button {
                                showAllModes.toggle()
                                cloud.renderer.update(frequency: selectedFreq, scale: displayScale, allModes: showAllModes)
                            } label: {
                                Text("All Modes")
                                    .font(.system(size: 12, weight: .semibold))
                                    .padding(.horizontal, 11)
                                    .padding(.vertical, 6)
                                    .background(showAllModes ? Color(red: 0.173, green: 0.400, blue: 0.310) : Color.black.opacity(0.08))
                                    .foregroundStyle(showAllModes ? .white : Color(red: 0.102, green: 0.098, blue: 0.090))
                                    .clipShape(Capsule())
                            }

                            ForEach(config.axialModes, id: \.self) { hz in
                                let active = !showAllModes && Int(selectedFreq.rounded()) == hz
                                Button {
                                    showAllModes = false
                                    selectedFreq = Double(hz)
                                    tone.updateFrequency(selectedFreq)
                                    cloud.renderer.update(frequency: selectedFreq, scale: displayScale, allModes: false)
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

                    // Compact frequency-color legend
                    HStack(spacing: 10) {
                        Label("Bass <120Hz", systemImage: "circle.fill")
                            .foregroundStyle(Color(red: 0.86, green: 0.36, blue: 0.19))
                        Label("Low-Mid", systemImage: "circle.fill")
                            .foregroundStyle(Color(red: 0.93, green: 0.64, blue: 0.25))
                        Label("Upper-Mid", systemImage: "circle.fill")
                            .foregroundStyle(Color(red: 0.28, green: 0.70, blue: 0.56))
                        Spacer()
                    }
                    .font(.system(size: 9.5, weight: .medium))

                    HStack(spacing: 10) {
                        Text("\(Int(selectedFreq.rounded())) Hz")
                            .font(.system(size: 12, weight: .semibold, design: .monospaced))
                            .frame(width: 52, alignment: .leading)
                            .foregroundStyle(Color(red: 0.102, green: 0.098, blue: 0.090))

                        Slider(value: $selectedFreq, in: 35...300, step: 1)
                            .tint(Color(red: 0.612, green: 0.259, blue: 0.129))
                            .onChange(of: selectedFreq) { _, newHz in
                                showAllModes = false
                                tone.updateFrequency(newHz)
                                cloud.renderer.update(frequency: newHz, scale: displayScale, allModes: false)
                            }
                    }

                    HStack(spacing: 8) {
                        Button {
                            tone.onMicLevel = { lv in
                                cloud.renderer.setMicLevel(lv)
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
                            cloud.renderer.saveWorldMap()
                        } label: {
                            Label(cloud.hasSavedMap ? "Update Map" : "Save Map", systemImage: "bookmark")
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
        .onAppear {
            cloud.renderer.update(frequency: selectedFreq, scale: displayScale, allModes: showAllModes)
        }
        .onDisappear {
            tone.stop()
            tone.stopMic()
            cloud.renderer.pause()
        }
    }
}
