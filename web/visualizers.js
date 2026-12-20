const THEME = {
  bg: '#0d0c0a',
  card: '#161411',
  cyan: '#d9913b',
  violet: '#c94b2d',
  amber: '#e8b04b',
  mint: '#5da889'
};

function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(100, Math.floor(rect.width));
  const h = Math.max(80, Math.floor(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function drawWaveOrb(canvas, level, spectrum, waveform, isActive, t, countdownSec = 0) {
  const { ctx, w, h } = setupCanvas(canvas);
  const cx = w * 0.5, cy = h * 0.5;
  const baseR = Math.min(w, h) * 0.27;
  const energy = Math.max(0.1, level || 0);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Multi-layered radial plasma glow
  const glowR = baseR * (1.6 + energy * 0.6);
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
  grad.addColorStop(0, `rgba(38, 224, 245, ${isActive ? 0.34 : 0.14})`);
  grad.addColorStop(0.45, `rgba(158, 97, 250, ${isActive ? 0.20 : 0.07})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing concentric wave rings
  for (let ring = 0; ring < 4; ring++) {
    const phase = (t * (isActive ? 0.95 : 0.45) + ring * 0.25) % 1;
    const r = baseR * 0.85 + phase * baseR * (1.2 + energy * 0.7);
    const alpha = (1 - phase) * (isActive ? 0.6 : 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = ring % 2 === 0 ? `rgba(38,224,245,${alpha})` : `rgba(158,97,250,${alpha})`;
    ctx.lineWidth = isActive ? 2.2 : 1.1;
    ctx.stroke();
  }

  // Dual counter-rotating organic harmonic ribbons
  for (let layer = 0; layer < 2; layer++) {
    const dir = layer === 0 ? 1 : -1;
    ctx.beginPath();
    const pts = 72;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const specIdx = i % Math.max(1, spectrum.length);
      const specBoost = isActive ? spectrum[specIdx] * 18 : 0;
      const wobble = Math.sin(a * (3 + layer * 2) + t * 2.5 * dir) * (4 + energy * 14) + specBoost;
      const r = baseR * (0.94 + layer * 0.08) + wobble;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = layer === 0 ? 'rgba(38,224,245,0.75)' : 'rgba(51,235,163,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Radial neon spectrum petals
  const barCount = Math.max(1, spectrum.length);
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < barCount; i++) {
    const ang = (i / barCount) * Math.PI * 2 - Math.PI / 2;
    const mag = isActive ? spectrum[i] : 0.10 + 0.06 * Math.sin(t * 2.4 + i * 0.35);
    const inner = baseR * 0.96;
    const outer = inner + mag * baseR * 0.88;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(51,235,163,0.8)' : (i % 2 === 0 ? 'rgba(38,224,245,0.85)' : 'rgba(158,97,250,0.85)');
    ctx.stroke();
  }

  // Core glowing waveform
  const wCount = Math.max(2, waveform.length);
  const waveW = baseR * 1.45;
  ctx.beginPath();
  for (let i = 0; i < wCount; i++) {
    const x = cx - waveW * 0.5 + (i / (wCount - 1)) * waveW;
    const s = isActive ? waveform[i] : Math.sin(t * 4.2 + i * 0.25) * 0.14;
    const y = cy + s * baseR * 0.44;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // Countdown ring when user is walking to position
  if (countdownSec > 0) {
    ctx.save();
    ctx.strokeStyle = THEME.amber;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (countdownSec % 1 || 1));
    ctx.stroke();
    ctx.restore();
  }
}

export function drawWaterfall3D(canvas, spectrumDb, bandRT60, specData = null) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.fillStyle = '#1a1917';
  ctx.fillRect(0, 0, w, h);

  const hasRealSTFT = specData && specData.grid && specData.timeSlices > 4 && specData.freqBins > 8;
  const totalTimeSlices = hasRealSTFT ? specData.timeSlices : 28;
  const slices = hasRealSTFT ? Math.min(64, totalTimeSlices) : 28;
  const bins = hasRealSTFT ? specData.freqBins : Math.max(8, spectrumDb.length);
  const leftMargin = 16;
  const usableW = w - 32;
  const depthX = Math.min(54, w * 0.14);
  const depthY = h * 0.38;
  const baseBottom = h - 22;
  const sliceW = usableW - depthX * 0.9;
  const peakH = h * 0.46;

  // Perspective floor grid
  ctx.strokeStyle = 'rgba(246,243,238,0.09)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 5; g++) {
    const f = g / 5;
    ctx.beginPath();
    ctx.moveTo(leftMargin + f * sliceW, baseBottom);
    ctx.lineTo(leftMargin + depthX + f * sliceW, baseBottom - depthY);
    ctx.stroke();
  }
  for (let r = 0; r <= 3; r++) {
    const df = r / 3;
    const xO = leftMargin + df * depthX;
    const yB = baseBottom - df * depthY;
    ctx.beginPath();
    ctx.moveTo(xO, yB);
    ctx.lineTo(xO + sliceW, yB);
    ctx.stroke();
  }

  for (let s = slices - 1; s >= 0; s--) {
    const depthFrac = s / Math.max(1, slices - 1);
    const srcT = hasRealSTFT ? Math.min(totalTimeSlices - 1, Math.round(depthFrac * (totalTimeSlices - 1))) : s;
    const xOff = leftMargin + depthFrac * depthX;
    const yBase = baseBottom - depthFrac * depthY;

    ctx.beginPath();
    ctx.moveTo(xOff, yBase);
    const pts = [];
    for (let b = 0; b < bins; b++) {
      const bFrac = b / Math.max(1, bins - 1);
      let norm;
      if (hasRealSTFT) {
        norm = specData.grid[srcT * bins + b];
        // Slight visual lift so fine resonant tails stand out clearly above the floor
        norm = Math.pow(Math.max(0, Math.min(1, norm)), 0.88);
      } else {
        const bandIdx = Math.min(Math.max(0, Math.floor(bFrac * ((bandRT60.length || 1) - 1))), (bandRT60.length || 1) - 1);
        const localRT = bandRT60.length ? bandRT60[bandIdx] : 0.6;
        const timeSec = depthFrac * Math.max(0.4, Math.min(2.6, localRT));
        const decayDb = -60 * (timeSec / Math.max(0.2, localRT));
        const rawDb = spectrumDb[Math.min(b, spectrumDb.length - 1)];
        const levelDb = Math.max(-80, Math.min(0, rawDb + decayDb * 0.45));
        norm = (levelDb + 80) / 80;
      }
      const x = xOff + bFrac * sliceW;
      const y = yBase - norm * peakH;
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(xOff + sliceW, yBase);
    ctx.closePath();

    const skirtGrad = ctx.createLinearGradient(0, yBase - peakH, 0, yBase);
    skirtGrad.addColorStop(0, `rgba(196,98,54,${0.22 - depthFrac * 0.14})`);
    skirtGrad.addColorStop(1, 'rgba(26,25,23,0.92)');
    ctx.fillStyle = skirtGrad;
    ctx.fill();

    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    // Architectural Editorial ridge ramp: crisp terracotta/amber front → muted sage tail
    const hue = 18 + depthFrac * 128;
    const sat = 72 - depthFrac * 34;
    const lit = 64 - depthFrac * 20;
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${lit}%, ${0.95 - depthFrac * 0.35})`;
    ctx.lineWidth = s === 0 ? 1.9 : 0.95;
    ctx.stroke();
  }

  // Frequency axis markers (25 Hz .. 18 kHz log scale)
  ctx.fillStyle = 'rgba(246,243,238,0.62)';
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const freqLabels = hasRealSTFT
    ? [['40Hz', 0.07], ['125Hz', 0.24], ['500Hz', 0.45], ['2kHz', 0.66], ['8kHz', 0.87]]
    : [['60Hz', 0.05], ['250Hz', 0.28], ['1kHz', 0.52], ['4kHz', 0.76], ['16kHz', 0.96]];
  freqLabels.forEach(([lbl, frac]) => {
    ctx.fillText(lbl, leftMargin + frac * sliceW, h - 5);
  });

  if (hasRealSTFT) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(246,243,238,0.5)';
    ctx.fillText(`0s`, leftMargin + sliceW + 10, baseBottom);
    ctx.fillText(`${specData.durationSec.toFixed(1)}s`, leftMargin + depthX + sliceW + 6, baseBottom - depthY + 4);
  }
}

export function drawETCRadar(canvas, etcEnvelope, reflections) {
  const { ctx, w, h } = setupCanvas(canvas);
  const padX = 14, padY = 18, plotW = w - padX * 2, plotH = h - padY * 2;

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let step = 0; step <= 4; step++) {
    const y = padY + (step / 4) * plotH;
    ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(w - padX, y); ctx.stroke();
  }
  if (!etcEnvelope || etcEnvelope.length < 2) return;

  ctx.beginPath();
  ctx.moveTo(padX, padY + plotH);
  const pts = [];
  etcEnvelope.forEach((db, i) => {
    const x = padX + (i / (etcEnvelope.length - 1)) * plotW;
    const norm = Math.max(0, Math.min(1, (db + 80) / 80));
    const y = padY + (1 - norm) * plotH;
    pts.push([x, y]);
    ctx.lineTo(x, y);
  });
  ctx.lineTo(padX + plotW, padY + plotH);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, padY, 0, padY + plotH);
  grad.addColorStop(0, 'rgba(38,224,245,0.42)');
  grad.addColorStop(1, 'rgba(158,97,250,0.03)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (const peak of reflections || []) {
    const x = padX + Math.max(0, Math.min(1, peak.timeMs / 600)) * plotW;
    const y = padY + (1 - Math.max(0, Math.min(1, (peak.amplitudeDb + 80) / 80))) * plotH;
    ctx.save();
    ctx.shadowColor = THEME.amber; ctx.shadowBlur = 8;
    ctx.fillStyle = THEME.amber;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = THEME.amber;
    ctx.fillText(`${peak.distanceMeters.toFixed(1)}m`, Math.min(w - 26, Math.max(26, x)), Math.max(12, y - 9));
  }
}

