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
  vec3 c0 = vec3(0.05, 0.08, 0.22); // Deep indigo floor
  vec3 c1 = vec3(0.11, 0.35, 0.85); // Sapphire
  vec3 c2 = vec3(0.15, 0.88, 0.96); // Electric cyan
  vec3 c3 = vec3(0.20, 0.94, 0.64); // Neon mint
  vec3 c4 = vec3(0.98, 0.68, 0.20); // Amber
  vec3 c5 = vec3(1.00, 0.32, 0.62); // Hot magenta peak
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

  vec3 col = baseCol * (0.42 + diff * 0.85) + vec3(spec) + vec3(0.15, 0.88, 0.96) * fresnel;
  col += baseCol * contourGlow * 0.38;
  col += vec3(0.25, 0.65, 0.95) * grid;
  col += vec3(1.0, 0.85, 0.45) * scanGlow;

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
attribute vec2 aGrid; // -1..1 in XZ

uniform mat4 uMVP;
uniform vec2 uHalfSize;
uniform vec2 uSource;
uniform vec2 uListener;
uniform float uTime;
uniform float uPulseAge;
uniform float uPulseAmp;
uniform float uRT60;
uniform float uSliceY;
uniform float uHalfH;
uniform float uSourceY;
uniform float uIsOutdoor;
uniform float uWallReflect;
uniform float uDamping;
uniform float uWaveEnergy; // 0 when silent -> 1 during live audio/reverb tail
uniform vec3 uModeParams; // x: warmthBR, y: modeOrder, z: envelopment
uniform vec4 uEnv0;
uniform vec4 uEnv1;
uniform vec4 uEnv2;
uniform vec4 uEnv3;
uniform vec4 uAudio; // bass, mid, high, rms
uniform float uShowStanding;
uniform float uStandingStrength;
uniform vec2 uStandingMode;
uniform vec4 uStandSpot0;
uniform vec4 uStandSpot1;
uniform vec4 uStandSpot2;
uniform vec4 uStandSpot3;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec2 vXZ;
varying float vHeight;
varying float vShock;

float envAt(int i) {
  if (i == 0) return uEnv0.x; if (i == 1) return uEnv0.y; if (i == 2) return uEnv0.z; if (i == 3) return uEnv0.w;
  if (i == 4) return uEnv1.x; if (i == 5) return uEnv1.y; if (i == 6) return uEnv1.z; if (i == 7) return uEnv1.w;
  if (i == 8) return uEnv2.x; if (i == 9) return uEnv2.y; if (i == 10) return uEnv2.z; if (i == 11) return uEnv2.w;
  if (i == 12) return uEnv3.x; if (i == 13) return uEnv3.y; if (i == 14) return uEnv3.z;
  return uEnv3.w;
}

float sampleEnv(float xNorm) {
  float f = clamp(xNorm, 0.0, 1.0) * 15.0;
  int i0 = int(floor(f));
  int i1 = i0 < 15 ? i0 + 1 : 15;
  return mix(envAt(i0), envAt(i1), fract(f));
}

