import ARKit
import CoreVideo
import Foundation
import Metal
import MetalKit
import simd
import SwiftUI
import UIKit

struct SoundCloudUniforms {
    var viewProjection: simd_float4x4
    var cloudOrigin: SIMD4<Float>     // xyz = center in world space, w = scale
    var cloudDims: SIMD4<Float>       // xyz = W, H, L (scaled), w = time
    var waveParams: SIMD4<Float>      // x = freqHz, y = micLevel (0..1), z = allModes (0/1), w = aspectRatio
    var viewportSize: SIMD4<Float>    // x = width, y = height, z = hasDepth (0/1), w = pointScale
    var cameraToWorldInv: simd_float4x4
    var imageTransform: simd_float3x3
    var _pad: SIMD4<Float> = .zero
}

struct CloudVertex {
    var normPos: SIMD4<Float> // xyz in [-0.5, 0.5], w = jitter seed [0, 1]
}

private let kMetalSoundCloudShader = """
#include <metal_stdlib>
using namespace metal;

struct SoundCloudUniforms {
    float4x4 viewProjection;
    float4 cloudOrigin;
    float4 cloudDims;
    float4 waveParams;
    float4 viewportSize;
    float4x4 cameraToWorldInv;
    float3x3 imageTransform;
    float4 _pad;
};

struct CloudVertex {
    float4 normPos;
};

struct CameraOut {
    float4 position [[position]];
    float2 uv;
};

vertex CameraOut cameraVertex(uint vid [[vertex_id]], constant SoundCloudUniforms& u [[buffer(0)]]) {
    const float2 positions[4] = {
        float2(-1.0, -1.0),
        float2( 1.0, -1.0),
        float2(-1.0,  1.0),
        float2( 1.0,  1.0)
    };
    const float2 texCoords[4] = {
        float2(0.0, 1.0),
        float2(1.0, 1.0),
        float2(0.0, 0.0),
        float2(1.0, 0.0)
    };
    CameraOut out;
    out.position = float4(positions[vid], 0.0, 1.0);
    float3 t = u.imageTransform * float3(texCoords[vid], 1.0);
    out.uv = t.xy;
    return out;
}

fragment float4 cameraFragment(
    CameraOut in [[stage_in]],
    texture2d<float, access::sample> yTex [[texture(0)]],
    texture2d<float, access::sample> cbcrTex [[texture(1)]]
) {
    constexpr sampler s(coord::normalized, address::clamp_to_edge, filter::linear);
    float y = yTex.sample(s, in.uv).r;
    float2 cbcr = cbcrTex.sample(s, in.uv).rg - float2(0.5, 0.5);
    float r = y + 1.402 * cbcr.y;
    float g = y - 0.344136 * cbcr.x - 0.714136 * cbcr.y;
    float b = y + 1.772 * cbcr.x;
    return float4(saturate(float3(r, g, b)), 1.0);
}

struct ParticleOut {
    float4 position [[position]];
    float pointSize [[point_size]];
    float4 color;
    float viewDepth;
    float2 screenUV;
};

static inline float3 freqColor(float hz) {
    if (hz < 120.0) {
        return float3(0.76, 0.31, 0.16);  // refined burnt terracotta (bass)
    } else if (hz < 220.0) {
        return float3(0.78, 0.57, 0.24);  // muted warm ochre (low-mid)
    }
    return float3(0.24, 0.53, 0.42);     // calm architectural sage (upper-mid)
}

vertex ParticleOut cloudVertex(
    uint vid [[vertex_id]],
    constant CloudVertex* verts [[buffer(0)]],
    constant SoundCloudUniforms& u [[buffer(1)]]
) {
    float3 np = verts[vid].normPos.xyz;
    float seed = verts[vid].normPos.w;
    float3 dims = u.cloudDims.xyz;
    float t = u.cloudDims.w;
    float freq = max(35.0, u.waveParams.x);
    float mic = clamp(u.waveParams.y, 0.0, 1.0);
    float allModes = u.waveParams.z;

    float3 local = np * dims;

    // Calm, physical 3D standing-wave evaluation (no jittery disco drift)
    float speed = 343.0;
    float k1 = M_PI_F * max(1.0, round(dims.z / max(0.35, (speed / freq) * 0.5))) / max(0.35, dims.z);
    float kW = M_PI_F * max(1.0, round(dims.x / max(0.35, (speed / freq) * 0.5))) / max(0.35, dims.x);
    float kH = M_PI_F * max(1.0, round(dims.y / max(0.35, (speed / freq) * 0.5))) / max(0.35, dims.y);

    // Subtle slow breathing pulse (easier to read spatial nodes & booms)
    float pulse = 0.86 + 0.14 * sin(t * 1.45);

    float3 col;
    float pressure;
    if (allModes > 0.5) {
        float pBass = abs(cos(k1 * 0.72 * (local.z + dims.z * 0.5)) * cos(kW * 0.65 * (local.x + dims.x * 0.5)));
        float pMid  = abs(cos(k1 * 1.30 * (local.z + dims.z * 0.5)) * cos(kH * 1.05 * (local.y + dims.y * 0.5)));
        float pHigh = abs(cos(k1 * 2.00 * (local.z + dims.z * 0.5)) * cos(kW * 1.55 * (local.x + dims.x * 0.5)));
        float layer = fmod(seed * 3.0, 3.0);
        if (layer < 1.0) {
            col = float3(0.76, 0.31, 0.16); // terracotta bass
            pressure = pBass;
        } else if (layer < 2.0) {
            col = float3(0.78, 0.57, 0.24); // muted ochre low-mid
            pressure = pMid;
        } else {
            col = float3(0.24, 0.53, 0.42); // calm sage upper-mid
            pressure = pHigh;
        }
    } else {
        float p = abs(cos(kW * (local.x + dims.x * 0.5)) * cos(k1 * (local.z + dims.z * 0.5)) * (0.65 + 0.35 * cos(kH * (local.y + dims.y * 0.5))));
        // Blend cleanly from warm stone at quiet areas to deep terracotta at booms
        col = mix(float3(0.90, 0.88, 0.84), freqColor(freq), smoothstep(0.22, 0.82, p));
        pressure = p;
    }

    // Soft spherical boundary fade
    float edgeDist = length(np * 2.0);
    float edgeFade = 1.0 - smoothstep(0.78, 1.08, edgeDist);

    float intensity = pow(max(0.0, pressure), 1.15) * pulse * edgeFade * (0.95 + mic * 0.90);

    float3 worldPos = u.cloudOrigin.xyz + local;
    float4 clipPos = u.viewProjection * float4(worldPos, 1.0);
    float4 camPos = u.cameraToWorldInv * float4(worldPos, 1.0);
    float dist = max(0.25, -camPos.z);

    // Crisp Retina-scaled architectural point size (clearly visible on 3x iPhone screens without giant disco blobs!)
    float pxScale = u.viewportSize.w * 0.55;
    float pSize = clamp((pxScale * (0.55 + intensity * 0.95 + mic * 0.30)) / dist, 4.0, 22.0);

    // Cull only near-zero quiet nulls so standing-wave bands & gaps stay clearly readable
    if (intensity < 0.14 || clipPos.w <= 0.05) {
        pSize = 0.0;
    }

    ParticleOut out;
    out.position = clipPos;
    out.pointSize = pSize;
    out.color = float4(col, saturate(0.25 + intensity * 0.72));
    out.viewDepth = dist;
    float2 ndc = clipPos.xy / max(0.0001, clipPos.w);
    out.screenUV = float2(ndc.x * 0.5 + 0.5, 1.0 - (ndc.y * 0.5 + 0.5));
    return out;
}

fragment float4 cloudFragment(
    ParticleOut in [[stage_in]],
    float2 pointCoord [[point_coord]],
    constant SoundCloudUniforms& u [[buffer(0)]],
    texture2d<float, access::sample> depthTex [[texture(0)]]
) {
    float2 d = pointCoord - float2(0.5, 0.5);
    float r2 = dot(d, d);
    if (r2 > 0.25) discard_fragment();

    // Clean, sharp-core architectural dot with smooth anti-aliased edge
    float core = 1.0 - smoothstep(0.11, 0.25, r2);
    float alpha = saturate(in.color.a * core);

    // Soft LiDAR depth fade (never hard-discards the entire cloud on misaligned frames)
    if (u.viewportSize.z > 0.5) {
        constexpr sampler ds(coord::normalized, address::clamp_to_edge, filter::linear);
        float3 dt = u.imageTransform * float3(in.screenUV, 1.0);
        if (dt.x >= 0.0 && dt.x <= 1.0 && dt.y >= 0.0 && dt.y <= 1.0) {
            float sceneD = depthTex.sample(ds, dt.xy).r;
            if (sceneD > 0.15) {
                float diff = sceneD - in.viewDepth;
                alpha *= mix(0.25, 1.0, smoothstep(-0.15, 0.20, diff));
            }
        }
    }

    return float4(in.color.rgb * alpha, alpha);
}
"""

