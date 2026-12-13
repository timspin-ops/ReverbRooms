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

export function drawWaveOrb(canvas, level, spectrum, waveform, isActive, t) {
  const { ctx, w, h } = setupCanvas(canvas);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const baseR = Math.min(w, h) * 0.27;
  const energy = Math.max(0.08, level || 0);

  // Outer pulsing rings
  for (let ring = 0; ring < 4; ring++) {
    const phase = (t * 0.75 + ring * 0.25) % 1;
    const r = baseR + phase * baseR * (1.1 + energy * 0.6);
    const alpha = (1 - phase) * (isActive ? 0.55 : 0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(38, 224, 245, ${alpha})`;
    ctx.lineWidth = isActive ? 2 : 1;
    ctx.stroke();
  }

  // Radial glow
  const glowR = baseR * (1.35 + energy * 0.45);
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  grad.addColorStop(0, `rgba(38, 224, 245, ${isActive ? 0.36 : 0.14})`);
  grad.addColorStop(0.55, `rgba(158, 97, 250, ${isActive ? 0.16 : 0.05})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Circular spectrum bars
  const barCount = Math.max(1, spectrum.length);
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < barCount; i++) {
    const ang = (i / barCount) * Math.PI * 2 - Math.PI / 2;
    const mag = isActive ? spectrum[i] : 0.12 + 0.06 * Math.sin(t * 2 + i * 0.3);
    const inner = baseR * 0.92;
    const outer = inner + mag * baseR * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(38,224,245,0.85)' : 'rgba(158,97,250,0.85)';
    ctx.stroke();
  }

  // Core waveform ribbon
  const wCount = Math.max(2, waveform.length);
  const waveW = baseR * 1.4;
  ctx.beginPath();
  for (let i = 0; i < wCount; i++) {
    const frac = i / (wCount - 1);
    const x = cx - waveW * 0.5 + frac * waveW;
    const sample = isActive ? waveform[i] : Math.sin(t * 4 + i * 0.25) * 0.15;
    const y = cy + sample * baseR * 0.42;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawWaterfall3D(canvas, spectrumDb, bandRT60) {
  const { ctx, w, h } = setupCanvas(canvas);
  const slices = 14;
  const bins = Math.max(8, spectrumDb.length);
  const leftMargin = 14;
  const usableW = w - 28;
  const depthX = 34;
  const depthY = h * 0.34;
  const baseBottom = h - 18;

  for (let s = slices - 1; s >= 0; s--) {
    const depthFrac = s / (slices - 1);
    const xOff = leftMargin + depthFrac * depthX;
    const yBase = baseBottom - depthFrac * depthY;
    const sliceW = usableW - depthX * 0.8;

    ctx.beginPath();
    ctx.moveTo(xOff, yBase);
    const pts = [];
    for (let b = 0; b < bins; b++) {
      const bFrac = b / (bins - 1);
      const bandIdx = Math.min(Math.max(0, Math.floor(bFrac * ((bandRT60.length || 1) - 1))), (bandRT60.length || 1) - 1);
      const localRT = bandRT60.length ? bandRT60[bandIdx] : 0.6;
      const timeSec = depthFrac * Math.max(0.35, Math.min(1.8, localRT));
      const decayDb = -60 * (timeSec / Math.max(0.2, localRT));
      const rawDb = spectrumDb[Math.min(b, spectrumDb.length - 1)];
      const levelDb = Math.max(-80, Math.min(0, rawDb + decayDb * 0.48));
      const norm = (levelDb + 80) / 80;
      const x = xOff + bFrac * sliceW;
      const y = yBase - norm * (h * 0.44);
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(xOff + sliceW, yBase);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 13, 23, 0.88)';
    ctx.fill();

    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    const hue = 187 + depthFrac * 86;
    const light = 65 - depthFrac * 22;
    ctx.strokeStyle = `hsla(${hue}, 88%, ${light}%, ${0.92 - depthFrac * 0.45})`;
    ctx.lineWidth = s === 0 ? 2.2 : 1.3;
    ctx.stroke();
  }
}

export function drawETCRadar(canvas, etcEnvelope, reflections) {
  const { ctx, w, h } = setupCanvas(canvas);
  const padX = 12;
  const padY = 18;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let step = 0; step <= 4; step++) {
    const y = padY + (step / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(w - padX, y);
    ctx.stroke();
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
  grad.addColorStop(0, 'rgba(38,224,245,0.35)');
  grad.addColorStop(1, 'rgba(158,97,250,0.04)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (const peak of reflections || []) {
    const x = padX + Math.max(0, Math.min(1, peak.timeMs / 600)) * plotW;
    const norm = Math.max(0, Math.min(1, (peak.amplitudeDb + 80) / 80));
    const y = padY + (1 - norm) * plotH;

    ctx.fillStyle = THEME.amber;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillText(`${peak.distanceMeters.toFixed(1)}m`, Math.min(w - 26, Math.max(26, x)), Math.max(12, y - 9));
  }
}

export function drawFrequencyResonance(canvas, spectrumDb) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = 10;
  const plotW = w - pad * 2;
  const plotH = h - pad * 2;
  if (!spectrumDb || spectrumDb.length < 2) return;

  const grad = ctx.createLinearGradient(pad, 0, w - pad, 0);
  grad.addColorStop(0, THEME.violet);
  grad.addColorStop(0.5, THEME.cyan);
  grad.addColorStop(1, THEME.mint);

  let maxIdx = 0;
  ctx.beginPath();
  spectrumDb.forEach((db, i) => {
    if (db > spectrumDb[maxIdx]) maxIdx = i;
    const x = pad + (i / (spectrumDb.length - 1)) * plotW;
    const norm = Math.max(0, Math.min(1, (db + 80) / 80));
    const y = pad + (1 - norm) * plotH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  const mx = pad + (maxIdx / (spectrumDb.length - 1)) * plotW;
  const my = pad + (1 - Math.max(0, Math.min(1, (spectrumDb[maxIdx] + 80) / 80))) * plotH;
  ctx.fillStyle = THEME.mint;
  ctx.beginPath();
  ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function wallIntersection(mirror, listener, wallIdx, w, h) {
  const dx = listener.x - mirror.x;
  const dy = listener.y - mirror.y;
  if (wallIdx === 0 && Math.abs(dx) > 1) {
    const t = -mirror.x / dx;
    const y = mirror.y + t * dy;
    return t > 0 && t < 1 && y >= 0 && y <= h ? { x: 0, y } : null;
  }
  if (wallIdx === 1 && Math.abs(dx) > 1) {
    const t = (w - mirror.x) / dx;
    const y = mirror.y + t * dy;
    return t > 0 && t < 1 && y >= 0 && y <= h ? { x: w, y } : null;
  }
  if (wallIdx === 2 && Math.abs(dy) > 1) {
    const t = -mirror.y / dy;
    const x = mirror.x + t * dx;
    return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: 0 } : null;
  }
  if (wallIdx === 3 && Math.abs(dy) > 1) {
    const t = (h - mirror.y) / dy;
    const x = mirror.x + t * dx;
    return t > 0 && t < 1 && x >= 0 && x <= w ? { x, y: h } : null;
  }
  return null;
}

export function drawFloorplan(canvas, room, isPlaying, t) {
  const { ctx, w, h } = setupCanvas(canvas);
  const spk = { x: room.speakerX * w, y: room.speakerY * h };
  const lst = { x: room.listenerX * w, y: room.listenerY * h };

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let c = 1; c < 8; c++) {
    const x = (w * c) / 8;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let r = 1; r < 6; r++) {
    const y = (h * r) / 6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Acoustic wave rings from speaker
  for (let i = 0; i < 3; i++) {
    const prog = (t * (isPlaying ? 0.9 : 0.35) + i / 3) % 1;
    const r = prog * Math.max(w, h) * 0.85;
    ctx.beginPath();
    ctx.arc(spk.x, spk.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(38,224,245,${(1 - prog) * (isPlaying ? 0.36 : 0.14)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Direct ray
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(spk.x, spk.y);
  ctx.lineTo(lst.x, lst.y);
  ctx.strokeStyle = 'rgba(51,235,163,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 4 First-order image-source wall reflection bounces
  const mirrors = [
    { x: -spk.x, y: spk.y },
    { x: 2 * w - spk.x, y: spk.y },
    { x: spk.x, y: -spk.y },
    { x: spk.x, y: 2 * h - spk.y }
  ];
  mirrors.forEach((m, idx) => {
    const b = wallIntersection(m, lst, idx, w, h);
    if (b) {
      ctx.beginPath();
      ctx.moveTo(spk.x, spk.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(lst.x, lst.y);
      ctx.strokeStyle = 'rgba(158,97,250,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(250,173,56,0.8)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Captured spots
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pos of room.positions || []) {
    const px = pos.x * w;
    const py = pos.y * h;
    ctx.fillStyle = THEME.amber;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(pos.name, px, py + 14);
  }

  // Speaker handle
  ctx.fillStyle = THEME.card;
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(spk.x, spk.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = THEME.cyan;
  ctx.fillText('Speaker', spk.x, spk.y + 24);

  // Draggable Listener handle
  ctx.save();
  ctx.shadowColor = THEME.mint;
  ctx.shadowBlur = 14;
  ctx.fillStyle = THEME.mint;
  ctx.beginPath();
  ctx.arc(lst.x, lst.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#061014';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText('YOU', lst.x, lst.y + 3.5);
}
