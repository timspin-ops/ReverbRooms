import { AcousticDSP } from './dsp.js';
import {
  drawWaveOrb,
  drawWaterfall3D,
  drawETCRadar,
  drawFrequencyResonance,
  drawFloorplan
} from './visualizers.js';

const STORAGE_KEY = 'reverbrooms_web_v1';
const PRESET_SPOTS = [
  { name: 'Center', x: 0.50, y: 0.58 },
  { name: 'Near', x: 0.50, y: 0.34 },
  { name: 'Corner', x: 0.84, y: 0.82 },
  { name: 'Back Wall', x: 0.50, y: 0.88 }
];

const state = {
  rooms: [],
  selectedRoomId: null,
  calibration: null,
  selectedSpot: PRESET_SPOTS[0],
  isRecording: false,
  captureProgress: 0,
  status: 'Ready',
  level: 0,
  waveform: new Array(64).fill(0),
  spectrum: new Array(48).fill(0.05),
  decayScale: 1.0,
  damping: 0.25,
  stereoWidth: 0.75,
  wetMix: 0.65,
  isLiveMic: false,
  isPlayingAudio: false,
  activeTab: 'capture'
};

// WebAudio runtime objects
let audioCtx = null;
let convolverNode = null;
let wetGain = null;
let dryGain = null;
let masterBus = null;
let activeFileSource = null;
let liveMicStream = null;
let liveMicSource = null;
let workletLoaded = false;

const el = (id) => document.getElementById(id);

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
}

function getSelectedRoom() {
  return state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0] || null;
}

function seedDemoRooms() {
  const sr = 48000;
  const specs = [
    ['Warm Studio', 0.38, 0.45, 4.0, 101],
    ['Concrete Stairwell', 1.15, 0.72, 9.0, 202],
    ['Stone Cathedral', 2.10, 0.58, 18.0, 303]
  ];
  state.rooms = specs.map(([name, rt60, bright, predelay, seed]) => {
    const cIR = AcousticDSP.synthesizeDemoIR(rt60, bright, predelay, sr, seed);
    const kIR = AcousticDSP.synthesizeDemoIR(rt60 * 1.15, bright * 0.85, predelay + 4.5, sr, seed + 17);
    const cA = AcousticDSP.analyze(cIR, sr);
    const kA = AcousticDSP.analyze(kIR, sr);
    return {
      id: uid(),
      name,
      sampleRate: sr,
      speakerX: 0.5,
      speakerY: 0.18,
      listenerX: 0.5,
      listenerY: 0.58,
      acousticTag: cA.acousticTag,
      isDemo: true,
      positions: [
        { name: 'Center', x: 0.5, y: 0.58, irSamples: Array.from(cIR), ...cA },
        { name: 'Corner', x: 0.82, y: 0.8, irSamples: Array.from(kIR), ...kA }
      ]
    };
  });
  state.selectedRoomId = state.rooms[0].id;
}

function saveStore() {
  try {
    // Store custom rooms compactly (~1.2s IR cap) so localStorage stays well under 5MB
    const compactRooms = state.rooms.map((r) => ({
      ...r,
      positions: r.positions.map((p) => ({
        ...p,
        irSamples: r.isDemo ? [] : p.irSamples.slice(0, Math.floor((r.sampleRate || 48000) * 1.1))
      }))
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      rooms: compactRooms,
      selectedRoomId: state.selectedRoomId,
      calibration: state.calibration
        ? { ...state.calibration, irSamples: state.calibration.irSamples.slice(0, 8192) }
        : null
    }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed.rooms || !parsed.rooms.length) return false;

    // Re-hydrate demo IRs on load so localStorage stays tiny
    seedDemoRooms();
    const demoByName = Object.fromEntries(state.rooms.map((r) => [r.name, r]));

    state.rooms = parsed.rooms.map((r) => {
      if (r.isDemo && demoByName[r.name]) {
        return { ...demoByName[r.name], id: r.id, listenerX: r.listenerX, listenerY: r.listenerY };
      }
      return r;
    });
    state.selectedRoomId = parsed.selectedRoomId || state.rooms[0].id;
    state.calibration = parsed.calibration || null;
    return true;
  } catch {
    return false;
  }
}

async function ensureAudioGraph() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    convolverNode = audioCtx.createConvolver();
    wetGain = audioCtx.createGain();
    dryGain = audioCtx.createGain();
    masterBus = audioCtx.createGain();

    masterBus.connect(dryGain);
    masterBus.connect(convolverNode);
    convolverNode.connect(wetGain);
    dryGain.connect(audioCtx.destination);
    wetGain.connect(audioCtx.destination);
    applyMixGains();
    syncConvolverIR();
  }
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  if (!workletLoaded) {
    await audioCtx.audioWorklet.addModule('recorder-worklet.js');
    workletLoaded = true;
  }
}

