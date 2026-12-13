// Zero-dependency WebGL 3D Holographic Acoustic Engine (GLSL ES 1.00)

const POINT_VS = `
precision highp float;
attribute vec3 aPos;
attribute float aKind; // 0 = volume, 1 = boundary, 2 = corner/modal, 3 = beacon

uniform mat4 uMVP;
uniform vec3 uRoomHalf;
uniform vec3 uSource;
uniform vec3 uListener;
uniform float uTime;
uniform float uPulseAge;
uniform float uPulseAmp;
uniform float uRT60;
uniform float uPointScale;
uniform vec4 uAudio;   // x: bass, y: mid, z: high, w: rms
uniform vec4 uLayers;  // x: cloud, y: waveInterference, z: echoRays, w: resonanceModes

varying vec4 vColor;

float waveAt(vec3 p, vec3 src, float freq, float speed) {
  float d = length(p - src);
  float atten = 1.0 / (1.0 + d * 0.85);
  return sin(d * freq - uTime * speed) * atten;
}

float shellAt(vec3 p, vec3 src, float radius, float width) {
  float d = length(p - src);
  float diff = (d - radius) / max(0.06, width);
  return exp(-diff * diff);
}

void main() {
  if (uLayers.x < 0.5 && aKind < 2.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = vec4(0.0);
    return;
  }

  vec3 p = aPos * uRoomHalf;
  vec3 normP = (p + uRoomHalf) / max(vec3(0.001), 2.0 * uRoomHalf);

  // 1. Live 3D Wave Interference (direct + 6 first-order image-source walls)
  float interf = 0.0;
  if (uLayers.y > 0.5) {
    float k = 12.0 + uAudio.z * 10.0;
    float spd = 5.5 + uAudio.y * 3.0;
    interf += waveAt(p, uSource, k, spd) * 1.15;
    interf += waveAt(p, vec3(-2.0 * uRoomHalf.x - uSource.x, uSource.y, uSource.z), k, spd) * 0.55;
    interf += waveAt(p, vec3( 2.0 * uRoomHalf.x - uSource.x, uSource.y, uSource.z), k, spd) * 0.55;
    interf += waveAt(p, vec3(uSource.x, -2.0 * uRoomHalf.y - uSource.y, uSource.z), k, spd) * 0.50;
    interf += waveAt(p, vec3(uSource.x,  2.0 * uRoomHalf.y - uSource.y, uSource.z), k, spd) * 0.45;
    interf += waveAt(p, vec3(uSource.x, uSource.y, -2.0 * uRoomHalf.z - uSource.z), k, spd) * 0.55;
    interf += waveAt(p, vec3(uSource.x, uSource.y,  2.0 * uRoomHalf.z - uSource.z), k, spd) * 0.55;
  }

  // 2. Expanding 3D Shockwave + Reflected Echo Shells
  float shock = 0.0;
  if (uPulseAmp > 0.01 && uPulseAge >= 0.0) {
    float r = uPulseAge * 3.2;
    float decay = exp(-uPulseAge / max(0.35, uRT60 * 0.65)) * uPulseAmp;
    shock += shellAt(p, uSource, r, 0.22) * decay * 1.3;
    shock += shellAt(p, vec3(-2.0 * uRoomHalf.x - uSource.x, uSource.y, uSource.z), r, 0.28) * decay * 0.75;
    shock += shellAt(p, vec3( 2.0 * uRoomHalf.x - uSource.x, uSource.y, uSource.z), r, 0.28) * decay * 0.75;
    shock += shellAt(p, vec3(uSource.x, uSource.y, -2.0 * uRoomHalf.z - uSource.z), r, 0.28) * decay * 0.75;
    shock += shellAt(p, vec3(uSource.x, uSource.y,  2.0 * uRoomHalf.z - uSource.z), r, 0.28) * decay * 0.75;
  }

  // 3. 3D Room Eigenmodes / Standing Wave Pressure
  float modal = 0.0;
  if (uLayers.w > 0.5) {
    float m1 = cos(2.0 * 3.14159 * normP.x) * cos(1.0 * 3.14159 * normP.z);
    float m2 = cos(1.0 * 3.14159 * normP.x) * cos(2.0 * 3.14159 * normP.y) * cos(2.0 * 3.14159 * normP.z);
    modal = abs(m1 * 0.6 + m2 * 0.4) * (0.28 + uAudio.x * 1.15);
  }

  // Subtle vertical displacement on wave crests
  float energy = clamp(abs(interf) * 0.35 + shock * 1.2 + modal * 0.55 + uAudio.w * 0.45, 0.0, 2.0);
  vec3 displaced = p + vec3(0.0, (interf * 0.045 + shock * 0.09) * (0.4 + uAudio.w * 1.4), 0.0);

  vec4 clip = uMVP * vec4(displaced, 1.0);
  gl_Position = clip;

  float depthFactor = clamp(3.2 / max(0.6, clip.w), 0.4, 3.2);
  float baseSz = aKind > 2.5 ? 7.5 : (aKind > 0.5 ? 2.6 : 2.1);
  gl_PointSize = clamp((baseSz + energy * 3.4) * depthFactor * uPointScale, 1.5, 18.0);

  vec3 cCyan   = vec3(0.15, 0.88, 0.96);
  vec3 cViolet = vec3(0.62, 0.38, 0.98);
  vec3 cAmber  = vec3(0.98, 0.68, 0.22);
  vec3 cMint   = vec3(0.20, 0.92, 0.64);

  vec3 col = mix(cViolet * 0.55, cCyan, clamp(abs(interf) * 0.45 + 0.18, 0.0, 1.0));
  col = mix(col, cViolet, clamp(modal * 0.75, 0.0, 0.85));
  col = mix(col, cAmber, clamp(shock * 1.15, 0.0, 1.0));

  float nearListener = 1.0 - smoothstep(0.0, 0.48, length(p - uListener));
  col = mix(col, cMint, nearListener * 0.65);

  float alpha = aKind > 0.5 ? (0.18 + energy * 0.48) : (0.07 + energy * 0.42);
  if (aKind > 2.5) {
    col = cMint;
    alpha = 0.95;
  }
  vColor = vec4(col, clamp(alpha, 0.03, 0.95));
}
`;