export function drawFrequencyResonance(canvas, spectrumDb) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.fillStyle = '#1a1917';
  ctx.fillRect(0, 0, w, h);
  if (!spectrumDb || spectrumDb.length < 2) return;

  const padL = 32, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const fMin = 30, fMax = 18000;
  const freqToX = (f) => padL + (Math.log(f / fMin) / Math.log(fMax / fMin)) * plotW;

  // Horizontal dB gridlines (0, -20, -40, -60, -80 dB)
  ctx.font = '500 9px ui-monospace, monospace';
  ctx.textAlign = 'right';
  [0, -20, -40, -60, -80].forEach((db) => {
    const y = padT + (1 - (db + 80) / 80) * plotH;
    ctx.strokeStyle = 'rgba(246,243,238,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillStyle = 'rgba(246,243,238,0.48)';
    ctx.fillText(`${db}`, padL - 5, y + 3);
  });

  // Vertical log frequency gridlines
  ctx.textAlign = 'center';
  [[50, '50'], [125, '125'], [250, '250'], [500, '500'], [1000, '1k'], [2000, '2k'], [4000, '4k'], [8000, '8k'], [16000, '16k']].forEach(([f, lbl]) => {
    const x = freqToX(f);
    if (x < padL || x > w - padR) return;
    ctx.strokeStyle = 'rgba(246,243,238,0.07)';
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
    ctx.fillStyle = 'rgba(246,243,238,0.52)';
    ctx.fillText(lbl, x, h - 5);
  });

  // Area fill under high-resolution curve
  let maxIdx = 0;
  const pts = [];
  for (let i = 0; i < spectrumDb.length; i++) {
    const db = spectrumDb[i];
    if (db > spectrumDb[maxIdx]) maxIdx = i;
    const x = padL + (i / (spectrumDb.length - 1)) * plotW;
    const y = padT + (1 - Math.max(0, Math.min(1, (db + 80) / 80))) * plotH;
    pts.push([x, y]);
  }

  ctx.beginPath();
  ctx.moveTo(pts[0][0], padT + plotH);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], padT + plotH);
  ctx.closePath();
  const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  areaGrad.addColorStop(0, 'rgba(217,130,91,0.34)');
  areaGrad.addColorStop(1, 'rgba(26,25,23,0.04)');
  ctx.fillStyle = areaGrad;
  ctx.fill();

  const lineGrad = ctx.createLinearGradient(padL, 0, w - padR, 0);
  lineGrad.addColorStop(0, '#d9825b');
  lineGrad.addColorStop(0.5, '#e8b86d');
  lineGrad.addColorStop(1, '#66b894');

  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Peak marker & exact frequency label
  const peakFreq = fMin * Math.pow(fMax / fMin, maxIdx / Math.max(1, spectrumDb.length - 1));
  const peakLabel = peakFreq >= 1000 ? `${(peakFreq / 1000).toFixed(2)} kHz` : `${Math.round(peakFreq)} Hz`;
  const [mx, my] = pts[maxIdx];
  ctx.fillStyle = '#e8b86d';
  ctx.beginPath(); ctx.arc(mx, my, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.font = '600 9.5px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(246,243,238,0.85)';
  ctx.fillText(`Peak ${peakLabel} · ${spectrumDb.length} bands (32k FFT)`, w - padR, padT - 4);
}