final class MetalSoundCloudRenderer: NSObject, MTKViewDelegate, ARSessionDelegate {
    let session = ARSession()
    weak var mtkView: MTKView?
    let config: ARRoomConfig
    var onStatus: ((String) -> Void)?
    var onMapLocked: ((Bool) -> Void)?
    var onHasMapChanged: ((Bool) -> Void)?

    private var device: MTLDevice?
    private var commandQueue: MTLCommandQueue?
    private var textureCache: CVMetalTextureCache?
    private var cameraPipeline: MTLRenderPipelineState?
    private var cloudPipeline: MTLRenderPipelineState?
    private var vertexBuffer: MTLBuffer?
    private let particleCount = 24576 // 32 x 24 x 32 volumetric GPU point cloud!

    private var currentFrequency: Double = 110
    private var currentScale: ARDisplayScale = .walkInRoom
    private var showAllModes: Bool = false
    private var micLevel: Float = 0
    private var startTime = CACurrentMediaTime()
    private var cloudOrigin: SIMD3<Float>?
    private var savedMapLoaded = false
    private var isLockedToSavedMap = false

    init(config: ARRoomConfig) {
        self.config = config
        self.currentFrequency = Double(config.axialModes.first ?? 110)
        super.init()
        session.delegate = self
    }

