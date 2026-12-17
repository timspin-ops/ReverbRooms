// Shaded WebGL 3D Spectrogram Terrain + Liquid Wave Interference Engine (GLSL ES 1.00)
import { AcousticDSP } from './dsp.js';

const SPECTRO_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec3 aMeta; // x: timeFrac, y: freqFrac, z: amp (0..1)

uniform mat4 uMVP;
uniform float uAudioRms;
uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec3 vMeta;

void main() {
  // Gentle live audio breathing on peaks
  float boost = 1.0 + uAudioRms * 0.28 * aMeta.z;
  vec3 pos = vec3(aPos.x, aPos.y * boost, aPos.z);
  vWorldPos = pos;
  vNorm = normalize(aNorm);
  vMeta = aMeta;
  gl_Position = uMVP * vec4(pos, 1.0);
}
`;

const SPECTRO_FS = `
precision highp float;
uniform vec3 uEye;
uniform float uTime;
uniform float uScanFrac;  // -1 when idle, 0..1 sweeping across time axis
uniform float uAlpha;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec3 vMeta;

vec3 thermalRamp(float v) {
  vec3 c0 = vec3(0.07, 0.09, 0.13); // Deep slate floor
  vec3 c1 = vec3(0.12, 0.52, 0.62); // High-contrast teal
  vec3 c2 = vec3(0.95, 0.65, 0.16); // Warm amber
  vec3 c3 = vec3(0.96, 0.34, 0.24); // Signal coral
  vec3 c4 = vec3(1.00, 0.80, 0.38); // Bright gold
  vec3 c5 = vec3(1.00, 0.96, 0.86); // Clean ivory peak
  if (v < 0.20) return mix(c0, c1, v / 0.20);
  if (v < 0.42) return mix(c1, c2, (v - 0.20) / 0.22);
  if (v < 0.65) return mix(c2, c3, (v - 0.42) / 0.23);
  if (v < 0.84) return mix(c3, c4, (v - 0.65) / 0.19);
  return mix(c4, c5, (v - 0.84) / 0.16);
}

void main() {
  float amp = clamp(vMeta.z, 0.0, 1.0);
  vec3 baseCol = thermalRamp(amp);

  // Smooth Phong + Fresnel holographic rim lighting
  vec3 N = normalize(vNorm);
  vec3 L = normalize(vec3(0.55, 0.95, 0.65));
  vec3 V = normalize(uEye - vWorldPos);
  vec3 H = normalize(L + V);
  float diff = max(dot(N, L), 0.18);
  float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.45;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.35;

  // Crisp dB topographic contour lines
  float contour = abs(fract(amp * 12.0) - 0.5);
  float contourGlow = 1.0 - smoothstep(0.0, 0.09, contour);

  // Subtle time-frequency floor grid
  float gx = abs(fract(vMeta.x * 10.0) - 0.5);
  float gz = abs(fract(vMeta.y * 8.0) - 0.5);
  float grid = (1.0 - smoothstep(0.0, 0.05, min(gx, gz))) * 0.18;

  // Active convolution scan wave sweeping from 0ms -> reverb tail
  float scanGlow = 0.0;
  if (uScanFrac >= 0.0 && uScanFrac <= 1.2) {
    float dist = (vMeta.x - uScanFrac) / 0.065;
    scanGlow = exp(-dist * dist) * (0.4 + amp * 1.1);
  }

  vec3 col = baseCol * (0.42 + diff * 0.85) + vec3(spec) + vec3(0.85, 0.57, 0.23) * fresnel;
  col += baseCol * contourGlow * 0.38;
  col += vec3(0.75, 0.52, 0.26) * grid;
  col += vec3(0.98, 0.86, 0.56) * scanGlow;

  float edgeFade = smoothstep(0.0, 0.04, amp) * 0.55 + 0.45;
  gl_FragColor = vec4(col, uAlpha * edgeFade);
}
`;

const LINE_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec4 aCol;
uniform mat4 uMVP;
varying vec4 vCol;
void main() {
  vCol = aCol;
  gl_Position = uMVP * vec4(aPos, 1.0);
}
`;

const LINE_FS = `
precision highp float;
varying vec4 vCol;
void main() {
  gl_FragColor = vCol;
}
`;

const WAVE_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec2 aWaveMeta; // x: totalH, y: shock

uniform mat4 uMVP;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec2 vXZ;
varying float vHeight;
varying float vShock;

void main() {
  vWorldPos = aPos;
  vNorm = normalize(aNorm);
  vXZ = aPos.xz;
  vHeight = aWaveMeta.x;
  vShock = aWaveMeta.y;
  gl_Position = uMVP * vec4(aPos, 1.0);
}
`;

const WAVE_FS = `
precision highp float;
uniform vec3 uEye;
uniform vec2 uHalfSize;
uniform vec2 uSource;
uniform vec2 uListener;
uniform float uAlpha;
uniform float uTime;
uniform float uIsOutdoor;
uniform float uModeExcite;
uniform float uShowResonance;
uniform float uShowStanding;
uniform float uStandingStrength;
uniform float uResStrength;
uniform vec2 uStandingMode;
uniform vec4 uResSpot0;
uniform vec4 uResSpot1;
uniform vec4 uResSpot2;
uniform vec4 uResSpot3;
uniform vec4 uStandSpot0;
uniform vec4 uStandSpot1;
uniform vec4 uStandSpot2;
uniform vec4 uStandSpot3;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec2 vXZ;
varying float vHeight;
varying float vShock;