function wallIntersection(mirror, listener, wallIdx, w, h) {
  const dx = listener.x - mirror.x, dy = listener.y - mirror.y;
  if (wallIdx === 0 && Math.abs(dx) > 1) { const t = -mirror.x / dx, y = mirror.y + t * dy; return t > 0 && t < 1 && y >= 0 && y <= h ? { x: 0, y } : null; }
  if (wallIdx === 1 && Math.abs(dx) > 1) { const t = (w - mirror.x) / dx, y = mirror.y + t * dy; return t > 0 && t < 1 && y >= 0 && y <= h ? { x: w, y } : null; }
  if (wallIdx === 2 && Math.abs(dy) > 1) { const t = -mirror.y / dy, x = mirror.x + t * dx; return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: 0 } : null; }
  if (wallIdx === 3 && Math.abs(dy) > 1) { const t = (h - mirror.y) / dy, x = mirror.x + t * dx; return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: h } : null; }
  return null;
}

export class Floorplan3DStage {
  constructor(canvas, onChangePosition) {
    this.canvas = canvas;
    this.onChangePosition = onChangePosition;
    this.yaw = 0.62;
    this.pitch = 0.52;
    this.dist = 3.25;
    this.listenerHeight = 0.35;
    this.room = null;
    this.dragMode = null; // 'listenerXZ' | 'listenerY' | 'orbit'
    this.lastPtr = { x: 0, y: 0 };
    this.lastScreenLst = { x: 0, y: 0 };
    this.bindEvents();
  }