float evalStandIDW(vec2 np) {
  float num = 0.0;
  float den = 0.0;
  if (uStandSpot0.w > 0.5) { float d = length(np - uStandSpot0.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot0.z * w; den += w; }
  if (uStandSpot1.w > 0.5) { float d = length(np - uStandSpot1.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot1.z * w; den += w; }
  if (uStandSpot2.w > 0.5) { float d = length(np - uStandSpot2.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot2.z * w; den += w; }
  if (uStandSpot3.w > 0.5) { float d = length(np - uStandSpot3.xy); float w = 1.0 / (0.015 + d * d); num += uStandSpot3.z * w; den += w; }
  return den > 0.001 ? num / den : 0.0;
}

float evalField(vec2 p) {
  vec2 np = (p + uHalfSize) / (2.0 * uHalfSize);
  float env = sampleEnv(np.x);
  float k = (11.0 + uModeParams.y * 3.0 + uAudio.z * 8.0) * (1.0 - uDamping * 0.32);
  float spd = 5.4 + uAudio.y * 2.4;
  float wr = clamp(uWallReflect, 0.03, 0.92);

  // Calm glassy rest state when silent; wakes up in lockstep with live sound & room IR envelope
  float active = clamp(uWaveEnergy, 0.0, 1.25);
  float f = 0.0;

  if (active > 0.005) {
    vec3 p3 = vec3(p.x, uSliceY, p.y);
    vec3 s0 = vec3(uSource.x, uSourceY, uSource.y);
    vec3 sFloor = vec3(uSource.x, -2.0 * uHalfH - uSourceY, uSource.y);
    float airAbs = uIsOutdoor > 0.5 ? 1.15 : (1.65 - wr * 1.35);

    float l0 = length(p3 - s0);
    float lFl = length(p3 - sFloor);
    float flRef = uIsOutdoor > 0.5 ? max(0.28, wr * 0.65) : wr;

    f += sin(l0 * k - uTime * spd) * exp(-l0 * airAbs) / (1.0 + l0 * 0.85);
    f += sin(lFl * k - uTime * spd) * flRef * exp(-lFl * airAbs) / (1.0 + lFl * 0.85);

    if (uIsOutdoor < 0.5) {
      vec3 sCeil = vec3(uSource.x,  2.0 * uHalfH - uSourceY, uSource.y);
      vec3 s1 = vec3(-2.0 * uHalfSize.x - uSource.x, uSourceY, uSource.y);
      vec3 s2 = vec3( 2.0 * uHalfSize.x - uSource.x, uSourceY, uSource.y);
      vec3 s3 = vec3(uSource.x, uSourceY, -2.0 * uHalfSize.y - uSource.y);
      vec3 s4 = vec3(uSource.x, uSourceY,  2.0 * uHalfSize.y - uSource.y);

      float lCe = length(p3 - sCeil);
      float l1 = length(p3 - s1);
      float l2 = length(p3 - s2);
      float l3 = length(p3 - s3);
      float l4 = length(p3 - s4);

      f += sin(lCe * k - uTime * spd) * wr * exp(-lCe * airAbs) / (1.0 + lCe * 0.85);
      f += sin(l1 * k - uTime * spd) * wr * exp(-l1 * airAbs) / (1.0 + l1 * 0.85);
      f += sin(l2 * k - uTime * spd) * wr * exp(-l2 * airAbs) / (1.0 + l2 * 0.85);
      f += sin(l3 * k - uTime * spd) * wr * exp(-l3 * airAbs) / (1.0 + l3 * 0.85);
      f += sin(l4 * k - uTime * spd) * wr * exp(-l4 * airAbs) / (1.0 + l4 * 0.85);

      float sp = evalStandIDW(np);
      f += (sp - 0.35) * (0.12 + wr * 0.95) * (0.22 + uModeParams.z * 0.45 + uAudio.x * 1.1) * uModeParams.x;
    }
    f *= (0.18 + env * 1.15) * active * 0.088;
  } else if (uShowStanding > 0.5 && uIsOutdoor < 0.5) {
    float sp = evalStandIDW(np);
    f = (sp - 0.35) * (0.018 + 0.055 * clamp(uStandingStrength, 0.0, 1.0)) * sin(uTime * 3.2);
  } else {
    f = (evalStandIDW(np) - 0.35) * 0.004;
  }

  return f;
}

float evalShock(vec2 p) {
  float maxAge = max(0.28, uRT60 * 1.1);
  if (uPulseAmp < 0.01 || uPulseAge < 0.0 || uPulseAge > maxAge) return 0.0;
  float r = uPulseAge * 3.2;
  float dec = exp(-uPulseAge / max(0.08, uRT60 * 0.45)) * uPulseAmp;
  float wr = clamp(uWallReflect, 0.03, 0.92);
  float w = 0.0;
  vec3 p3 = vec3(p.x, uSliceY, p.y);
  vec3 s0 = vec3(uSource.x, uSourceY, uSource.y);
  vec3 sFloor = vec3(uSource.x, -2.0 * uHalfH - uSourceY, uSource.y);
  float d0 = (length(p3 - s0) - r) / 0.14; w += exp(-d0 * d0) * 1.25;
  float dFl = (length(p3 - sFloor) - r) / 0.18; w += exp(-dFl * dFl) * (uIsOutdoor > 0.5 ? max(0.25, wr * 0.65) : wr);

  if (uIsOutdoor < 0.5) {
    vec3 sCeil = vec3(uSource.x,  2.0 * uHalfH - uSourceY, uSource.y);
    vec3 s1 = vec3(-2.0 * uHalfSize.x - uSource.x, uSourceY, uSource.y);
    vec3 s2 = vec3( 2.0 * uHalfSize.x - uSource.x, uSourceY, uSource.y);
    vec3 s3 = vec3(uSource.x, uSourceY, -2.0 * uHalfSize.y - uSource.y);
    vec3 s4 = vec3(uSource.x, uSourceY,  2.0 * uHalfSize.y - uSource.y);
    float dCe = (length(p3 - sCeil) - r) / 0.18; w += exp(-dCe * dCe) * wr;
    float d1 = (length(p3 - s1) - r) / 0.18; w += exp(-d1 * d1) * wr;
    float d2 = (length(p3 - s2) - r) / 0.18; w += exp(-d2 * d2) * wr;
    float d3 = (length(p3 - s3) - r) / 0.18; w += exp(-d3 * d3) * wr;
    float d4 = (length(p3 - s4) - r) / 0.18; w += exp(-d4 * d4) * wr;
  }
  return w * dec;
}

void main() {
  vec2 p = aGrid * uHalfSize;
  float eps = 0.025;
  float hC = evalField(p);
  float sC = evalShock(p);
  float totalH = hC + sC * 0.14;

  float hX = evalField(p + vec2(eps, 0.0)) + evalShock(p + vec2(eps, 0.0)) * 0.14;
  float hZ = evalField(p + vec2(0.0, eps)) + evalShock(p + vec2(0.0, eps)) * 0.14;
  vec3 n = normalize(vec3(hC + sC * 0.14 - hX, eps, hC + sC * 0.14 - hZ));

  vec3 world = vec3(p.x, uSliceY + totalH, p.y);
  vWorldPos = world;
  vNorm = n;
  vXZ = p;
  vHeight = totalH;
  vShock = sC;
  gl_Position = uMVP * vec4(world, 1.0);
}
`;

const WAVE_FS = `
precision highp float;
uniform vec3 uEye;
uniform vec2 uHalfSize;
uniform vec2 uSource;
uniform vec2 uListener;
uniform float uAlpha;
uniform float uIsOutdoor;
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

  // Color constructive interference crests cyan/mint, nodal troughs deep violet
  float normH = clamp(vHeight * 8.5, -1.0, 1.0);
  vec3 cNeg = vec3(0.14, 0.06, 0.34);
  vec3 cZero = vec3(0.06, 0.12, 0.26);
  vec3 cPos = vec3(0.15, 0.88, 0.96);
  vec3 cShock = vec3(0.98, 0.72, 0.22);

  vec3 col = normH >= 0.0 ? mix(cZero, cPos, normH) : mix(cZero, cNeg, -normH);
  col = mix(col, cShock, clamp(vShock * 0.85, 0.0, 1.0));
  col = col * (0.45 + diff * 0.8) + vec3(spec);

  vec2 np = clamp((vXZ + uHalfSize) / (2.0 * uHalfSize), 0.0, 1.0);
  if (uShowStanding > 0.5) {
    float pStand = evalStandFS(np);
    vec3 stCol = mix(vec3(0.08, 0.06, 0.24), vec3(0.98, 0.72, 0.20), smoothstep(0.12, 0.92, pStand));
    float stAlpha = clamp(0.20 + clamp(uStandingStrength, 0.0, 1.0) * 0.62, 0.15, 0.80);
    col = mix(col, stCol, stAlpha);
    float ring = 0.0;
    if (uStandSpot0.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot0.xy) - 0.045));
    if (uStandSpot1.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot1.xy) - 0.045));
    if (uStandSpot2.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot2.xy) - 0.045));
    if (uStandSpot3.w > 0.5) ring += 1.0 - smoothstep(0.006, 0.022, abs(length(np - uStandSpot3.xy) - 0.045));
    col = mix(col, vec3(0.15, 0.92, 0.98), clamp(ring, 0.0, 0.9));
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
    float resHot = clamp(boundaryHot * 0.75 + spotHot * 0.95, 0.0, 1.0);
    col = mix(col, vec3(0.98, 0.36, 0.48), resHot * 0.72);
  }

  // Subtle cymatic contour rings
  float iso = abs(fract(vHeight * 24.0) - 0.5);
  col += vec3(0.25, 0.9, 0.95) * (1.0 - smoothstep(0.0, 0.09, iso)) * 0.25;

  // Source (Cyan) & Listener (Mint) glowing holographic rings directly on the wave surface
  float dSrc = length(vXZ - uSource);
  float srcRing = 1.0 - smoothstep(0.01, 0.045, abs(dSrc - 0.13));
  float srcCore = 1.0 - smoothstep(0.0, 0.065, dSrc);
  col = mix(col, vec3(0.15, 0.92, 0.98), clamp(srcRing + srcCore * 0.8, 0.0, 1.0));

  float dLst = length(vXZ - uListener);
  float lstRing = 1.0 - smoothstep(0.01, 0.045, abs(dLst - 0.15));
  float lstCore = 1.0 - smoothstep(0.0, 0.07, dLst);
  col = mix(col, vec3(0.22, 0.96, 0.66), clamp(lstRing + lstCore * 0.85, 0.0, 1.0));

  // Crisp perimeter border fade
  vec2 edge = abs(vXZ) / uHalfSize;
  float border = smoothstep(0.96, 1.0, max(edge.x, edge.y));
  col += vec3(0.15, 0.85, 0.96) * border * (uIsOutdoor > 0.5 ? 0.08 : 0.35);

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
    this.irGrid = new Float32Array(this.T * this.F);
    this.liveGrid = new Float32Array(this.T * this.F);
    this.blendGrid = new Float32Array(this.T * this.F);
    this.specPosArr = new Float32Array(this.T * this.F * 3);
    this.specNormArr = new Float32Array(this.T * this.F * 3);
    this.specMetaArr = new Float32Array(this.T * this.F * 3);
    this.specDirty = false;
    this.lastPushMs = 0;

    this.roomHalf = [1.65, 1.55];
    this.halfH = 0.68;
    this.isOutdoor = false;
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

    // Build 96x96 wave interference mesh
    const N = 96;
    const waveVerts = new Float32Array(N * N * 2);
    const waveIdx = new Uint16Array((N - 1) * (N - 1) * 6);
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const i = (z * N + x) * 2;
        waveVerts[i] = (x / (N - 1)) * 2 - 1;
        waveVerts[i + 1] = (z / (N - 1)) * 2 - 1;
      }
    }
    let ptr = 0;
    for (let z = 0; z < N - 1; z++) {
      for (let x = 0; x < N - 1; x++) {
        const a = z * N + x, b = a + 1, c = a + N, d = c + 1;
        waveIdx[ptr++] = a; waveIdx[ptr++] = c; waveIdx[ptr++] = b;
        waveIdx[ptr++] = b; waveIdx[ptr++] = c; waveIdx[ptr++] = d;
      }
    }
    this.waveGridBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveGridBuf);
    gl.bufferData(gl.ARRAY_BUFFER, waveVerts, gl.STATIC_DRAW);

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

  setRoom(room, irLeft = null, sampleRate = 48000) {
    if (!room) return;
    const rt = room.positions?.length
      ? room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length
      : 0.6;
    this.rt60 = rt;
    this.isOutdoor = room.spaceType === 'outdoor';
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

    if (this.isOutdoor) {
      const maxR = Math.max(hx, hz) * 1.15;
      [0.35, 0.68, 1.0].forEach((f, idx) => {
        const rr = maxR * f;
        const al = 0.45 - idx * 0.1;
        for (let i = 0; i < 40; i++) {
          const a0 = (i / 40) * Math.PI * 2;
          const a1 = ((i + 1) / 40) * Math.PI * 2;
          pushSeg(Math.cos(a0) * rr, floorY, Math.sin(a0) * rr, Math.cos(a1) * rr, floorY, Math.sin(a1) * rr, 0.15, 0.88, 0.96, al);
        }
      });
      for (let i = 0; i < 16; i++) {
        const a0 = -0.65 + (i / 16) * 1.3;
        const a1 = -0.65 + ((i + 1) / 16) * 1.3;
        pushSeg(Math.cos(a0) * maxR, floorY, Math.sin(a0) * maxR, Math.cos(a1) * maxR, floorY, Math.sin(a1) * maxR, 0.98, 0.68, 0.22, 0.65);
        pushSeg(Math.cos(a0) * maxR, ceilY * 0.6, Math.sin(a0) * maxR, Math.cos(a1) * maxR, ceilY * 0.6, Math.sin(a1) * maxR, 0.98, 0.68, 0.22, 0.35);
      }
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.22, 0.96, 0.66, 0.8);
      const tFl = (srcY - floorY) / Math.max(0.05, (srcY - floorY) + (lstY - floorY));
      const gX = this.sourceXZ[0] + (this.listenerXZ[0] - this.sourceXZ[0]) * tFl;
      const gZ = this.sourceXZ[1] + (this.listenerXZ[1] - this.sourceXZ[1]) * tFl;
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], gX, floorY, gZ, 0.62, 0.38, 0.98, 0.55);
      pushSeg(gX, floorY, gZ, this.listenerXZ[0], lstY, this.listenerXZ[1], 0.62, 0.38, 0.98, 0.55);
    } else {
      const c = [0.22, 0.78, 0.95, 0.42];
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

      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.22, 0.96, 0.66, 0.75);
      const tCe = (ceilY - srcY) / Math.max(0.05, (ceilY - srcY) + (ceilY - lstY));
      const cX = this.sourceXZ[0] + (this.listenerXZ[0] - this.sourceXZ[0]) * tCe;
      const cZ = this.sourceXZ[1] + (this.listenerXZ[1] - this.sourceXZ[1]) * tCe;
      pushSeg(this.sourceXZ[0], srcY, this.sourceXZ[1], cX, ceilY, cZ, 0.62, 0.38, 0.98, 0.48);
      pushSeg(cX, ceilY, cZ, this.listenerXZ[0], lstY, this.listenerXZ[1], 0.62, 0.38, 0.98, 0.48);
    }

    pushSeg(this.sourceXZ[0], floorY, this.sourceXZ[1], this.sourceXZ[0], srcY, this.sourceXZ[1], 0.15, 0.92, 0.98, 0.95);
    pushSeg(this.listenerXZ[0], floorY, this.listenerXZ[1], this.listenerXZ[0], lstY, this.listenerXZ[1], 0.20, 0.95, 0.65, 0.95);
    const otherSeat = this.activeSeat === 'B' ? this.seatAXZ : this.seatBXZ;
    pushSeg(otherSeat[0], floorY, otherSeat[1], otherSeat[0], srcY, otherSeat[1], 0.98, 0.68, 0.22, 0.75);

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

  render(nowSec) {
    const gl = this.gl;
    if (!gl) return;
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
    gl.clearColor(0.03, 0.04, 0.08, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const pulseAge = nowSec - this.pulseStart;
    const maxPulseAge = Math.max(0.28, this.rt60 * 1.1);
    const activeAmp = (pulseAge >= 0 && pulseAge < maxPulseAge) ? this.pulseAmp : 0.0;
    const scanFrac = pulseAge >= 0 && pulseAge < 2.2 ? pulseAge / 1.8 : -1.0;

    // Sync wave energy envelope with live audio + room RT60 decay (calm when silent)
    const dt = this.lastRenderTime > 0 ? Math.min(0.1, Math.max(0.001, nowSec - this.lastRenderTime)) : 0.016;
    this.lastRenderTime = nowSec;
    const liveRms = Math.min(1.2, this.audio[3] * 1.4);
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

    // 1. Render True 3D Volumetric Room Wave Field (X * Y * Z) + 3D Room Architecture Lines
    if (this.viewMode === 'wave') {
      const floorY = -this.halfH * 0.45;
      const ceilY = floorY + this.halfH * 1.65;
      const srcY = floorY + (ceilY - floorY) * this.sourceYNorm;
      const lstY = floorY + (ceilY - floorY) * this.elevationBoost;
      const slices = this.isOutdoor
        ? [[floorY, 0.34], [lstY, 0.88]]
        : [[floorY, 0.26], [lstY, 0.84], [ceilY * 0.92, 0.24]];

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.waveProg);

      const gLoc = gl.getAttribLocation(this.waveProg, 'aGrid');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.waveGridBuf);
      gl.enableVertexAttribArray(gLoc);
      gl.vertexAttribPointer(gLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniformMatrix4fv(gl.getUniformLocation(this.waveProg, 'uMVP'), false, mvp);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uHalfSize'), this.roomHalf);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uSource'), this.sourceXZ);
      gl.uniform2fv(gl.getUniformLocation(this.waveProg, 'uListener'), this.listenerXZ);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uTime'), nowSec);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uPulseAge'), pulseAge);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uPulseAmp'), activeAmp);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uRT60'), this.rt60);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uHalfH'), this.halfH);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uSourceY'), srcY);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uIsOutdoor'), this.isOutdoor ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uWallReflect'), this.wallReflect);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uDamping'), this.damping);
      gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uWaveEnergy'), this.waveEnergy);
      gl.uniform3fv(gl.getUniformLocation(this.waveProg, 'uModeParams'), this.modeParams);
      gl.uniform4f(gl.getUniformLocation(this.waveProg, 'uEnv0'), this.liveEnv[0], this.liveEnv[1], this.liveEnv[2], this.liveEnv[3]);
      gl.uniform4f(gl.getUniformLocation(this.waveProg, 'uEnv1'), this.liveEnv[4], this.liveEnv[5], this.liveEnv[6], this.liveEnv[7]);
      gl.uniform4f(gl.getUniformLocation(this.waveProg, 'uEnv2'), this.liveEnv[8], this.liveEnv[9], this.liveEnv[10], this.liveEnv[11]);
      gl.uniform4f(gl.getUniformLocation(this.waveProg, 'uEnv3'), this.liveEnv[12], this.liveEnv[13], this.liveEnv[14], this.liveEnv[15]);
      gl.uniform4fv(gl.getUniformLocation(this.waveProg, 'uAudio'), this.audio);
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
      slices.forEach(([sliceY, alpha], idx) => {
        gl.depthMask(idx === 0);
        gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uSliceY'), sliceY);
        gl.uniform1f(gl.getUniformLocation(this.waveProg, 'uAlpha'), alpha);
        gl.drawElements(gl.TRIANGLES, this.waveIdxCount, gl.UNSIGNED_SHORT, 0);
      });
      gl.depthMask(true);
      gl.disableVertexAttribArray(gLoc);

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
          for (let i = 0; i < this.blendGrid.length; i++) {
            this.blendGrid[i] = Math.min(1.0, this.irGrid[i] * 0.22 + this.liveGrid[i] * 0.95);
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