const POINT_FS = `
precision mediump float;
varying vec4 vColor;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float soft = exp(-r2 * 14.0);
  gl_FragColor = vec4(vColor.rgb, vColor.a * soft);
}
`;

const LINE_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec4 aColor;
uniform mat4 uMVP;
varying vec4 vColor;
void main() {
  gl_Position = uMVP * vec4(aPos, 1.0);
  vColor = aColor;
}
`;

const LINE_FS = `
precision mediump float;
varying vec4 vColor;
void main() {
  gl_FragColor = vColor;
}
`;

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export class HoloAcousticEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true })
      || canvas.getContext('experimental-webgl', { alpha: true, antialias: true });

    this.yaw = 0.62;
    this.pitch = 0.42;
    this.distance = 4.35;
    this.targetYaw = 0.62;
    this.targetPitch = 0.42;
    this.targetDistance = 4.35;
    this.autoOrbit = true;

    this.layers = {
      cloud: true,
      wave: true,
      rays: true,
      modes: true
    };

    this.roomHalf = [1.45, 0.85, 1.75];
    this.sourcePos = [0, -0.35, -1.0];
    this.listenerPos = [0, -0.25, 0.35];
    this.listenerHeight = 0.35; // 0..1 normalized room height
    this.rt60 = 0.6;
    this.positions = [];

    this.audio = [0, 0, 0, 0];
    this.pulseStart = -10;
    this.pulseAmp = 0;

    if (!this.gl) return;
    this.initGL();
    this.bindPointerOrbit();
  }

  compile(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('Shader error:', gl.getShaderInfoLog(s));
    }
    return s;
  }

  link(vsSrc, fsSrc) {
    const gl = this.gl;
    const prog = gl.createProgram();
    gl.attachShader(prog, this.compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, this.compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    return prog;
  }

  initGL() {
    const gl = this.gl;
    this.ptProg = this.link(POINT_VS, POINT_FS);
    this.lnProg = this.link(LINE_VS, LINE_FS);

    // Generate 12,500 volumetric + wall + corner modal points in [-1, 1]^3
    const totalPts = 12500;
    const posArr = new Float32Array(totalPts * 3);
    const kindArr = new Float32Array(totalPts);

    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < totalPts; i++) {
      let x = rnd() * 2 - 1;
      let y = rnd() * 2 - 1;
      let z = rnd() * 2 - 1;
      let kind = 0.0;

      if (i >= 8500 && i < 11000) {
        // Wall & floor boundary shell
        kind = 1.0;
        const face = i % 6;
        if (face === 0) y = -0.98;
        else if (face === 1) y = 0.98;
        else if (face === 2) x = -0.98;
        else if (face === 3) x = 0.98;
        else if (face === 4) z = -0.98;
        else z = 0.98;
      } else if (i >= 11000) {
        // Corner bass-pressure clusters
        kind = 2.0;
        const sx = rnd() > 0.5 ? 1 : -1;
        const sy = rnd() > 0.5 ? 1 : -1;
        const sz = rnd() > 0.5 ? 1 : -1;
        x = sx * (0.65 + rnd() * 0.34);
        y = sy * (0.55 + rnd() * 0.44);
        z = sz * (0.65 + rnd() * 0.34);
      }

      posArr[i * 3] = x;
      posArr[i * 3 + 1] = y;
      posArr[i * 3 + 2] = z;
      kindArr[i] = kind;
    }

    this.pointCount = totalPts;
    this.ptPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, posArr, gl.STATIC_DRAW);

    this.ptKindBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptKindBuf);
    gl.bufferData(gl.ARRAY_BUFFER, kindArr, gl.STATIC_DRAW);

    this.linePosBuf = gl.createBuffer();
    this.lineColBuf = gl.createBuffer();
    this.pulseDotBuf = gl.createBuffer();
    this.pulseDotColBuf = gl.createBuffer();
  }

  bindPointerOrbit() {
    const c = this.canvas;
    let dragging = false;
    let lastX = 0, lastY = 0;

    c.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      this.targetYaw -= dx * 0.008;
      this.targetPitch = Math.max(-1.2, Math.min(1.25, this.targetPitch + dy * 0.007));
    });
    c.addEventListener('pointerup', () => { dragging = false; });
    c.addEventListener('pointercancel', () => { dragging = false; });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetDistance = Math.max(1.6, Math.min(8.5, this.targetDistance + e.deltaY * 0.003));
    }, { passive: false });
  }

  resetView() {
    this.targetYaw = 0.62;
    this.targetPitch = 0.42;
    this.targetDistance = 4.35;
  }

  setRoom(room) {
    if (!room) return;
    const rt = room.positions?.length
      ? room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length
      : 0.6;
    this.rt60 = rt;

    // Map acoustic decay into room scale proportions (studio -> cathedral)
    const scale = Math.max(0.85, Math.min(1.65, 0.85 + Math.log10(1 + rt * 1.6) * 0.95));
    this.roomHalf = [1.2 * scale, 0.72 * scale, 1.45 * scale];
    this.positions = room.positions || [];

    const [hx, hy, hz] = this.roomHalf;
    this.sourcePos = [
      (room.speakerX * 2 - 1) * hx * 0.9,
      -hy * 0.25,
      (room.speakerY * 2 - 1) * hz * 0.9
    ];
    this.listenerPos = [
      (room.listenerX * 2 - 1) * hx * 0.9,
      (this.listenerHeight * 2 - 1) * hy * 0.78,
      (room.listenerY * 2 - 1) * hz * 0.9
    ];
  }

  setListenerHeight(hNorm) {
    this.listenerHeight = Math.max(0.08, Math.min(0.92, hNorm));
    const hy = this.roomHalf[1];
    this.listenerPos[1] = (this.listenerHeight * 2 - 1) * hy * 0.78;
  }

  setLayers(layers) {
    this.layers = { ...this.layers, ...layers };
  }

  triggerPulse(strength = 1.0) {
    this.pulseStart = performance.now() / 1000;
    this.pulseAmp = Math.min(1.5, Math.max(0.5, strength));
  }

  updateAudio(bass, mid, high, rms) {
    this.audio[0] = this.audio[0] * 0.7 + bass * 0.3;
    this.audio[1] = this.audio[1] * 0.7 + mid * 0.3;
    this.audio[2] = this.audio[2] * 0.7 + high * 0.3;
    this.audio[3] = this.audio[3] * 0.65 + rms * 0.35;
  }

  buildDynamicLines(timeSec) {
    const [hx, hy, hz] = this.roomHalf;
    const pos = [];
    const col = [];
    const pushLine = (a, b, ca, cb = ca) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      col.push(ca[0], ca[1], ca[2], ca[3], cb[0], cb[1], cb[2], cb[3]);
    };

    // 1. Holographic 3D room wireframe cage
    const cBox = [0.15, 0.88, 0.96, 0.32];
    const corners = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz],
      [-hx,  hy, -hz], [hx,  hy, -hz], [hx,  hy, hz], [-hx,  hy, hz]
    ];
    [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([i, j]) => {
      pushLine(corners[i], corners[j], cBox);
    });

    // Floor perspective grid
    const cGrid = [0.62, 0.38, 0.98, 0.16];
    for (let g = -3; g <= 3; g++) {
      const fx = (g / 4) * hx;
      const fz = (g / 4) * hz;
      pushLine([fx, -hy, -hz], [fx, -hy, hz], cGrid);
      pushLine([-hx, -hy, fz], [hx, -hy, fz], cGrid);
    }

    // 2. 3D Source & Listener orbital rings + drop stems
    const addBeaconRing = (center, r, color) => {
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        pushLine(
          [center[0] + Math.cos(a0) * r, center[1], center[2] + Math.sin(a0) * r],
          [center[0] + Math.cos(a1) * r, center[1], center[2] + Math.sin(a1) * r],
          color
        );
      }
      pushLine(center, [center[0], -hy, center[2]], [color[0], color[1], color[2], 0.3]);
    };

    addBeaconRing(this.sourcePos, 0.14 + this.audio[3] * 0.12, [0.15, 0.88, 0.96, 0.9]);
    addBeaconRing(this.listenerPos, 0.16, [0.20, 0.92, 0.64, 0.95]);

    // Captured spot markers on floor
    for (const sp of this.positions) {
      const px = (sp.x * 2 - 1) * hx * 0.9;
      const pz = (sp.y * 2 - 1) * hz * 0.9;
      addBeaconRing([px, -hy + 0.02, pz], 0.07, [0.98, 0.68, 0.22, 0.75]);
    }

    // 3. 3D Ray-traced direct & 6-wall bounce echo paths + moving photon pulses
    const photonPos = [];
    const photonCol = [];
    if (this.layers.rays) {
      const s = this.sourcePos;
      const l = this.listenerPos;
      pushLine(s, l, [0.20, 0.92, 0.64, 0.85]);

      const wallBounces = [
        [-hx, (s[1] + l[1]) * 0.5, (s[2] + l[2]) * 0.5], // Left wall
        [ hx, (s[1] + l[1]) * 0.5, (s[2] + l[2]) * 0.5], // Right wall
        [(s[0] + l[0]) * 0.5, -hy, (s[2] + l[2]) * 0.5], // Floor
        [(s[0] + l[0]) * 0.5,  hy, (s[2] + l[2]) * 0.5], // Ceiling
        [(s[0] + l[0]) * 0.5, (s[1] + l[1]) * 0.5, -hz], // Front wall
        [(s[0] + l[0]) * 0.5, (s[1] + l[1]) * 0.5,  hz]  // Back wall
      ];

      const boost = Math.min(0.95, 0.38 + this.audio[3] * 1.4);
      wallBounces.forEach((b, idx) => {
        pushLine(s, b, [0.62, 0.38, 0.98, boost], [0.98, 0.68, 0.22, boost]);
        pushLine(b, l, [0.98, 0.68, 0.22, boost], [0.20, 0.92, 0.64, boost]);

        // Traveling echo photon along s -> b -> l
        const ph = (timeSec * (0.7 + this.audio[3] * 1.2) + idx * 0.16) % 1.0;
        const pt = ph < 0.5
          ? [s[0] + (b[0] - s[0]) * ph * 2, s[1] + (b[1] - s[1]) * ph * 2, s[2] + (b[2] - s[2]) * ph * 2]
          : [b[0] + (l[0] - b[0]) * (ph - 0.5) * 2, b[1] + (l[1] - b[1]) * (ph - 0.5) * 2, b[2] + (l[2] - b[2]) * (ph - 0.5) * 2];
        photonPos.push(pt[0], pt[1], pt[2]);
        photonCol.push(1.0);
      });

      // Add source and listener glow core points
      photonPos.push(s[0], s[1], s[2], l[0], l[1], l[2]);
      photonCol.push(1.0, 1.0);
    }

    return {
      pos: new Float32Array(pos),
      col: new Float32Array(col),
      photonPos: new Float32Array(photonPos),
      photonKind: new Float32Array(photonCol.length).fill(3.0)
    };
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

    if (this.autoOrbit) this.targetYaw += 0.0032;
    this.yaw += (this.targetYaw - this.yaw) * 0.12;
    this.pitch += (this.targetPitch - this.pitch) * 0.12;
    this.distance += (this.targetDistance - this.distance) * 0.12;

    const eye = [
      Math.cos(this.pitch) * Math.sin(this.yaw) * this.distance,
      Math.sin(this.pitch) * this.distance,
      Math.cos(this.pitch) * Math.cos(this.yaw) * this.distance
    ];
    const proj = mat4Perspective(0.85, w / h, 0.1, 40.0);
    const view = mat4LookAt(eye, [0, -0.05, 0], [0, 1, 0]);
    const mvp = mat4Mul(proj, view);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0.03, 0.04, 0.08, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.disable(gl.DEPTH_TEST);

    const pulseAge = nowSec - this.pulseStart;
    const activeAmp = pulseAge < 4.5 ? this.pulseAmp : 0.0;

    // 1. Draw volumetric 3D point cloud
    gl.useProgram(this.ptProg);
    const aPosLoc = gl.getAttribLocation(this.ptProg, 'aPos');
    const aKindLoc = gl.getAttribLocation(this.ptProg, 'aKind');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptPosBuf);
    gl.enableVertexAttribArray(aPosLoc);
    gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptKindBuf);
    gl.enableVertexAttribArray(aKindLoc);
    gl.vertexAttribPointer(aKindLoc, 1, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.ptProg, 'uMVP'), false, mvp);
    gl.uniform3fv(gl.getUniformLocation(this.ptProg, 'uRoomHalf'), this.roomHalf);
    gl.uniform3fv(gl.getUniformLocation(this.ptProg, 'uSource'), this.sourcePos);
    gl.uniform3fv(gl.getUniformLocation(this.ptProg, 'uListener'), this.listenerPos);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, 'uTime'), nowSec);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, 'uPulseAge'), pulseAge);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, 'uPulseAmp'), activeAmp);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, 'uRT60'), this.rt60);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, 'uPointScale'), dpr);
    gl.uniform4fv(gl.getUniformLocation(this.ptProg, 'uAudio'), this.audio);
    gl.uniform4f(
      gl.getUniformLocation(this.ptProg, 'uLayers'),
      this.layers.cloud ? 1 : 0,
      this.layers.wave ? 1 : 0,
      this.layers.rays ? 1 : 0,
      this.layers.modes ? 1 : 0
    );

    gl.drawArrays(gl.POINTS, 0, this.pointCount);

    // 2. Draw 3D room wireframe, 6-wall bounce rays, and moving echo photons
    const geom = this.buildDynamicLines(nowSec);
    if (geom.photonKind.length > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pulseDotBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geom.photonPos, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.pulseDotColBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geom.photonKind, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(aKindLoc, 1, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.POINTS, 0, geom.photonKind.length);
    }

    gl.disableVertexAttribArray(aKindLoc);

    gl.useProgram(this.lnProg);
    const lPosLoc = gl.getAttribLocation(this.lnProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lnProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geom.col, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lnProg, 'uMVP'), false, mvp);
    gl.drawArrays(gl.LINES, 0, geom.pos.length / 3);
    gl.disableVertexAttribArray(lColLoc);
  }
}