  project(pt3, w, h) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x1 = pt3[0] * cy - pt3[2] * sy;
    const z1 = pt3[0] * sy + pt3[2] * cy;
    const y1 = pt3[1] - 0.35;
    const y2 = y1 * cp + z1 * sp;
    const z2 = -y1 * sp + z1 * cp + this.dist;
    const scale = (Math.min(w, h) * 1.48) / Math.max(0.6, z2);
    return { x: w * 0.5 + x1 * scale, y: h * 0.52 - y2 * scale, depth: z2, scale };
  }

  screenToRoomXZ(clientX, clientY, w, h, yWorld) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) - w * 0.5;
    const sy = h * 0.52 - (clientY - rect.top);
    const f = Math.min(w, h) * 1.48;
    const cy = Math.cos(this.yaw), syaw = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);

    const eyeZ1 = -this.dist * cp;
    const eye = [eyeZ1 * syaw, 0.35 + this.dist * sp, eyeZ1 * cy];
    const nx = sx / f, ny = sy / f;
    const rx1 = nx;
    const ry1 = ny * cp - sp;
    const rz1 = ny * sp + cp;
    const dx = rx1 * cy + rz1 * syaw;
    const dy = ry1;
    const dz = -rx1 * syaw + rz1 * cy;

    if (Math.abs(dy) < 0.05) return null;
    const tHit = (yWorld - eye[1]) / dy;
    if (tHit <= 0) return null;
    const wx = eye[0] + dx * tHit;
    const wz = eye[2] + dz * tHit;
    return {
      lx: Math.min(0.94, Math.max(0.06, (wx / 0.9 + 1) * 0.5)),
      ly: Math.min(0.94, Math.max(0.06, (wz / 0.9 + 1) * 0.5))
    };
  }

  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      const rect = c.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      const dLst = Math.hypot(px - this.lastScreenLst.x, py - this.lastScreenLst.y);
      if (dLst < 28) {
        this.dragMode = e.shiftKey ? 'listenerY' : 'listenerXZ';
      } else {
        this.dragMode = 'orbit';
      }
      c.setPointerCapture(e.pointerId);
    });

    c.addEventListener('pointermove', (e) => {
      if (!this.dragMode) return;
      const rect = c.getBoundingClientRect();
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };

      if (this.dragMode === 'orbit') {
        this.yaw -= dx * 0.009;
        this.pitch = Math.max(0.24, Math.min(1.32, this.pitch + dy * 0.008));
      } else if (this.dragMode === 'listenerY' && this.room) {
        this.listenerHeight = Math.max(0.08, Math.min(0.92, this.listenerHeight - dy * 0.005));
        this.onChangePosition(this.room.listenerX, this.room.listenerY, this.listenerHeight);
      } else if (this.dragMode === 'listenerXZ' && this.room) {
        const hit = this.screenToRoomXZ(e.clientX, e.clientY, rect.width, rect.height, this.listenerHeight * 0.85);
        if (hit) {
          this.onChangePosition(hit.lx, hit.ly, this.listenerHeight);
        }
      }
    });

    c.addEventListener('pointerup', () => { this.dragMode = null; });
    c.addEventListener('pointercancel', () => { this.dragMode = null; });
  }

  render(room, isPlaying, outputLevel, t) {
    this.room = room;
    const { ctx, w, h } = setupCanvas(this.canvas);
    if (!room) return;

    const to3D = (nx, ny, hNorm = 0) => [(nx * 2 - 1) * 0.9, hNorm * 0.85, (ny * 2 - 1) * 0.9];
    const P = (pt) => this.project(pt, w, h);

    // 3D Room Prism Box ([-0.9..0.9, 0..0.85, -0.9..0.9])
    const box = [
      [-0.9, 0, -0.9], [0.9, 0, -0.9], [0.9, 0, 0.9], [-0.9, 0, 0.9],
      [-0.9, 0.85, -0.9], [0.9, 0.85, -0.9], [0.9, 0.85, 0.9], [-0.9, 0.85, 0.9]
    ].map(P);

    // Floor fill & grid
    ctx.fillStyle = 'rgba(18, 25, 45, 0.55)';
    ctx.beginPath();
    ctx.moveTo(box[0].x, box[0].y); ctx.lineTo(box[1].x, box[1].y);
    ctx.lineTo(box[2].x, box[2].y); ctx.lineTo(box[3].x, box[3].y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g++) {
      const f = -0.9 + (1.8 * g) / 4;
      const a = P([f, 0, -0.9]), b = P([f, 0, 0.9]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const c = P([-0.9, 0, f]), d = P([0.9, 0, f]);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }

    // Room wireframe edges
    ctx.strokeStyle = 'rgba(38, 224, 245, 0.30)';
    ctx.lineWidth = 1.2;
    [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([i, j]) => {
      ctx.beginPath(); ctx.moveTo(box[i].x, box[i].y); ctx.lineTo(box[j].x, box[j].y); ctx.stroke();
    });

    const spk3 = to3D(room.speakerX, room.speakerY, 0.32);
    const lst3 = to3D(room.listenerX, room.listenerY, this.listenerHeight);
    const spkP = P(spk3), lstP = P(lst3);
    const spkFloor = P([spk3[0], 0, spk3[2]]), lstFloor = P([lst3[0], 0, lst3[2]]);
    this.lastScreenLst = { x: lstP.x, y: lstP.y };

    const audioBoost = isPlaying ? Math.min(1, (outputLevel || 0) * 1.8) : 0;

    // 6-Surface 3D Reflection Rays (Left, Right, Front, Back, Floor, Ceiling)
    const bounces = [
      [-0.9, (spk3[1] + lst3[1]) * 0.5, (spk3[2] + lst3[2]) * 0.5],
      [ 0.9, (spk3[1] + lst3[1]) * 0.5, (spk3[2] + lst3[2]) * 0.5],
      [(spk3[0] + lst3[0]) * 0.5, (spk3[1] + lst3[1]) * 0.5, -0.9],
      [(spk3[0] + lst3[0]) * 0.5, (spk3[1] + lst3[1]) * 0.5,  0.9],
      [(spk3[0] + lst3[0]) * 0.5, 0.0,  (spk3[2] + lst3[2]) * 0.5],
      [(spk3[0] + lst3[0]) * 0.5, 0.85, (spk3[2] + lst3[2]) * 0.5]
    ];
    bounces.forEach((b3, idx) => {
      const bP = P(b3);
      ctx.strokeStyle = `rgba(158, 97, 250, ${0.32 + audioBoost * 0.42})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(spkP.x, spkP.y); ctx.lineTo(bP.x, bP.y); ctx.lineTo(lstP.x, lstP.y); ctx.stroke();

      ctx.fillStyle = 'rgba(250, 173, 56, 0.82)';
      ctx.beginPath(); ctx.arc(bP.x, bP.y, 2.8, 0, Math.PI * 2); ctx.fill();

      const ph = (t * (isPlaying ? 1.3 : 0.4) + idx * 0.17) % 1;
      const qx = ph < 0.5 ? spkP.x + (bP.x - spkP.x) * ph * 2 : bP.x + (lstP.x - bP.x) * (ph - 0.5) * 2;
      const qy = ph < 0.5 ? spkP.y + (bP.y - spkP.y) * ph * 2 : bP.y + (lstP.y - bP.y) * (ph - 0.5) * 2;
      ctx.fillStyle = THEME.cyan;
      ctx.beginPath(); ctx.arc(qx, qy, 2.2, 0, Math.PI * 2); ctx.fill();
    });

    // Direct 3D ray + vertical drop stems to floor
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(51, 235, 163, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(spkP.x, spkP.y); ctx.lineTo(lstP.x, lstP.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(spkP.x, spkP.y); ctx.lineTo(spkFloor.x, spkFloor.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lstP.x, lstP.y); ctx.lineTo(lstFloor.x, lstFloor.y); ctx.stroke();
    ctx.restore();

    // Captured spot markers on 3D floor
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const pos of room.positions || []) {
      const pt = P(to3D(pos.x, pos.y, 0.02));
      ctx.fillStyle = THEME.amber;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillText(pos.name, pt.x, pt.y + 12);
    }

    // Speaker 3D Orb
    ctx.fillStyle = THEME.card; ctx.strokeStyle = THEME.cyan; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(spkP.x, spkP.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = THEME.cyan; ctx.fillText('Speaker', spkP.x, spkP.y - 14);

    // Listener 3D Orb
    ctx.save();
    ctx.shadowColor = THEME.mint; ctx.shadowBlur = 12 + audioBoost * 10;
    ctx.fillStyle = THEME.mint;
    ctx.beginPath(); ctx.arc(lstP.x, lstP.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#051014'; ctx.font = '800 8px system-ui, sans-serif';
    ctx.fillText('EAR', lstP.x, lstP.y + 3);
    ctx.fillStyle = THEME.mint; ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('Listener', lstP.x, lstP.y - 17);

    // 3D Telemetry HUD
    const d3d = Math.hypot(room.listenerX - room.speakerX, room.listenerY - room.speakerY, this.listenerHeight - 0.32);
    const zone = d3d < 0.32 ? 'Intimate / Direct' : (d3d < 0.60 ? 'Sweet Spot' : 'Deep Reverb Field');
    ctx.fillStyle = 'rgba(10,13,23,0.78)';
    ctx.fillRect(8, 8, 224, 20);
    ctx.fillStyle = THEME.mint;
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${zone} · H ${Math.round(this.listenerHeight * 100)}%`, 14, 21);
  }
}

export function drawLiveOutputMeter(canvas, freqBins, waveformBins, isActive, t) {
  const { ctx, w, h } = setupCanvas(canvas);
  const barCount = freqBins ? freqBins.length : 48;
  const barW = w / barCount;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < barCount; i++) {
    const val = isActive && freqBins ? freqBins[i] / 255 : 0.04 + 0.03 * Math.sin(t * 2 + i * 0.3);
    const barH = Math.max(3, val * (h * 0.78));
    const x = i * barW;
    const y = h - barH;
    const grad = ctx.createLinearGradient(0, y, 0, h);
    grad.addColorStop(0, THEME.cyan);
    grad.addColorStop(0.6, THEME.violet);
    grad.addColorStop(1, 'rgba(158,97,250,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, y, Math.max(2, barW - 2), barH);
  }

  if (waveformBins && waveformBins.length > 1) {
    ctx.beginPath();
    for (let i = 0; i < waveformBins.length; i++) {
      const x = (i / (waveformBins.length - 1)) * w;
      const sample = isActive ? (waveformBins[i] - 128) / 128 : 0;
      const y = h * 0.42 + sample * h * 0.35;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(51, 235, 163, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

const SPOT_COLORS = {
  STD: '#eef3ff',
  Near: '#33eba3',
  Center: '#26e0f5',
  'Back Wall': '#9e61fa',
  'Far Wall': '#9e61fa',
  Corner: '#faad38',
  'Next Room': '#ff6bd6'
};

export function drawCaptureComparison(canvas, calibration, positions, mode = 'overlay') {
  const { ctx, w, h } = setupCanvas(canvas);
  const padL = 34, padR = 12, padT = 22, padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const bins = 64;

  // Grid & dB labels
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.lineWidth = 1;

  const isDelta = mode === 'delta';
  const yLabels = isDelta ? ['+18', '+9', '0dB', '-9', '-18'] : ['0', '-20', '-40', '-60', '-80'];
  for (let i = 0; i <= 4; i++) {
    const y = padT + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillText(yLabels[i], padL - 5, y + 3.5);
  }

  // Frequency labels along bottom
  ctx.textAlign = 'center';
  [['60Hz', 0.06], ['250Hz', 0.28], ['1kHz', 0.52], ['4kHz', 0.76], ['16kHz', 0.96]].forEach(([lbl, frac]) => {
    ctx.fillText(lbl, padL + frac * plotW, h - 6);
  });

  const stdSpec = calibration?.spectrumDb?.length ? calibration.spectrumDb : null;
  const baseline = stdSpec || new Array(bins).fill(-24);

  if (isDelta) {
    // 0 dB STD reference line
    const midY = padT + plotH * 0.5;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(238,243,255,0.55)';
    ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(padL + plotW, midY); ctx.stroke();
    ctx.restore();

    (positions || []).forEach((pos) => {
      if (!pos.spectrumDb?.length) return;
      const color = SPOT_COLORS[pos.name] || THEME.cyan;
      const pts = pos.spectrumDb.map((db, i) => {
        const x = padL + (i / (pos.spectrumDb.length - 1)) * plotW;
        const delta = Math.max(-18, Math.min(18, db - (baseline[i] ?? -24)));
        const y = midY - (delta / 18) * (plotH * 0.5);
        return [x, y];
      });

      ctx.beginPath();
      ctx.moveTo(padL, midY);
      pts.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(padL + plotW, midY);
      ctx.closePath();
      ctx.fillStyle = `${color}1f`;
      ctx.fill();

      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    });
  } else {
    // Overlay: STD reference + each captured spot
    if (stdSpec) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      stdSpec.forEach((db, i) => {
        const x = padL + (i / (stdSpec.length - 1)) * plotW;
        const y = padT + (1 - Math.max(0, Math.min(1, (db + 80) / 80))) * plotH;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(238,243,255,0.75)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    (positions || []).forEach((pos) => {
      if (!pos.spectrumDb?.length) return;
      const color = SPOT_COLORS[pos.name] || THEME.cyan;
      ctx.beginPath();
      pos.spectrumDb.forEach((db, i) => {
        const x = padL + (i / (pos.spectrumDb.length - 1)) * plotW;
        const y = padT + (1 - Math.max(0, Math.min(1, (db + 80) / 80))) * plotH;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.3;
      ctx.stroke();
    });
  }

  // Legend top right
  const items = [];
  if (stdSpec) items.push(['STD', SPOT_COLORS.STD]);
  (positions || []).forEach((p) => items.push([p.name, SPOT_COLORS[p.name] || THEME.cyan]));
  let lx = padL + 6;
  ctx.textAlign = 'left';
  ctx.font = '700 10px system-ui, sans-serif';
  items.forEach(([name, color]) => {
    ctx.fillStyle = color;
    ctx.fillRect(lx, 7, 10, 4);
    ctx.fillText(name, lx + 14, 12);
    lx += ctx.measureText(name).width + 26;
  });
}

function getPlacementRoomRect(w, h) {
  const padTop = 26, padBot = 30, padSide = 16;
  const availH = Math.max(120, h - padTop - padBot);
  const availW = Math.max(180, w - padSide * 2);
  // Proportioned 4:3 room + 22% hallway alcove on right for "Next Room"
  const roomH = availH;
  const roomW = Math.min(availW * 0.76, roomH * 1.38);
  const alcoveW = Math.min(availW - roomW, roomW * 0.26);
  const totalW = roomW + alcoveW;
  const rx = (w - totalW) * 0.5;
  const ry = padTop;
  return { rx, ry, rw: roomW, rh: roomH, alcoveW };
}

export function placementCanvasToAnchor(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(100, rect.width);
  const h = Math.max(80, rect.height);
  const { rx, ry, rw, rh } = getPlacementRoomRect(w, h);
  const nx = Math.min(0.92, Math.max(0.08, (clientX - rect.left - rx) / rw));
  const ny = Math.min(0.92, Math.max(0.08, (clientY - rect.top - ry) / rh));
  return { x: nx, y: ny };
}

export function computeAutoPlacement(anchor = { x: 0.20, y: 0.25 }, mode = 'Center', rigMode = 'pc') {
  const ax = Math.min(0.92, Math.max(0.08, anchor.x));
  const ay = Math.min(0.92, Math.max(0.08, anchor.y));
  const inwardAngle = Math.atan2(0.5 - ay, 0.5 - ax);

  let tx = 0.5, ty = 0.5;
  if (mode === 'STD') {
    tx = Math.min(0.92, Math.max(0.08, ax + Math.cos(inwardAngle) * 0.18));
    ty = Math.min(0.92, Math.max(0.08, ay + Math.sin(inwardAngle) * 0.18));
  } else if (mode === 'Near') {
    tx = ax + (0.5 - ax) * 0.55;
    ty = ay + (0.5 - ay) * 0.55;
  } else if (mode === 'Center') {
    tx = 0.50; ty = 0.50;
  } else if (mode === 'Far Wall') {
    tx = ax < 0.5 ? 0.90 : 0.10;
    ty = 0.50;
  } else if (mode === 'Corner') {
    tx = ax < 0.5 ? 0.88 : 0.12;
    ty = ay < 0.5 ? 0.86 : 0.14;
  } else if (mode === 'Next Room') {
    tx = 1.14; ty = 0.50;
  }

  const mic = rigMode === 'pc' ? { x: ax, y: ay } : { x: tx, y: ty };
  const spk = rigMode === 'pc' ? { x: tx, y: ty } : { x: ax, y: ay };
  const micAngle = mode === 'STD'
    ? Math.atan2(spk.y - mic.y, spk.x - mic.x)
    : Math.atan2(0.5 - mic.y, 0.5 - mic.x);

  // Off-axis ~40deg toward nearest wall so room fills diffusely instead of beaming tweeter at mic
  const toCenter = Math.atan2(0.5 - spk.y, 0.5 - spk.x);
  const spkAngle = mode === 'STD'
    ? Math.atan2(mic.y - spk.y, mic.x - spk.x)
    : (mode === 'Next Room' ? Math.PI : toCenter + (spk.y < 0.5 ? -0.68 : 0.68));

  return { mic, spk, micAngle, spkAngle, target: { x: tx, y: ty } };
}

export function drawPlacementGuide(canvas, mode = 'Center', rigMode = 'pc', anchor = { x: 0.20, y: 0.25 }, isRecording = false, countdownSec = 0, t = 0) {
  const { ctx, w, h } = setupCanvas(canvas);
  const { rx, ry, rw, rh, alcoveW } = getPlacementRoomRect(w, h);

  // Adjacent hallway / Next Room zone outside doorway
  ctx.fillStyle = 'rgba(20, 14, 34, 0.55)';
  ctx.strokeStyle = 'rgba(158, 97, 250, 0.28)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.roundRect(rx + rw, ry + rh * 0.18, alcoveW, rh * 0.64, 8);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Main room floor & walls (properly proportioned)
  ctx.fillStyle = 'rgba(9, 12, 22, 0.94)';
  ctx.strokeStyle = 'rgba(38, 224, 245, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 8);
  ctx.fill();
  ctx.stroke();

  // Doorway gap on right wall
  ctx.fillStyle = '#090c16';
  ctx.fillRect(rx + rw - 3, ry + rh * 0.36, 6, rh * 0.28);
  ctx.strokeStyle = THEME.amber;
  ctx.beginPath();
  ctx.moveTo(rx + rw, ry + rh * 0.36);
  ctx.lineTo(rx + rw + 18, ry + rh * 0.24);
  ctx.stroke();

  // Subtle floor grid inside room
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let g = 1; g < 4; g++) {
    ctx.beginPath(); ctx.moveTo(rx + (rw * g) / 4, ry); ctx.lineTo(rx + (rw * g) / 4, ry + rh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx, ry + (rh * g) / 4); ctx.lineTo(rx + rw, ry + (rh * g) / 4); ctx.stroke();
  }

  ctx.font = '600 9px ui-monospace, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT ROOM', rx + rw + alcoveW * 0.5, ry + rh * 0.14);
  ctx.textAlign = 'left';
  ctx.fillText('FIXED PLACEMENT GUIDE', rx + 6, ry - 8);

  const solved = computeAutoPlacement(anchor, mode, rigMode);
  const toPx = (pt) => ({ x: rx + pt.x * rw, y: ry + pt.y * rh });
  const spk = toPx(solved.spk);
  const mic = toPx(solved.mic);
  const anchPx = toPx(anchor);

  // Draw preview pins for all auto-calculated target spots
  ['Near', 'Center', 'Far Wall', 'Corner', 'Next Room'].forEach((spName) => {
    const s = computeAutoPlacement(anchor, spName, rigMode);
    const pt = toPx(s.target);
    ctx.fillStyle = spName === mode ? THEME.amber : 'rgba(250,173,56,0.35)';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, spName === mode ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sound beam + animated wave arcs from speaker
  const waveSpeed = isRecording ? 1.4 : (countdownSec > 0 ? 1.0 : 0.45);
  ctx.save();
  ctx.fillStyle = mode === 'STD' ? 'rgba(38,224,245,0.18)' : 'rgba(158,97,250,0.16)';
  ctx.beginPath();
  ctx.moveTo(spk.x, spk.y);
  ctx.arc(spk.x, spk.y, mode === 'STD' ? 52 : Math.min(rw, rh) * 0.42, solved.spkAngle - 0.45, solved.spkAngle + 0.45);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    const p = (t * waveSpeed + i / 3) % 1;
    const r = 14 + p * (mode === 'STD' ? 48 : Math.min(rw, rh) * 0.46);
    ctx.beginPath();
    ctx.arc(spk.x, spk.y, r, solved.spkAngle - 0.52, solved.spkAngle + 0.52);
    ctx.strokeStyle = `rgba(38, 224, 245, ${(1 - p) * (isRecording ? 0.85 : 0.44)})`;
    ctx.lineWidth = isRecording ? 2.2 : 1.4;
    ctx.stroke();
  }
  ctx.restore();

  // Mic pickup cone & facing arrow
  ctx.save();
  ctx.fillStyle = 'rgba(51, 235, 163, 0.14)';
  ctx.strokeStyle = 'rgba(51, 235, 163, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mic.x, mic.y);
  ctx.arc(mic.x, mic.y, 38, solved.micAngle - 0.65, solved.micAngle + 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = THEME.mint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mic.x, mic.y);
  ctx.lineTo(mic.x + Math.cos(solved.micAngle) * 30, mic.y + Math.sin(solved.micAngle) * 30);
  ctx.stroke();
  ctx.restore();

  // Draw BT Speaker
  ctx.save();
  ctx.translate(spk.x, spk.y);
  ctx.rotate(solved.spkAngle);
  ctx.fillStyle = THEME.card;
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10, -12, 20, 24, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = THEME.cyan;
  ctx.beginPath();
  ctx.moveTo(10, -6); ctx.lineTo(16, -11); ctx.lineTo(16, 11); ctx.lineTo(10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Draw Mic or iPhone
  if (rigMode === 'iphone' && mode !== 'STD') {
    ctx.save();
    ctx.translate(mic.x, mic.y);
    ctx.rotate(solved.micAngle);
    ctx.fillStyle = '#0d1424';
    ctx.strokeStyle = THEME.mint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-13, -7, 26, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = THEME.mint;
    ctx.beginPath();
    ctx.arc(11, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.shadowColor = THEME.mint;
    ctx.shadowBlur = isRecording ? 14 : 6;
    ctx.fillStyle = THEME.mint;
    ctx.beginPath();
    ctx.arc(mic.x, mic.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#051014';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MIC', mic.x, mic.y + 3);
  }

  ctx.textAlign = 'center';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillStyle = THEME.cyan;
  ctx.fillText(rigMode === 'pc' && mode !== 'STD' ? 'Place BT Speaker' : 'BT Speaker', spk.x, spk.y + 23);
  ctx.fillStyle = THEME.mint;
  ctx.fillText(rigMode === 'pc' ? 'Your PC Mic' : (mode === 'STD' ? 'Phone Mic' : 'Move iPhone'), mic.x, mic.y + 21);

  const captions = {
    STD: 'STD: Point BT Speaker DIRECTLY at Mic (~15 cm / 6 in apart)',
    Near: 'NEAR: Auto-placed ~35% into room · Speaker angled ~40° off-axis',
    Center: 'CENTER: Room sweet spot · Mic faces inward, speaker angled ~40°',
    'Far Wall': 'FAR WALL: Opposite your anchor (~40cm off wall) for full decay tail',
    Corner: 'CORNER: Farthest diagonal corner — captures room bass modes',
    'Next Room': 'NEXT ROOM: Place outside door/hall to model muffled adjacent-room sound!'
  };
  ctx.fillStyle = isRecording ? THEME.amber : 'rgba(238,243,255,0.88)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(captions[mode] || captions.Center, w * 0.5, h - 8);
}


export function drawArchitecturalSplash(canvas, t = 0) {
  const { ctx, w, h } = setupCanvas(canvas);
  const cx = w * 0.5, cy = h * 0.52;
  const rBase = Math.min(w, h) * 0.36;

  // Warm obsidian backdrop glow (Acoustic Brass & Terracotta, zero AI blue)
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, rBase * 2.1);
  bg.addColorStop(0, 'rgba(217, 145, 59, 0.19)');
  bg.addColorStop(0.55, 'rgba(201, 75, 45, 0.08)');
  bg.addColorStop(1, 'rgba(13, 12, 10, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural drafting radial grid & perspective horizon
  ctx.strokeStyle = 'rgba(232, 176, 75, 0.11)';
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 26, cy + rBase * 0.58);
    ctx.lineTo(cx + i * 86, h);
    ctx.stroke();
  }
  for (let r = 0; r < 5; r++) {
    const y = cy + rBase * 0.58 + (r / 4) * (h - (cy + rBase * 0.58));
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  ctx.save();
  // Monumental stone archways + acoustic brass oculus
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 3; k++) {
    const s = 1 - k * 0.22;
    const archW = rBase * 1.18 * s;
    const archH = rBase * 1.42 * s;
    ctx.beginPath();
    ctx.moveTo(cx - archW, cy + rBase * 0.58);
    ctx.lineTo(cx - archW, cy - archH * 0.22);
    ctx.quadraticCurveTo(cx - archW * 0.72, cy - archH * 0.94, cx, cy - archH);
    ctx.quadraticCurveTo(cx + archW * 0.72, cy - archH * 0.94, cx + archW, cy - archH * 0.22);
    ctx.lineTo(cx + archW, cy + rBase * 0.58);
    ctx.strokeStyle = k === 0 ? 'rgba(217,145,59,0.52)' : (k === 1 ? 'rgba(201,75,45,0.42)' : 'rgba(93,168,137,0.42)');
    ctx.stroke();
  }

  // Acoustic photography Chladni / aperture rings
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.42 + i / 4) % 1;
    const rad = p * rBase * 1.45;
    ctx.beginPath();
    ctx.arc(cx, cy - rBase * 0.14, rad, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(232, 176, 75, ${(1 - p) * 0.48})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Harmonic pressure ribbon
  ctx.beginPath();
  for (let i = 0; i <= 96; i++) {
    const frac = i / 96;
    const x = cx - rBase * 1.2 + frac * rBase * 2.4;
    const env = Math.sin(frac * Math.PI);
    const y = (cy - rBase * 0.14) + (Math.sin(frac * 20 - t * 3.8) * 0.7 + Math.sin(frac * 42 + t * 2.1) * 0.3) * env * 20;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = THEME.mint;
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.restore();
}

export function drawStandingWaveMap(canvas, freqHz = 110, dims = { l: 4.8, w: 3.6, h: 2.6 }, t = 0, modelStrength = 0.75, measuredSpots = []) {
  const { ctx, w, h } = setupCanvas(canvas);
  const padX = 14, padT = 24, padB = 24;
  const maxW = w - padX * 2, maxH = h - padT - padB;
  const d = (typeof dims === 'object' && dims) ? dims : { l: 4.8, w: 3.6, h: 2.6 };
  const roomL = Math.max(1.2, Number(d.l) || 4.8);
  const roomW = Math.max(1.2, Number(d.w) || 3.6);
  const ratio = Math.max(0.45, Math.min(2.2, roomL / roomW));
  let rw = maxW, rh = rw / ratio;
  if (rh > maxH) {
    rh = maxH;
    rw = rh * ratio;
  }
  const rx = (w - rw) * 0.5, ry = padT + (maxH - rh) * 0.5;

  const cols = 38, rows = 24;
  const cw = rw / cols, ch = rh / rows;
  const strength = Math.max(0.05, Math.min(1.0, modelStrength));
  const pulse = (0.3 + 0.7 * strength) * (0.82 + 0.18 * Math.sin(t * 3.2));
  const spots = Array.isArray(measuredSpots) ? measuredSpots : [];

  if (spots.length >= 2) {
    for (let r = 0; r < rows; r++) {
      const yn = (r + 0.5) / rows;
      for (let c = 0; c < cols; c++) {
        const xn = (c + 0.5) / cols;
        let num = 0, den = 0;
        for (let i = 0; i < spots.length; i++) {
          const sp = spots[i];
          const dx = xn - (sp.x ?? 0.5);
          const dy = yn - (sp.y ?? 0.5);
          const wgt = 1.0 / (0.015 + dx * dx + dy * dy);
          num += (sp.pressure01 ?? 0.35) * wgt;
          den += wgt;
        }
        const pressure = Math.min(1, (den > 0 ? num / den : 0.25) * pulse);
        const rr = Math.round(14 + pressure * 236);
        const gg = Math.round(18 + pressure * (pressure > 0.6 ? 125 : 195));
        const bb = Math.round(48 + (1 - pressure) * 110 + pressure * 65);
        ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
        ctx.fillRect(rx + c * cw, ry + r * ch, cw + 0.8, ch + 0.8);
      }
    }
  } else {
    ctx.fillStyle = 'rgba(14, 18, 36, 0.9)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = THEME.amber;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Capture 2+ spots at different positions to map measured standing waves', rx + rw * 0.5, ry + rh * 0.5);
  }

  ctx.strokeStyle = 'rgba(38,224,245,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(rx, ry, rw, rh);

  // Plot actual measured spot nodes
  ctx.font = '700 9px ui-monospace, monospace';
  spots.forEach((sp) => {
    const px = rx + Math.max(0.06, Math.min(0.94, sp.x ?? 0.5)) * rw;
    const py = ry + Math.max(0.08, Math.min(0.92, sp.y ?? 0.5)) * rh;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = (sp.pressure01 ?? 0) > 0.6 ? THEME.amber : THEME.cyan;
    ctx.fill();
    ctx.strokeStyle = '#070911';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    const dStr = sp.relativeDb >= 0 ? `+${sp.relativeDb}` : `${sp.relativeDb}`;
    ctx.fillText(`${sp.name} ${dStr}dB`, px, py - 8);
  });

  const lambda = (343 / Math.max(20, freqHz)).toFixed(2);
  ctx.fillStyle = THEME.cyan;
  ctx.textAlign = 'left';
  ctx.fillText(`Measured IR @ ${Math.round(freqHz)}Hz · λ=${lambda}m · ${spots.length} spots · Strength ${Math.round(strength * 100)}%`, 14, 15);
  ctx.fillStyle = 'rgba(238,243,255,0.78)';
  ctx.textAlign = 'center';
  ctx.fillText('Interpolated purely from your captured spot IRs (Amber = measured bass buildup, Indigo = quiet null)', w * 0.5, h - 6);
}

export function drawLiveAbsorptionHistory(canvas, historyDb = []) {
  const { ctx, w, h } = setupCanvas(canvas);
  const padL = 36, padR = 12, padT = 14, padB = 18;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const midY = padT + plotH * 0.5;

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.textAlign = 'right';
  [['+12dB', 0], ['0.0dB', 0.5], ['-12dB', 1]].forEach(([lbl, f]) => {
    const y = padT + f * plotH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
    ctx.fillText(lbl, padL - 5, y + 3.5);
  });

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(238,243,255,0.55)';
  ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(padL + plotW, midY); ctx.stroke();
  ctx.restore();

  if (!historyDb.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.textAlign = 'center';
    ctx.fillText('Press "Play Tone + Monitor" then move furniture/traps to watch live ΔdB', padL + plotW * 0.5, midY - 8);
    return;
  }

  const pts = historyDb.map((db, i) => {
    const x = padL + (i / Math.max(1, historyDb.length - 1)) * plotW;
    const clamped = Math.max(-12, Math.min(12, db));
    const y = midY - (clamped / 12) * (plotH * 0.5);
    return [x, y, clamped];
  });

  ctx.beginPath();
  ctx.moveTo(pts[0][0], midY);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], midY);
  ctx.closePath();
  const lastDb = pts[pts.length - 1][2];
  ctx.fillStyle = lastDb <= 0 ? 'rgba(51, 235, 163, 0.22)' : 'rgba(250, 173, 56, 0.22)';
  ctx.fill();

  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = lastDb <= 0 ? THEME.mint : THEME.amber;
  ctx.lineWidth = 2.4;
  ctx.stroke();
}
