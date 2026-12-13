const THEME = {
  bg: '#0a0d17',
  card: '#141929',
  cyan: '#26e0f5',
  violet: '#9e61fa',
  amber: '#faad38',
  mint: '#33eba3'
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

export function drawWaterfall3D(canvas, spectrumDb, bandRT60) {
  const { ctx, w, h } = setupCanvas(canvas);
  const slices = 22;
  const bins = Math.max(8, spectrumDb.length);
  const leftMargin = 16;
  const usableW = w - 32;
  const depthX = 42;
  const depthY = h * 0.36;
  const baseBottom = h - 22;
  const sliceW = usableW - depthX * 0.85;

  // Perspective floor grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g++) {
    const f = g / 4;
    ctx.beginPath();
    ctx.moveTo(leftMargin + f * sliceW, baseBottom);
    ctx.lineTo(leftMargin + depthX + f * sliceW, baseBottom - depthY);
    ctx.stroke();
  }

  for (let s = slices - 1; s >= 0; s--) {
    const depthFrac = s / (slices - 1);
    const xOff = leftMargin + depthFrac * depthX;
    const yBase = baseBottom - depthFrac * depthY;

    ctx.beginPath();
    ctx.moveTo(xOff, yBase);
    const pts = [];
    for (let b = 0; b < bins; b++) {
      const bFrac = b / (bins - 1);
      const bandIdx = Math.min(Math.max(0, Math.floor(bFrac * ((bandRT60.length || 1) - 1))), (bandRT60.length || 1) - 1);
      const localRT = bandRT60.length ? bandRT60[bandIdx] : 0.6;
      const timeSec = depthFrac * Math.max(0.4, Math.min(2.6, localRT));
      const decayDb = -60 * (timeSec / Math.max(0.2, localRT));
      const rawDb = spectrumDb[Math.min(b, spectrumDb.length - 1)];
      const levelDb = Math.max(-80, Math.min(0, rawDb + decayDb * 0.45));
      const norm = (levelDb + 80) / 80;
      const x = xOff + bFrac * sliceW;
      const y = yBase - norm * (h * 0.45);
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(xOff + sliceW, yBase);
    ctx.closePath();

    const skirtGrad = ctx.createLinearGradient(0, yBase - h * 0.45, 0, yBase);
    skirtGrad.addColorStop(0, `rgba(38,224,245,${0.18 - depthFrac * 0.14})`);
    skirtGrad.addColorStop(1, 'rgba(10,13,23,0.92)');
    ctx.fillStyle = skirtGrad;
    ctx.fill();

    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    const hue = 175 + depthFrac * 95;
    ctx.strokeStyle = `hsla(${hue}, 92%, ${66 - depthFrac * 24}%, ${0.95 - depthFrac * 0.45})`;
    ctx.lineWidth = s === 0 ? 2.4 : 1.25;
    ctx.stroke();
  }

  // Frequency axis markers
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  [['60Hz', 0.05], ['250Hz', 0.28], ['1kHz', 0.52], ['4kHz', 0.76], ['16kHz', 0.96]].forEach(([lbl, frac]) => {
    ctx.fillText(lbl, leftMargin + frac * sliceW, h - 5);
  });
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
  const pad = 10, plotW = w - pad * 2, plotH = h - pad * 2;
  if (!spectrumDb || spectrumDb.length < 2) return;

  const grad = ctx.createLinearGradient(pad, 0, w - pad, 0);
  grad.addColorStop(0, THEME.violet); grad.addColorStop(0.5, THEME.cyan); grad.addColorStop(1, THEME.mint);

  let maxIdx = 0;
  ctx.beginPath();
  spectrumDb.forEach((db, i) => {
    if (db > spectrumDb[maxIdx]) maxIdx = i;
    const x = pad + (i / (spectrumDb.length - 1)) * plotW;
    const y = pad + (1 - Math.max(0, Math.min(1, (db + 80) / 80))) * plotH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  const mx = pad + (maxIdx / (spectrumDb.length - 1)) * plotW;
  const my = pad + (1 - Math.max(0, Math.min(1, (spectrumDb[maxIdx] + 80) / 80))) * plotH;
  ctx.fillStyle = THEME.mint;
  ctx.beginPath(); ctx.arc(mx, my, 4.5, 0, Math.PI * 2); ctx.fill();
}

function wallIntersection(mirror, listener, wallIdx, w, h) {
  const dx = listener.x - mirror.x, dy = listener.y - mirror.y;
  if (wallIdx === 0 && Math.abs(dx) > 1) { const t = -mirror.x / dx, y = mirror.y + t * dy; return t > 0 && t < 1 && y >= 0 && y <= h ? { x: 0, y } : null; }
  if (wallIdx === 1 && Math.abs(dx) > 1) { const t = (w - mirror.x) / dx, y = mirror.y + t * dy; return t > 0 && t < 1 && y >= 0 && y <= h ? { x: w, y } : null; }
  if (wallIdx === 2 && Math.abs(dy) > 1) { const t = -mirror.y / dy, x = mirror.x + t * dx; return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: 0 } : null; }
  if (wallIdx === 3 && Math.abs(dy) > 1) { const t = (h - mirror.y) / dy, x = mirror.x + t * dx; return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: h } : null; }
  return null;
}

export function drawFloorplan(canvas, room, isPlaying, outputLevel, t) {
  const { ctx, w, h } = setupCanvas(canvas);
  const spk = { x: room.speakerX * w, y: room.speakerY * h };
  const lst = { x: room.listenerX * w, y: room.listenerY * h };
  const audioBoost = isPlaying ? Math.min(1, (outputLevel || 0) * 1.8) : 0;

  // Standing-wave corner bass pressure glow
  [[0, 0], [w, 0], [0, h], [w, h]].forEach(([cx, cy]) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90 + audioBoost * 50);
    g.addColorStop(0, `rgba(158, 97, 250, ${0.14 + audioBoost * 0.22})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Subtle floor grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let c = 1; c < 8; c++) { ctx.beginPath(); ctx.moveTo((w * c) / 8, 0); ctx.lineTo((w * c) / 8, h); ctx.stroke(); }
  for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.moveTo(0, (h * r) / 6); ctx.lineTo(w, (h * r) / 6); ctx.stroke(); }

  // Acoustic wave interference rings from speaker
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const prog = (t * (isPlaying ? 1.15 : 0.35) + i / 4) % 1;
    const r = prog * Math.max(w, h) * 0.9;
    ctx.beginPath();
    ctx.arc(spk.x, spk.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(38,224,245,${(1 - prog) * (0.14 + audioBoost * 0.45)})`;
    ctx.lineWidth = 1.6 + audioBoost * 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // Direct sound path
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(spk.x, spk.y); ctx.lineTo(lst.x, lst.y);
  ctx.strokeStyle = 'rgba(51,235,163,0.68)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // 4 First-order image-source wall bounces + animated traveling pulses
  const mirrors = [
    { x: -spk.x, y: spk.y }, { x: 2 * w - spk.x, y: spk.y },
    { x: spk.x, y: -spk.y }, { x: spk.x, y: 2 * h - spk.y }
  ];
  mirrors.forEach((m, idx) => {
    const b = wallIntersection(m, lst, idx, w, h);
    if (!b) return;
    ctx.beginPath(); ctx.moveTo(spk.x, spk.y); ctx.lineTo(b.x, b.y); ctx.lineTo(lst.x, lst.y);
    ctx.strokeStyle = `rgba(158,97,250,${0.42 + audioBoost * 0.35})`;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = 'rgba(250,173,56,0.88)';
    ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();

    // Animated pulse traveling along the bounce ray
    const pulse = (t * (isPlaying ? 1.4 : 0.45) + idx * 0.22) % 1;
    const px = pulse < 0.5
      ? spk.x + (b.x - spk.x) * (pulse * 2)
      : b.x + (lst.x - b.x) * ((pulse - 0.5) * 2);
    const py = pulse < 0.5
      ? spk.y + (b.y - spk.y) * (pulse * 2)
      : b.y + (lst.y - b.y) * ((pulse - 0.5) * 2);
    ctx.fillStyle = THEME.cyan;
    ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
  });

  // Captured spots
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pos of room.positions || []) {
    const px = pos.x * w, py = pos.y * h;
    ctx.fillStyle = THEME.amber;
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(pos.name, px, py + 14);
  }

  // Speaker handle
  ctx.fillStyle = THEME.card; ctx.strokeStyle = THEME.cyan; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(spk.x, spk.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = THEME.cyan; ctx.fillText('Source', spk.x, spk.y + 24);

  // Listener handle
  ctx.save();
  ctx.shadowColor = THEME.mint; ctx.shadowBlur = 14 + audioBoost * 12;
  ctx.fillStyle = THEME.mint;
  ctx.beginPath(); ctx.arc(lst.x, lst.y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#061014'; ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText('YOU', lst.x, lst.y + 3.5);

  // Presence HUD
  const d = Math.hypot(room.listenerX - room.speakerX, room.listenerY - room.speakerY);
  const zone = d < 0.28 ? 'Intimate / Direct' : (d < 0.55 ? 'Sweet Spot' : 'Deep Reverb Field');
  ctx.fillStyle = 'rgba(10,13,23,0.75)';
  ctx.fillRect(8, 8, 136, 20);
  ctx.fillStyle = THEME.mint;
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(zone, 14, 21);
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
  Corner: '#faad38'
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

export function drawPlacementGuide(canvas, mode = 'Center', rigMode = 'pc', isRecording = false, countdownSec = 0, t = 0) {
  const { ctx, w, h } = setupCanvas(canvas);
  const padX = 20, padTop = 18, padBot = 28;
  const rx = padX, ry = padTop, rw = w - padX * 2, rh = h - padTop - padBot;

  ctx.fillStyle = 'rgba(9, 12, 22, 0.92)';
  ctx.strokeStyle = 'rgba(38, 224, 245, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.textAlign = 'left';
  ctx.fillText('FRONT WALL', rx + 8, ry + 13);
  ctx.textAlign = 'center';
  ctx.fillText('BACK WALL', rx + rw * 0.72, ry + 13);

  // Tilt & height badge top-right
  const tiltText = mode === 'STD'
    ? 'Tilt: 0° Direct · ~15cm'
    : (rigMode === 'pc' ? 'BT Speaker: ~40° off-axis · ~1.2m H' : 'iPhone: Bottom Mic Up ~45° · ~1.2m H');
  ctx.fillStyle = 'rgba(38, 224, 245, 0.14)';
  ctx.beginPath();
  ctx.roundRect(rx + rw - 216, ry + 4, 210, 17, 5);
  ctx.fill();
  ctx.fillStyle = THEME.cyan;
  ctx.textAlign = 'right';
  ctx.fillText(tiltText, rx + rw - 10, ry + 16);

  let spk = { x: rx + rw * 0.14, y: ry + rh * 0.54 };
  let spkAngle = -0.68;
  let mic = { x: rx + rw * 0.56, y: ry + rh * 0.54 };
  let micAngle = 0; // Direction mic capsule faces
  let caption = '';

  if (mode === 'STD') {
    spk = { x: rx + rw * 0.60, y: ry + rh * 0.54 };
    spkAngle = Math.PI; // Facing left straight at fixed mic
    mic = { x: rx + rw * 0.34, y: ry + rh * 0.54 };
    micAngle = 0;
    if (rigMode === 'iphone') {
      spk = { x: rx + rw * 0.34, y: ry + rh * 0.54 };
      spkAngle = 0;
      mic = { x: rx + rw * 0.60, y: ry + rh * 0.54 };
      micAngle = Math.PI;
    }
    caption = 'STD: Point BT Speaker DIRECTLY at Mic (~15 cm / 6 in apart)';
  } else if (rigMode === 'pc') {
    // PC Mode: Fixed PC Mic on left facing into room (+X), Move BT Speaker to spots
    mic = { x: rx + rw * 0.14, y: ry + rh * 0.54 };
    micAngle = 0; // Facing right into the room
    if (mode === 'Near') {
      spk = { x: rx + rw * 0.38, y: ry + rh * 0.56 };
      spkAngle = -2.35; // Angled off-axis toward front-top wall
      caption = 'PC · NEAR: Fixed PC Mic faces room → Place BT Speaker ~1.2m away, angled ~40° at wall';
    } else if (mode === 'Center') {
      spk = { x: rx + rw * 0.56, y: ry + rh * 0.56 };
      spkAngle = -2.35;
      caption = 'PC · CENTER: Fixed PC Mic faces room → Place BT Speaker in center, angled ~40° off-axis';
    } else if (mode === 'Back Wall') {
      spk = { x: rx + rw * 0.88, y: ry + rh * 0.54 };
      spkAngle = -2.45;
      caption = 'PC · BACK WALL: Fixed PC Mic faces room → BT Speaker ~40cm from back wall, angled at wall';
    } else {
      spk = { x: rx + rw * 0.87, y: ry + rh * 0.82 };
      spkAngle = -2.35;
      caption = 'PC · CORNER: Fixed PC Mic faces room → BT Speaker ~40cm from corner, angled into room';
    }
  } else {
    // iPhone Mode: Fixed BT Speaker on left angled into room, Move iPhone to spots
    spk = { x: rx + rw * 0.14, y: ry + rh * 0.54 };
    spkAngle = -0.68;
    if (mode === 'Near') {
      mic = { x: rx + rw * 0.38, y: ry + rh * 0.56 };
      micAngle = Math.PI;
      caption = 'iPHONE · NEAR: Fixed BT Speaker angled at wall · Hold iPhone bottom-mic facing room';
    } else if (mode === 'Center') {
      mic = { x: rx + rw * 0.56, y: ry + rh * 0.54 };
      micAngle = Math.PI;
      caption = 'iPHONE · CENTER: Fixed BT Speaker angled at wall · Stand center, bottom-mic unobstructed';
    } else if (mode === 'Back Wall') {
      mic = { x: rx + rw * 0.88, y: ry + rh * 0.54 };
      micAngle = Math.PI;
      caption = 'iPHONE · BACK WALL: Fixed BT Speaker angled at wall · Stand ~40cm off back wall';
    } else {
      mic = { x: rx + rw * 0.87, y: ry + rh * 0.82 };
      micAngle = -2.4;
      caption = 'iPHONE · CORNER: Fixed BT Speaker angled at wall · Stand ~40cm from corner walls';
    }
  }

  // Speaker sound beam + animated wave arcs
  const waveSpeed = isRecording ? 1.4 : (countdownSec > 0 ? 1.0 : 0.45);
  ctx.save();
  ctx.fillStyle = mode === 'STD' ? 'rgba(38,224,245,0.16)' : 'rgba(158,97,250,0.16)';
  ctx.beginPath();
  ctx.moveTo(spk.x, spk.y);
  ctx.arc(spk.x, spk.y, mode === 'STD' ? rw * 0.24 : rw * 0.36, spkAngle - 0.44, spkAngle + 0.44);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    const p = (t * waveSpeed + i / 3) % 1;
    const r = 14 + p * (mode === 'STD' ? rw * 0.22 : rw * 0.42);
    ctx.beginPath();
    ctx.arc(spk.x, spk.y, r, spkAngle - 0.52, spkAngle + 0.52);
    ctx.strokeStyle = `rgba(38, 224, 245, ${(1 - p) * (isRecording ? 0.85 : 0.42)})`;
    ctx.lineWidth = isRecording ? 2.2 : 1.4;
    ctx.stroke();
  }
  ctx.restore();

  // Mic cardioid pickup cone (clearly shows which direction the mic faces!)
  ctx.save();
  ctx.fillStyle = 'rgba(51, 235, 163, 0.14)';
  ctx.strokeStyle = 'rgba(51, 235, 163, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mic.x, mic.y);
  ctx.arc(mic.x, mic.y, 44, micAngle - 0.65, micAngle + 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mic facing direction arrow
  const ax = mic.x + Math.cos(micAngle) * 34;
  const ay = mic.y + Math.sin(micAngle) * 34;
  ctx.strokeStyle = THEME.mint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mic.x, mic.y);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.restore();

  // Acoustic path dashed line
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = mode === 'STD' ? THEME.cyan : THEME.amber;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (mode === 'STD') {
    ctx.moveTo(spk.x, spk.y);
    ctx.lineTo(mic.x, mic.y);
  } else {
    const wallBounce = { x: (spk.x + mic.x) * 0.5, y: ry + 4 };
    ctx.moveTo(spk.x, spk.y);
    ctx.lineTo(wallBounce.x, wallBounce.y);
    ctx.lineTo(mic.x, mic.y);
  }
  ctx.stroke();
  ctx.restore();

  // Draw BT Speaker box + cone
  ctx.save();
  ctx.translate(spk.x, spk.y);
  ctx.rotate(spkAngle);
  ctx.fillStyle = THEME.card;
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11, -13, 22, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = THEME.cyan;
  ctx.beginPath();
  ctx.moveTo(11, -7); ctx.lineTo(18, -12); ctx.lineTo(18, 12); ctx.lineTo(11, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.cyan;
  ctx.fillText(rigMode === 'pc' && mode !== 'STD' ? 'Move BT Speaker' : 'BT Speaker', spk.x, spk.y + 26);

  // Draw Mic or iPhone with bottom mic orientation
  if (rigMode === 'iphone' && mode !== 'STD') {
    ctx.save();
    ctx.translate(mic.x, mic.y);
    ctx.rotate(micAngle);
    ctx.fillStyle = '#0d1424';
    ctx.strokeStyle = THEME.mint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -8, 28, 16, 4);
    ctx.fill();
    ctx.stroke();
    // Bottom mic port facing micAngle (+X in local coords)
    ctx.fillStyle = THEME.mint;
    ctx.beginPath();
    ctx.arc(12, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = THEME.mint;
    ctx.fillText('iPhone (Bottom Mic →)', mic.x, mic.y + 24);
  } else {
    ctx.save();
    ctx.shadowColor = THEME.mint;
    ctx.shadowBlur = isRecording ? 14 : 6;
    ctx.fillStyle = THEME.mint;
    ctx.beginPath();
    ctx.arc(mic.x, mic.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#051014';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.fillText('MIC', mic.x, mic.y + 3);
    ctx.fillStyle = THEME.mint;
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(rigMode === 'pc' ? 'Fixed PC Mic →' : 'Phone Mic', mic.x, mic.y + 23);
  }

  if (mode === 'STD') {
    ctx.fillStyle = THEME.cyan;
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillText('~15 cm (6 in)', (spk.x + mic.x) * 0.5, spk.y - 14);
  }

  ctx.fillStyle = isRecording ? THEME.amber : 'rgba(238,243,255,0.88)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(caption, w * 0.5, h - 8);
}