function applyMixGains() {
  if (!dryGain || !wetGain) return;
  const m = state.wetMix;
  dryGain.gain.value = 1 - m * 0.45;
  wetGain.gain.value = m;
}

function syncConvolverIR() {
  if (!audioCtx || !convolverNode) return;
  const room = getSelectedRoom();
  if (!room || !room.positions.length) return;
  const sr = room.sampleRate || audioCtx.sampleRate;
  const stereo = AcousticDSP.interpolateStereoIR(
    room.positions,
    room.listenerX,
    room.listenerY,
    state.decayScale,
    state.damping,
    state.stereoWidth,
    sr
  );
  const buf = audioCtx.createBuffer(2, stereo.left.length, sr);
  buf.copyToChannel(stereo.left, 0);
  buf.copyToChannel(stereo.right, 1);
  convolverNode.buffer = buf;
}

async function refreshMicList() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const mics = devices.filter((d) => d.kind === 'audioinput');
    const sel = el('mic-select');
    const prev = sel.value;
    sel.innerHTML = '';
    if (!mics.length) {
      sel.innerHTML = '<option value="">Default Microphone</option>';
      return;
    }
    mics.forEach((m, i) => {
      const opt = document.createElement('option');
      opt.value = m.deviceId;
      opt.textContent = m.label || `Microphone ${i + 1}`;
      sel.appendChild(opt);
    });
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  } catch {
    // Permission not granted yet
  }
}

async function getRawMicStream() {
  const deviceId = el('mic-select').value;
  const audioConstraints = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false
  };
  if (deviceId) audioConstraints.deviceId = { exact: deviceId };
  const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
  await refreshMicList();
  return stream;
}