    func attach(to view: MTKView) {
        guard let dev = MTLCreateSystemDefaultDevice() else {
            onStatus?("Metal unavailable on this device")
            return
        }
        self.device = dev
        self.commandQueue = dev.makeCommandQueue()
        self.mtkView = view
        view.device = dev
        view.delegate = self
        view.colorPixelFormat = .bgra8Unorm
        view.depthStencilPixelFormat = .invalid
        view.preferredFramesPerSecond = 60
        view.isPaused = false
        view.enableSetNeedsDisplay = false

        var cache: CVMetalTextureCache?
        CVMetalTextureCacheCreate(nil, nil, dev, nil, &cache)
        self.textureCache = cache

        buildPipelines(device: dev, pixelFormat: view.colorPixelFormat)
        buildParticleCloud(device: dev)
        startARSession()
    }

    private func buildPipelines(device: MTLDevice, pixelFormat: MTLPixelFormat) {
        guard let library = try? device.makeLibrary(source: kMetalSoundCloudShader, options: nil) else {
            onStatus?("Shader compile error")
            return
        }

        if let camV = library.makeFunction(name: "cameraVertex"),
           let camF = library.makeFunction(name: "cameraFragment") {
            let desc = MTLRenderPipelineDescriptor()
            desc.vertexFunction = camV
            desc.fragmentFunction = camF
            desc.colorAttachments[0].pixelFormat = pixelFormat
            self.cameraPipeline = try? device.makeRenderPipelineState(descriptor: desc)
        }

        if let pV = library.makeFunction(name: "cloudVertex"),
           let pF = library.makeFunction(name: "cloudFragment") {
            let desc = MTLRenderPipelineDescriptor()
            desc.vertexFunction = pV
            desc.fragmentFunction = pF
            let att = desc.colorAttachments[0]!
            att.pixelFormat = pixelFormat
            att.isBlendingEnabled = true
            att.rgbBlendOperation = .add
            att.alphaBlendOperation = .add
            att.sourceRGBBlendFactor = .one
            att.destinationRGBBlendFactor = .oneMinusSourceAlpha
            att.sourceAlphaBlendFactor = .one
            att.destinationAlphaBlendFactor = .oneMinusSourceAlpha
            self.cloudPipeline = try? device.makeRenderPipelineState(descriptor: desc)
        }
    }

    private func buildParticleCloud(device: MTLDevice) {
        let nx = 32, ny = 24, nz = 32
        var verts: [CloudVertex] = []
        verts.reserveCapacity(nx * ny * nz)

        var rng: UInt64 = 0x9e3779b97f4a7c15
        func nextRand() -> Float {
            rng = rng &* 6364136223846793005 &+ 1442695040888963407
            return Float((rng >> 33) & 0x7fffffff) / Float(0x7fffffff)
        }

        for iz in 0..<nz {
            for iy in 0..<ny {
                for ix in 0..<nx {
                    let fx = ((Float(ix) + nextRand() * 0.85) / Float(nx)) - 0.5
                    let fy = ((Float(iy) + nextRand() * 0.85) / Float(ny)) - 0.5
                    let fz = ((Float(iz) + nextRand() * 0.85) / Float(nz)) - 0.5
                    verts.append(CloudVertex(normPos: SIMD4<Float>(fx, fy, fz, nextRand())))
                }
            }
        }
        self.vertexBuffer = device.makeBuffer(
            bytes: verts,
            length: verts.count * MemoryLayout<CloudVertex>.stride,
            options: .storageModeShared
        )
    }