float evalStandFS(vec2 np) {
  float num = 0.0;
  float den = 0.0;
  if (uStandSpot0.w > 0.5) { float d = length(np - uStandSpot0.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot0.z * w; den += w; }
  if (uStandSpot1.w > 0.5) { float d = length(np - uStandSpot1.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot1.z * w; den += w; }
  if (uStandSpot2.w > 0.5) { float d = length(np - uStandSpot2.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot2.z * w; den += w; }
  if (uStandSpot3.w > 0.5) { float d = length(np - uStandSpot3.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot3.z * w; den += w; }
  return den > 0.001 ? num / den : 0.0;
}

void main() {
  vec3 N = normalize(vNorm);
  vec3 L = normalize(vec3(0.4, 1.0, 0.5));
  vec3 V = normalize(uEye - vWorldPos);
  vec3 H = normalize(L + V);

  float diff = max(dot(N, L), 0.15);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.65;

  // Color constructive wavefront crests in electric cyan, troughs in cool violet
  float normH = clamp(vHeight * 11.5, -1.0, 1.0);
  vec3 cNeg = vec3(0.58, 0.40, 0.98);
  vec3 cZero = vec3(0.06, 0.09, 0.16);
  vec3 cPos = vec3(0.22, 0.78, 1.00);
  vec3 cShock = vec3(0.84, 0.96, 1.00);

  vec3 col = normH >= 0.0 ? mix(cZero, cPos, normH) : mix(cZero, cNeg, -normH);
  col = mix(col, cShock, clamp(vShock * 0.90, 0.0, 1.0));
  col = col * (0.48 + diff * 0.82) + vec3(spec);

  vec2 np = clamp((vXZ + uHalfSize) / (2.0 * uHalfSize), 0.0, 1.0);
  float gx = abs(fract(np.x * 4.0) - 0.5);
  float gz = abs(fract(np.y * 4.0) - 0.5);
  float gridLine = 1.0 - smoothstep(0.0, 0.045, min(gx, gz));
  col = mix(col, vec3(0.24, 0.30, 0.40), gridLine * 0.22);

  if (uShowStanding > 0.5) {
    float pStand = evalStandFS(np);
    float nodal = abs(cos(uStandingMode.x * 3.14159 * np.x) * cos(uStandingMode.y * 3.14159 * np.y));
    float standField = clamp(pStand * 0.55 + nodal * (0.45 + 0.55 * uModeExcite), 0.0, 1.0);
    float pulse = uModeExcite > 0.05 ? (0.78 + 0.22 * sin(uTime * 6.0)) : 1.0;
    vec3 stCol = mix(vec3(0.07, 0.09, 0.12), vec3(1.00, 0.76, 0.18) * pulse, smoothstep(0.10, 0.88, standField));
    float stAlpha = clamp(0.28 + clamp(uStandingStrength, 0.0, 1.0) * 0.52 + uModeExcite * 0.24, 0.20, 0.90);
    col = mix(col, stCol, stAlpha);
    float ring = 0.0;
    if (uStandSpot0.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot0.xy) - 0.045));
    if (uStandSpot1.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot1.xy) - 0.045));
    if (uStandSpot2.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot2.xy) - 0.045));
    if (uStandSpot3.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot3.xy) - 0.045));
    col = mix(col, vec3(1.00, 0.94, 0.78), clamp(ring, 0.0, 0.92));
  }
  if (uShowResonance > 0.5) {
    vec2 wallDist = min(np, 1.0 - np);
    float wallGlow = exp(-min(wallDist.x, wallDist.y) * 9.0);
    float cornerGlow = exp(-(wallDist.x * wallDist.x + wallDist.y * wallDist.y) * 26.0);
    float boundaryHot = clamp(cornerGlow * 1.05 + wallGlow * 0.42, 0.0, 1.0) * clamp(uResStrength, 0.0, 1.0);
    float spotHot = 0.0;
    if (uResSpot0.w > 0.5) { float d0 = length(np - uResSpot0.xy); spotHot += exp(-d0 * d0 * 24.0) * uResSpot0.z; }
    if (uResSpot1.w > 0.5) { float d1 = length(np - uResSpot1.xy); spotHot += exp(-d1 * d1 * 24.0) * uResSpot1.z; }
    if (uResSpot2.w > 0.5) { float d2 = length(np - uResSpot2.xy); spotHot += exp(-d2 * d2 * 24.0) * uResSpot2.z; }
    if (uResSpot3.w > 0.5) { float d3 = length(np - uResSpot3.xy); spotHot += exp(-d3 * d3 * 24.0) * uResSpot3.z; }
    float resHot = clamp((boundaryHot * 0.75 + spotHot * 0.95) * (0.58 + uModeExcite * 1.15), 0.0, 1.0);
    col = mix(col, vec3(0.96, 0.32, 0.28), resHot * 0.84);
  }

  // Subtle contour rings
  float iso = abs(fract(vHeight * 24.0) - 0.5);
  col += vec3(0.95, 0.72, 0.28) * (1.0 - smoothstep(0.0, 0.09, iso)) * 0.20;

  // Source (Gold) & Listener (Emerald) markers directly on the surface
  float dSrc = length(vXZ - uSource);
  float srcRing = 1.0 - smoothstep(0.01, 0.045, abs(dSrc - 0.13));
  float srcCore = 1.0 - smoothstep(0.0, 0.065, dSrc);
  col = mix(col, vec3(1.0, 0.78, 0.25), clamp(srcRing + srcCore * 0.85, 0.0, 1.0));

  float dLst = length(vXZ - uListener);
  float lstRing = 1.0 - smoothstep(0.01, 0.045, abs(dLst - 0.15));
  float lstCore = 1.0 - smoothstep(0.0, 0.07, dLst);
  col = mix(col, vec3(0.20, 0.85, 0.52), clamp(lstRing + lstCore * 0.88, 0.0, 1.0));

  // Crisp perimeter border fade
  vec2 edge = abs(vXZ) / uHalfSize;
  float border = smoothstep(0.96, 1.0, max(edge.x, edge.y));
  col += vec3(0.85, 0.60, 0.25) * border * (uIsOutdoor > 0.5 ? 0.08 : 0.32);

  gl_FragColor = vec4(col, uAlpha);
}
`;

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[0 * 4 + r] * b[c * 4] + a[1 * 4 + r] * b[c * 4 + 1] + a[2 * 4 + r] * b[c * 4 + 2] + a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export class HoloAcousticEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true })
      || canvas.getContext('experimental-webgl', { alpha: true, antialias: true });

    this.yaw = 0.68;
    this.pitch = 0.56;
    this.distance = 4.55;
    this.targetYaw = 0.68;
    this.targetPitch = 0.56;
    this.targetDistance = 4.55;
    this.autoOrbit = true;
    this.viewMode = 'wave'; // 'wave' (3D Spatial Room X*Y*Z) | 'spectrogram' (3D STFT Time*Freq*dB)
    this.spectroSource = 'live'; // 'live' (scrolling FFT) | 'ir' (static room model)

    this.T = 72;
    this.F = 64;
    this.W = 32;
    this.paused = false;
    this.frameIntervalMs = 32;
    this.lastFrameMs = 0;
    this.irGrid = new Float32Array(this.T * this.F);
    this.liveGrid = new Float32Array(this.T * this.F);
    this.blendGrid = new Float32Array(this.T * this.F);
    this.specPosArr = new Float32Array(this.T * this.F * 3);
    this.specNormArr = new Float32Array(this.T * this.F * 3);
    this.specMetaArr = new Float32Array(this.T * this.F * 3);
    this.wavePosArr = new Float32Array(this.W * this.W * 3);
    this.waveNormArr = new Float32Array(this.W * this.W * 3);
    this.waveMetaArr = new Float32Array(this.W * this.W * 2);
    this.waveHGrid = new Float32Array(this.W * this.W);
    this.waveSGrid = new Float32Array(this.W * this.W);
    this.specDirty = false;
    this.lastPushMs = 0;

    this.roomHalf = [1.65, 1.55];
    this.halfH = 0.68;
    this.isOutdoor = false;
    this.geometry = 'room';
    this.audioHist = new Float32Array(64 * 4);
    this.modeExcite = 0.0;
    this.toneActive = false;
    this.toneFreqHz = 110;
    this.hasSessionIR = false;
    this.propScale = 2.8;
    this.sourceXZ = [-1.15, 0.0];
    this.listenerXZ = [0.25, 0.0];
    this.seatAXZ = [-1.15, 0.0];
    this.seatBXZ = [0.95, 0.75];
    this.activeSeat = 'A';
    this.elevationBoost = 0.35;
    this.sourceYNorm = 0.38;
    this.rt60 = 0.6;
    this.wallReflect = 0.55;
    this.damping = 0.18;
    this.modeParams = [1.0, 2.0, 0.5];
    this.irEnv = new Float32Array(16).fill(0.5);
    this.liveEnv = new Float32Array(16);
    this.waveEnergy = 0.0;
    this.lastRenderTime = 0;
    this.audio = [0, 0, 0, 0];
    this.pulseStart = -10;
    this.pulseAmp = 0;
    this.showResonance = false;
    this.showStanding = false;
    this.standingMode = [1, 1];
    this.standingStrength = 0.35;
    this.resStrength = 0.35;
    this.resSpots = [
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0]
    ];
    this.standSpots = [
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0],
      [0.5, 0.5, 0, 0]
    ];

    if (!this.gl) return;
    this.initGL();
    this.bindPointerOrbit();
  }

  compile(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('Shader error:', gl.getShaderInfoLog(s));
    return s;
  }

  link(vsSrc, fsSrc) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this.compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, this.compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    return p;
  }

  initGL() {
    const gl = this.gl;
    this.spectroProg = this.link(SPECTRO_VS, SPECTRO_FS);
    this.waveProg = this.link(WAVE_VS, WAVE_FS);
    this.lineProg = this.link(LINE_VS, LINE_FS);
    this.lineBuf = gl.createBuffer();

    // 32x32 CPU-evaluated real-time propagating wavefront buffers (preallocated for bufferSubData)
    const W = this.W;
    const waveIdx = new Uint16Array((W - 1) * (W - 1) * 6);
    let ptr = 0;
    for (let z = 0; z < W - 1; z++) {
      for (let x = 0; x < W - 1; x++) {
        const a = z * W + x, b = a + 1, c = a + W, d = c + 1;
        waveIdx[ptr++] = a; waveIdx[ptr++] = c; waveIdx[ptr++] = b;
        waveIdx[ptr++] = b; waveIdx[ptr++] = c; waveIdx[ptr++] = d;
      }
    }
    this.wavePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wavePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.wavePosArr.byteLength, gl.DYNAMIC_DRAW);
    this.waveNormBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.waveNormArr.byteLength, gl.DYNAMIC_DRAW);
    this.waveMetaBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveMetaBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.waveMetaArr.byteLength, gl.DYNAMIC_DRAW);
    this.waveIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.waveIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, waveIdx, gl.STATIC_DRAW);
    this.waveIdxCount = waveIdx.length;

    // Spectrogram buffers (72 time x 64 freq)
    this.specPosBuf = gl.createBuffer();
    this.specNormBuf = gl.createBuffer();
    this.specMetaBuf = gl.createBuffer();
    this.specIdxBuf = gl.createBuffer();
    const indices = new Uint16Array((this.T - 1) * (this.F - 1) * 6);
    ptr = 0;
    for (let t = 0; t < this.T - 1; t++) {
      for (let f = 0; f < this.F - 1; f++) {
        const a = t * this.F + f, b = a + 1, c = a + this.F, d = c + 1;
        indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b;
        indices[ptr++] = b; indices[ptr++] = c; indices[ptr++] = d;
      }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.specIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.specIdxCount = indices.length;
  }

  updateSpectrogramVertices(grid, baseY = 0.02) {
    const gl = this.gl;
    if (!gl) return;
    const T = this.T, F = this.F;
    const pos = this.specPosArr;
    const norm = this.specNormArr;
    const meta = this.specMetaArr;
    const [hx, hz] = this.roomHalf;
    const maxH = 1.12;
    const inv2dx = T / (4 * hx);
    const inv2dz = F / (4 * hz);

    for (let t = 0; t < T; t++) {
      const tFrac = t / (T - 1);
      const x = (tFrac * 2 - 1) * hx * 0.94;
      const tPrev = t > 0 ? t - 1 : 0;
      const tNext = t < T - 1 ? t + 1 : T - 1;
      for (let f = 0; f < F; f++) {
        const fFrac = f / (F - 1);
        const z = (fFrac * 2 - 1) * hz * 0.94;
        const amp = grid[t * F + f];
        const y = baseY + amp * maxH;

        const idx = (t * F + f) * 3;
        pos[idx] = x; pos[idx + 1] = y; pos[idx + 2] = z;
        meta[idx] = tFrac; meta[idx + 1] = fFrac; meta[idx + 2] = amp;

        const fPrev = f > 0 ? f - 1 : 0;
        const fNext = f < F - 1 ? f + 1 : F - 1;
        const nx = (grid[tPrev * F + f] - grid[tNext * F + f]) * maxH * inv2dx;
        const nz = (grid[t * F + fPrev] - grid[t * F + fNext]) * maxH * inv2dz;
        const len = Math.hypot(nx, 1.0, nz) || 1;
        norm[idx] = nx / len; norm[idx + 1] = 1.0 / len; norm[idx + 2] = nz / len;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.specPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.specNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, norm, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.specMetaBuf);
    gl.bufferData(gl.ARRAY_BUFFER, meta, gl.DYNAMIC_DRAW);
    this.specDirty = false;
  }

  buildSpectrogramMesh(irSamples, sampleRate) {
    const spec = AcousticDSP.computeIRSpectrogram(irSamples, sampleRate, this.T, this.F);
    this.irGrid.set(spec.grid);
    this.hasSessionIR = true;
    if (this.spectroSource === 'ir') {
      this.updateSpectrogramVertices(this.irGrid);
    } else {
      this.specDirty = true;
    }
  }

  setSpectroSource(src) {
    this.spectroSource = src;
    this.specDirty = true;
  }

  pushLiveSpectrum(freqBinsUint8) {
    const now = performance.now();
    if (now - this.lastPushMs < 28) return; // ~35Hz smooth waterfall scroll
    this.lastPushMs = now;

    const T = this.T, F = this.F;
    // Shift time slices right -> left (t=0 is newest wavefront)
    this.liveGrid.copyWithin(F, 0, (T - 1) * F);

    if (freqBinsUint8 && freqBinsUint8.length > 0) {
      const nBins = freqBinsUint8.length;
      for (let f = 0; f < F; f++) {
        // Log-mapped frequency bin index across 0..nBins-1
        const frac = Math.pow(f / (F - 1), 1.65);
        const idx = Math.min(nBins - 1, Math.floor(frac * (nBins - 1)));
        const v = freqBinsUint8[idx] / 255.0;
        this.liveGrid[f] = Math.min(1.0, v * 1.15);
      }
    } else {
      for (let f = 0; f < F; f++) this.liveGrid[f] *= 0.85;
    }
    this.specDirty = true;
  }

  bindPointerOrbit() {
    const c = this.canvas;
    let dragging = false, lastX = 0, lastY = 0;
    c.addEventListener('pointerdown', (e) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY; c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.targetYaw -= (e.clientX - lastX) * 0.008;
      this.targetPitch = Math.max(0.14, Math.min(1.38, this.targetPitch + (e.clientY - lastY) * 0.007));
      lastX = e.clientX; lastY = e.clientY;
    });
    c.addEventListener('pointerup', () => { dragging = false; });
    c.addEventListener('pointercancel', () => { dragging = false; });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetDistance = Math.max(2.0, Math.min(8.0, this.targetDistance + e.deltaY * 0.003));
    }, { passive: false });
  }

  resetView() {
    this.targetYaw = 0.68;
    this.targetPitch = 0.56;
    this.targetDistance = 4.55;
  }

  setViewMode(mode) {
    this.viewMode = mode;
  }

  setToneState(active, freqHz) {
    this.toneActive = !!active;
    this.toneFreqHz = Math.max(30, Number(freqHz) || 110);
    if (this.toneActive) {
      this.waveEnergy = Math.max(this.waveEnergy, 0.72);
      this.modeExcite = Math.max(this.modeExcite, 0.75);
    }
  }

  clearForNewCapture(spaceType = 'indoor') {
    this.irGrid.fill(0);
    this.liveGrid.fill(0);
    this.blendGrid.fill(0);
    this.audioHist.fill(0);
    this.liveEnv.fill(0);
    this.irEnv.fill(0.05);
    this.waveEnergy = 0;
    this.modeExcite = 0;
    this.hasSessionIR = false;
    this.isOutdoor = spaceType === 'outdoor';
    this.geometry = this.isOutdoor ? 'canyon' : 'room';
    this.roomHalf = [1.55, 1.35];
    this.halfH = 0.65;
    this.rt60 = 0.5;
    this.updateSpectrogramVertices(this.liveGrid, -0.10);
    this.specDirty = true;
  }

  setRoom(room, irLeft = null, sampleRate = 48000) {
    if (!room) return;
    const rt = room.positions?.length
      ? room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length
      : 0.6;
    this.rt60 = rt;
    this.isOutdoor = room.spaceType === 'outdoor';
    this.geometry = room.geometry || (this.isOutdoor ? 'canyon' : 'room');
    const dims = room.dims || { l: 4.8, w: 3.6, h: 2.6 };
    const rawRatio = (Number(dims.l) || 4.8) / Math.max(1.0, Number(dims.w) || 3.6);
    const ratio = Math.max(0.45, Math.min(2.2, rawRatio));
    const scale = Math.max(1.05, Math.min(1.75, 1.0 + Math.log10(1 + rt * 1.4) * 0.72));
    this.roomHalf = [1.42 * scale * Math.sqrt(ratio), (1.42 * scale) / Math.sqrt(ratio)];
    const avgPlan = ((Number(dims.l) || 4.8) + (Number(dims.w) || 3.6)) * 0.5;
    const hRatio = Math.max(0.35, Math.min(1.25, (Number(dims.h) || 2.6) / Math.max(1.5, avgPlan)));
    this.halfH = Math.max(0.42, Math.min(1.15, 0.65 * scale * hRatio));
    // Align Source -> Back Wall propagation along +X (matching Spectrogram's t=0 -> tail axis!)
    this.sourceXZ = [(room.speakerY * 2 - 1) * this.roomHalf[0] * 0.85, (room.speakerX * 2 - 1) * this.roomHalf[1] * 0.85];
    this.listenerXZ = [(room.listenerY * 2 - 1) * this.roomHalf[0] * 0.85, (room.listenerX * 2 - 1) * this.roomHalf[1] * 0.85];
    this.seatAXZ = [...this.sourceXZ];
    if (room.seatBX !== undefined && room.seatBY !== undefined) {
      this.seatBXZ = [(room.seatBY * 2 - 1) * this.roomHalf[0] * 0.85, (room.seatBX * 2 - 1) * this.roomHalf[1] * 0.85];
    }

    if (room.positions?.[0]?.etcEnvelope) {
      this.setIREnvelope(room.positions[0].etcEnvelope);
    }

    const ir = irLeft || room.positions?.[0]?.irLeft || room.positions?.[0]?.irSamples;
    if (ir && ir.length) {
      this.buildSpectrogramMesh(ir, room.sampleRate || sampleRate);
    }
  }

  setIREnvelope(etcDb) {
    if (!etcDb || !etcDb.length) return;
    for (let i = 0; i < 16; i++) {
      const idx = Math.min(etcDb.length - 1, Math.floor((i / 15) * (etcDb.length - 1)));
      const db = etcDb[idx];
      this.irEnv[i] = Math.max(0.02, Math.min(1.0, (db + 72) / 72));
    }
  }

  setListenerHeight(hNorm) {
    this.elevationBoost = Math.max(0.08, Math.min(0.92, hNorm));
  }

  setModelParams({ wallReflect, damping, warmthBR, modeOrder, envelopment }) {
    this.wallReflect = wallReflect ?? 0.55;
    this.damping = damping ?? 0.18;
    this.modeParams = [warmthBR ?? 1.0, modeOrder ?? 2.0, envelopment ?? 0.5];
  }

  setOverlayFlags({ showResonances, showStandingWaves, standingMode, standingStrength, resStrength, resSpots, standSpots }) {
    if (showResonances !== undefined) this.showResonance = !!showResonances;
    if (showStandingWaves !== undefined) this.showStanding = !!showStandingWaves;
    if (standingMode && standingMode.length === 2) {
      this.standingMode = [Math.max(1, standingMode[0]), Math.max(0, standingMode[1])];
    }
    if (standingStrength !== undefined) this.standingStrength = Math.max(0, Math.min(1, standingStrength));
    if (resStrength !== undefined) this.resStrength = Math.max(0, Math.min(1, resStrength));
    if (Array.isArray(resSpots)) {
      for (let i = 0; i < 4; i++) {
        this.resSpots[i] = resSpots[i] && resSpots[i].length === 4 ? resSpots[i] : [0.5, 0.5, 0, 0];
      }
    }
    if (Array.isArray(standSpots)) {
      for (let i = 0; i < 4; i++) {
        this.standSpots[i] = standSpots[i] && standSpots[i].length === 4 ? standSpots[i] : [0.5, 0.5, 0, 0];
      }
    }
  }

  setSceneActors({ seatA, seatB, activeSeat, listenerHeight, isOutdoor }) {
    if (isOutdoor !== undefined) this.isOutdoor = !!isOutdoor;
    if (activeSeat) this.activeSeat = activeSeat;
    if (listenerHeight !== undefined) this.setListenerHeight(listenerHeight);
    if (seatA) {
      this.seatAXZ = [(seatA.y * 2 - 1) * this.roomHalf[0] * 0.85, (seatA.x * 2 - 1) * this.roomHalf[1] * 0.85];
    }
    if (seatB) {
      this.seatBXZ = [(seatB.y * 2 - 1) * this.roomHalf[0] * 0.85, (seatB.x * 2 - 1) * this.roomHalf[1] * 0.85];
    }
  }

  buildRoomGeometryLines(srcY, lstY) {
    const verts = [];
    const pushSeg = (ax, ay, az, bx, by, bz, r, g, b, a) => {
      verts.push(ax, ay, az, r, g, b, a, bx, by, bz, r, g, b, a);
    };
    const hx = this.roomHalf[0], hz = this.roomHalf[1], hh = this.halfH;
    const floorY = -hh * 0.45;
    const ceilY = floorY + hh * 1.65;

    if (this.geometry === 'monolith') {
      // Stonehenge concentric stone circle + 14 vertical sarsen monoliths
      const maxR = Math.max(hx, hz) * 0.98;
      [0.45, 0.78, 1.0].forEach((f, idx) => {
        const rr = maxR * f;
        const al = 0.42 - idx * 0.08;
        for (let i = 0; i < 40; i++) {
          const a0 = (i / 40) * Math.PI * 2;
          const a1 = ((i + 1) / 40) * Math.PI * 2;
          pushSeg(Math.cos(a0) * rr, floorY, Math.sin(a0) * rr, Math.cos(a1) * rr, floorY, Math.sin(a1) * rr, 0.85, 0.58, 0.24, al);
        }
      });
      const colH = floorY + hh * 1.15;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const x0 = Math.cos(ang) * maxR, z0 = Math.sin(ang) * maxR;
        const angNext = ((i + 0.55) / 14) * Math.PI * 2;
        const x1 = Math.cos(angNext) * maxR, z1 = Math.sin(angNext) * maxR;
        pushSeg(x0, floorY, z0, x0, colH, z0, 0.92, 0.72, 0.34, 0.78);
        pushSeg(x1, floorY, z1, x1, colH, z1, 0.92, 0.72, 0.34, 0.78);
        if (i % 2 === 0) pushSeg(x0, colH, z0, x1, colH, z1, 0.92, 0.72, 0.34, 0.82);
      }
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.36, 0.68, 0.54, 0.85);
    } else if (this.isOutdoor || this.geometry === 'canyon') {
      const maxR = Math.max(hx, hz) * 1.15;
      [0.35, 0.68, 1.0].forEach((f, idx) => {
        const rr = maxR * f;
        const al = 0.42 - idx * 0.1;
        for (let i = 0; i < 40; i++) {
          const a0 = (i / 40) * Math.PI * 2;
          const a1 = ((i + 1) / 40) * Math.PI * 2;
          pushSeg(Math.cos(a0) * rr, floorY, Math.sin(a0) * rr, Math.cos(a1) * rr, floorY, Math.sin(a1) * rr, 0.85, 0.58, 0.24, al);
        }
      });
      // Stepped Grand Canyon sandstone rim contours
      [0.0, 0.35, 0.72].forEach((lvl, li) => {
        const yCliff = floorY + (ceilY - floorY) * lvl;
        for (let i = 0; i < 16; i++) {
          const a0 = -0.72 + (i / 16) * 1.44;
          const a1 = -0.72 + ((i + 1) / 16) * 1.44;
          const rCliff = maxR * (1.0 - li * 0.04);
          pushSeg(Math.cos(a0) * rCliff, yCliff, Math.sin(a0) * rCliff, Math.cos(a1) * rCliff, yCliff, Math.sin(a1) * rCliff, 0.82, 0.34, 0.20, 0.68 - li * 0.14);
        }
      });
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.36, 0.68, 0.54, 0.85);
      const tFl = (srcY - floorY) / Math.max(0.05, (srcY - floorY) + (lstY - floorY));
      const gX = this.sourceXZ[0] + (this.listenerXZ[0] - this.sourceXZ[0]) * tFl;
      const gZ = this.sourceXZ[1] + (this.listenerXZ[1] - this.sourceXZ[1]) * tFl;
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], gX, floorY, gZ, 0.90, 0.65, 0.28, 0.55);
      pushSeg(gX, floorY, gZ, this.listenerXZ[0], lstY, this.listenerXZ[1], 0.90, 0.65, 0.28, 0.55);
    } else if (this.geometry === 'dome') {
      // Architectural dome vault ribs + floor box
      const c = [0.22, 0.72, 1.0, 0.52];
      pushSeg(-hx, floorY, -hz, hx, floorY, -hz, ...c);
      pushSeg(hx, floorY, -hz, hx, floorY, hz, ...c);
      pushSeg(hx, floorY, hz, -hx, floorY, hz, ...c);
      pushSeg(-hx, floorY, hz, -hx, floorY, -hz, ...c);
      for (let r = 0; r < 6; r++) {
        const ang = (r / 6) * Math.PI;
        const radX = Math.max(hx, hz) * 0.96;
        for (let s = 0; s < 14; s++) {
          const p0 = (s / 14) * Math.PI, p1 = ((s + 1) / 14) * Math.PI;
          pushSeg(
            Math.cos(p0) * Math.cos(ang) * radX, floorY + Math.sin(p0) * (ceilY - floorY) * 1.15, Math.cos(p0) * Math.sin(ang) * radX * (hz / hx),
            Math.cos(p1) * Math.cos(ang) * radX, floorY + Math.sin(p1) * (ceilY - floorY) * 1.15, Math.cos(p1) * Math.sin(ang) * radX * (hz / hx),
            0.88, 0.64, 0.30, 0.38
          );
        }
      }
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.36, 0.68, 0.54, 0.8);
    } else {
      const c = [0.22, 0.72, 1.0, 0.52];
      pushSeg(-hx, floorY, -hz, hx, floorY, -hz, ...c);
      pushSeg(hx, floorY, -hz, hx, floorY, hz, ...c);
      pushSeg(hx, floorY, hz, -hx, floorY, hz, ...c);
      pushSeg(-hx, floorY, hz, -hx, floorY, -hz, ...c);
      pushSeg(-hx, ceilY, -hz, hx, ceilY, -hz, ...c);
      pushSeg(hx, ceilY, -hz, hx, ceilY, hz, ...c);
      pushSeg(hx, ceilY, hz, -hx, ceilY, hz, ...c);
      pushSeg(-hx, ceilY, hz, -hx, ceilY, -hz, ...c);
      pushSeg(-hx, floorY, -hz, -hx, ceilY, -hz, ...c);
      pushSeg(hx, floorY, -hz, hx, ceilY, -hz, ...c);
      pushSeg(hx, floorY, hz, hx, ceilY, hz, ...c);
      pushSeg(-hx, floorY, hz, -hx, ceilY, hz, ...c);

      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.36, 0.68, 0.54, 0.78);
      const tCe = (ceilY - srcY) / Math.max(0.05, (ceilY - srcY) + (ceilY - lstY));
      const cX = this.sourceXZ[0] + (this.listenerXZ[0] - this.sourceXZ[0]) * tCe;
      const cZ = this.sourceXZ[1] + (this.listenerXZ[1] - this.sourceXZ[1]) * tCe;
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], cX, ceilY, cZ, 0.85, 0.35, 0.20, 0.48);
      pushSeg(cX, ceilY, cZ, this.listenerXZ[0], lstY, this.listenerXZ[1], 0.85, 0.35, 0.20, 0.48);
    }

    pushSeg(this.sourceXZ[0], floorY, this.sourceXZ[1], this.sourceXZ[0], srcY, this.sourceXZ[1], 0.95, 0.70, 0.28, 0.95);
    pushSeg(this.listenerXZ[0], floorY, this.listenerXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.36, 0.72, 0.56, 0.95);
    const otherSeat = this.activeSeat === 'B' ? this.seatAXZ : this.seatBXZ;
    pushSeg(otherSeat[0], floorY, otherSeat[1], otherSeat[0], srcY, otherSeat[1], 0.82, 0.34, 0.20, 0.75);

    return new Float32Array(verts);
  }

  triggerPulse(strength = 1.0) {
    this.pulseStart = performance.now() / 1000;
    this.pulseAmp = Math.min(1.5, Math.max(0.6, strength));
    this.waveEnergy = Math.max(this.waveEnergy, Math.min(1.1, strength * 0.95));
  }

  updateAudio(bass, mid, high, rms) {
    this.audio[0] = this.audio[0] * 0.68 + bass * 0.32;
    this.audio[1] = this.audio[1] * 0.68 + mid * 0.32;
    this.audio[2] = this.audio[2] * 0.68 + high * 0.32;
    this.audio[3] = this.audio[3] * 0.62 + rms * 0.38;
  }

  pushAudioFrame(rms, signedWave, bass, high, modeExcite = 0) {
    // Shift rolling 64-frame wavefront propagation history (index 0 = newest incoming sample)
    this.audioHist.copyWithin(4, 0, 63 * 4);
    this.audioHist[0] = Math.max(0, Math.min(1.5, rms));
    this.audioHist[1] = Math.max(-1.2, Math.min(1.2, signedWave));
    this.audioHist[2] = Math.max(0, Math.min(1.5, bass));
    this.audioHist[3] = Math.max(0, Math.min(1.5, high));
    this.modeExcite = this.modeExcite * 0.75 + Math.max(0, Math.min(1.5, modeExcite)) * 0.25;
  }

  sampleAudioHist(delayNorm) {
    const f = Math.max(0, Math.min(1, delayNorm)) * 63.0;
    const i0 = Math.floor(f);
    const i1 = i0 < 63 ? i0 + 1 : 63;
    const fr = f - i0;
    const o0 = i0 * 4, o1 = i1 * 4;
    const h = this.audioHist;
    const rms = h[o0] + (h[o1] - h[o0]) * fr;
    const wav = h[o0 + 1] + (h[o1 + 1] - h[o0 + 1]) * fr;
    const bass = h[o0 + 2] + (h[o1 + 2] - h[o0 + 2]) * fr;
    const high = h[o0 + 3] + (h[o1 + 3] - h[o0 + 3]) * fr;
    const wave = wav * 0.72 + (bass - high * 0.45) * 0.52;
    return rms * 0.65 + wave * (0.45 + rms);
  }

  updateWaveMesh(sliceY, srcY, pulseAge, activeAmp, nowSec = 0) {
    const gl = this.gl;
    if (!gl) return;
    const W = this.W;
    const [hx, hz] = this.roomHalf;
    const hh = this.halfH;
    const [sx, sz] = this.sourceXZ;
    const propScale = Math.max(1.8, Math.hypot(hx, hz) * 1.6);
    const wr = Math.max(0.03, Math.min(0.92, this.wallReflect));
    const active = Math.max(0, Math.min(1.35, this.waveEnergy));
    const airAbs = this.isOutdoor ? 0.95 : (1.55 - wr * 1.30);
    const flRef = this.isOutdoor ? Math.max(0.32, wr * 0.72) : wr;
    const maxR = Math.max(hx, hz) * 1.15;

    const nx = Math.max(1, this.standingMode[0]);
    const ny = Math.max(1, this.standingMode[1]);
    const visOmega = 4.5 + Math.min(1.0, Math.max(0, (this.toneFreqHz - 35) / 365)) * 8.5;
    const modalOsc = Math.sin(nowSec * visOmega);
    const floorY = -hh * 0.45;
    const sliceFrac = (sliceY - floorY) / Math.max(0.2, hh * 1.65);
    const slicePhase = Math.cos(sliceFrac * Math.PI);
    const excite = Math.max(this.modeExcite, this.toneActive ? 0.85 : 0.0);
    const standScale = this.isOutdoor ? 0.08 : 1.0;
    const overlayGain = (this.showStanding || this.showResonance) ? 0.26 : 0.20;

    const maxPulseAge = Math.max(0.28, this.rt60 * 1.1);
    const hasShock = activeAmp >= 0.01 && pulseAge >= 0 && pulseAge <= maxPulseAge;
    const shockR = pulseAge * 3.2;
    const shockDec = hasShock ? Math.exp(-pulseAge / Math.max(0.08, this.rt60 * 0.45)) * activeAmp : 0;

    const pos = this.wavePosArr;
    const norm = this.waveNormArr;
    const meta = this.waveMetaArr;
    const hGrid = this.waveHGrid;
    const sGrid = this.waveSGrid;

    const sFloorY = -2.0 * hh - srcY;
    const sCeilY = 2.0 * hh - srcY;
    const s1x = -2.0 * hx - sx, s2x = 2.0 * hx - sx;
    const s3z = -2.0 * hz - sz, s4z = 2.0 * hz - sz;

    // 16-bin spatial IR envelope + optional standing-wave spot IDW
    for (let iz = 0; iz < W; iz++) {
      const zNorm = iz / (W - 1);
      const pz = (zNorm * 2 - 1) * hz;
      for (let ix = 0; ix < W; ix++) {
        const xNorm = ix / (W - 1);
        const px = (xNorm * 2 - 1) * hx;
        const idx = iz * W + ix;

        // Sample live/IR 16-bin envelope
        const ePos = xNorm * 15;
        const e0 = Math.min(15, Math.floor(ePos));
        const e1 = Math.min(15, e0 + 1);
        const env = this.liveEnv[e0] + (this.liveEnv[e1] - this.liveEnv[e0]) * (ePos - e0);

        // Pure-model spot IDW pressure
        let spNum = 0, spDen = 0;
        for (let k = 0; k < 4; k++) {
          const sp = this.standSpots[k];
          if (sp[3] > 0.5) {
            const d = Math.hypot(xNorm - sp[0], zNorm - sp[1]);
            const wgt = 1.0 / (0.015 + d * d);
            spNum += sp[2] * wgt;
            spDen += wgt;
          }
        }
        const spVal = spDen > 0.001 ? spNum / spDen : 0.0;
        const nodalPattern = Math.cos(nx * Math.PI * xNorm) * Math.cos(ny * Math.PI * zNorm);

        let f = 0;
        let sh = 0;
        const dyDirect = sliceY - srcY;
        const dyFloor = sliceY - sFloorY;
        const dyCeil = sliceY - sCeilY;
        const l0 = Math.hypot(px - sx, dyDirect, pz - sz);
        const lFl = Math.hypot(px - sx, dyFloor, pz - sz);

        if (active > 0.004 || this.toneActive) {
          f += this.sampleAudioHist(l0 / propScale) * Math.exp(-l0 * airAbs) / (1.0 + l0 * 0.75);
          f += this.sampleAudioHist(lFl / propScale) * flRef * Math.exp(-lFl * airAbs) / (1.0 + lFl * 0.75);
          if (!this.isOutdoor) {
            const lCe = Math.hypot(px - sx, dyCeil, pz - sz);
            const l1 = Math.hypot(px - s1x, dyDirect, pz - sz);
            const l2 = Math.hypot(px - s2x, dyDirect, pz - sz);
            const l3 = Math.hypot(px - sx, dyDirect, pz - s3z);
            const l4 = Math.hypot(px - sx, dyDirect, pz - s4z);
            f += this.sampleAudioHist(lCe / propScale) * wr * Math.exp(-lCe * airAbs) / (1.0 + lCe * 0.8);
            f += this.sampleAudioHist(l1 / propScale) * wr * Math.exp(-l1 * airAbs) / (1.0 + l1 * 0.8);
            f += this.sampleAudioHist(l2 / propScale) * wr * Math.exp(-l2 * airAbs) / (1.0 + l2 * 0.8);
            f += this.sampleAudioHist(l3 / propScale) * wr * Math.exp(-l3 * airAbs) / (1.0 + l3 * 0.8);
            f += this.sampleAudioHist(l4 / propScale) * wr * Math.exp(-l4 * airAbs) / (1.0 + l4 * 0.8);
            f += (spVal - 0.30) * (0.12 + wr * 0.88) * (0.25 + excite * 1.15) * this.modeParams[0];
          } else {
            const lBack = Math.abs(2.0 * maxR - l0);
            f += this.sampleAudioHist(lBack / propScale) * wr * Math.exp(-lBack * 0.45) / (1.0 + lBack * 0.65);
          }
          f *= (0.35 + env * 1.05) * (0.35 + active) * 0.15;
          const standWave = nodalPattern * modalOsc * (0.45 + 0.55 * spVal)
            * (0.28 + 0.72 * Math.abs(slicePhase))
            * (0.25 + this.standingStrength * 0.95)
            * (0.20 + wr * 0.80) * excite * standScale;
          f += standWave * overlayGain;
        } else if (this.showStanding && !this.isOutdoor) {
          f = (spVal * 0.5 + Math.abs(nodalPattern) * 0.5 - 0.35) * (0.018 + 0.045 * this.standingStrength);
        } else {
          f = (spVal - 0.35) * 0.002;
        }

        if (hasShock) {
          const d0 = (l0 - shockR) / 0.14; sh += Math.exp(-d0 * d0) * 1.25;
          const dFl = (lFl - shockR) / 0.18; sh += Math.exp(-dFl * dFl) * flRef;
          if (!this.isOutdoor) {
            const dCe = (Math.hypot(px - sx, dyCeil, pz - sz) - shockR) / 0.18; sh += Math.exp(-dCe * dCe) * wr;
            const d1 = (Math.hypot(px - s1x, dyDirect, pz - sz) - shockR) / 0.18; sh += Math.exp(-d1 * d1) * wr;
            const d2 = (Math.hypot(px - s2x, dyDirect, pz - sz) - shockR) / 0.18; sh += Math.exp(-d2 * d2) * wr;
            const d3 = (Math.hypot(px - sx, dyDirect, pz - s3z) - shockR) / 0.18; sh += Math.exp(-d3 * d3) * wr;
            const d4 = (Math.hypot(px - sx, dyDirect, pz - s4z) - shockR) / 0.18; sh += Math.exp(-d4 * d4) * wr;
          }
          sh *= shockDec;
        }

        const totalH = f + sh * 0.14;
        hGrid[idx] = totalH;
        sGrid[idx] = sh;

        const pOff = idx * 3;
        pos[pOff] = px;
        pos[pOff + 1] = sliceY + totalH;
        pos[pOff + 2] = pz;

        const mOff = idx * 2;
        meta[mOff] = totalH;
        meta[mOff + 1] = sh;
      }
    }

    const dxStep = (2 * hx) / (W - 1);
    const dzStep = (2 * hz) / (W - 1);
    for (let iz = 0; iz < W; iz++) {
      const z0 = Math.max(0, iz - 1), z1 = Math.min(W - 1, iz + 1);
      for (let ix = 0; ix < W; ix++) {
        const x0 = Math.max(0, ix - 1), x1 = Math.min(W - 1, ix + 1);
        const nx = (hGrid[iz * W + x0] - hGrid[iz * W + x1]) / Math.max(0.01, (x1 - x0) * dxStep);
        const nz = (hGrid[z0 * W + ix] - hGrid[z1 * W + ix]) / Math.max(0.01, (z1 - z0) * dzStep);
        const ny = 1.0;
        const len = Math.hypot(nx, ny, nz) || 1;
        const off = (iz * W + ix) * 3;
        norm[off] = nx / len;
        norm[off + 1] = ny / len;
        norm[off + 2] = nz / len;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.wavePosBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveNormBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, norm);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveMetaBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, meta);
  }

  render(nowSec) {
    const gl = this.gl;
    if (!gl || this.paused) return;
    const nowMs = nowSec * 1000;
    if (nowMs - this.lastFrameMs < this.frameIntervalMs) return;
    this.lastFrameMs = nowMs;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(rect.width * dpr);
    const h = Math.floor(rect.height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    if (this.autoOrbit) this.targetYaw += 0.0026;
    this.yaw += (this.targetYaw - this.yaw) * 0.12;
    this.pitch += (this.targetPitch - this.pitch) * 0.12;
    this.distance += (this.targetDistance - this.distance) * 0.12;

    const targetY = this.viewMode === 'wave' ? -0.10 : 0.22;
    const eye = [
      Math.cos(this.pitch) * Math.sin(this.yaw) * this.distance,
      targetY + Math.sin(this.pitch) * this.distance,
      Math.cos(this.pitch) * Math.cos(this.yaw) * this.distance
    ];
    const proj = mat4Perspective(0.78, w / h, 0.1, 40.0);
    const view = mat4LookAt(eye, [0, targetY, 0], [0, 1, 0]);
    const mvp = mat4Mul(proj, view);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0.043, 0.055, 0.078, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const pulseAge = nowSec - this.pulseStart;
    const maxPulseAge = Math.max(0.28, this.rt60 * 1.1);
    const activeAmp = (pulseAge >= 0 && pulseAge < maxPulseAge) ? this.pulseAmp : 0.0;
    const scanFrac = pulseAge >= 0 && pulseAge < 2.2 ? pulseAge / 1.8 : -1.0;

    // Sync wave energy envelope with live audio + room RT60 decay (calm when silent)
    const dt = this.lastRenderTime > 0 ? Math.min(0.1, Math.max(0.001, nowSec - this.lastRenderTime)) : 0.016;
    this.lastRenderTime = nowSec;
    const liveRms = Math.min(1.2, Math.max(this.audio[3] * 1.4, this.toneActive ? 0.65 : 0.0));
    if (liveRms > this.waveEnergy) {
      this.waveEnergy = this.waveEnergy * 0.4 + liveRms * 0.6;
    } else {
      const decay = Math.exp(-dt / Math.max(0.06, this.rt60 * 0.22));
      this.waveEnergy = Math.max(liveRms, this.waveEnergy * decay);
    }
    if (this.waveEnergy < 0.006) this.waveEnergy = 0.0;

    // Derive unified 16-bin spatial envelope from room IR + live energy
    for (let i = 0; i < 16; i++) {
      const tIdx = Math.min(this.T - 1, Math.floor((i / 15) * (this.T - 1)));
      let slicePeak = 0;
      const rowOff = tIdx * this.F;
      for (let f = 0; f < this.F; f += 4) {
        if (this.liveGrid[rowOff + f] > slicePeak) slicePeak = this.liveGrid[rowOff + f];
      }
      this.liveEnv[i] = this.spectroSource === 'ir'
        ? this.irEnv[i]
        : Math.min(1.0, this.irEnv[i] * 0.45 + slicePeak * 0.75);
    }

    // 1. Render Crisp 3D Hero Wave Surface at Listener Height + Full 3D Room Architecture Lines
    if (this.viewMode === 'wave') {
      const floorY = -this.halfH * 0.45;
      const ceilY = floorY + this.halfH * 1.65;
      const srcY = floorY + (ceilY - floorY) * this.sourceYNorm;
      const lstY = floorY + (ceilY - floorY) * this.elevationBoost;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.waveProg);

      const pLoc = gl.getAttribLocation(this.waveProg, 'aPos');
      const nLoc = gl.getAttribLocation(this.waveProg, 'aNorm');
      const mLoc = gl.getAttribLocation(this.waveProg, 'aWaveMeta');

      gl.uniformMatrix4fv(gl.getUniformLocation(this.waveProg, 'uMVP'), false, mvp);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uHalfSize'), this.roomHalf);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uSource'), this.sourceXZ);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uListener'), this.listenerXZ);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uIsOutdoor'), this.isOutdoor ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uTime'), nowSec);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uModeExcite'), this.modeExcite);
      gl.uniform3fv(gl.getUniformLocation(this.waveProg, 'uEye'), eye);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uShowResonance'), this.showResonance ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uShowStanding'), this.showStanding ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uStandingStrength'), this.standingStrength);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uResStrength'), this.resStrength);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uStandingMode'), this.standingMode);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uResSpot0'), this.resSpots[0]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uResSpot1'), this.resSpots[1]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uResSpot2'), this.resSpots[2]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uResSpot3'), this.resSpots[3]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uStandSpot0'), this.standSpots[0]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uStandSpot1'), this.standSpots[1]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uStandSpot2'), this.standSpots[2]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uStandSpot3'), this.standSpots[3]);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.waveIdxBuf);
      this.updateWaveMesh(lstY, srcY, pulseAge, activeAmp, nowSec);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.wavePosBuf);
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.waveNormBuf);
      gl.enableVertexAttribArray(nLoc);
      gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.waveMetaBuf);
      gl.enableVertexAttribArray(mLoc);
      gl.vertexAttribPointer(mLoc, 2, gl.FLOAT, false, 0, 0);

      gl.depthMask(true);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uAlpha'), 0.96);
      gl.drawElements(gl.TRIANGLES, this.waveIdxCount, gl.UNSIGNED_SHORT, 0);

      gl.disableVertexAttribArray(pLoc);
      gl.disableVertexAttribArray(nLoc);
      gl.disableVertexAttribArray(mLoc);

      const lineVerts = this.buildRoomGeometryLines(srcY, lstY);
      if (lineVerts.length && this.lineProg) {
        gl.useProgram(this.lineProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
        gl.bufferData(gl.ARRAY_BUFFER, lineVerts, gl.DYNAMIC_DRAW);
        const lpLoc = gl.getAttribLocation(this.lineProg, 'aPos');
        const lcLoc = gl.getAttribLocation(this.lineProg, 'aCol');
        gl.enableVertexAttribArray(lpLoc);
        gl.enableVertexAttribArray(lcLoc);
        gl.vertexAttribPointer(lpLoc, 3, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(lcLoc, 4, gl.FLOAT, false, 28, 12);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
        gl.drawArrays(gl.LINES, 0, lineVerts.length / 7);
        gl.disableVertexAttribArray(lpLoc);
        gl.disableVertexAttribArray(lcLoc);
      }
      gl.disable(gl.BLEND);
    }

    // 2. Render Real 3D STFT Spectrogram Terrain (Time * Freq * dB) + Coherent Mirror Base
    if (this.viewMode === 'spectrogram' && this.specIdxCount > 0) {
      if (this.specDirty) {
        if (this.spectroSource === 'ir') {
          this.updateSpectrogramVertices(this.irGrid, -0.10);
        } else {
          const irMix = this.hasSessionIR ? 0.22 : 0.0;
          for (let i = 0; i < this.blendGrid.length; i++) {
            this.blendGrid[i] = Math.min(1.0, this.irGrid[i] * irMix + this.liveGrid[i] * 0.95);
          }
          this.updateSpectrogramVertices(this.blendGrid, -0.10);
        }
      }
      gl.disable(gl.BLEND);
      gl.useProgram(this.spectroProg);
      const pLoc = gl.getAttribLocation(this.spectroProg, 'aPos');
      const nLoc = gl.getAttribLocation(this.spectroProg, 'aNorm');
      const mLoc = gl.getAttribLocation(this.spectroProg, 'aMeta');

      gl.bindBuffer(gl.ARRAY_BUFFER, this.specPosBuf);
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.specNormBuf);
      gl.enableVertexAttribArray(nLoc);
      gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.specMetaBuf);
      gl.enableVertexAttribArray(mLoc);
      gl.vertexAttribPointer(mLoc, 3, gl.FLOAT, false, 0, 0);

      gl.uniformMatrix4fv(gl.getUniformLocation(this.spectroProg, 'uMVP'), false, mvp);
      gl.uniform1f(gl.getUniformLocation(this.spectroProg, 'uAudioRms'), this.audio[3]);
      gl.uniform1f(gl.getUniformLocation(this.spectroProg, 'uTime'), nowSec);
      gl.uniform3fv(gl.getUniformLocation(this.spectroProg, 'uEye'), eye);
      gl.uniform1f(gl.getUniformLocation(this.spectroProg, 'uScanFrac'), scanFrac);
      gl.uniform1f(gl.getUniformLocation(this.spectroProg, 'uAlpha'), 1.0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.specIdxBuf);
      gl.drawElements(gl.TRIANGLES, this.specIdxCount, gl.UNSIGNED_SHORT, 0);

      gl.disableVertexAttribArray(pLoc);
      gl.disableVertexAttribArray(nLoc);
      gl.disableVertexAttribArray(mLoc);
    }
  }
}