async function runSweepCapture(isCalibration) {
  if (state.isRecording) return;
  state.isRecording = true;
  state.captureProgress = 0;
  state.status = isCalibration ? 'Capturing near-field speaker profile...' : 'Recording room sweep...';
  renderUI();

  let stream = null;
  let micSrc = null;
  let recNode = null;
  try {
    await ensureAudioGraph();
    stream = await getRawMicStream();
    const sr = audioCtx.sampleRate;
    const sweepDur = isCalibration ? 2.0 : 3.0;
    const tailWait = isCalibration ? 0.8 : 2.1;
    const totalDur = sweepDur + tailWait;
    const { sweep, inverse } = AcousticDSP.generateLogSweep(sr, sweepDur);

    const chunks = [];
    micSrc = audioCtx.createMediaStreamSource(stream);
    recNode = new AudioWorkletNode(audioCtx, 'recorder-processor');
    recNode.port.onmessage = (e) => {
      const arr = e.data;
      chunks.push(arr);
      const vis = AcousticDSP.extractLiveVisuals(arr);
      state.level = vis.rms;
      state.waveform = vis.wave;
      state.spectrum = vis.bars;
    };
    micSrc.connect(recNode);

    const sweepBuf = audioCtx.createBuffer(1, sweep.length, sr);
    sweepBuf.copyToChannel(sweep, 0);
    const playSrc = audioCtx.createBufferSource();
    playSrc.buffer = sweepBuf;
    playSrc.connect(audioCtx.destination);
    playSrc.start();

    const start = performance.now();
    await new Promise((resolve) => {
      const timer = setInterval(() => {
        const elapsed = (performance.now() - start) / 1000;
        state.captureProgress = Math.min(1, elapsed / totalDur);
        el('orb-title').textContent = `${Math.round(state.captureProgress * 100)}%`;
        if (elapsed >= totalDur) {
          clearInterval(timer);
          resolve();
        }
      }, 60);
    });

    micSrc.disconnect();
    recNode.disconnect();
    stream.getTracks().forEach((t) => t.stop());

    state.status = 'Deconvolving impulse response...';
    renderUI();

    const totalLen = chunks.reduce((a, c) => a + c.length, 0);
    const recorded = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) { recorded.set(c, offset); offset += c.length; }

    let ir = AcousticDSP.deconvolve(recorded, inverse, sr);
    if (!isCalibration && state.calibration?.irSamples?.length) {
      ir = AcousticDSP.applyCalibration(ir, new Float32Array(state.calibration.irSamples));
    }
    const analysis = AcousticDSP.analyze(ir, sr);

    if (isCalibration) {
      state.calibration = {
        speakerName: 'Calibrated Speaker',
        date: new Date().toISOString(),
        sampleRate: sr,
        irSamples: Array.from(ir),
        spectrumDb: analysis.spectrumDb
      };
      state.status = 'Hardware calibration complete.';
    } else {
      const room = getSelectedRoom();
      if (room) {
        const pos = {
          name: state.selectedSpot.name,
          x: state.selectedSpot.x,
          y: state.selectedSpot.y,
          irSamples: Array.from(ir),
          ...analysis
        };
        const idx = room.positions.findIndex((p) => p.name === pos.name);
        if (idx >= 0) room.positions[idx] = pos;
        else room.positions.push(pos);
        room.isDemo = false;
        room.sampleRate = sr;
        const avgRT = room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length;
        room.acousticTag = AcousticDSP.classifyTag(avgRT, pos.spectrumDb);
        syncConvolverIR();
        state.status = `Captured (RT60 ${analysis.rt60.toFixed(2)}s)`;
      }
    }
    saveStore();
  } catch (err) {
    state.status = `Capture failed: ${err.message || err}`;
    if (stream) stream.getTracks().forEach((t) => t.stop());
  } finally {
    state.isRecording = false;
    state.level = 0;
    renderUI();
  }
}

async function triggerAudition(preset) {
  await ensureAudioGraph();
  const samples = AcousticDSP.synthesizeAudition(preset, audioCtx.sampleRate);
  const buf = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
  buf.copyToChannel(samples, 0);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(masterBus);
  state.isPlayingAudio = true;
  src.onended = () => { state.isPlayingAudio = state.isLiveMic || Boolean(activeFileSource); };
  src.start();
}

async function playAudioFile(file) {
  await ensureAudioGraph();
  stopAudioFile();
  const arrBuf = await file.arrayBuffer();
  const decoded = await audioCtx.decodeAudioData(arrBuf);
  const src = audioCtx.createBufferSource();
  src.buffer = decoded;
  src.loop = true;
  src.connect(masterBus);
  src.start();
  activeFileSource = src;
  state.isPlayingAudio = true;
  el('file-name').textContent = file.name;
  el('file-player-bar').classList.remove('hidden');
}

function stopAudioFile() {
  if (activeFileSource) {
    try { activeFileSource.stop(); } catch {}
    activeFileSource.disconnect();
    activeFileSource = null;
  }
  state.isPlayingAudio = state.isLiveMic;
  el('file-player-bar').classList.add('hidden');
}

async function setLiveMic(enabled) {
  if (enabled) {
    try {
      await ensureAudioGraph();
      liveMicStream = await getRawMicStream();
      liveMicSource = audioCtx.createMediaStreamSource(liveMicStream);
      liveMicSource.connect(masterBus);
      state.isLiveMic = true;
      state.isPlayingAudio = true;
    } catch (err) {
      el('toggle-live-mic').checked = false;
      state.status = `Mic error: ${err.message}`;
    }
  } else {
    if (liveMicSource) { liveMicSource.disconnect(); liveMicSource = null; }
    if (liveMicStream) { liveMicStream.getTracks().forEach((t) => t.stop()); liveMicStream = null; }
    state.isLiveMic = false;
    state.isPlayingAudio = Boolean(activeFileSource);
  }
}