    func startARSession() {
        let arConfig = ARWorldTrackingConfiguration()
        arConfig.planeDetection = [.horizontal]
        if ARWorldTrackingConfiguration.supportsFrameSemantics(.smoothedSceneDepth) {
            arConfig.frameSemantics.insert(.smoothedSceneDepth)
        } else if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
            arConfig.frameSemantics.insert(.sceneDepth)
        }

        if config.hasSavedMap,
           let data = try? Data(contentsOf: config.mapURL),
           let worldMap = try? NSKeyedUnarchiver.unarchivedObject(ofClass: ARWorldMap.self, from: data) {
            arConfig.initialWorldMap = worldMap
            savedMapLoaded = true
            onStatus?("Saved map found — pan slowly to lock cloud")
        } else {
            let hasLiDAR = ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
            onStatus?(hasLiDAR ? "Metal LiDAR cloud live — walk right through" : "Metal sound cloud live — walk right through")
        }
        session.run(arConfig, options: [.resetTracking, .removeExistingAnchors])
    }

    func pause() {
        session.pause()
    }

    func update(frequency: Double, scale: ARDisplayScale, allModes: Bool) {
        currentFrequency = frequency
        currentScale = scale
        showAllModes = allModes
    }

    func setMicLevel(_ level: Float) {
        micLevel = max(0, min(1, level))
    }

    func placeAheadOfCamera() {
        guard let frame = session.currentFrame else { return }
        let t = frame.camera.transform
        let fwd = -SIMD3<Float>(t.columns.2.x, 0, t.columns.2.z)
        let len = simd_length(fwd)
        let dir = len > 0.001 ? fwd / len : SIMD3<Float>(0, 0, -1)
        let dist: Float = currentScale == .tabletop ? 0.85 : 1.35
        let yOff: Float = currentScale == .tabletop ? -0.20 : -0.10
        cloudOrigin = SIMD3<Float>(t.columns.3.x, t.columns.3.y + yOff, t.columns.3.z) + dir * dist
        onStatus?(currentScale == .tabletop ? "Tabletop cloud placed ahead" : "Sound cloud anchored — walk through it")
    }

    func saveWorldMap() {
        onStatus?("Saving room map…")
        session.getCurrentWorldMap { [weak self] worldMap, error in
            guard let self else { return }
            DispatchQueue.main.async {
                if let error {
                    self.onStatus?("Save failed: \(error.localizedDescription)")
                    return
                }
                guard let worldMap else {
                    self.onStatus?("Keep scanning briefly before saving")
                    return
                }
                do {
                    let data = try NSKeyedArchiver.archivedData(withRootObject: worldMap, requiringSecureCoding: true)
                    try data.write(to: self.config.mapURL, options: .atomic)
                    self.onHasMapChanged?(true)
                    self.onStatus?("Room map saved — revisit anytime")
                } catch {
                    self.onStatus?("Save failed: \(error.localizedDescription)")
                }
            }
        }
    }

    private func makeMetalTexture(from pixelBuffer: CVPixelBuffer, pixelFormat: MTLPixelFormat, planeIndex: Int) -> MTLTexture? {
        guard let cache = textureCache else { return nil }
        let w = CVPixelBufferGetWidthOfPlane(pixelBuffer, planeIndex)
        let h = CVPixelBufferGetHeightOfPlane(pixelBuffer, planeIndex)
        var cvTex: CVMetalTexture?
        let status = CVMetalTextureCacheCreateTextureFromImage(nil, cache, pixelBuffer, nil, pixelFormat, w, h, planeIndex, &cvTex)
        guard status == kCVReturnSuccess, let tex = cvTex else { return nil }
        return CVMetalTextureGetTexture(tex)
    }

    func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {}

    func draw(in view: MTKView) {
        guard let frame = session.currentFrame,
              let commandQueue = commandQueue,
              let drawable = view.currentDrawable,
              let passDesc = view.currentRenderPassDescriptor,
              let cmdBuf = commandQueue.makeCommandBuffer(),
              let encoder = cmdBuf.makeRenderCommandEncoder(descriptor: passDesc) else {
            return
        }

        // Auto-place sound cloud right at chest/eye level on first valid frame
        if cloudOrigin == nil {
            placeAheadOfCamera()
        }

        let viewport = view.bounds.size
        let orientation: UIInterfaceOrientation = view.window?.windowScene?.interfaceOrientation ?? .portrait
        let displayTransform = frame.displayTransform(for: orientation, viewportSize: viewport).inverted()
        let imgTransform = simd_float3x3(
            SIMD3<Float>(Float(displayTransform.a), Float(displayTransform.b), 0),
            SIMD3<Float>(Float(displayTransform.c), Float(displayTransform.d), 0),
            SIMD3<Float>(Float(displayTransform.tx), Float(displayTransform.ty), 1)
        )

        let viewMatrix = frame.camera.viewMatrix(for: orientation)
        let projMatrix = frame.camera.projectionMatrix(for: orientation, viewportSize: viewport, zNear: 0.05, zFar: 40.0)
        let viewProj = projMatrix * viewMatrix

        let baseL = Float(max(2.2, min(8.0, config.lengthM)))
        let baseW = Float(max(2.0, min(6.5, config.widthM)))
        let baseH = Float(max(1.8, min(3.2, config.heightM)))
        let scale: Float = currentScale == .tabletop ? (0.58 / max(baseL, baseW)) : 0.72
        let dims = SIMD3<Float>(baseW * scale, baseH * scale, baseL * scale)
        let origin = cloudOrigin ?? SIMD3<Float>(0, 0, -1.5)

        let depthBuffer = frame.smoothedSceneDepth?.depthMap ?? frame.sceneDepth?.depthMap
        let hasDepth: Float = depthBuffer != nil ? 1.0 : 0.0
        let elapsed = Float(CACurrentMediaTime() - startTime)
        let pointScale = Float(min(view.drawableSize.width, view.drawableSize.height)) * (currentScale == .tabletop ? 0.024 : 0.052)

        var uniforms = SoundCloudUniforms(
            viewProjection: viewProj,
            cloudOrigin: SIMD4<Float>(origin.x, origin.y, origin.z, scale),
            cloudDims: SIMD4<Float>(dims.x, dims.y, dims.z, elapsed),
            waveParams: SIMD4<Float>(Float(currentFrequency), micLevel, showAllModes ? 1.0 : 0.0, Float(viewport.width / max(1, viewport.height))),
            viewportSize: SIMD4<Float>(Float(view.drawableSize.width), Float(view.drawableSize.height), hasDepth, pointScale),
            cameraToWorldInv: viewMatrix,
            imageTransform: imgTransform
        )

        // 1. Draw live AR camera feed
        if let camPipe = cameraPipeline,
           let yTex = makeMetalTexture(from: frame.capturedImage, pixelFormat: .r8Unorm, planeIndex: 0),
           let cbcrTex = makeMetalTexture(from: frame.capturedImage, pixelFormat: .rg8Unorm, planeIndex: 1) {
            encoder.setRenderPipelineState(camPipe)
            encoder.setVertexBytes(&uniforms, length: MemoryLayout<SoundCloudUniforms>.stride, index: 0)
            encoder.setFragmentTexture(yTex, index: 0)
            encoder.setFragmentTexture(cbcrTex, index: 1)
            encoder.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4)
        }

        // 2. Draw 24,576-particle volumetric Metal standing-wave cloud (with LiDAR depth occlusion!)
        if let pPipe = cloudPipeline, let vBuf = vertexBuffer {
            encoder.setRenderPipelineState(pPipe)
            encoder.setVertexBuffer(vBuf, offset: 0, index: 0)
            encoder.setVertexBytes(&uniforms, length: MemoryLayout<SoundCloudUniforms>.stride, index: 1)
            encoder.setFragmentBytes(&uniforms, length: MemoryLayout<SoundCloudUniforms>.stride, index: 0)
            if let db = depthBuffer, let dTex = makeMetalTexture(from: db, pixelFormat: .r32Float, planeIndex: 0) {
                encoder.setFragmentTexture(dTex, index: 0)
            }
            encoder.drawPrimitives(type: .point, vertexStart: 0, vertexCount: particleCount)
        }

        encoder.endEncoding()
        cmdBuf.present(drawable)
        cmdBuf.commit()
    }

    func session(_ session: ARSession, cameraDidChangeTrackingState camera: ARCamera) {
        DispatchQueue.main.async {
            if case .normal = camera.trackingState, self.savedMapLoaded, !self.isLockedToSavedMap {
                self.isLockedToSavedMap = true
                self.onMapLocked?(true)
                self.onStatus?("Locked to saved room map")
            }
        }
    }
}

struct MetalSoundCloudView: UIViewRepresentable {
    let renderer: MetalSoundCloudRenderer

    func makeUIView(context: Context) -> MTKView {
        let view = MTKView(frame: .zero)
        view.backgroundColor = .black
        renderer.attach(to: view)
        return view
    }

    func updateUIView(_ uiView: MTKView, context: Context) {}
}