function createNewRoom() {
  const name = prompt('Enter new room name (e.g. Garage, Living Room):', 'Living Room');
  if (!name) return;
  const room = {
    id: uid(),
    name: name.trim() || 'Captured Room',
    sampleRate: audioCtx ? audioCtx.sampleRate : 48000,
    speakerX: 0.5,
    speakerY: 0.2,
    listenerX: 0.5,
    listenerY: 0.65,
    acousticTag: 'Uncaptured',
    isDemo: false,
    positions: []
  };
  state.rooms.unshift(room);
  state.selectedRoomId = room.id;
  saveStore();
  renderUI();
}

function renderUI() {
  const room = getSelectedRoom();
  const roomName = room ? room.name : 'No Room';
  el('active-room-pill').textContent = roomName;
  el('live-room-name').textContent = roomName;
  el('orb-title').textContent = state.isRecording ? `${Math.round(state.captureProgress * 100)}%` : roomName;
  el('orb-status').textContent = state.status;

  el('btn-calibrate').disabled = state.isRecording;
  el('btn-capture-spot').disabled = state.isRecording || !room;
  el('btn-capture-spot').textContent = `Capture "${state.selectedSpot.name}" Sweep`;
  el('cal-badge').classList.toggle('hidden', !state.calibration);

  // Spot chips
  const chips = el('spot-chips');
  chips.innerHTML = '';
  PRESET_SPOTS.forEach((spot) => {
    const btn = document.createElement('button');
    const captured = room?.positions?.some((p) => p.name === spot.name);
    btn.className = `chip${state.selectedSpot.name === spot.name ? ' selected' : ''}${captured ? ' done' : ''}`;
    btn.textContent = spot.name;
    btn.onclick = () => { state.selectedSpot = spot; renderUI(); };
    chips.appendChild(btn);
  });

  el('captured-summary').textContent = room?.positions?.length
    ? `Captured spots: ${room.positions.map((p) => `${p.name} (${p.rt60.toFixed(2)}s)`).join(' · ')}`
    : 'No spots captured yet in this room.';

  // Dynamics KPIs & charts
  const pos = room?.positions?.[0];
  if (pos) {
    el('kpi-rt60').textContent = `${pos.rt60.toFixed(2)}s`;
    el('kpi-edt').textContent = `${pos.edt.toFixed(2)}s`;
    el('kpi-c50').textContent = `${pos.clarityC50.toFixed(1)}dB`;
    el('kpi-tag').textContent = room.acousticTag;

    if (state.activeTab === 'dynamics') {
      drawWaterfall3D(el('waterfall-canvas'), pos.spectrumDb, pos.bandRT60);
      drawETCRadar(el('etc-canvas'), pos.etcEnvelope, pos.reflections);
      drawFrequencyResonance(el('freq-canvas'), pos.spectrumDb);
    }

    const bands = ['125', '250', '500', '1k', '2k', '4k'];
    const maxRT = Math.max(0.5, ...(pos.bandRT60 || [1]));
    const barsEl = el('band-bars');
    barsEl.innerHTML = '';
    bands.forEach((lbl, idx) => {
      const v = pos.bandRT60?.[idx] ?? 0.4;
      const col = document.createElement('div');
      col.className = 'band-col';
      col.innerHTML = `
        <span class="band-val">${v.toFixed(2)}s</span>
        <div class="band-bar" style="height:${Math.max(8, (v / maxRT) * 48)}px"></div>
        <span class="band-val">${lbl}</span>
      `;
      barsEl.appendChild(col);
    });
  }

  // Rooms list
  const list = el('rooms-list');
  list.innerHTML = '';
  state.rooms.forEach((r) => {
    const avgRT = r.positions.length
      ? (r.positions.reduce((a, p) => a + p.rt60, 0) / r.positions.length).toFixed(2)
      : '0.00';
    const item = document.createElement('div');
    item.className = `room-item${r.id === room?.id ? ' active' : ''}`;
    item.innerHTML = `
      <div>
        <div><strong>${r.name}</strong> ${r.id === room?.id ? '<span class="mint">✓</span>' : ''}</div>
        <div class="room-meta">${r.acousticTag} · ${r.positions.length} spots · RT60 ${avgRT}s</div>
      </div>
      <button class="link-btn danger">Delete</button>
    `;
    item.onclick = (e) => {
      if (e.target.tagName === 'BUTTON') {
        state.rooms = state.rooms.filter((x) => x.id !== r.id);
        if (state.selectedRoomId === r.id) state.selectedRoomId = state.rooms[0]?.id || null;
        saveStore();
        syncConvolverIR();
        renderUI();
        return;
      }
      state.selectedRoomId = r.id;
      saveStore();
      syncConvolverIR();
      renderUI();
    };
    list.appendChild(item);
  });
}

function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.onclick = () => {
      state.activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${state.activeTab}`));
      renderUI();
    };
  });

  el('refresh-mics-btn').onclick = refreshMicList;
  el('btn-calibrate').onclick = () => runSweepCapture(true);
  el('btn-capture-spot').onclick = () => runSweepCapture(false);
  el('btn-new-room-1').onclick = createNewRoom;
  el('btn-new-room-2').onclick = createNewRoom;

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => triggerAudition(btn.dataset.preset);
  });

  el('audio-file-input').onchange = (e) => {
    if (e.target.files?.[0]) playAudioFile(e.target.files[0]);
  };
  el('btn-stop-audio').onclick = stopAudioFile;
  el('toggle-live-mic').onchange = (e) => setLiveMic(e.target.checked);

  const bindSlider = (id, valId, key, affectsIR = true) => {
    el(id).oninput = (e) => {
      state[key] = parseFloat(e.target.value);
      el(valId).textContent = `${Math.round(state[key] * 100)}%`;
      if (key === 'wetMix') applyMixGains();
      if (affectsIR) syncConvolverIR();
    };
  };
  bindSlider('sl-wet', 'val-wet', 'wetMix', false);
  bindSlider('sl-decay', 'val-decay', 'decayScale', true);
  bindSlider('sl-damp', 'val-damp', 'damping', true);
  bindSlider('sl-width', 'val-width', 'stereoWidth', true);

  el('btn-export-wav').onclick = () => {
    const room = getSelectedRoom();
    if (!room) return;
    const sr = room.sampleRate || 48000;
    const stereo = AcousticDSP.interpolateStereoIR(
      room.positions, room.listenerX, room.listenerY,
      state.decayScale, state.damping, state.stereoWidth, sr
    );
    const blob = AcousticDSP.encodeWAV(stereo.left, stereo.right, sr);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${room.name.replace(/\s+/g, '_')}_IR.wav`;
    a.click();
  };

  // Interactive walkable floorplan drag
  const fp = el('floorplan-canvas');
  let dragging = false;
  const moveListener = (clientX, clientY) => {
    const room = getSelectedRoom();
    if (!room) return;
    const rect = fp.getBoundingClientRect();
    room.listenerX = Math.min(0.94, Math.max(0.06, (clientX - rect.left) / rect.width));
    room.listenerY = Math.min(0.94, Math.max(0.06, (clientY - rect.top) / rect.height));
    syncConvolverIR();
  };
  fp.onpointerdown = (e) => { dragging = true; fp.setPointerCapture(e.pointerId); moveListener(e.clientX, e.clientY); };
  fp.onpointermove = (e) => { if (dragging) moveListener(e.clientX, e.clientY); };
  fp.onpointerup = () => { dragging = false; saveStore(); };
}

function startAnimationLoop() {
  const frame = (now) => {
    const t = now / 1000;
    if (state.activeTab === 'capture') {
      drawWaveOrb(el('orb-canvas'), state.level, state.spectrum, state.waveform, state.isRecording, t);
    } else if (state.activeTab === 'live') {
      const room = getSelectedRoom();
      if (room) drawFloorplan(el('floorplan-canvas'), room, state.isPlayingAudio, t);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (!loadStore()) seedDemoRooms();
bindEvents();
refreshMicList();
renderUI();
startAnimationLoop();
