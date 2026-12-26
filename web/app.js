import { AcousticDSP, ROOM_PRESETS, OPENAIR_PRESETS } from './dsp.js';
import {
  drawWaterfall3D, drawETCRadar, drawFrequencyResonance,
  Floorplan3DStage, drawLiveOutputMeter, drawCaptureComparison,
  drawPlacementGuide, computeAutoPlacement,
  drawStandingWaveMap, drawLiveAbsorptionHistory
} from './visualizers.js';
import { HoloAcousticEngine } from './holo3d.js';

const STORAGE_KEY = 'reverbrooms_web_v2';
const PRESET_SPOTS = [
  { name: 'Center', x: 0.50, y: 0.50, z: 0.45 },
  { name: 'Near', x: 0.36, y: 0.38, z: 0.42 },
  { name: 'Far Wall', x: 0.90, y: 0.50, z: 0.45 },
  { name: 'Corner', x: 0.88, y: 0.86, z: 0.42 },
  { name: 'High / Ceiling', x: 0.50, y: 0.50, z: 0.85 },
  { name: 'Next Room', x: 1.14, y: 0.50, z: 0.45 }
];
const WALK_DELAYS = [0, 3, 5, 10];

const state = {
  rooms: [],
  selectedRoomId: null,
  calibration: null,
  selectedSpot: PRESET_SPOTS[0],
  walkDelaySec: 5,
  captureMode: 'sweep', // 'sweep' | 'ping'
  fullRangeSweep: false, // false = 40..18000 Hz (Bluetooth), true = 20..20000 Hz (PA / Studio Monitors)
  compareMode: 'overlay', // 'overlay' | 'delta'
  autoGain: true,
  rigMode: 'iphone', // Default: Move iPhone (Speaker stays put)
  standingMode: 'same', // 'same' = Standing There (voice & ears same spot) | 'separate'
  catalogFilter: 'all',
  catalogSearch: '',
  anchorPos: { x: 0.20, y: 0.26 },
  guideMode: 'Center', // 'STD' | spot name
  sessionPositions: [],
  countdownRemaining: 0,
  isRecording: false,
  captureProgress: 0,
  status: 'Ready',
  level: 0,
  waveform: new Array(64).fill(0),
  spectrum: new Array(48).fill(0.05),
  decayScale: 1.0,
  damping: 0.18,
  stereoWidth: 0.82,
  wetMix: 0.70,
  isLiveMic: false,
  speakerSafeMode: false,
  roomBypass: false,
  isPlayingAudio: false,
  outputLevel: 0,
  activeTab: 'spaces',
  prevTab: 'spaces',
  captureStep: 1,
  resFreqHz: 110,
  resWarble: false,
  resRunning: false,
  toneMode: null, // null | 'preview' | 'tuner'
  resBaselineDb: null,
  resCurrentDb: -40,
  resLastSampleMs: 0,
  absorptionHistory: [],
  beforeSnapshot: null,
  detectedModes: [],
  detectedModesKey: '',
  showResonances: false,
  showStandingWaves: false,
  spaceType: 'indoor',
  activeSeat: 'A',
  roomToneMix: 0.35,
  sessionRoomTone: null,
  liveMicStatus: 'Off',
  liveMicLevel: 0,
  liveMicGainValue: 2.2,
  isRecordingTake: false,
  lastTake: null
};

let audioCtx = null;
let convolverNode = null;
let wetGain = null;
let dryGain = null;
let masterBus = null;
let outAnalyser = null;
let outFreqBins = null;
let outWaveBins = null;
let dryAnalyser = null;
let dryFreqBins = null;
let dryWaveBins = null;

let activeFileSource = null;
let liveMicStream = null;
let liveMicSource = null;
let liveMicGain = null;
let liveMicComp = null;
let liveMicAnalyser = null;
let liveMicWaveBins = null;
let waterfallSpecCacheKey = '';
let waterfallSpecCache = null;
let workletLoaded = false;

let holoEngine = null;
let captureHolo = null;
let floorplan3D = null;
let capAnalyser = null;
let capFreqBins = null;

let resOsc = null;
let resLfo = null;
let resLfoGain = null;
let resGain = null;
let resMicStream = null;
let resMicSrc = null;
let resAnalyser = null;
let resFreqFloat = null;

let roomToneNode = null;
let roomToneGain = null;
let roomToneRoomId = null;
let mixedRecNode = null;
let wetRecNode = null;
let recSilentSink = null;
let takeMixedChunks = [];
let takeWetChunks = [];

const el = (id) => document.getElementById(id);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const getSelectedRoom = () => state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0] || null;
const getRoomDims = (room) => ({
  l: Math.max(1.2, Number(room?.dims?.l) || 4.8),
  w: Math.max(1.2, Number(room?.dims?.w) || 3.6),
  h: Math.max(1.5, Number(room?.dims?.h) || 2.6)
});

function ensureModelModes(room = getSelectedRoom()) {
  const pos = room?.positions?.[0];
  if (!pos) return [];
  const modeKey = `${room.id}:${room.positions.length}:${(pos.rt60 || 0).toFixed(2)}`;
  if (state.detectedModesKey !== modeKey) {
    state.detectedModesKey = modeKey;
    const ir = pos.irLeft || pos.irSamples || [];
    state.detectedModes = AcousticDSP.detectRoomResonances(ir, room.sampleRate || 48000, 5);
    if (state.detectedModes.length && !state.resRunning) {
      state.resFreqHz = Math.max(35, Math.min(450, Math.round(state.detectedModes[0].freq)));
      if (el('sl-res-freq')) el('sl-res-freq').value = String(state.resFreqHz);
      if (el('val-res-freq')) el('val-res-freq').textContent = `${state.resFreqHz}Hz`;
    }
  }
  return state.detectedModes;
}

function computeModelOverlayData(room = getSelectedRoom()) {
  const modes = ensureModelModes(room);
  const dims = getRoomDims(room);
  const pos0 = room?.positions?.[0];
  const rt = (pos0?.rt60 || 0.6) * state.decayScale;
  const wallReflect = Math.max(0.03, Math.min(0.92, (Math.max(0, Math.log10(1 + rt * 1.8) - 0.14) * 0.85) * (1 - state.damping * 0.45)));

  const f = state.resFreqHz || modes[0]?.freq || 110;
  let nearestMode = modes[0] || { prominenceDb: 2.0 };
  let bestDiff = Infinity;
  for (const m of modes) {
    const d = Math.abs(m.freq - f);
    if (d < bestDiff) { bestDiff = d; nearestMode = m; }
  }
  const promDb = nearestMode.prominenceDb ?? 2.0;
  const topPromDb = modes[0]?.prominenceDb ?? promDb;

  // Map the MODEL's measured resonant frequency onto the room's physical wavelength
  const nx = Math.max(1, Math.min(6, Math.round((2 * dims.l * f) / 343)));
  const ny = Math.max(1, Math.min(5, Math.round((2 * dims.w * f) / 343)));
  const standingStrength = Math.max(0.05, Math.min(1.0, (promDb / 10) * (0.25 + wallReflect * 0.95)));
  const resStrength = Math.max(0.04, Math.min(1.0, (topPromDb / 10) * 0.65 + wallReflect * 0.45));

  const resSpots = [];
  for (let i = 0; i < 4; i++) {
    const sp = room?.positions?.[i];
    if (!sp || !sp.spectrumDb?.length) {
      resSpots.push([0.5, 0.5, 0, 0]);
      continue;
    }
    const bassAvg = sp.spectrumDb.slice(0, 13).reduce((a, b) => a + b, 0) / 13;
    const midAvg = sp.spectrumDb.slice(16, 37).reduce((a, b) => a + b, 0) / 21;
    const bassExcess = Math.max(0, (bassAvg - midAvg + 4) / 16);
    const rtFactor = Math.max(0.25, Math.min(1.0, (sp.rt60 || 0.4) / 1.5));
    const spotStrength = Math.max(0.05, Math.min(1.0, bassExcess * rtFactor));
    const sx = Math.max(0.05, Math.min(0.95, 0.5 + ((sp.y ?? 0.5) - 0.5) * 0.85));
    const sy = Math.max(0.05, Math.min(0.95, 0.5 + ((sp.x ?? 0.5) - 0.5) * 0.85));
    resSpots.push([sx, sy, spotStrength, 1.0]);
  }

  const measuredSpots = AcousticDSP.measureSpotPressuresAtFreq(room?.positions || [], f, room?.sampleRate || 48000);
  const standSpots = [];
  for (let i = 0; i < 4; i++) {
    const sp = measuredSpots[i];
    if (!sp) {
      standSpots.push([0.5, 0.5, 0, 0]);
      continue;
    }
    const sx = Math.max(0.05, Math.min(0.95, 0.5 + ((sp.y ?? 0.5) - 0.5) * 0.85));
    const sy = Math.max(0.05, Math.min(0.95, 0.5 + ((sp.x ?? 0.5) - 0.5) * 0.85));
    standSpots.push([sx, sy, sp.pressure01, 1.0]);
  }

  return { nx, ny, standingStrength, resStrength, resSpots, standSpots, measuredSpots, modes };
}

function syncStandingModeOverlay(room = getSelectedRoom()) {
  if (!holoEngine) return;
  const ov = computeModelOverlayData(room);
  holoEngine.setOverlayFlags({
    showResonances: state.showResonances,
    showStandingWaves: state.showStandingWaves,
    standingMode: [ov.nx, ov.ny],
    standingStrength: ov.standingStrength,
    resStrength: ov.resStrength,
    resSpots: ov.resSpots,
    standSpots: ov.standSpots
  });
  if (room) {
    holoEngine.setSceneActors({
      seatA: { x: room.seatAX ?? room.speakerX ?? 0.5, y: room.seatAY ?? room.speakerY ?? 0.18 },
      seatB: { x: room.seatBX ?? 0.78, y: room.seatBY ?? 0.82 },
      activeSeat: state.activeSeat,
      isOutdoor: room.spaceType === 'outdoor'
    });
  }
}

function parseWavBuffer(arrayBuf) {
  const view = new DataView(arrayBuf);
  const str = (o, n) => String.fromCharCode(...new Uint8Array(arrayBuf, o, n));
  if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'WAVE') throw new Error('Invalid WAV');
  let off = 12, fmt = null, dataOff = 0, dataLen = 0;
  while (off + 8 <= arrayBuf.byteLength) {
    const id = str(off, 4);
    const sz = view.getUint32(off + 4, true);
    if (id === 'fmt ') {
      const audioFormat = view.getUint16(off + 8, true);
      const channels = view.getUint16(off + 10, true);
      const sampleRate = view.getUint32(off + 12, true);
      const bitsPerSample = view.getUint16(off + 22, true);
      fmt = { audioFormat, channels, sampleRate, bitsPerSample };
    } else if (id === 'data') {
      dataOff = off + 8;
      dataLen = Math.min(sz, arrayBuf.byteLength - dataOff);
    }
    off += 8 + sz + (sz & 1);
  }
  if (!fmt || !dataLen) throw new Error('Incomplete WAV');
  const bps = fmt.bitsPerSample >> 3;
  const frames = Math.floor(dataLen / (bps * fmt.channels));
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const u8 = new Uint8Array(arrayBuf);
  for (let i = 0; i < frames; i++) {
    const base = dataOff + i * bps * fmt.channels;
    for (let c = 0; c < Math.min(2, fmt.channels); c++) {
      const p = base + c * bps;
      let v = 0;
      if (fmt.audioFormat === 3 && fmt.bitsPerSample === 32) v = view.getFloat32(p, true);
      else if (fmt.bitsPerSample === 16) v = view.getInt16(p, true) / 32768.0;
      else if (fmt.bitsPerSample === 24) {
        let s = u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16);
        if (s & 0x800000) s |= 0xff000000;
        v = s / 8388608.0;
      }
      if (c === 0) left[i] = v;
      else right[i] = v;
    }
    if (fmt.channels === 1) right[i] = left[i];
  }
  return { left, right, sampleRate: fmt.sampleRate, channels: fmt.channels };
}

function loadMeasuredIR(room) {
  if (!room || !room.irUrl || room._measuredLoaded || room._measuredLoading) return;
  room._measuredLoading = true;
  fetch(room.irUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => {
      const decoded = parseWavBuffer(buf);
      const analysis = AcousticDSP.analyze(decoded.left, decoded.sampleRate);
      room.sampleRate = decoded.sampleRate;
      room.acousticTag = analysis.acousticTag;
      room.positions = [{
        name: decoded.channels > 1 ? 'Measured Stereo' : 'Measured Mono',
        x: 0.5, y: 0.58,
        irLeft: decoded.left,
        irRight: decoded.right,
        ...analysis
      }];
      room._measuredLoaded = true;
      room._measuredLoading = false;
      waterfallSpecCacheKey = '';
      if (state.selectedRoomId === room.id) {
        syncConvolverIR();
        renderUI();
      }
    })
    .catch(() => {
      room._measuredLoading = false;
    });
}

function ensureRoomHydrated(room) {
  if (!room || !room.isDemo) return;
  if (room.irUrl && !room._measuredLoaded) {
    loadMeasuredIR(room);
  }
  if ((room.positions && room.positions.length) || !room._preset) return;
  const sr = room.sampleRate || 48000;
  const preset = room._preset;
  const center = AcousticDSP.synthesizeStereoRoomIR(preset, sr, 0);
  const corner = AcousticDSP.synthesizeStereoRoomIR(preset, sr, 19);
  const cA = AcousticDSP.analyze(center.left, sr);
  const kA = AcousticDSP.analyze(corner.left, sr);
  room.acousticTag = cA.acousticTag;
  room.positions = [
    { name: 'Center', x: 0.5, y: 0.58, irLeft: center.left, irRight: center.right, ...cA },
    { name: 'Corner', x: 0.82, y: 0.80, irLeft: corner.left, irRight: corner.right, ...kA }
  ];
}

function buildDemoRooms() {
  const sr = 48000;
  const mapPreset = (preset, fallbackSource) => ({
    id: preset.id || uid(),
    name: preset.name,
    sampleRate: sr,
    spaceType: preset.spaceType || 'indoor',
    geometry: preset.geometry || (preset.spaceType === 'outdoor' ? 'canyon' : 'room'),
    source: preset.source || fallbackSource,
    irUrl: preset.irUrl || null,
    credit: preset.credit || null,
    license: preset.license || null,
    sourceUrl: preset.sourceUrl || null,
    provenance: preset.provenance || '',
    dims: preset.dims ? { ...preset.dims } : { l: 4.8, w: 3.6, h: 2.6 },
    speakerX: 0.5, speakerY: 0.18,
    seatAX: 0.5, seatAY: 0.18,
    seatBX: 0.78, seatBY: 0.82,
    listenerX: 0.5, listenerY: 0.58,
    roomToneSamples: null,
    acousticTag: preset.rt60Mid > 2.2 ? 'Lush Space' : (preset.rt60Mid > 0.9 ? 'Lively Space' : 'Controlled'),
    isDemo: true,
    _preset: preset,
    positions: []
  });
  return [
    ...OPENAIR_PRESETS.map((p) => mapPreset(p, 'openair')),
    ...ROOM_PRESETS.map((p) => mapPreset(p, 'modeled'))
  ];
}

function saveStore() {
  try {
    const compactRooms = state.rooms.map((r) => {
      const { _preset, ...rest } = r;
      return {
        ...rest,
        positions: r.isDemo ? [] : r.positions.map((p) => ({
          ...p,
          irSamples: (p.irSamples || []).slice(0, 52000),
          irLeft: p.irLeft ? Array.from(p.irLeft.slice(0, 52000)) : undefined,
          irRight: p.irRight ? Array.from(p.irRight.slice(0, 52000)) : undefined
        }))
      };
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      rooms: compactRooms,
      selectedRoomId: state.selectedRoomId,
      calibration: state.calibration ? { ...state.calibration, irSamples: state.calibration.irSamples.slice(0, 8192) } : null
    }));
  } catch {}
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const demos = buildDemoRooms();
    if (!raw) {
      state.rooms = demos;
      state.selectedRoomId = demos[0].id;
      return;
    }
    const parsed = JSON.parse(raw);
    const demoByName = Object.fromEntries(demos.map((d) => [d.name, d]));
    const restored = (parsed.rooms || [])
      .filter((r) => !r.isDemo || Boolean(demoByName[r.name]))
      .map((r) => {
        if (r.isDemo && demoByName[r.name]) {
          return {
            ...demoByName[r.name],
            id: r.id,
            dims: r.dims || demoByName[r.name].dims,
            listenerX: r.listenerX ?? 0.5,
            listenerY: r.listenerY ?? 0.58
          };
        }
        return {
          ...r,
          spaceType: r.spaceType || 'indoor',
          geometry: r.geometry || (r.spaceType === 'outdoor' ? 'canyon' : 'room'),
          provenance: r.provenance || `${r.acousticTag || 'Captured'} · User Acoustic Profile`,
          seatAX: r.seatAX ?? r.speakerX ?? 0.5,
          seatAY: r.seatAY ?? r.speakerY ?? 0.18,
          seatBX: r.seatBX ?? 0.78,
          seatBY: r.seatBY ?? 0.82,
          dims: r.dims || { l: 4.5, w: 3.6, h: 2.6 },
          positions: (r.positions || []).map((p) => ({
            ...p,
            irLeft: p.irLeft ? new Float32Array(p.irLeft) : undefined,
            irRight: p.irRight ? new Float32Array(p.irRight) : undefined
          }))
        };
      });
    // Ensure any newly added presets appear
    for (const d of demos) {
      if (!restored.some((r) => r.name === d.name)) restored.push(d);
    }
    state.rooms = restored;
    state.selectedRoomId = restored.some((r) => r.id === parsed.selectedRoomId) ? parsed.selectedRoomId : restored[0]?.id;
    state.calibration = parsed.calibration || null;
  } catch {
    const demos = buildDemoRooms();
    state.rooms = demos;
    state.selectedRoomId = demos[0].id;
  }
}

function unlockAudioSync() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      audioCtx = new AudioCtx({ latencyHint: 'playback' });
    } catch {
      audioCtx = new AudioCtx();
    }
    convolverNode = audioCtx.createConvolver();
    convolverNode.normalize = false;
    wetGain = audioCtx.createGain();
    dryGain = audioCtx.createGain();
    masterBus = audioCtx.createGain();
    outAnalyser = audioCtx.createAnalyser();
    outAnalyser.fftSize = 256;
    outFreqBins = new Uint8Array(outAnalyser.frequencyBinCount);
    outWaveBins = new Uint8Array(outAnalyser.fftSize);

    dryAnalyser = audioCtx.createAnalyser();
    dryAnalyser.fftSize = 1024;
    dryFreqBins = new Uint8Array(dryAnalyser.frequencyBinCount);
    dryWaveBins = new Uint8Array(dryAnalyser.fftSize);

    masterBus.connect(dryAnalyser);
    masterBus.connect(dryGain);
    masterBus.connect(convolverNode);
    convolverNode.connect(wetGain);
    dryGain.connect(outAnalyser);
    wetGain.connect(outAnalyser);

    const limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.value = -2.5;
    limiter.knee.value = 6.0;
    limiter.ratio.value = 12.0;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    outAnalyser.connect(limiter);
    limiter.connect(audioCtx.destination);

    roomToneGain = audioCtx.createGain();
    roomToneGain.gain.value = state.roomToneMix * 0.25;
    roomToneGain.connect(outAnalyser);

    audioCtx.onstatechange = () => {
      if (audioCtx && audioCtx.state === 'interrupted' && (state.isLiveMic || state.isPlayingAudio)) {
        audioCtx.resume().catch(() => {});
      }
    };
    applyMixGains();
  }
  try {
    const sil = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
    const src = audioCtx.createBufferSource();
    src.buffer = sil;
    src.connect(audioCtx.destination);
    src.start(0);
  } catch {}
  if (audioCtx.state !== 'running') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

async function ensureAudioGraph() {
  unlockAudioSync();
  if (!audioCtx) throw new Error('WebAudio unavailable');
  if (audioCtx.state !== 'running') await audioCtx.resume();
  syncConvolverIR();
}

async function ensureWorklet() {
  await ensureAudioGraph();
  if (!workletLoaded) {
    await audioCtx.audioWorklet.addModule('recorder-worklet.js');
    workletLoaded = true;
  }
}

function applyMixGains() {
  if (!dryGain || !wetGain) return;
  if (state.roomBypass) {
    dryGain.gain.value = 1.0;
    wetGain.gain.value = 0.0;
    if (roomToneGain) roomToneGain.gain.value = 0.0;
    return;
  }
  const m = state.wetMix;
  // Equal-power crossfade so dry/wet never dips in loudness around 50%
  dryGain.gain.value = Math.cos(m * Math.PI * 0.5);
  wetGain.gain.value = Math.sin(m * Math.PI * 0.5) * 1.15;
  if (roomToneGain) roomToneGain.gain.value = state.roomToneMix * 0.25;
}

function syncRoomTonePlayback(room = getSelectedRoom()) {
  if (!audioCtx || !roomToneGain) return;
  const samples = room?.roomToneSamples;
  if (!samples || !samples.length || state.roomToneMix <= 0.01) {
    if (roomToneNode) {
      try { roomToneNode.stop(); } catch {}
      roomToneNode.disconnect();
      roomToneNode = null;
      roomToneRoomId = null;
    }
    return;
  }
  roomToneGain.gain.value = state.roomToneMix * 0.25;
  if (roomToneRoomId === room.id && roomToneNode) return;
  if (roomToneNode) {
    try { roomToneNode.stop(); } catch {}
    roomToneNode.disconnect();
  }
  const buf = audioCtx.createBuffer(1, samples.length, room.sampleRate || 48000);
  buf.copyToChannel(new Float32Array(samples), 0);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(roomToneGain);
  src.start();
  roomToneNode = src;
  roomToneRoomId = room.id;
}

function syncConvolverIR() {
  const room = getSelectedRoom();
  ensureRoomHydrated(room);
  if (!room || !room.positions.length) {
    // Clear stale reverb from previous room immediately!
    if (audioCtx && convolverNode) {
      const silent = audioCtx.createBuffer(2, 256, audioCtx.sampleRate);
      convolverNode.buffer = silent;
    }
    if (holoEngine && room) holoEngine.setRoom(room, new Float32Array(1024), 48000);
    return;
  }
  const srcRate = room.sampleRate || 48000;
  const stereo = AcousticDSP.interpolateStereoIR(
    room.positions, room.listenerX, room.listenerY,
    state.decayScale, state.damping, state.stereoWidth, srcRate, true
  );
  if (audioCtx && convolverNode) {
    try {
      const targetRate = audioCtx.sampleRate;
      const resL = AcousticDSP.resampleBuffer(stereo.left, srcRate, targetRate);
      const resR = AcousticDSP.resampleBuffer(stereo.right, srcRate, targetRate);
      // Play back the FULL impulse response tail (including late canyon echoes and cathedral decays).
      const maxFrames = Math.min(resL.length, resR.length, Math.floor(targetRate * 18.0));
      if (maxFrames > 0) {
        const sliceL = resL.slice(0, maxFrames);
        const sliceR = resR.slice(0, maxFrames);
        const fadeFrames = Math.min(maxFrames, Math.floor(targetRate * 0.08));
        for (let k = 0; k < fadeFrames; k++) {
          const g = 1.0 - k / fadeFrames;
          const idx = maxFrames - fadeFrames + k;
          sliceL[idx] *= g;
          sliceR[idx] *= g;
        }
        const buf = audioCtx.createBuffer(2, maxFrames, targetRate);
        buf.copyToChannel(sliceL, 0);
        buf.copyToChannel(sliceR, 1);
        convolverNode.buffer = buf;
      }
    } catch {}
  }
  if (holoEngine) {
    const rawStereo = AcousticDSP.interpolateStereoIR(
      room.positions, room.listenerX, room.listenerY,
      state.decayScale, state.damping, state.stereoWidth, srcRate, false
    );
    holoEngine.setRoom(room, rawStereo.left, srcRate);

    const p0 = room.positions[0];
    const rt = (p0.rt60 || 0.6) * state.decayScale;
    const wallReflect = Math.max(0.03, Math.min(0.92, (Math.max(0, Math.log10(1 + rt * 1.8) - 0.14) * 0.85) * (1 - state.damping * 0.45)));
    let maxIdx = 12;
    if (p0.spectrumDb && p0.spectrumDb.length) {
      maxIdx = p0.spectrumDb.reduce((best, v, idx, arr) => (v > arr[best] ? idx : best), 0);
    }
    const modeOrder = 1.0 + (maxIdx / 63.0) * 3.0;
    holoEngine.setModelParams({
      wallReflect,
      damping: state.damping,
      warmthBR: p0.warmthBR || 1.0,
      modeOrder,
      envelopment: (p0.envelopment || 45) / 100
    });
    syncStandingModeOverlay(room);
    syncRoomTonePlayback(room);
  }
}

async function refreshMicList() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const mics = devices.filter((d) => d.kind === 'audioinput');
    const sel = el('mic-select');
    const prev = sel.value;
    sel.innerHTML = '';
    if (!mics.length) { sel.innerHTML = '<option value="">Default Microphone</option>'; return; }
    mics.forEach((m, i) => {
      const opt = document.createElement('option');
      opt.value = m.deviceId;
      opt.textContent = m.label || `Microphone ${i + 1}`;
      sel.appendChild(opt);
    });
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  } catch {}
}

async function getRawMicStream(echoCancel = false) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Microphone access requires HTTPS or localhost.');
  }
  const deviceId = el('mic-select')?.value;
  const audio = { echoCancellation: echoCancel, noiseSuppression: false, autoGainControl: false };
  if (deviceId) audio.deviceId = { ideal: deviceId };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio });
  } catch {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: echoCancel, noiseSuppression: false, autoGainControl: false } });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  }
  refreshMicList().catch(() => {});
  return stream;
}

function playCueBeep(freq = 880, dur = 0.08) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.08, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(g); g.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + dur);
}

async function runSweepCapture(isCalibration) {
  if (state.isRecording) return;
  stopResonanceTuner();
  state.isRecording = true;
  state.captureProgress = 0;
  state.guideMode = isCalibration ? 'STD' : state.selectedSpot.name;

  let stream = null, micSrc = null, recNode = null;
  try {
    await ensureWorklet();

    if (!isCalibration && state.walkDelaySec > 0) {
      for (let s = state.walkDelaySec; s > 0; s--) {
        state.countdownRemaining = s;
        state.status = state.rigMode === 'pc'
          ? `Place speaker at "${state.selectedSpot.name}"...`
          : `Walk phone to "${state.selectedSpot.name}"...`;
        playCueBeep(740, 0.07);
        renderUI();
        await new Promise((r) => setTimeout(r, 1000));
      }
      state.countdownRemaining = 0;
      playCueBeep(1240, 0.1);
      await new Promise((r) => setTimeout(r, 180));
    }

    state.status = isCalibration ? 'Capturing near-field speaker profile...' : 'Recording room sweep...';
    renderUI();

    stream = await getRawMicStream(false);
    const sr = audioCtx.sampleRate;

    micSrc = audioCtx.createMediaStreamSource(stream);
    capAnalyser = audioCtx.createAnalyser();
    capAnalyser.fftSize = 256;
    capFreqBins = new Uint8Array(capAnalyser.frequencyBinCount);
    micSrc.connect(capAnalyser);

    recNode = new AudioWorkletNode(audioCtx, 'recorder-processor');
    const capSilentSink = audioCtx.createGain();
    capSilentSink.gain.value = 0;
    micSrc.connect(recNode);
    recNode.connect(capSilentSink);
    capSilentSink.connect(audioCtx.destination);

    // Optional Auto Volume Control — keep Bluetooth speakers loud enough for clean SNR (never crushed to 16%!)
    let playGain = 0.92;
    if (state.autoGain) {
      state.status = 'Checking room volume…';
      renderUI();
      let probePeak = 0;
      recNode.port.onmessage = (e) => {
        for (let i = 0; i < e.data.length; i++) probePeak = Math.max(probePeak, Math.abs(e.data[i]));
      };
      const probeSig = AcousticDSP.generateLogSweep(sr, 0.35, 250, 4000).sweep;
      const probeBuf = audioCtx.createBuffer(1, probeSig.length, sr);
      probeBuf.copyToChannel(probeSig, 0);
      const probeSrc = audioCtx.createBufferSource();
      const probeGainNode = audioCtx.createGain();
      probeGainNode.gain.value = 0.65;
      probeSrc.buffer = probeBuf;
      probeSrc.connect(probeGainNode);
      probeGainNode.connect(audioCtx.destination);
      probeSrc.start();
      await new Promise((r) => setTimeout(r, 520));
      if (probePeak > 0.02) {
        // Only trim gently if signal is genuinely hot; keep minimum 0.65 so sweeps & pings stay clear above noise
        playGain = Math.max(0.65, Math.min(0.98, (0.55 / probePeak) * 0.65));
      } else {
        playGain = 0.95;
      }
      el('auto-gain-readout').textContent = `Sweep level ${Math.round(playGain * 100)}% (mic peak ${(20 * Math.log10(Math.max(1e-4, probePeak))).toFixed(1)} dBFS)`;
    }

    const usePing = !isCalibration && state.captureMode === 'ping';
    const useTransient = !isCalibration && state.captureMode === 'transient';
    let signal, inverse, singlePing, spacingSamples, totalDur;
    if (useTransient) {
      totalDur = 5.5;
    } else if (usePing) {
      const pRes = AcousticDSP.generatePingBurst(sr, 5, 0.72);
      signal = pRes.burst;
      singlePing = pRes.singlePing;
      spacingSamples = pRes.spacingSamples;
      totalDur = signal.length / sr + 0.3;
    } else {
      const sweepDur = isCalibration ? 2.0 : 3.0;
      // Wait long enough to capture full room decays and distant outdoor echoes.
      const tailWait = isCalibration ? 0.8 : (state.spaceType === 'outdoor' ? 6.5 : 4.5);
      totalDur = sweepDur + tailWait;
      const sweepStart = state.fullRangeSweep ? 20 : 40;
      const sweepEnd = state.fullRangeSweep ? 20000 : 18000;
      const sRes = AcousticDSP.generateLogSweep(sr, sweepDur, sweepStart, sweepEnd);
      signal = sRes.sweep;
      inverse = sRes.inverse;
    }

    state.status = isCalibration
      ? 'Capturing near-field profile...'
      : (useTransient ? 'Clap slate / pop balloon now (5.5s window)...' : (usePing ? 'Firing 5 echo sonar pings...' : 'Recording room sweep...'));
    renderUI();

    const chunks = [];
    recNode.port.onmessage = (e) => {
      chunks.push(e.data);
      const vis = AcousticDSP.extractLiveVisuals(e.data);
      state.level = vis.rms; state.waveform = vis.wave; state.spectrum = vis.bars;
    };

    if (!useTransient) {
      // Apply gentle 20ms fade-in/out on playback buffer to eliminate start/stop clicks
      const faded = new Float32Array(signal);
      const fadeN = Math.min(faded.length >> 2, Math.floor(sr * 0.02));
      for (let i = 0; i < fadeN; i++) {
        const g = i / Math.max(1, fadeN);
        faded[i] *= g;
        faded[faded.length - 1 - i] *= g;
      }
      const sigBuf = audioCtx.createBuffer(1, faded.length, sr);
      sigBuf.copyToChannel(faded, 0);
      const playSrc = audioCtx.createBufferSource();
      const outGainNode = audioCtx.createGain();
      outGainNode.gain.value = usePing ? Math.max(0.92, playGain) : playGain;
      playSrc.buffer = sigBuf;
      playSrc.connect(outGainNode);
      outGainNode.connect(audioCtx.destination);
      playSrc.start();
    }

    const start = performance.now();
    await new Promise((resolve) => {
      const timer = setInterval(() => {
        const elapsed = (performance.now() - start) / 1000;
        state.captureProgress = Math.min(1, elapsed / totalDur);
        el('orb-title').textContent = `${Math.round(state.captureProgress * 100)}%`;
        if (elapsed >= totalDur) { clearInterval(timer); resolve(); }
      }, 60);
    });

    micSrc.disconnect(); recNode.disconnect();
    capAnalyser = null; capFreqBins = null;
    stream.getTracks().forEach((t) => t.stop());

    state.status = useTransient ? 'Slicing transient & gating tail...' : (usePing ? 'Averaging echo pings...' : 'Deconvolving impulse response...');
    renderUI();

    const totalLen = chunks.reduce((a, c) => a + c.length, 0);
    const recorded = new Float32Array(totalLen);
    let off = 0;
    for (const c of chunks) { recorded.set(c, off); off += c.length; }

    const activeRoom = getSelectedRoom();
    const isOutdoor = (activeRoom?.spaceType || state.spaceType) === 'outdoor';
    let ir = useTransient
      ? AcousticDSP.extractTransientIR(recorded, sr, isOutdoor)
      : (usePing
        ? AcousticDSP.extractPingIR(recorded, singlePing, spacingSamples, 5, sr)
        : AcousticDSP.deconvolve(recorded, inverse, sr));
    if (!isCalibration && !useTransient && state.calibration?.irSamples?.length) {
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
      const solved = computeAutoPlacement(state.anchorPos, state.selectedSpot.name, state.rigMode);
      const pos = {
        name: state.selectedSpot.name, x: solved.target.x, y: solved.target.y,
        z: state.selectedSpot.z ?? 0.45,
        irSamples: Array.from(ir), ...analysis
      };
      const sIdx = state.sessionPositions.findIndex((p) => p.name === pos.name);
      if (sIdx >= 0) state.sessionPositions[sIdx] = pos; else state.sessionPositions.push(pos);
      try {
        localStorage.setItem('reverbrooms_capture_draft_v1', JSON.stringify({
          savedAt: Date.now(),
          spaceType: state.spaceType,
          rigMode: state.rigMode,
          positions: state.sessionPositions.map((p) => ({ ...p, irSamples: (p.irSamples || []).slice(0, 48000) }))
        }));
        if (el('draft-save-status')) el('draft-save-status').textContent = `Draft auto-saved (${state.sessionPositions.length} spot${state.sessionPositions.length === 1 ? '' : 's'}) — safe if you close the app.`;
      } catch {}

      if (captureHolo) {
        const sessionRoom = {
          id: 'capture-session',
          name: 'New Space',
          sampleRate: sr,
          spaceType: state.spaceType,
          geometry: state.spaceType === 'outdoor' ? 'canyon' : 'room',
          dims: { l: 4.5, w: 3.6, h: 2.6 },
          speakerX: 0.5, speakerY: 0.2,
          listenerX: 0.5, listenerY: 0.6,
          positions: state.sessionPositions
        };
        captureHolo.setRoom(sessionRoom, ir, sr);
      }
      state.status = `Captured ${pos.name} (RT60 ${analysis.rt60.toFixed(2)}s) — name & save below!`;
    }
    saveStore();
  } catch (err) {
    state.status = `Capture failed: ${err.message || err}`;
    if (stream) stream.getTracks().forEach((t) => t.stop());
  } finally {
    state.isRecording = false;
    state.countdownRemaining = 0;
    state.level = 0;
    state.guideMode = state.selectedSpot.name;
    capAnalyser = null; capFreqBins = null;
    renderUI();
  }
}

async function captureRoomTone() {
  if (state.isRecording) return;
  let stream;
  try {
    state.isRecording = true;
    state.status = 'Capturing 5s ambient Room Tone...';
    renderUI();
    await ensureWorklet();
    stream = await getRawMicStream(false);
    const sr = audioCtx.sampleRate;
    const src = audioCtx.createMediaStreamSource(stream);
    const rec = new AudioWorkletNode(audioCtx, 'recorder-processor');
    src.connect(rec);
    const chunks = [];
    rec.port.onmessage = (e) => {
      chunks.push(e.data);
      const vis = AcousticDSP.extractLiveVisuals(e.data);
      state.level = vis.rms; state.waveform = vis.wave; state.spectrum = vis.bars;
    };
    const start = performance.now();
    await new Promise((resolve) => {
      const timer = setInterval(() => {
        const elap = (performance.now() - start) / 1000;
        state.captureProgress = Math.min(1, elap / 5.0);
        if (elap >= 5.0) { clearInterval(timer); resolve(); }
      }, 60);
    });
    src.disconnect(); rec.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const len = chunks.reduce((a, c) => a + c.length, 0);
    const flat = new Float32Array(len);
    let o = 0;
    for (const c of chunks) { flat.set(c, o); o += c.length; }
    state.sessionRoomTone = Array.from(flat.slice(0, Math.min(len, sr * 5)));
    state.status = `Room Tone ready (${(state.sessionRoomTone.length / sr).toFixed(1)}s) — included when saved`;
  } catch (err) {
    state.status = `Room Tone error: ${err.message}`;
    if (stream) stream.getTracks().forEach((t) => t.stop());
  } finally {
    state.isRecording = false;
    state.level = 0;
    renderUI();
  }
}

function flattenStereoChunks(chunks) {
  const len = chunks.reduce((a, c) => a + c.left.length, 0);
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  let off = 0;
  for (const c of chunks) {
    left.set(c.left, off);
    right.set(c.right, off);
    off += c.left.length;
  }
  return { left, right };
}

async function toggleTakeRecording() {
  await ensureWorklet();
  if (!state.isRecordingTake) {
    takeMixedChunks = [];
    takeWetChunks = [];
    recSilentSink = audioCtx.createGain();
    recSilentSink.gain.value = 0;
    recSilentSink.connect(audioCtx.destination);
    mixedRecNode = new AudioWorkletNode(audioCtx, 'stereo-recorder-processor', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    wetRecNode = new AudioWorkletNode(audioCtx, 'stereo-recorder-processor', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    mixedRecNode.port.onmessage = (e) => takeMixedChunks.push(e.data);
    wetRecNode.port.onmessage = (e) => takeWetChunks.push(e.data);
    outAnalyser.connect(mixedRecNode);
    wetGain.connect(wetRecNode);
    mixedRecNode.connect(recSilentSink);
    wetRecNode.connect(recSilentSink);
    state.isRecordingTake = true;
    renderUI();
  } else {
    try { outAnalyser.disconnect(mixedRecNode); } catch {}
    try { wetGain.disconnect(wetRecNode); } catch {}
    try { mixedRecNode?.disconnect(); wetRecNode?.disconnect(); recSilentSink?.disconnect(); } catch {}
    mixedRecNode = null; wetRecNode = null; recSilentSink = null;
    state.isRecordingTake = false;
    const mixed = flattenStereoChunks(takeMixedChunks);
    const wet = flattenStereoChunks(takeWetChunks);
    state.lastTake = { mixedL: mixed.left, mixedR: mixed.right, wetL: wet.left, wetR: wet.right, sampleRate: audioCtx.sampleRate };
    renderUI();
  }
}

function exportWavBlob(blob, filename) {
  const iosShare = window.webkit?.messageHandlers?.shareWav;
  if (iosShare) {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      iosShare.postMessage({ filename, base64 });
    };
    reader.readAsDataURL(blob);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function downloadTakeStem(kind = 'mixed') {
  if (!state.lastTake) return;
  const room = getSelectedRoom();
  const base = (room?.name || 'Take').replace(/\s+/g, '_');
  const blob = kind === 'wet'
    ? AcousticDSP.encodeWAV(state.lastTake.wetL, state.lastTake.wetR, state.lastTake.sampleRate)
    : AcousticDSP.encodeWAV(state.lastTake.mixedL, state.lastTake.mixedR, state.lastTake.sampleRate);
  exportWavBlob(blob, `${base}_${kind === 'wet' ? 'WetOnly' : 'Mixed'}.wav`);
}

async function triggerAudition(preset) {
  unlockAudioSync();
  try {
    await ensureAudioGraph();
    if (audioCtx.state !== 'running') await audioCtx.resume();
    const samples = AcousticDSP.synthesizeAudition(preset, audioCtx.sampleRate);
    const buf = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
    buf.copyToChannel(samples, 0);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(masterBus);
    state.isPlayingAudio = true;
    if (holoEngine) holoEngine.triggerPulse(1.2);
    src.onended = () => { state.isPlayingAudio = state.isLiveMic || Boolean(activeFileSource); };
    src.start();
  } catch (err) {
    state.liveMicStatus = `Playback error: ${err.message || err}`;
    renderUI();
  }
}

async function playAudioFile(file) {
  unlockAudioSync();
  try {
    await ensureAudioGraph();
    if (audioCtx.state !== 'running') await audioCtx.resume();
    stopAudioFile();
    const decoded = await audioCtx.decodeAudioData(await file.arrayBuffer());
    const src = audioCtx.createBufferSource();
    src.buffer = decoded;
    src.loop = true;
    src.connect(masterBus);
    src.start();
    activeFileSource = src;
    state.isPlayingAudio = true;
    el('file-name').textContent = file.name;
    el('file-player-bar').classList.remove('hidden');
  } catch (err) {
    state.liveMicStatus = `Audio file error: ${err.message || err}`;
    renderUI();
  }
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

async function importWAVImpulse(file) {
  await ensureAudioGraph();
  const decoded = await audioCtx.decodeAudioData(await file.arrayBuffer());
  const sr = decoded.sampleRate;
  const maxFrames = Math.min(decoded.length, Math.floor(sr * 18.0));
  const left = decoded.getChannelData(0).slice(0, maxFrames);
  const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1).slice(0, maxFrames) : left.slice();
  const analysis = AcousticDSP.analyze(left, sr);
  const cleanName = file.name.replace(/\.[^.]+$/, '');

  const room = {
    id: uid(),
    name: cleanName || 'Imported IR',
    sampleRate: sr,
    speakerX: 0.5, speakerY: 0.18,
    listenerX: 0.5, listenerY: 0.58,
    acousticTag: analysis.acousticTag,
    isDemo: false,
    positions: [{ name: 'Imported', x: 0.5, y: 0.58, irLeft: left, irRight: right, ...analysis }]
  };
  state.rooms.unshift(room);
  state.selectedRoomId = room.id;
  saveStore();
  syncConvolverIR();
  renderUI();
}

async function setLiveMic(enabled) {
  if (enabled) {
    unlockAudioSync();
    try {
      if (state.resRunning) stopResonanceTuner();
      state.liveMicStatus = 'Listening…';
      renderUI();
      const useEchoCancel = state.speakerSafeMode;
      // Start audio graph & mic permission in parallel so Speak Live opens immediately
      const [, stream] = await Promise.all([
        ensureAudioGraph(),
        getRawMicStream(useEchoCancel)
      ]);
      liveMicStream = stream;
      liveMicStream.getAudioTracks().forEach((t) => { t.enabled = true; });
      if (audioCtx.state !== 'running') await audioCtx.resume();

      liveMicSource = audioCtx.createMediaStreamSource(liveMicStream);
      liveMicGain = audioCtx.createGain();
      const baseGain = state.liveMicGainValue ?? 2.2;
      liveMicGain.gain.value = useEchoCancel ? Math.max(0.8, baseGain * 0.72) : baseGain;

      // Gentle vocal leveler so soft speech is audible and sudden peaks stay smooth (never wonky/pumping)
      liveMicComp = audioCtx.createDynamicsCompressor();
      liveMicComp.threshold.value = -20;
      liveMicComp.knee.value = 12;
      liveMicComp.ratio.value = 3.0;
      liveMicComp.attack.value = 0.008;
      liveMicComp.release.value = 0.18;

      liveMicAnalyser = audioCtx.createAnalyser();
      liveMicAnalyser.fftSize = 512;
      liveMicWaveBins = new Uint8Array(liveMicAnalyser.fftSize);

      if (useEchoCancel) {
        const hp = audioCtx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 95;

        liveMicSource.connect(hp);
        hp.connect(liveMicGain);
      } else {
        liveMicSource.connect(liveMicGain);
      }
      // Route gain -> vocal leveler -> analyser -> masterBus so iOS WebKit always pulls frames
      liveMicGain.connect(liveMicComp);
      liveMicComp.connect(liveMicAnalyser);
      liveMicComp.connect(masterBus);

      // On iOS WKWebView, resume AFTER creating & connecting MediaStreamSource
      if (audioCtx.state !== 'running') {
        try { await audioCtx.resume(); } catch {}
      }

      if (holoEngine) holoEngine.frameIntervalMs = 66;
      const track = liveMicStream.getAudioTracks()[0];
      const trackSettings = track?.getSettings?.() || {};
      const mutedNote = track?.muted ? ' · mic muted by iOS' : '';
      state.isLiveMic = true;
      state.isPlayingAudio = true;
      state.liveMicStatus = `Live (${audioCtx.state}${mutedNote}) · EC ${trackSettings.echoCancellation ? 'on' : 'off'}`;
    } catch (err) {
      if (holoEngine) holoEngine.frameIntervalMs = 32;
      state.isLiveMic = false;
      state.isPlayingAudio = Boolean(activeFileSource);
      state.liveMicStatus = `Mic error: ${err.message || err}`;
    }
  } else {
    if (holoEngine) holoEngine.frameIntervalMs = 32;
    if (liveMicSource) { try { liveMicSource.disconnect(); } catch {} liveMicSource = null; }
    if (liveMicGain) { try { liveMicGain.disconnect(); } catch {} liveMicGain = null; }
    if (liveMicComp) { try { liveMicComp.disconnect(); } catch {} liveMicComp = null; }
    if (liveMicStream) { liveMicStream.getTracks().forEach((t) => t.stop()); liveMicStream = null; }
    liveMicAnalyser = null;
    liveMicWaveBins = null;
    state.isLiveMic = false;
    state.liveMicLevel = 0;
    state.isPlayingAudio = Boolean(activeFileSource);
    state.liveMicStatus = 'Off';
  }
  renderUI();
}

async function toggleWaveTone() {
  if (state.resRunning && state.toneMode === 'preview') {
    stopResonanceTuner();
    return;
  }
  unlockAudioSync();
  if (state.resRunning) stopResonanceTuner();
  if (state.isLiveMic) await setLiveMic(false);
  try {
    await ensureAudioGraph();
    if (audioCtx.state !== 'running') await audioCtx.resume();
    resOsc = audioCtx.createOscillator();
    resOsc.type = 'sine';
    resOsc.frequency.value = state.resFreqHz;
    resGain = audioCtx.createGain();
    resGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    resGain.gain.linearRampToValueAtTime(0.26, audioCtx.currentTime + 0.06);
    resOsc.connect(resGain);
    resGain.connect(masterBus);
    resOsc.start();

    state.resRunning = true;
    state.toneMode = 'preview';
    state.isPlayingAudio = true;
    if (!state.showStandingWaves && !state.showResonances) {
      state.showStandingWaves = true;
      el('ov-standing')?.classList.add('selected');
    }
    if (holoEngine) {
      holoEngine.setToneState(true, state.resFreqHz);
      holoEngine.triggerPulse(1.0);
    }
    syncStandingModeOverlay(getSelectedRoom());
    renderUI();
  } catch (err) {
    if (el('quick-tone-hint')) el('quick-tone-hint').textContent = `Audio error: ${err.message}`;
    stopResonanceTuner();
  }
}

async function startResonanceTuner() {
  if (state.resRunning && state.toneMode === 'tuner') { stopResonanceTuner(); return; }
  if (state.resRunning) stopResonanceTuner();
  try {
    if (state.isLiveMic) await setLiveMic(false);
    await ensureAudioGraph();
    resMicStream = await getRawMicStream(false);
    resMicSrc = audioCtx.createMediaStreamSource(resMicStream);
    resAnalyser = audioCtx.createAnalyser();
    resAnalyser.fftSize = 4096;
    resAnalyser.smoothingTimeConstant = 0.55;
    resFreqFloat = new Float32Array(resAnalyser.frequencyBinCount);
    resMicSrc.connect(resAnalyser);

    resOsc = audioCtx.createOscillator();
    resOsc.type = 'sine';
    resOsc.frequency.value = state.resFreqHz;
    resGain = audioCtx.createGain();
    resGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    resGain.gain.linearRampToValueAtTime(0.22, audioCtx.currentTime + 0.08);

    if (state.resWarble) {
      resLfo = audioCtx.createOscillator();
      resLfo.frequency.value = 4.0;
      resLfoGain = audioCtx.createGain();
      resLfoGain.gain.value = state.resFreqHz * 0.04;
      resLfo.connect(resLfoGain);
      resLfoGain.connect(resOsc.frequency);
      resLfo.start();
    }

    resOsc.connect(resGain);
    resGain.connect(audioCtx.destination);
    resOsc.start();

    state.resRunning = true;
    state.toneMode = 'tuner';
    state.resBaselineDb = null;
    state.absorptionHistory = [];
    if (el('btn-res-tone')) el('btn-res-tone').textContent = '■ Stop Tone + Monitor';
    if (el('res-delta-readout')) el('res-delta-readout').textContent = 'Calibrating 0.0 dB...';
    renderUI();
  } catch (err) {
    if (el('res-delta-readout')) el('res-delta-readout').textContent = `Mic error: ${err.message}`;
    stopResonanceTuner();
  }
}

function stopResonanceTuner() {
  if (resGain && audioCtx) {
    try { resGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.04); } catch {}
  }
  const oldOsc = resOsc, oldLfo = resLfo, oldLfoGain = resLfoGain, oldGain = resGain;
  resOsc = null; resLfo = null; resLfoGain = null; resGain = null;
  setTimeout(() => {
    try { oldOsc?.stop(); oldOsc?.disconnect(); } catch {}
    try { oldLfo?.stop(); oldLfo?.disconnect(); oldLfoGain?.disconnect(); } catch {}
    try { oldGain?.disconnect(); } catch {}
  }, 50);
  if (resMicSrc) { try { resMicSrc.disconnect(); } catch {} resMicSrc = null; }
  if (resMicStream) { resMicStream.getTracks().forEach((t) => t.stop()); resMicStream = null; }
  resAnalyser = null; resFreqFloat = null;
  state.resRunning = false;
  state.toneMode = null;
  state.isPlayingAudio = state.isLiveMic || Boolean(activeFileSource);
  if (holoEngine) holoEngine.setToneState(false, state.resFreqHz);
  if (el('btn-res-tone')) el('btn-res-tone').textContent = '▶ Play Tone + Mic Monitor';
  if (el('btn-quick-tone')) el('btn-quick-tone').textContent = '▶ Play Tone';
}

function updateResonanceFrequency(hz) {
  state.resFreqHz = Math.max(35, Math.min(450, Math.round(hz)));
  if (el('sl-res-freq')) el('sl-res-freq').value = String(state.resFreqHz);
  if (el('val-res-freq')) el('val-res-freq').textContent = `${state.resFreqHz}Hz`;
  if (holoEngine) holoEngine.setToneState(state.resRunning && state.toneMode === 'preview', state.resFreqHz);
  syncStandingModeOverlay(getSelectedRoom());
  if (resOsc && audioCtx) {
    resOsc.frequency.setTargetAtTime(state.resFreqHz, audioCtx.currentTime, 0.03);
    if (resLfoGain) resLfoGain.gain.setTargetAtTime(state.resFreqHz * 0.04, audioCtx.currentTime, 0.03);
    state.resBaselineDb = null;
    state.absorptionHistory = [];
  }
}

function createNewRoom(customName = '', initialPositions = [], roomToneSamples = null) {
  const customCount = state.rooms.filter((r) => !r.isDemo).length + 1;
  const cleanName = (customName || '').trim() || `Captured Room ${customCount}`;
  const positions = initialPositions.map((p) => ({ ...p }));
  const avgRT = positions.length ? positions.reduce((a, p) => a + p.rt60, 0) / positions.length : 0;
  const tag = positions.length ? AcousticDSP.classifyTag(avgRT, positions[0].spectrumDb) : 'Uncaptured';
  const spType = state.spaceType || 'indoor';
  const estDims = positions.length
    ? AcousticDSP.estimateRoomDimensions(positions[0], spType === 'outdoor')
    : { l: 4.5, w: 3.6, h: 2.6, confidence: 'default' };

  const room = {
    id: uid(),
    name: cleanName,
    sampleRate: audioCtx ? audioCtx.sampleRate : 48000,
    spaceType: spType,
    geometry: spType === 'outdoor' ? 'canyon' : 'room',
    provenance: `${tag} · ${positions.length} spot${positions.length === 1 ? '' : 's'} · Est. ${estDims.l}×${estDims.w}×${estDims.h}m`,
    dims: { l: estDims.l, w: estDims.w, h: estDims.h },
    dimsEstimated: positions.length > 0,
    speakerX: 0.5, speakerY: 0.2,
    seatAX: 0.5, seatAY: 0.2,
    seatBX: 0.78, seatBY: 0.82,
    listenerX: 0.5, listenerY: 0.65,
    roomToneSamples: roomToneSamples ? [...roomToneSamples] : null,
    acousticTag: tag,
    isDemo: false,
    positions
  };
  state.rooms.unshift(room);
  state.selectedRoomId = room.id;
  saveStore();
  syncConvolverIR();
  renderUI();
  return room;
}

function resetCaptureSession() {
  state.sessionPositions = [];
  state.sessionRoomTone = null;
  state.captureProgress = 0;
  state.countdownRemaining = 0;
  state.captureStep = 1;
  state.guideMode = state.selectedSpot?.name || 'Center';
  state.status = 'Step 1: Calibrate speaker before capturing room spots';
  if (captureHolo) captureHolo.clearForNewCapture(state.spaceType);
}

const CAPTURE_STEP_LABELS = {
  1: 'Step 1 of 5 · Setup',
  2: 'Step 2 of 5 · Calibrate Speaker',
  3: 'Step 3 of 5 · Capture Room Spots',
  4: 'Step 4 of 5 · Room Tone (Optional)',
  5: 'Step 5 of 5 · Review & Save'
};

function setCaptureStep(step) {
  state.captureStep = Math.max(1, Math.min(5, step));
  [1, 2, 3, 4, 5].forEach((n) => {
    el(`cap-page-${n}`)?.classList.toggle('active', state.captureStep === n);
  });
  renderUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getSpotInstruction(spotName, rigMode, spaceType) {
  const isPhone = rigMode === 'iphone';
  if (spaceType === 'outdoor') {
    return `Outdoor "${spotName}": Keep fingers off the bottom microphone edge of your phone, point the bottom edge outward, and trigger your clap/slate.`;
  }
  if (spotName === 'High / Ceiling') {
    return isPhone
      ? 'High / Ceiling: Hold phone overhead with the bottom microphone edge facing the ceiling. Keep speaker angled toward the room.'
      : 'High / Ceiling: Raise the Bluetooth speaker high above ear level facing outward. Leave the fixed mic untouched.';
  }
  return isPhone
    ? `"${spotName}": Stand at "${spotName}" holding your phone vertically at chest height. Bottom edge = mic (keep fingers clear), angled slightly away from direct speaker beam.`
    : `"${spotName}": Place the Bluetooth speaker at "${spotName}" facing a nearby wall (~40° off-axis) to excite room reflections.`;
}

function switchTab(tabName) {
  if (!['spaces', 'live', 'capture', 'analysis', 'settings'].includes(tabName)) tabName = 'spaces';
  if (tabName === 'settings' && state.activeTab !== 'settings') state.prevTab = state.activeTab;
  if (state.activeTab !== tabName && state.resRunning) stopResonanceTuner();
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.step-card').forEach((s) => s.classList.toggle('active', s.dataset.step === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  renderUI();
}

function populateSpaceSelect(selectEl, selectedId) {
  if (!selectEl) return;
  selectEl.innerHTML = '';
  const mine = state.rooms.filter((r) => !r.isDemo);
  const measured = state.rooms.filter((r) => r.isDemo && r.irUrl);
  const modeled = state.rooms.filter((r) => r.isDemo && !r.irUrl);

  const appendGroup = (label, items) => {
    if (!items.length) return;
    const grp = document.createElement('optgroup');
    grp.label = label;
    items.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = r.id;
      const rt = r.positions?.length
        ? (r.positions.reduce((a, p) => a + p.rt60, 0) / r.positions.length).toFixed(2)
        : (r._preset?.rt60Mid ? r._preset.rt60Mid.toFixed(2) : '0.00');
      const shortName = r.name.length > 28 ? r.name.replace(/\s*\([^)]*\)\s*/g, '').trim() : r.name;
      opt.textContent = `${shortName} · ${rt}s`;
      grp.appendChild(opt);
    });
    selectEl.appendChild(grp);
  };
  appendGroup('My Recorded Spaces', mine);
  appendGroup(`Measured Captures (${measured.length})`, measured);
  appendGroup(`Modeled Approximations (${modeled.length})`, modeled);
  if (selectedId && [...selectEl.options].some((o) => o.value === selectedId)) {
    selectEl.value = selectedId;
  }
}

function getSpaceGeometry(room) {
  return room?.geometry || room?._preset?.geometry || (room?.spaceType === 'outdoor' ? 'canyon' : 'room');
}

function classifySpaceCategory(room) {
  if (!room?.isDemo) return 'mine';
  const g = getSpaceGeometry(room);
  const name = (room.name || '').toLowerCase();
  if (g === 'cave' || name.includes('hypogeum') || name.includes('newgrange') || name.includes('derinkuyu') || name.includes('lascaux') || name.includes('salt')) return 'cave';
  if (g === 'canyon' || g === 'circle' || g === 'monolith' || room.spaceType === 'outdoor') return 'ancient';
  if (g === 'dome' || g === 'vault' || g === 'hall' || name.includes('cathedral') || name.includes('chapel') || name.includes('hall') || name.includes('mosque') || name.includes('abbey') || name.includes('gym') || name.includes('pool') || name.includes('silo')) return 'hall';
  return 'studio';
}

const GEOMETRY_LABELS = {
  room: 'Enclosed Room',
  hall: 'Concert Hall',
  dome: 'Circular Dome',
  vault: 'Vaulted Nave',
  circle: 'Stone Ring · Open-Air',
  monolith: 'Stone Monoliths · Open-Air',
  canyon: 'Open-Air Cliffs',
  cave: 'Stone Cavern',
  corridor: 'Narrow Corridor'
};

function renderSpaceSilhouette(svgEl, room) {
  if (!svgEl) return;
  const g = getSpaceGeometry(room);
  const stroke = '#d8d0c3';
  const accent = '#d9825b';
  const dim = '#6c655a';
  const shapes = {
    dome: `
      <path d="M40 104 L40 62 Q40 18 180 18 Q320 18 320 62 L320 104" fill="none" stroke="${stroke}" stroke-width="1.6"/>
      <path d="M72 104 L72 64 Q72 30 180 30 Q288 30 288 64 L288 104" fill="none" stroke="${dim}" stroke-width="1" stroke-dasharray="3 4"/>
      <line x1="20" y1="104" x2="340" y2="104" stroke="${stroke}" stroke-width="1.4"/>
      <circle cx="180" cy="76" r="4" fill="${accent}"/>
      <circle cx="180" cy="76" r="18" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.55"/>
      <circle cx="180" cy="76" r="36" fill="none" stroke="${accent}" stroke-width="0.7" opacity="0.32"/>`,
    vault: `
      <path d="M36 104 L36 52 Q96 14 180 14 Q264 14 324 52 L324 104" fill="none" stroke="${stroke}" stroke-width="1.6"/>
      <path d="M78 104 L78 58 Q128 28 180 28 Q232 28 282 58 L282 104" fill="none" stroke="${dim}" stroke-width="1" stroke-dasharray="3 4"/>
      <line x1="180" y1="14" x2="180" y2="104" stroke="${dim}" stroke-width="0.8" stroke-dasharray="2 4"/>
      <line x1="20" y1="104" x2="340" y2="104" stroke="${stroke}" stroke-width="1.4"/>
      <circle cx="180" cy="78" r="4" fill="${accent}"/>
      <path d="M126 74 Q180 42 234 74" fill="none" stroke="${accent}" stroke-width="1" opacity="0.6"/>`,
    circle: `
      <ellipse cx="180" cy="68" rx="112" ry="30" fill="none" stroke="${dim}" stroke-width="1" stroke-dasharray="4 4"/>
      <rect x="82" y="42" width="12" height="36" fill="#2c2925" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="118" y="28" width="12" height="32" fill="#2c2925" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="174" y="22" width="12" height="30" fill="#2c2925" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="230" y="28" width="12" height="32" fill="#2c2925" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="266" y="42" width="12" height="36" fill="#2c2925" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="128" y="68" width="10" height="28" fill="#2c2925" stroke="${stroke}" stroke-width="1.1"/>
      <rect x="222" y="68" width="10" height="28" fill="#2c2925" stroke="${stroke}" stroke-width="1.1"/>
      <circle cx="180" cy="68" r="4" fill="${accent}"/>
      <circle cx="180" cy="68" r="24" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.5"/>`,
    monolith: `
      <line x1="20" y1="104" x2="340" y2="104" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M74 104 L74 36 L118 36 L118 104 M142 104 L142 26 L160 26 L160 104 M200 104 L200 26 L218 26 L218 104 M242 104 L242 36 L286 36 L286 104" fill="#282521" stroke="${stroke}" stroke-width="1.4"/>
      <line x1="66" y1="36" x2="126" y2="36" stroke="${stroke}" stroke-width="2.2"/>
      <line x1="234" y1="36" x2="294" y2="36" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="180" cy="76" r="4" fill="${accent}"/>
      <path d="M122 68 Q180 54 238 68" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="3 3" opacity="0.65"/>`,
    canyon: `
      <path d="M18 18 L58 24 L68 50 L92 54 L106 86 L142 98 L218 98 L254 84 L268 52 L294 46 L306 20 L342 16" fill="none" stroke="${stroke}" stroke-width="1.7"/>
      <path d="M76 58 L272 58" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="4 4" opacity="0.7"/>
      <path d="M98 76 L260 76" fill="none" stroke="${accent}" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.45"/>
      <circle cx="180" cy="90" r="4" fill="${accent}"/>`,
    cave: `
      <path d="M26 104 C28 58 64 26 124 22 C164 19 208 26 248 22 C304 18 332 54 334 104" fill="none" stroke="${stroke}" stroke-width="1.6"/>
      <path d="M58 104 C62 72 92 48 142 42 C188 37 226 48 266 44 C294 42 308 72 308 104" fill="none" stroke="${dim}" stroke-width="1" stroke-dasharray="3 4"/>
      <line x1="18" y1="104" x2="342" y2="104" stroke="${stroke}" stroke-width="1.4"/>
      <circle cx="180" cy="76" r="4" fill="${accent}"/>
      <circle cx="180" cy="76" r="22" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.5"/>`,
    hall: `
      <path d="M36 104 L36 30 L324 22 L324 104 Z" fill="none" stroke="${stroke}" stroke-width="1.6"/>
      <polyline points="200,104 200,90 232,90 232,76 264,76 264,62 296,62 296,48 324,48" fill="none" stroke="${dim}" stroke-width="1.2"/>
      <circle cx="110" cy="78" r="4" fill="${accent}"/>
      <path d="M110 78 L180 26 L264 60" fill="none" stroke="${accent}" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.65"/>`,
    room: `
      <rect x="64" y="28" width="232" height="72" fill="none" stroke="${stroke}" stroke-width="1.6"/>
      <line x1="64" y1="64" x2="296" y2="64" stroke="${dim}" stroke-width="0.8" stroke-dasharray="3 4"/>
      <line x1="180" y1="28" x2="180" y2="100" stroke="${dim}" stroke-width="0.8" stroke-dasharray="3 4"/>
      <circle cx="180" cy="64" r="4" fill="${accent}"/>
      <circle cx="180" cy="64" r="22" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.5"/>`
  };
  svgEl.innerHTML = shapes[g] || shapes.room;
}

function renderRuledSpacesIndex(selectedId) {
  const container = el('ruled-spaces-index');
  if (!container) return;
  const q = (state.catalogSearch || '').trim().toLowerCase();
  const cat = state.catalogFilter || 'all';
  const filtered = state.rooms.filter((r) => {
    if (cat === 'measured') {
      if (!(r.isDemo && r.irUrl)) return false;
    } else if (cat === 'modeled') {
      if (!(r.isDemo && !r.irUrl)) return false;
    } else if (cat !== 'all' && classifySpaceCategory(r) !== cat) {
      return false;
    }
    if (q) {
      const hay = `${r.name} ${r.provenance || ''} ${r.acousticTag || ''} ${r.source || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const countEl = el('catalog-count-label');
  if (countEl) countEl.textContent = `Acoustic Atlas · ${filtered.length} of ${state.rooms.length} Spaces`;
  container.innerHTML = '';
  if (!filtered.length) {
    container.innerHTML = '<div class="muted-xs" style="padding:18px 4px;">No spaces match that search yet.</div>';
    return;
  }
  const maxRt = 12.0;
  filtered.forEach((r) => {
    const rtNum = r.positions?.length
      ? (r.positions.reduce((a, p) => a + p.rt60, 0) / r.positions.length)
      : (r._preset?.rt60Mid || 0);
    const barPct = Math.max(4, Math.min(100, Math.round((Math.log10(1 + rtNum * 2) / Math.log10(1 + maxRt * 2)) * 100)));
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `index-row${r.id === selectedId ? ' active' : ''}`;
    const geoLabel = GEOMETRY_LABELS[getSpaceGeometry(r)] || 'Room';
    const subText = r.isDemo ? `${geoLabel} · ${r.provenance || r.acousticTag || ''}` : `My Recording · ${r.positions?.length || 0} spot(s)`;
    const srcBadge = !r.isDemo
      ? ''
      : (r.irUrl
        ? '<span class="badge-measured">Measured</span>'
        : '<span class="badge-modeled">Modeled</span>');
    row.innerHTML = `
      <span class="index-main">
        <span class="index-name">${r.name}${srcBadge}</span>
        <span class="index-sub">${subText}</span>
      </span>
      <span class="index-right">
        <span class="index-rt">${rtNum.toFixed(2)}s</span>
        <span class="decay-bar-track"><span class="decay-bar-fill" style="width:${barPct}%"></span></span>
      </span>`;
    row.onclick = () => {
      state.selectedRoomId = r.id;
      saveStore();
      syncConvolverIR();
      renderUI();
    };
    container.appendChild(row);
  });
}

function renderUI() {
  const room = getSelectedRoom();
  ensureRoomHydrated(room);
  const roomName = room ? room.name : 'No Space';
  if (el('active-room-pill')) el('active-room-pill').textContent = roomName;

  // Synced grouped Space dropdowns on Screens 1, 2, and 4
  populateSpaceSelect(el('space-select'), room?.id);
  populateSpaceSelect(el('live-space-select'), room?.id);
  populateSpaceSelect(el('analysis-space-select'), room?.id);

  const avgRoomRT = room?.positions?.length
    ? (room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length).toFixed(2)
    : '0.00';

  if (el('space-summary-badge')) {
    el('space-summary-badge').textContent = `${avgRoomRT}s RT60`;
  }
  if (el('space-summary-desc')) {
    el('space-summary-desc').textContent = room?.provenance || `${room?.acousticTag || 'Space'} · Acoustic Profile`;
  }
  const geoLabel = GEOMETRY_LABELS[getSpaceGeometry(room)] || 'Acoustic Geometry';
  const sourceLabel = !room?.isDemo
    ? 'My Recording'
    : (room.irUrl ? `Measured · ${room.source === 'mit' ? 'MIT IR Survey' : (room.source === 'rwth' ? 'RWTH AIR' : 'OpenAIR')}` : 'Modeled Approx.');
  if (el('home-plate-eyebrow')) el('home-plate-eyebrow').textContent = `${geoLabel} · ${sourceLabel}`;
  if (el('home-plate-title')) el('home-plate-title').textContent = roomName;
  if (el('live-plate-eyebrow')) el('live-plate-eyebrow').textContent = state.standingMode === 'separate' ? `${geoLabel} · Speaker & Listener` : `${sourceLabel}`;
  if (el('live-plate-title')) el('live-plate-title').textContent = roomName;
  if (el('analysis-plate-eyebrow')) el('analysis-plate-eyebrow').textContent = `${geoLabel} · ${sourceLabel}`;
  if (el('analysis-plate-title')) el('analysis-plate-title').textContent = roomName;
  if (el('openair-credits-list') && !el('openair-credits-list').dataset.filled) {
    const oaCount = OPENAIR_PRESETS.filter((p) => p.source === 'openair').length;
    const mitCount = OPENAIR_PRESETS.filter((p) => p.source === 'mit').length;
    const rwthCount = OPENAIR_PRESETS.filter((p) => p.source === 'rwth').length;
    el('openair-credits-list').textContent = `Bundled measured captures (${OPENAIR_PRESETS.length}): OpenAIR / Univ. of York (${oaCount}, CC BY) · MIT IR Survey / Traer & McDermott (${mitCount}, CC BY 4.0)${rwthCount ? ` · RWTH Aachen AIR (${rwthCount}, MIT License)` : ''}.`;
    el('openair-credits-list').dataset.filled = '1';
  }
  renderSpaceSilhouette(el('home-silhouette-svg'), room);
  renderSpaceSilhouette(el('live-silhouette-svg'), room);
  renderSpaceSilhouette(el('analysis-silhouette-svg'), room);
  renderRuledSpacesIndex(room?.id);
  if (el('stand-same')) el('stand-same').classList.toggle('selected', state.standingMode !== 'separate');
  if (el('stand-separate')) el('stand-separate').classList.toggle('selected', state.standingMode === 'separate');
  if (el('standing-mode-desc')) {
    el('standing-mode-desc').textContent = state.standingMode === 'separate'
      ? 'Speaker and listener are positioned separately. Drag them in the drawer below.'
      : 'Speaker and listener share the exact same spot, as if you’re really standing there.';
  }
  const canWalkInAR = Boolean(room && !room.isDemo);
  if (el('btn-open-ar-live')) el('btn-open-ar-live').classList.toggle('hidden', !canWalkInAR);
  if (el('btn-open-ar-analysis')) el('btn-open-ar-analysis').classList.toggle('hidden', !canWalkInAR);
  if (el('play-room-booms-note')) {
    el('play-room-booms-note').textContent = canWalkInAR
      ? 'Play a low tone to hear where bass builds up — or tap View in AR to walk through standing waves inside this room.'
      : 'Fixed impulse captures can’t be walked inside in AR — record your own room to unlock walk-in AR standing-wave scanning. You can still separate Speaker & Listener in the drawer below.';
  }
  if (el('analysis-room-booms-note')) {
    el('analysis-room-booms-note').textContent = canWalkInAR
      ? 'Pick a low note (35–450 Hz) to hear where bass builds up — lock 0 dB and move bass traps, or tap View in AR to walk this room.'
      : 'Fixed impulse captures don’t support walk-in AR room mapping. Record your own room in Record to unlock AR standing-wave views.';
  }
  if (el('btn-delete-selected-space')) {
    el('btn-delete-selected-space').classList.toggle('hidden', !room || Boolean(room.isDemo));
  }
  if (el('live-room-rt')) el('live-room-rt').textContent = `${avgRoomRT}s RT60`;
  if (el('live-room-rt-stat')) el('live-room-rt-stat').textContent = `${avgRoomRT}s`;
  if (el('live-room-size')) {
    const d = getRoomDims(room);
    el('live-room-size').textContent = `${room?.dimsEstimated ? '~' : ''}${d.l.toFixed(1)}x${d.w.toFixed(1)}x${d.h.toFixed(1)}m`;
  }
  if (el('live-room-char')) el('live-room-char').textContent = room?.acousticTag || '—';
  if (el('btn-room-on')) el('btn-room-on').classList.toggle('selected', !state.roomBypass);
  if (el('btn-room-off')) el('btn-room-off').classList.toggle('selected', state.roomBypass);

  // Live Mic UI
  if (el('btn-live-mic')) {
    el('btn-live-mic').innerHTML = state.isLiveMic ? 'Stop' : 'Speak<br/>Live';
    el('btn-live-mic').classList.toggle('live-on', state.isLiveMic);
  }
  if (el('live-mic-status')) {
    el('live-mic-status').textContent = state.liveMicStatus || (state.isLiveMic ? 'Live' : 'Off');
  }
  if (el('mode-headphones')) el('mode-headphones').classList.toggle('selected', !state.speakerSafeMode);
  if (el('mode-speakers')) el('mode-speakers').classList.toggle('selected', state.speakerSafeMode);

  // Capture session status (isolated from selected playback space)
  if (el('orb-title')) {
    el('orb-title').textContent = state.countdownRemaining > 0
      ? `${state.countdownRemaining}`
      : (state.isRecording
        ? `${Math.round(state.captureProgress * 100)}%`
        : `New Space · ${state.sessionPositions.length} spot${state.sessionPositions.length === 1 ? '' : 's'}`);
  }
  if (el('orb-status')) el('orb-status').textContent = state.status;

  el('btn-calibrate').disabled = state.isRecording;
  el('btn-capture-spot').disabled = state.isRecording;
  el('btn-capture-spot').textContent = state.captureMode === 'transient'
    ? `Arm "${state.selectedSpot.name}" Clap`
    : (state.captureMode === 'ping' ? `Record "${state.selectedSpot.name}" Ping` : `Record "${state.selectedSpot.name}"`);
  if (el('btn-room-tone')) el('btn-room-tone').disabled = state.isRecording;
  if (el('room-tone-badge')) el('room-tone-badge').classList.toggle('hidden', !(state.sessionRoomTone?.length));
  const spType = state.spaceType;
  if (el('space-indoor')) el('space-indoor').classList.toggle('selected', spType !== 'outdoor');
  if (el('space-outdoor')) el('space-outdoor').classList.toggle('selected', spType === 'outdoor');
  if (el('capture-guide-box')) {
    el('capture-guide-box').textContent = spType === 'outdoor'
      ? 'Outdoor: Pick Clap / Slate in Mic & Signal Settings, record 1-2 spots, then Save & Play.'
      : 'Indoor: Optional Step 1 calibration, record Center or Corner spots, then Name & Save.';
  }
  if (el('seat-a')) el('seat-a').classList.toggle('selected', state.activeSeat === 'A');
  if (el('seat-b')) el('seat-b').classList.toggle('selected', state.activeSeat === 'B');
  if (el('rig-pc')) el('rig-pc').classList.toggle('selected', state.rigMode === 'pc');
  if (el('rig-iphone')) el('rig-iphone').classList.toggle('selected', state.rigMode === 'iphone');
  if (el('sl-roomtone')) el('sl-roomtone').value = String(state.roomToneMix);
  if (el('val-roomtone')) el('val-roomtone').textContent = `${Math.round(state.roomToneMix * 100)}%`;
  if (el('btn-record-take')) {
    el('btn-record-take').textContent = state.isRecordingTake ? 'Stop Recording Take' : 'Record Live Take (Mixed + Wet Stem)';
    el('btn-record-take').classList.toggle('recording', state.isRecordingTake);
  }
  if (el('take-export-bar')) {
    el('take-export-bar').classList.toggle('hidden', !state.lastTake);
    if (state.lastTake && el('take-status-label')) {
      const dur = (state.lastTake.mixedL.length / Math.max(1, state.lastTake.sampleRate)).toFixed(1);
      el('take-status-label').textContent = `Take ready (${dur}s stereo) — export Mixed & Wet-Only DAW stems`;
    }
  }
  if (el('btn-analysis-dl-mixed')) el('btn-analysis-dl-mixed').disabled = !state.lastTake;
  if (el('btn-analysis-dl-wet')) el('btn-analysis-dl-wet').disabled = !state.lastTake;
  if (el('analysis-take-status')) {
    el('analysis-take-status').textContent = state.lastTake
      ? `Recorded live take ready (${(state.lastTake.mixedL.length / Math.max(1, state.lastTake.sampleRate)).toFixed(1)}s stereo) — download stems below.`
      : 'No live take recorded yet. Use Record Live Take in Live Play → Pro Controls to export Mixed and Wet-Only stems.';
  }
  el('cal-badge').classList.toggle('hidden', !state.calibration);
  [1, 2, 3, 4, 5].forEach((n) => {
    el(`cap-page-${n}`)?.classList.toggle('active', state.captureStep === n);
  });
  if (el('wizard-step-label')) {
    el('wizard-step-label').textContent = CAPTURE_STEP_LABELS[state.captureStep] || `Step ${state.captureStep} of 5`;
  }
  document.querySelectorAll('.wizard-seg').forEach((seg) => {
    const n = Number(seg.dataset.capStep);
    seg.classList.toggle('active', n === state.captureStep);
    seg.classList.toggle('done', n < state.captureStep);
  });
  if (el('btn-cap-next-1')) {
    el('btn-cap-next-1').disabled = state.isRecording;
    el('btn-cap-next-1').textContent = spType === 'outdoor'
      ? 'Next: Capture Outdoor Spots →'
      : 'Next: Calibrate Speaker →';
  }
  if (el('btn-cap-next-2')) {
    const canProceed = spType === 'outdoor' || Boolean(state.calibration);
    el('btn-cap-next-2').disabled = !canProceed || state.isRecording;
    el('btn-cap-next-2').textContent = spType === 'outdoor'
      ? 'Skip Calibration →'
      : 'Next: Record Spots →';
  }
  if (el('btn-cap-next-3')) {
    el('btn-cap-next-3').disabled = state.sessionPositions.length === 0 || state.isRecording;
  }
  if (el('btn-cap-next-4')) {
    el('btn-cap-next-4').disabled = state.isRecording;
    el('btn-cap-next-4').textContent = state.sessionRoomTone
      ? 'Next: Review & Save →'
      : 'Skip to Review & Save →';
  }
  if (el('spot-instruction-text')) {
    el('spot-instruction-text').textContent = getSpotInstruction(state.selectedSpot.name, state.rigMode, spType);
  }

  const chips = el('spot-chips');
  chips.innerHTML = '';
  const activeCapturedSpots = state.sessionPositions;
  PRESET_SPOTS.forEach((spot) => {
    const btn = document.createElement('button');
    const captured = activeCapturedSpots.some((p) => p.name === spot.name);
    btn.className = `chip${state.selectedSpot.name === spot.name ? ' selected' : ''}${captured ? ' done' : ''}`;
    btn.textContent = spot.name;
    btn.onclick = () => {
      state.selectedSpot = spot;
      state.guideMode = spot.name;
      renderUI();
    };
    chips.appendChild(btn);
  });

  const dChips = el('delay-chips');
  dChips.innerHTML = '';
  WALK_DELAYS.forEach((sec) => {
    const btn = document.createElement('button');
    btn.className = `chip${state.walkDelaySec === sec ? ' selected' : ''}`;
    btn.textContent = sec === 0 ? 'Instant (0s)' : `${sec}s Walk`;
    btn.onclick = () => { state.walkDelaySec = sec; renderUI(); };
    dChips.appendChild(btn);
  });

  el('captured-summary').textContent = activeCapturedSpots.length
    ? `Recorded spots: ${activeCapturedSpots.map((p) => `${p.name} (${p.rt60.toFixed(2)}s)`).join(' · ')}`
    : 'No spots recorded in this session yet.';

  if (el('btn-save-capture-room')) {
    el('btn-save-capture-room').disabled = state.sessionPositions.length === 0 || state.isRecording;
    el('btn-save-capture-room').textContent = state.sessionPositions.length
      ? `Save Room (${state.sessionPositions.length} spot${state.sessionPositions.length === 1 ? '' : 's'}) & Play It Now →`
      : 'Save Room & Play It Now →';
  }
  if (el('wizard-est-dims') && state.sessionPositions.length > 0) {
    const ed = AcousticDSP.estimateRoomDimensions(state.sessionPositions[0], state.spaceType === 'outdoor');
    el('wizard-est-dims').textContent = `Estimated Size: ~${ed.l} × ${ed.w} × ${ed.h} m (from echo & decay)`;
  }

  // STD vs. Placement comparison graph + delta metric cards (current capture session only)
  const compareSpots = activeCapturedSpots;
  const cmpNote = el('cmp-ref-note');
  if (cmpNote) {
    cmpNote.textContent = state.calibration
      ? `Baseline STD (${state.calibration.speakerName}) calibrated · Comparing new spots against STD.`
      : 'No STD calibration yet (using flat 0 dB reference) — run Step 1 for hardware baseline.';
  }
  if (state.activeTab === 'capture' && el('capture-compare-drawer')?.open && el('capture-compare-canvas')) {
    drawCaptureComparison(el('capture-compare-canvas'), state.calibration, compareSpots, state.compareMode);
  }
  const deltaGrid = el('spot-delta-cards');
  if (deltaGrid) {
    deltaGrid.innerHTML = '';
    const bassAvg = (spec) => spec?.length ? spec.slice(0, 14).reduce((a, b) => a + b, 0) / 14 : -24;
    const stdBass = state.calibration ? bassAvg(state.calibration.spectrumDb) : -24;
    if (state.calibration) {
      const c = document.createElement('div');
      c.className = 'delta-card';
      c.style.borderColor = 'rgba(238,243,255,0.45)';
      c.innerHTML = `<strong>STD (Calibration)</strong><div class="mono-sm">Near-field speaker ref</div><div class="mono-sm">Bass Ref: ${stdBass.toFixed(1)} dB</div>`;
      deltaGrid.appendChild(c);
    }
    compareSpots.forEach((p) => {
      const dBass = bassAvg(p.spectrumDb) - stdBass;
      const echo1 = p.reflections?.[0] ? `${p.reflections[0].distanceMeters.toFixed(1)}m` : '—';
      const c = document.createElement('div');
      c.className = 'delta-card';
      c.innerHTML = `
        <strong>${p.name}</strong>
        <div class="mono-sm">RT60 ${p.rt60.toFixed(2)}s · C50 ${p.clarityC50.toFixed(1)}dB</div>
        <div class="mono-sm">Bass Δ vs STD: ${dBass >= 0 ? '+' : ''}${dBass.toFixed(1)} dB · 1st Echo ${echo1}</div>
      `;
      deltaGrid.appendChild(c);
    });
  }

  const pos = room?.positions?.[0];
  if (pos) {
    el('kpi-rt60').textContent = `${pos.rt60.toFixed(2)}s`;
    el('kpi-edt').textContent = `${pos.edt.toFixed(2)}s`;
    el('kpi-c50').textContent = `${pos.clarityC50.toFixed(1)}dB`;
    el('kpi-br').textContent = `${(pos.warmthBR ?? 1.0).toFixed(2)}x`;
    el('kpi-env').textContent = `${pos.envelopment ?? 45}%`;
    el('kpi-tag').textContent = room.acousticTag;

    if (state.activeTab === 'analysis') {
      const irSamples = pos.irLeft || pos.irSamples;
      const sr = room.sampleRate || 48000;
      const cacheKey = `${room.id}:${irSamples?.length || 0}:${sr}`;
      if (irSamples && irSamples.length > 256) {
        if (waterfallSpecCacheKey !== cacheKey) {
          waterfallSpecCache = AcousticDSP.computeIRSpectrogram(irSamples, sr, 160, 192, 4096);
          waterfallSpecCacheKey = cacheKey;
        }
      } else {
        waterfallSpecCache = null;
        waterfallSpecCacheKey = '';
      }
      if (el('waterfall-meta')) {
        el('waterfall-meta').textContent = waterfallSpecCache
          ? `${waterfallSpecCache.fftSize}-pt FFT · ${waterfallSpecCache.rawBins.toLocaleString()} bins · ${waterfallSpecCache.timeSlices} slices · ${waterfallSpecCache.durationSec.toFixed(1)}s`
          : '32,768-pt FFT spectrum';
      }
      drawWaterfall3D(el('waterfall-canvas'), pos.spectrumDb, pos.bandRT60, waterfallSpecCache);
      drawETCRadar(el('etc-canvas'), pos.etcEnvelope, pos.reflections);
      drawFrequencyResonance(el('freq-canvas'), pos.hiResSpectrumDb || pos.spectrumDb);
      drawLiveAbsorptionHistory(el('absorption-canvas'), state.absorptionHistory);
      const coachEl = el('room-setup-coach');
      const coachBadge = el('room-coach-badge');
      if (coachEl) {
        const d = getRoomDims(room);
        const listenerDist = (d.l * 0.38).toFixed(2);
        const speakerDist = Math.max(0.35, Math.min(2.2, d.l * 0.22)).toFixed(2);
        const sideClear = Math.max(0.4, Math.min(1.6, d.w * 0.22)).toFixed(2);
        const heightMode = Math.round(171.5 / Math.max(1.8, d.h));
        const topMode = state.detectedModes?.[0];
        const warmth = pos.warmthBR ?? 1.0;
        const bassTip = warmth > 1.25
          ? `Bass decays noticeably longer than mids (${warmth.toFixed(2)}×) — pull speakers off the wall & corners, and try broadband traps in the rear corners.`
          : (pos.rt60 > 0.75
            ? `Lively room (${pos.rt60.toFixed(2)}s decay) — a thick rug plus absorption at first side-wall reflection points will tighten speech and music clarity.`
            : `Well-controlled decay (${pos.rt60.toFixed(2)}s). Keep speakers symmetrical and avoid sitting dead-center (${(d.l * 0.5).toFixed(2)} m).`);
        if (coachBadge) coachBadge.textContent = room.isDemo ? 'Dim. Estimate' : (room.dimsEstimated ? 'Est. from Echo' : 'From Your Room');
        coachEl.innerHTML = `
          <p class="muted-sm"><b>Best Listener Spot:</b> Sit ~<b>${listenerDist} m</b> from the front wall (38% of room length) to avoid the dead-center bass null.</p>
          <p class="muted-sm"><b>Best Speaker Placement:</b> Start ~<b>${speakerDist} m</b> out from the front wall and ~<b>${sideClear} m</b> from side walls (keep out of corners).</p>
          <p class="muted-sm"><b>Ceiling Mode &amp; Tip:</b> Vertical height (${d.h.toFixed(1)} m) resonates around <b>${heightMode} Hz</b>${topMode ? `; strongest measured mode is <b>${topMode.freq} Hz</b>` : ''}. ${bassTip}</p>`;
      }
    }

    // Detected resonant standing-wave modes (35..450 Hz) directly from room IR model
    ensureModelModes(room);
    const modeWrap = el('res-mode-chips');
    if (modeWrap) {
      modeWrap.innerHTML = '';
      state.detectedModes.forEach((m) => {
        const b = document.createElement('button');
        b.className = `chip${Math.abs(state.resFreqHz - m.freq) <= 3 ? ' selected' : ''}`;
        b.textContent = `${m.freq}Hz · ${m.label} (+${m.prominenceDb}dB)`;
        b.onclick = () => {
          updateResonanceFrequency(m.freq);
          renderUI();
        };
        modeWrap.appendChild(b);
      });
    }
    const baEl = el('before-after-readout');
    if (baEl && state.beforeSnapshot) {
      const bassNow = pos.spectrumDb.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
      const topNow = state.detectedModes[0]?.prominenceDb ?? 0;
      const dBass = bassNow - state.beforeSnapshot.bassAvg;
      const dPeak = topNow - state.beforeSnapshot.topProm;
      baEl.classList.remove('hidden');
      baEl.textContent = `Before ("${state.beforeSnapshot.roomName}") vs Now ("${room.name}"): Bass Mud ${dBass >= 0 ? '+' : ''}${dBass.toFixed(1)} dB · Top Mode ${dPeak >= 0 ? '+' : ''}${dPeak.toFixed(1)} dB`;
    }

    const bands = ['125', '250', '500', '1k', '2k', '4k'];
    const maxRT = Math.max(0.5, ...(pos.bandRT60 || [1]));
    const barsEl = el('band-bars');
    barsEl.innerHTML = '';
    bands.forEach((lbl, idx) => {
      const v = pos.bandRT60?.[idx] ?? 0.4;
      const col = document.createElement('div');
      col.className = 'band-col';
      col.innerHTML = `<span class="band-val">${v.toFixed(2)}s</span><div class="band-bar" style="height:${Math.max(8, (v / maxRT) * 48)}px"></div><span class="band-val">${lbl}</span>`;
      barsEl.appendChild(col);
    });
  }

  if (room) {
    el('holo-telemetry').textContent = `32x32 WAVE · RT60 ${avgRoomRT}s`;

    const dims = getRoomDims(room);
    if (el('dim-l') && document.activeElement !== el('dim-l')) el('dim-l').value = dims.l.toFixed(1);
    if (el('dim-w') && document.activeElement !== el('dim-w')) el('dim-w').value = dims.w.toFixed(1);
    if (el('dim-h') && document.activeElement !== el('dim-h')) el('dim-h').value = dims.h.toFixed(1);
    const modelModes = ensureModelModes(room);
    if (el('dim-modes-hint')) {
      el('dim-modes-hint').textContent = modelModes.length
        ? `Model peaks: ${modelModes.slice(0, 3).map((m) => m.freq).join(' / ')} Hz`
        : 'Model peaks: —';
    }
    const qModes = el('standing-quick-modes');
    if (qModes) {
      qModes.innerHTML = '';
      modelModes.slice(0, 4).forEach((m) => {
        const mb = document.createElement('button');
        mb.className = `chip${Math.abs(state.resFreqHz - m.freq) <= 4 ? ' selected' : ''}`;
        mb.textContent = `${m.freq}Hz (+${m.prominenceDb}dB)`;
        mb.onclick = () => {
          updateResonanceFrequency(m.freq);
          renderUI();
        };
        qModes.appendChild(mb);
      });
    }
    const bar = el('standing-quick-bar');
    if (bar) bar.classList.toggle('hidden', !(state.showStandingWaves || state.showResonances));
    if (el('btn-quick-tone')) {
      const previewOn = state.resRunning && state.toneMode === 'preview';
      el('btn-quick-tone').textContent = previewOn ? 'Stop Tone' : 'Play Tone';
      el('btn-quick-tone').classList.toggle('selected', previewOn);
    }
    if (el('btn-pause-3d') && holoEngine) {
      el('btn-pause-3d').textContent = holoEngine.paused ? 'Resume 3D' : 'Pause 3D';
      el('btn-pause-3d').classList.toggle('selected', holoEngine.paused);
    }
  }

  // Rooms library list (Screen 1 drawer)
  const list = el('rooms-list');
  if (list) {
    list.innerHTML = '';
    state.rooms.forEach((r) => {
      const avgRT = r.positions.length ? (r.positions.reduce((a, p) => a + p.rt60, 0) / r.positions.length).toFixed(2) : '0.00';
      const item = document.createElement('div');
      item.className = `room-item${r.id === room?.id ? ' active' : ''}`;
      item.innerHTML = `
        <div>
          <div><strong>${r.name}</strong> ${r.id === room?.id ? '<span class="mint">✓</span>' : ''}</div>
          <div class="room-meta">${r.acousticTag} · ${r.positions.length} spots · RT60 ${avgRT}s</div>
        </div>
        ${r.isDemo ? '' : '<button class="link-btn danger">Delete</button>'}
      `;
      item.onclick = (e) => {
        if (e.target.tagName === 'BUTTON') {
          state.rooms = state.rooms.filter((x) => x.id !== r.id);
          if (state.selectedRoomId === r.id) state.selectedRoomId = state.rooms[0]?.id || null;
          saveStore(); syncConvolverIR(); renderUI(); return;
        }
        state.selectedRoomId = r.id;
        saveStore(); syncConvolverIR(); renderUI();
      };
      list.appendChild(item);
    });
  }
}

function bindEvents() {
  const firstGestureUnlock = () => unlockAudioSync();
  window.addEventListener('pointerdown', firstGestureUnlock, { once: true, passive: true });
  window.addEventListener('touchend', firstGestureUnlock, { once: true, passive: true });

  // Architectural splash screen: tap to enter or fade out gracefully after 1.6s
  const splash = el('splash-screen');
  if (splash) {
    let splashRaf = 0;
    let splashStopped = false;
    const sc = el('splash-canvas');
    if (sc && sc.getContext) {
      const ctx = sc.getContext('2d');
      const resizeSplash = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        sc.width = Math.max(1, Math.floor(window.innerWidth * dpr));
        sc.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resizeSplash();
      window.addEventListener('resize', resizeSplash);
      const t0 = performance.now();
      const motes = Array.from({ length: 28 }, (_, i) => ({
        angle: (i / 28) * Math.PI * 2,
        dist: 60 + ((i * 53) % 190),
        speed: 0.18 + ((i * 19) % 10) * 0.03,
        size: 1.0 + (i % 3) * 0.7,
        hue: i % 3 === 0 ? '#e8b86d' : (i % 3 === 1 ? '#e06b3a' : '#58b396')
      }));

      const drawSplash = (now) => {
        if (splashStopped) return;
        const t = (now - t0) / 1000;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const cx = w * 0.5;
        const cy = h * 0.48;
        ctx.clearRect(0, 0, w, h);

        // Soft glowing sanctuary dome halo
        const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.55);
        glow.addColorStop(0, 'rgba(224, 107, 58, 0.24)');
        glow.addColorStop(0.38, 'rgba(232, 184, 109, 0.10)');
        glow.addColorStop(0.7, 'rgba(44, 102, 79, 0.06)');
        glow.addColorStop(1, 'rgba(14, 12, 11, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        // Architectural cathedral arch hairline behind the typography
        const archW = Math.min(w * 0.78, 340);
        const archH = Math.min(h * 0.62, 460);
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 184, 109, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - archW * 0.5, cy + archH * 0.45);
        ctx.lineTo(cx - archW * 0.5, cy - archH * 0.08);
        ctx.quadraticCurveTo(cx - archW * 0.5, cy - archH * 0.52, cx, cy - archH * 0.52);
        ctx.quadraticCurveTo(cx + archW * 0.5, cy - archH * 0.52, cx + archW * 0.5, cy - archH * 0.08);
        ctx.lineTo(cx + archW * 0.5, cy + archH * 0.45);
        ctx.stroke();
        ctx.restore();

        // Lush concentric reverberating wavefront rings expanding outward
        const maxR = Math.hypot(w, h) * 0.58;
        const ringColors = ['224,107,58', '232,184,109', '77,165,138'];
        for (let r = 0; r < 6; r++) {
          const phase = ((t * 0.28 + r / 6) % 1);
          const rad = 28 + Math.pow(phase, 0.85) * maxR;
          const alpha = Math.sin(phase * Math.PI) * 0.42;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${ringColors[r % 3]}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.6 - phase * 0.9;
          ctx.stroke();
        }

        // 4 flowing organic harmonic standing-wave ribbons across the center horizon
        const ribbons = [
          { amp: 46, freq: 2.2, speed: 1.5, color: 'rgba(224, 107, 58, 0.55)', width: 2.0 },
          { amp: 34, freq: 3.1, speed: -1.2, color: 'rgba(232, 184, 109, 0.48)', width: 1.6 },
          { amp: 28, freq: 1.7, speed: 0.9, color: 'rgba(88, 179, 150, 0.42)', width: 1.4 },
          { amp: 18, freq: 4.3, speed: -2.0, color: 'rgba(255, 246, 232, 0.26)', width: 1.0 }
        ];
        ribbons.forEach((rb, ri) => {
          ctx.beginPath();
          const steps = 90;
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const x = u * w;
            const env = Math.sin(u * Math.PI);
            const y = cy + Math.sin(u * Math.PI * rb.freq + t * rb.speed + ri) * rb.amp * env * (0.75 + 0.25 * Math.sin(t * 0.9 + ri));
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = rb.color;
          ctx.lineWidth = rb.width;
          ctx.stroke();
        });

        // Subtle drifting acoustic motes
        motes.forEach((m) => {
          const a = m.angle + t * m.speed * 0.35;
          const r = m.dist + Math.sin(t * 1.1 + m.angle) * 18;
          const mx = cx + Math.cos(a) * r;
          const my = cy + Math.sin(a) * r * 0.72;
          ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 1.4 + m.angle));
          ctx.fillStyle = m.hue;
          ctx.beginPath();
          ctx.arc(mx, my, m.size, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        splashRaf = requestAnimationFrame(drawSplash);
      };
      splashRaf = requestAnimationFrame(drawSplash);

      const hideSplash = () => {
        if (splashStopped) return;
        splashStopped = true;
        cancelAnimationFrame(splashRaf);
        window.removeEventListener('resize', resizeSplash);
        splash.classList.add('splash-hide');
      };
      splash.onclick = hideSplash;
      setTimeout(hideSplash, 4200);
    } else {
      const hideSplash = () => splash.classList.add('splash-hide');
      splash.onclick = hideSplash;
      setTimeout(hideSplash, 2400);
    }
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  document.querySelectorAll('.step-card').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.step);
  });
  if (el('btn-open-settings')) {
    el('btn-open-settings').onclick = () => switchTab('settings');
  }
  if (el('btn-settings-back')) {
    el('btn-settings-back').onclick = () => switchTab(state.prevTab || 'spaces');
  }
  if (el('btn-cap-next-1')) el('btn-cap-next-1').onclick = () => {
    if (state.spaceType === 'outdoor') setCaptureStep(3);
    else setCaptureStep(2);
  };
  if (el('btn-cap-back-2')) el('btn-cap-back-2').onclick = () => setCaptureStep(1);
  if (el('btn-cap-next-2')) el('btn-cap-next-2').onclick = () => setCaptureStep(3);
  if (el('btn-cap-back-3')) el('btn-cap-back-3').onclick = () => setCaptureStep(state.spaceType === 'outdoor' ? 1 : 2);
  if (el('btn-cap-next-3')) el('btn-cap-next-3').onclick = () => setCaptureStep(4);
  if (el('btn-cap-back-4')) el('btn-cap-back-4').onclick = () => setCaptureStep(3);
  if (el('btn-cap-next-4')) el('btn-cap-next-4').onclick = () => setCaptureStep(5);
  if (el('btn-cap-back-5')) el('btn-cap-back-5').onclick = () => setCaptureStep(4);
  document.querySelectorAll('.wizard-seg').forEach((seg) => {
    seg.onclick = () => {
      const target = Number(seg.dataset.capStep);
      if (state.isRecording) return;
      if (target <= 2) { setCaptureStep(target); return; }
      if (target === 3 && (state.spaceType === 'outdoor' || state.calibration)) { setCaptureStep(3); return; }
      if (target >= 4 && state.sessionPositions.length > 0) { setCaptureStep(target); }
    };
  });
  if (el('btn-room-on')) {
    el('btn-room-on').onclick = () => { state.roomBypass = false; applyMixGains(); renderUI(); };
  }
  if (el('btn-room-off')) {
    el('btn-room-off').onclick = () => { state.roomBypass = true; applyMixGains(); renderUI(); };
  }

  if (el('active-room-pill')) {
    el('active-room-pill').onclick = () => switchTab('spaces');
  }
  if (el('stand-same')) {
    el('stand-same').onclick = () => {
      state.standingMode = 'same';
      const room = getSelectedRoom();
      if (room) {
        room.speakerX = room.listenerX;
        room.speakerY = room.listenerY;
        syncConvolverIR();
      }
      renderUI();
    };
  }
  if (el('stand-separate')) {
    el('stand-separate').onclick = () => {
      state.standingMode = 'separate';
      const pro = el('live-pro-drawer');
      if (pro) pro.open = true;
      renderUI();
    };
  }
  if (el('space-search-input')) {
    el('space-search-input').oninput = (e) => {
      state.catalogSearch = e.target.value || '';
      renderRuledSpacesIndex(state.selectedRoomId);
    };
  }
  document.querySelectorAll('#catalog-filters .filter-pill').forEach((pill) => {
    pill.onclick = () => {
      state.catalogFilter = pill.dataset.cat || 'all';
      document.querySelectorAll('#catalog-filters .filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
      renderRuledSpacesIndex(state.selectedRoomId);
    };
  });

  const onSelectRoom = (id) => {
    state.selectedRoomId = id;
    saveStore();
    syncConvolverIR();
    if (holoEngine) holoEngine.triggerPulse(0.9);
    renderUI();
  };
  ['space-select', 'live-space-select', 'analysis-space-select'].forEach((id) => {
    const sel = el(id);
    if (sel) sel.onchange = (e) => onSelectRoom(e.target.value);
  });

  if (el('btn-go-play')) el('btn-go-play').onclick = () => {
    unlockAudioSync();
    syncConvolverIR();
    switchTab('live');
  };
  if (el('btn-go-analysis')) el('btn-go-analysis').onclick = () => switchTab('analysis');
  const showCaptureBranch = (branch) => {
    // branch: 'chooser' | 'quick' | 'full'
    el('cap-mode-chooser')?.classList.toggle('hidden', branch !== 'chooser');
    el('cap-branch-quick')?.classList.toggle('hidden', branch !== 'quick');
    el('cap-branch-full')?.classList.toggle('hidden', branch !== 'full');
  };
  if (el('btn-go-capture')) el('btn-go-capture').onclick = () => {
    resetCaptureSession();
    showCaptureBranch('chooser');
    switchTab('capture');
  };
  if (el('btn-choose-quick')) el('btn-choose-quick').onclick = () => {
    showCaptureBranch('quick');
    [0, 1, 2, 3].forEach((i) => el(`clap-arc-${i}`)?.classList.remove('active', 'done'));
    if (el('clap-compass-count')) el('clap-compass-count').textContent = '0 / 4';
    if (el('clap-compass-label')) el('clap-compass-label').textContent = 'READY';
  };
  if (el('btn-choose-full')) el('btn-choose-full').onclick = () => {
    showCaptureBranch('full');
    setCaptureStep(1);
  };
  if (el('btn-quick-back')) el('btn-quick-back').onclick = () => showCaptureBranch('chooser');
  if (el('btn-full-back')) el('btn-full-back').onclick = () => showCaptureBranch('chooser');

  async function runQuickCapture(mode) {
    if (state.isRecording) return;
    stopResonanceTuner();
    unlockAudioSync();
    const statusEl = el('quick-capture-status');
    const setQuickStatus = (msg) => { if (statusEl) statusEl.innerHTML = msg; state.status = msg; };
    const countEl = el('clap-compass-count');
    const labelEl = el('clap-compass-label');
    const ringEl = el('clap-mic-ring');

    state.isRecording = true;
    if (el('btn-quick-clap')) el('btn-quick-clap').disabled = true;
    if (el('btn-quick-phone-sweep')) el('btn-quick-phone-sweep').disabled = true;

    let stream = null, micSrc = null, recNode = null, silentSink = null;
    try {
      await ensureWorklet();
      if (audioCtx.state !== 'running') await audioCtx.resume();
      const sr = audioCtx.sampleRate;
      stream = await getRawMicStream(false);
      micSrc = audioCtx.createMediaStreamSource(stream);
      // MUST use 'recorder-processor' (matching recorder-worklet.js) + 0-gain sink for iOS WebKit!
      recNode = new AudioWorkletNode(audioCtx, 'recorder-processor');
      silentSink = audioCtx.createGain();
      silentSink.gain.value = 0;
      micSrc.connect(recNode);
      recNode.connect(silentSink);
      silentSink.connect(audioCtx.destination);

      const isClap = mode === 'clap';
      let ir;
      const isOutdoor = state.spaceType === 'outdoor';

      if (isClap) {
        const dirs = ['FRONT · 0°', 'RIGHT · 90°', 'BACK · 180°', 'LEFT · 270°'];
        const capturedIRs = [];
        let liveChunks = [];
        let livePeak = 0;
        let lastFramePeak = 0;
        recNode.port.onmessage = (e) => {
          liveChunks.push(e.data);
          let p = 0;
          for (let i = 0; i < e.data.length; i++) {
            const v = Math.abs(e.data[i]);
            if (v > p) p = v;
          }
          lastFramePeak = p;
          if (p > livePeak) livePeak = p;
          if (ringEl) {
            const r = 32 + Math.min(26, p * 44);
            ringEl.setAttribute('r', r.toFixed(1));
          }
        };

        for (let d = 0; d < 4; d++) {
          [0, 1, 2, 3].forEach((i) => {
            const arc = el(`clap-arc-${i}`);
            if (!arc) return;
            arc.classList.toggle('done', i < d);
            arc.classList.toggle('active', i === d);
          });
          if (countEl) countEl.textContent = `${d} / 4`;
          if (labelEl) labelEl.textContent = `CLAP ${d + 1}`;
          setQuickStatus(`<b>Face ${dirs[d]}</b> and clap firmly once — listening…`);

          liveChunks = [];
          livePeak = 0;
          // Wait up to 9s for a crisp clap peak, then record 2.2s decay tail
          const waitStart = performance.now();
          let clapDetectedAt = 0;
          await new Promise((resolve) => {
            const timer = setInterval(() => {
              const now = performance.now();
              if (!clapDetectedAt && lastFramePeak > 0.18 && (now - waitStart) > 250) {
                clapDetectedAt = now;
                if (labelEl) labelEl.textContent = 'ECHO…';
                setQuickStatus(`Got it! Hold still while <b>${dirs[d]}</b> echo decays…`);
              }
              if (clapDetectedAt && (now - clapDetectedAt) >= 2200) {
                clearInterval(timer); resolve();
              } else if (!clapDetectedAt && (now - waitStart) >= 9000) {
                clearInterval(timer); resolve();
              }
            }, 60);
          });

          const totalLen = liveChunks.reduce((a, c) => a + c.length, 0);
          const recorded = new Float32Array(totalLen);
          let off = 0;
          for (const c of liveChunks) { recorded.set(c, off); off += c.length; }
          if (recorded.length > 1024 && livePeak > 0.03) {
            capturedIRs.push(AcousticDSP.extractTransientIR(recorded, sr, isOutdoor));
          }
          el(`clap-arc-${d}`)?.classList.remove('active');
          el(`clap-arc-${d}`)?.classList.add('done');
          if (countEl) countEl.textContent = `${d + 1} / 4`;
        }

        if (!capturedIRs.length) {
          throw new Error('No clap heard — clap closer or louder and try again.');
        }
        // Average all captured direction IRs for a fuller, smoother 360° room profile
        const maxLen = Math.max(...capturedIRs.map((x) => x.length));
        ir = new Float32Array(maxLen);
        for (const c of capturedIRs) {
          for (let i = 0; i < c.length; i++) ir[i] += c[i] / capturedIRs.length;
        }
        if (labelEl) labelEl.textContent = 'DONE';
      } else {
        const chunks = [];
        recNode.port.onmessage = (e) => {
          chunks.push(e.data);
          let p = 0;
          for (let i = 0; i < e.data.length; i++) p = Math.max(p, Math.abs(e.data[i]));
          if (ringEl) ringEl.setAttribute('r', (32 + Math.min(26, p * 44)).toFixed(1));
        };
        const sweepDur = 2.0;
        const totalDur = sweepDur + 3.5;
        const sRes = AcousticDSP.generateLogSweep(sr, sweepDur, 220, 16000);
        setQuickStatus('Playing quick <b>2s sweep</b> from iPhone speaker… hold still!');
        if (labelEl) labelEl.textContent = 'SWEEP';
        const sigBuf = audioCtx.createBuffer(1, sRes.sweep.length, sr);
        sigBuf.copyToChannel(sRes.sweep, 0);
        const playSrc = audioCtx.createBufferSource();
        const g = audioCtx.createGain();
        g.gain.value = 0.72;
        playSrc.buffer = sigBuf;
        playSrc.connect(g);
        g.connect(audioCtx.destination);
        playSrc.start();

        const startMs = performance.now();
        await new Promise((resolve) => {
          const timer = setInterval(() => {
            const elapsed = (performance.now() - startMs) / 1000;
            const pct = Math.min(100, Math.round((elapsed / totalDur) * 100));
            if (countEl) countEl.textContent = `${pct}%`;
            if (elapsed >= totalDur) { clearInterval(timer); resolve(); }
          }, 120);
        });

        const totalLen = chunks.reduce((a, c) => a + c.length, 0);
        const recorded = new Float32Array(totalLen);
        let off = 0;
        for (const c of chunks) { recorded.set(c, off); off += c.length; }
        ir = AcousticDSP.deconvolve(recorded, sRes.inverse, sr);
      }

      if (ringEl) ringEl.setAttribute('r', '32');
      setQuickStatus('Analyzing room echo & estimating dimensions…');
      const analysis = AcousticDSP.analyze(ir, sr);
      const estDims = AcousticDSP.estimateRoomDimensions(analysis, isOutdoor);

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const roomName = `${isClap ? '360° Clap' : 'Quick Scan'} · ${hh}:${mm}`;
      const newRoom = {
        id: uid(),
        name: roomName,
        sampleRate: sr,
        spaceType: isOutdoor ? 'outdoor' : 'indoor',
        geometry: isOutdoor ? 'canyon' : 'room',
        provenance: isClap
          ? `360° Hand-Clap · ${analysis.rt60.toFixed(2)}s RT60 · Est. ${estDims.l}×${estDims.w}×${estDims.h}m`
          : `Quick Phone Sweep · ${analysis.rt60.toFixed(2)}s RT60 · Est. ${estDims.l}×${estDims.w}×${estDims.h}m`,
        dims: { l: estDims.l, w: estDims.w, h: estDims.h },
        dimsEstimated: true,
        speakerX: 0.5, speakerY: 0.5,
        seatAX: 0.5, seatAY: 0.5,
        seatBX: 0.78, seatBY: 0.78,
        listenerX: 0.5, listenerY: 0.5,
        roomToneSamples: null,
        acousticTag: analysis.acousticTag,
        isDemo: false,
        positions: [{
          name: isClap ? '360° Avg' : 'Phone',
          x: 0.5, y: 0.5, z: 0.45,
          irLeft: ir, irRight: ir.slice(),
          irSamples: Array.from(ir),
          ...analysis
        }]
      };
      state.rooms.unshift(newRoom);
      state.selectedRoomId = newRoom.id;
      saveStore();
      syncConvolverIR();
      setQuickStatus(`Saved <b>${roomName}</b> (${analysis.rt60.toFixed(2)}s) — opening Play!`);
      switchTab('live');
    } catch (err) {
      setQuickStatus(`Capture error: ${err.message || err}`);
      if (labelEl) labelEl.textContent = 'RETRY';
    } finally {
      try { micSrc?.disconnect(); } catch {}
      try { recNode?.disconnect(); } catch {}
      try { silentSink?.disconnect(); } catch {}
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (ringEl) ringEl.setAttribute('r', '32');
      state.isRecording = false;
      if (el('btn-quick-clap')) el('btn-quick-clap').disabled = false;
      if (el('btn-quick-phone-sweep')) el('btn-quick-phone-sweep').disabled = false;
      renderUI();
    }
  }
  if (el('btn-quick-clap')) el('btn-quick-clap').onclick = () => runQuickCapture('clap');
  if (el('btn-quick-phone-sweep')) el('btn-quick-phone-sweep').onclick = () => runQuickCapture('sweep');
  if (el('btn-delete-selected-space')) el('btn-delete-selected-space').onclick = () => {
    const room = getSelectedRoom();
    if (!room || room.isDemo) return;
    state.rooms = state.rooms.filter((x) => x.id !== room.id);
    state.selectedRoomId = state.rooms[0]?.id || null;
    saveStore();
    syncConvolverIR();
    renderUI();
  };
  if (el('btn-reset-capture')) el('btn-reset-capture').onclick = () => {
    resetCaptureSession();
    renderUI();
  };

  if (el('btn-pause-3d')) el('btn-pause-3d').onclick = () => {
    if (!holoEngine) return;
    holoEngine.paused = !holoEngine.paused;
    renderUI();
  };

  if (el('capture-compare-drawer')) {
    el('capture-compare-drawer').ontoggle = () => renderUI();
  }

  el('sl-res-freq').oninput = (e) => { updateResonanceFrequency(parseFloat(e.target.value)); renderUI(); };
  el('res-sine').onclick = () => {
    state.resWarble = false;
    el('res-sine').classList.add('selected');
    el('res-warble').classList.remove('selected');
    if (state.resRunning) { stopResonanceTuner(); setTimeout(startResonanceTuner, 80); }
  };
  el('res-warble').onclick = () => {
    state.resWarble = true;
    el('res-warble').classList.add('selected');
    el('res-sine').classList.remove('selected');
    if (state.resRunning) { stopResonanceTuner(); setTimeout(startResonanceTuner, 80); }
  };
  el('btn-res-tone').onclick = startResonanceTuner;
  el('btn-lock-baseline').onclick = () => {
    if (state.resRunning) {
      state.resBaselineDb = state.resCurrentDb;
      state.absorptionHistory = [0];
      el('res-delta-readout').textContent = '0.0 dB Locked';
    }
  };
  el('btn-save-before').onclick = () => {
    const room = getSelectedRoom();
    const pos = room?.positions?.[0];
    if (!pos) return;
    const bassAvg = pos.spectrumDb.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
    state.beforeSnapshot = {
      roomName: room.name,
      bassAvg,
      topProm: state.detectedModes[0]?.prominenceDb ?? 0
    };
    const baEl = el('before-after-readout');
    baEl.classList.remove('hidden');
    baEl.textContent = `Saved "Before" baseline for "${room.name}" — now move objects, re-capture, and compare!`;
  };

  el('refresh-mics-btn').onclick = refreshMicList;
  el('btn-calibrate').onmouseenter = () => { if (!state.isRecording) state.guideMode = 'STD'; };
  el('btn-calibrate').onclick = () => runSweepCapture(true);
  el('btn-capture-spot').onmouseenter = () => { if (!state.isRecording) state.guideMode = state.selectedSpot.name; };
  el('btn-capture-spot').onclick = () => runSweepCapture(false);

  el('btn-reset-presets').onclick = () => {
    const customs = state.rooms.filter((r) => !r.isDemo);
    const demos = buildDemoRooms();
    state.rooms = [...customs, ...demos];
    if (!state.rooms.some((r) => r.id === state.selectedRoomId)) {
      state.selectedRoomId = state.rooms[0]?.id || null;
    }
    saveStore();
    syncConvolverIR();
    renderUI();
  };

  const saveSessionRoom = () => {
    if (!state.sessionPositions.length) return;
    const inp = el('save-capture-name');
    const saved = createNewRoom(inp.value, state.sessionPositions, state.sessionRoomTone);
    inp.value = '';
    resetCaptureSession();
    state.status = `Saved "${saved.name}" (${saved.positions.length} spots)`;
    switchTab('live');
  };
  el('btn-save-capture-room').onclick = saveSessionRoom;
  el('save-capture-name').onkeydown = (e) => { if (e.key === 'Enter') saveSessionRoom(); };

  document.querySelectorAll('[data-preset]').forEach((btn) => { btn.onclick = () => triggerAudition(btn.dataset.preset); });
  el('audio-file-input').onchange = (e) => { if (e.target.files?.[0]) playAudioFile(e.target.files[0]); };
  el('ir-file-input').onchange = (e) => { if (e.target.files?.[0]) importWAVImpulse(e.target.files[0]); };
  if (el('ir-file-input-home')) {
    el('ir-file-input-home').onchange = (e) => {
      if (e.target.files?.[0]) importWAVImpulse(e.target.files[0]).then(() => switchTab('live'));
    };
  }
  el('btn-stop-audio').onclick = stopAudioFile;
  el('btn-live-mic').onclick = () => setLiveMic(!state.isLiveMic);

  el('mode-speakers').onclick = () => {
    state.speakerSafeMode = true;
    el('mode-speakers').classList.add('selected');
    el('mode-headphones').classList.remove('selected');
    el('mic-mode-hint').textContent = 'Speakers mode turns on browser echo cancellation.';
    if (state.isLiveMic) setLiveMic(false).then(() => setLiveMic(true));
  };
  el('mode-headphones').onclick = () => {
    state.speakerSafeMode = false;
    el('mode-headphones').classList.add('selected');
    el('mode-speakers').classList.remove('selected');
    el('mic-mode-hint').textContent = 'Headphones mode sends clean audio with zero echo chopping.';
    if (state.isLiveMic) setLiveMic(false).then(() => setLiveMic(true));
  };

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
  bindSlider('sl-roomtone', 'val-roomtone', 'roomToneMix', false);
  el('sl-roomtone').oninput = (e) => {
    state.roomToneMix = parseFloat(e.target.value);
    el('val-roomtone').textContent = `${Math.round(state.roomToneMix * 100)}%`;
    applyMixGains();
    syncRoomTonePlayback();
  };
  if (el('sl-mic-gain')) {
    el('sl-mic-gain').oninput = (e) => {
      state.liveMicGainValue = parseFloat(e.target.value);
      if (el('val-mic-gain')) el('val-mic-gain').textContent = `${state.liveMicGainValue.toFixed(1)}x`;
      if (liveMicGain) {
        liveMicGain.gain.value = state.speakerSafeMode
          ? Math.max(0.8, state.liveMicGainValue * 0.72)
          : state.liveMicGainValue;
      }
    };
  }

  if (el('btn-record-take')) el('btn-record-take').onclick = toggleTakeRecording;
  if (el('btn-play-export-ir')) el('btn-play-export-ir').onclick = () => el('btn-export-wav')?.click();
  const launchAR = () => {
    const room = getSelectedRoom();
    if (!room) return;
    const d = getRoomDims(room);
    const rt = room.positions?.length
      ? room.positions.reduce((a, p) => a + p.rt60, 0) / room.positions.length
      : (room._preset?.rt60Mid || 1.0);
    if (window.webkit?.messageHandlers?.openAR) {
      window.webkit.messageHandlers.openAR.postMessage({
        id: String(room.id || 'default-room'),
        name: String(room.name || 'Space'),
        l: Number(d.l) || 5.0,
        w: Number(d.w) || 4.0,
        h: Number(d.h) || 2.8,
        geometry: String(getSpaceGeometry(room)),
        rt60: Number(rt) || 1.0
      });
    } else {
      alert('View in AR opens on the iPhone app using ARKit.');
    }
  };
  if (el('btn-open-ar-live')) el('btn-open-ar-live').onclick = launchAR;
  if (el('btn-open-ar-analysis')) el('btn-open-ar-analysis').onclick = launchAR;
  if (el('btn-dl-mixed')) el('btn-dl-mixed').onclick = () => downloadTakeStem('mixed');
  if (el('btn-dl-wet')) el('btn-dl-wet').onclick = () => downloadTakeStem('wet');
  if (el('btn-analysis-dl-mixed')) el('btn-analysis-dl-mixed').onclick = () => downloadTakeStem('mixed');
  if (el('btn-analysis-dl-wet')) el('btn-analysis-dl-wet').onclick = () => downloadTakeStem('wet');
  if (el('btn-room-tone')) el('btn-room-tone').onclick = captureRoomTone;

  const setSeat = (seat) => {
    const room = getSelectedRoom();
    if (!room) return;
    state.activeSeat = seat;
    if (seat === 'A') {
      room.speakerX = room.seatAX ?? 0.5;
      room.speakerY = room.seatAY ?? 0.18;
    } else {
      room.speakerX = room.seatBX ?? 0.78;
      room.speakerY = room.seatBY ?? 0.82;
    }
    syncConvolverIR();
    renderUI();
  };
  if (el('seat-a')) el('seat-a').onclick = () => setSeat('A');
  if (el('seat-b')) el('seat-b').onclick = () => setSeat('B');
  if (el('btn-swap-seats')) el('btn-swap-seats').onclick = () => {
    const room = getSelectedRoom();
    if (!room) return;
    const sx = room.speakerX, sy = room.speakerY;
    room.speakerX = room.listenerX; room.speakerY = room.listenerY;
    room.listenerX = sx; room.listenerY = sy;
    if (state.activeSeat === 'A') { room.seatAX = room.speakerX; room.seatAY = room.speakerY; }
    else { room.seatBX = room.speakerX; room.seatBY = room.speakerY; }
    saveStore();
    syncConvolverIR();
    renderUI();
  };

  el('sl-height').oninput = (e) => {
    const v = parseFloat(e.target.value);
    el('val-height').textContent = `${Math.round(v * 100)}%`;
    if (holoEngine) holoEngine.setListenerHeight(v);
    if (floorplan3D) floorplan3D.listenerHeight = v;
  };

  // 3D View Mode Toggles & Actions (coherent single-model views)
  const setHoloMode = (mode) => {
    if (!holoEngine) return;
    holoEngine.setViewMode(mode);
    el('view-wave').classList.toggle('selected', mode === 'wave');
    el('view-spectro').classList.toggle('selected', mode === 'spectrogram');
    const isSpec = mode === 'spectrogram';
    el('spec-live').classList.toggle('hidden', !isSpec);
    el('spec-ir').classList.toggle('hidden', !isSpec);
    el('holo-axis-caption').textContent = isSpec
      ? '3D Spectrogram (Time 0ms → Tail × Freq 40Hz → 16kHz × dB) · Drag to orbit'
      : 'Spatial Wave Field (Room X × Z) · Real IR Decay & Wall Reflections · Drag to orbit';
  };
  el('view-wave').onclick = () => setHoloMode('wave');
  el('view-spectro').onclick = () => setHoloMode('spectrogram');
  el('ov-resonance').onclick = () => {
    state.showResonances = !state.showResonances;
    el('ov-resonance').classList.toggle('selected', state.showResonances);
    if (state.showResonances) setHoloMode('wave');
    syncStandingModeOverlay(getSelectedRoom());
    renderUI();
  };
  el('ov-standing').onclick = () => {
    state.showStandingWaves = !state.showStandingWaves;
    el('ov-standing').classList.toggle('selected', state.showStandingWaves);
    if (state.showStandingWaves) setHoloMode('wave');
    syncStandingModeOverlay(getSelectedRoom());
    renderUI();
  };
  el('btn-quick-tone').onclick = toggleWaveTone;

  ['dim-l', 'dim-w', 'dim-h'].forEach((id) => {
    const inp = el(id);
    if (!inp) return;
    inp.onchange = () => {
      const room = getSelectedRoom();
      if (!room) return;
      const d = getRoomDims(room);
      const val = Math.max(1.2, Math.min(80, parseFloat(inp.value) || 3.6));
      if (id === 'dim-l') d.l = val;
      if (id === 'dim-w') d.w = val;
      if (id === 'dim-h') d.h = val;
      room.dims = d;
      saveStore();
      syncConvolverIR();
      renderUI();
    };
  });
  el('layer-orbit').onclick = () => {
    if (!holoEngine) return;
    holoEngine.autoOrbit = !holoEngine.autoOrbit;
    el('layer-orbit').classList.toggle('selected', holoEngine.autoOrbit);
  };

  el('spec-live').onclick = () => {
    if (!holoEngine) return;
    holoEngine.setSpectroSource('live');
    el('spec-live').classList.add('selected');
    el('spec-ir').classList.remove('selected');
  };
  el('spec-ir').onclick = () => {
    if (!holoEngine) return;
    holoEngine.setSpectroSource('ir');
    el('spec-ir').classList.add('selected');
    el('spec-live').classList.remove('selected');
  };

  el('sig-sweep').onclick = () => {
    state.captureMode = 'sweep';
    el('sig-sweep').classList.add('selected');
    el('sig-ping').classList.remove('selected');
    el('sig-transient')?.classList.remove('selected');
    renderUI();
  };
  el('sig-ping').onclick = () => {
    state.captureMode = 'ping';
    el('sig-ping').classList.add('selected');
    el('sig-sweep').classList.remove('selected');
    el('sig-transient')?.classList.remove('selected');
    renderUI();
  };
  if (el('sig-transient')) el('sig-transient').onclick = () => {
    state.captureMode = 'transient';
    el('sig-transient').classList.add('selected');
    el('sig-sweep').classList.remove('selected');
    el('sig-ping').classList.remove('selected');
    renderUI();
  };
  if (el('space-indoor')) el('space-indoor').onclick = () => {
    state.spaceType = 'indoor';
    if (captureHolo && !state.sessionPositions.length) captureHolo.clearForNewCapture('indoor');
    renderUI();
  };
  if (el('space-outdoor')) el('space-outdoor').onclick = () => {
    state.spaceType = 'outdoor';
    if (captureHolo && !state.sessionPositions.length) captureHolo.clearForNewCapture('outdoor');
    renderUI();
  };
  el('chk-auto-gain').onchange = (e) => { state.autoGain = e.target.checked; };

  el('rig-pc').onclick = () => {
    state.rigMode = 'pc';
    el('rig-pc').classList.add('selected');
    el('rig-iphone').classList.remove('selected');
  };
  el('rig-iphone').onclick = () => {
    state.rigMode = 'iphone';
    el('rig-iphone').classList.add('selected');
    el('rig-pc').classList.remove('selected');
  };

  el('cmp-overlay').onclick = () => {
    state.compareMode = 'overlay';
    el('cmp-overlay').classList.add('selected');
    el('cmp-delta').classList.remove('selected');
    renderUI();
  };
  el('cmp-delta').onclick = () => {
    state.compareMode = 'delta';
    el('cmp-delta').classList.add('selected');
    el('cmp-overlay').classList.remove('selected');
    renderUI();
  };

  el('btn-holo-reset').onclick = () => { if (holoEngine) holoEngine.resetView(); };
  const toggleHoloFullscreen = (forceOff = false) => {
    const box = el('holo-stage-box');
    const btn = el('btn-holo-fullscreen');
    if (!box) return;
    const next = forceOff ? false : !box.classList.contains('holo-fullscreen');
    box.classList.toggle('holo-fullscreen', next);
    if (btn) btn.textContent = next ? 'Done' : 'Expand';
    try {
      if (next && screen.orientation?.lock) screen.orientation.lock('landscape').catch(() => {});
      else if (!next && screen.orientation?.unlock) screen.orientation.unlock();
    } catch {}
    setTimeout(() => { if (holoEngine && holoEngine.resize) holoEngine.resize(); }, 60);
  };
  if (el('btn-holo-fullscreen')) el('btn-holo-fullscreen').onclick = () => toggleHoloFullscreen(false);
  if (el('holo-canvas')) {
    let downX = 0, downY = 0;
    el('holo-canvas').addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
    el('holo-canvas').addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const isFull = el('holo-stage-box')?.classList.contains('holo-fullscreen');
      // Single clean tap (not an orbit drag) opens fullscreen; use Done button to minimize
      if (dist < 8 && !isFull) toggleHoloFullscreen(false);
    });
  }
  if (el('btn-play-swap-quick')) {
    el('btn-play-swap-quick').onclick = () => {
      const room = getSelectedRoom();
      if (!room) return;
      const tmpX = room.speakerX, tmpY = room.speakerY;
      room.speakerX = room.listenerX; room.speakerY = room.listenerY;
      room.listenerX = tmpX; room.listenerY = tmpY;
      state.standingMode = 'separate';
      syncConvolverIR();
      renderUI();
    };
  }
  if (el('btn-play-move-positions')) {
    el('btn-play-move-positions').onclick = () => {
      const pro = el('live-pro-drawer');
      if (pro) {
        pro.open = true;
        pro.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      state.standingMode = 'separate';
      renderUI();
    };
  }
  if (el('btn-record-next-room')) {
    el('btn-record-next-room').onclick = () => {
      const nextSpot = PRESET_SPOTS.find((s) => s.name === 'Next Room') || { name: 'Next Room', x: 0.92, y: 0.50, z: 0.45 };
      state.selectedSpot = nextSpot;
      state.guideMode = 'Next Room';
      setCaptureStep(3);
    };
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el('holo-stage-box')?.classList.contains('holo-fullscreen')) {
      toggleHoloFullscreen(true);
    }
  });
  if (el('chk-full-range')) {
    el('chk-full-range').checked = Boolean(state.fullRangeSweep);
    el('chk-full-range').onchange = (e) => {
      state.fullRangeSweep = Boolean(e.target.checked);
    };
  }

  el('btn-export-wav').onclick = () => {
    const room = getSelectedRoom();
    if (!room) return;
    const sr = room.sampleRate || 48000;
    const stereo = AcousticDSP.interpolateStereoIR(
      room.positions, room.listenerX, room.listenerY,
      state.decayScale, state.damping, state.stereoWidth, sr
    );
    const blob = AcousticDSP.encodeWAV(stereo.left, stereo.right, sr);
    exportWavBlob(blob, `${room.name.replace(/\s+/g, '_')}_IR.wav`);
  };

  floorplan3D = new Floorplan3DStage(el('floorplan-canvas'), (lx, ly, lh) => {
    const room = getSelectedRoom();
    if (!room) return;
    room.listenerX = lx;
    room.listenerY = ly;
    el('sl-height').value = String(lh);
    el('val-height').textContent = `${Math.round(lh * 100)}%`;
    if (holoEngine) holoEngine.setListenerHeight(lh);
    syncConvolverIR();
    saveStore();
  });
}

function startAnimationLoop() {
  const frame = (now) => {
    const t = now / 1000;
    if (outAnalyser && outFreqBins && outWaveBins) {
      outAnalyser.getByteFrequencyData(outFreqBins);
      outAnalyser.getByteTimeDomainData(outWaveBins);
      let sum = 0;
      for (let i = 0; i < outWaveBins.length; i++) {
        const v = (outWaveBins[i] - 128) / 128;
        sum += v * v;
      }
      state.outputLevel = Math.sqrt(sum / outWaveBins.length);
    }

    if (state.activeTab === 'analysis') {
      if (el('standing-wave-canvas')) {
        const room = getSelectedRoom();
        const ov = computeModelOverlayData(room);
        drawStandingWaveMap(el('standing-wave-canvas'), state.resFreqHz, getRoomDims(room), t, ov.standingStrength, ov.measuredSpots);
      }
      if (state.resRunning && resAnalyser && resFreqFloat && audioCtx) {
        const nowMs = performance.now();
        if (nowMs - state.resLastSampleMs > 55) {
          state.resLastSampleMs = nowMs;
          resAnalyser.getFloatFrequencyData(resFreqFloat);
          const binHz = audioCtx.sampleRate / 4096;
          const centerBin = Math.round(state.resFreqHz / binHz);
          const span = state.resWarble ? 4 : 2;
          let linSum = 0;
          for (let k = Math.max(1, centerBin - span); k <= Math.min(resFreqFloat.length - 1, centerBin + span); k++) {
            linSum += Math.pow(10, resFreqFloat[k] / 10);
          }
          const instDb = 10 * Math.log10(Math.max(1e-12, linSum));
          state.resCurrentDb = state.resCurrentDb < -100 ? instDb : (state.resCurrentDb * 0.72 + instDb * 0.28);
          if (state.resBaselineDb === null) {
            state.resBaselineDb = state.resCurrentDb;
          }
          const delta = state.resCurrentDb - state.resBaselineDb;
          state.absorptionHistory.push(delta);
          if (state.absorptionHistory.length > 90) state.absorptionHistory.shift();
          const rd = el('res-delta-readout');
          if (rd) {
            rd.textContent = delta <= -0.3
              ? `${delta.toFixed(1)} dB Absorbed`
              : (delta >= 0.3 ? `+${delta.toFixed(1)} dB Boomier` : '0.0 dB Steady');
            rd.style.color = delta <= -0.3 ? '#33eba3' : (delta >= 0.3 ? '#faad38' : '#26e0f5');
          }
          if (el('absorption-canvas')) drawLiveAbsorptionHistory(el('absorption-canvas'), state.absorptionHistory);
        }
      }
    } else if (state.activeTab === 'capture' && state.captureStep === 3) {
      if (el('placement-canvas')) {
        drawPlacementGuide(el('placement-canvas'), state.guideMode, state.rigMode, state.anchorPos, state.isRecording, state.countdownRemaining, t);
      }
      if (captureHolo) {
        if (capAnalyser && capFreqBins) {
          capAnalyser.getByteFrequencyData(capFreqBins);
          captureHolo.pushLiveSpectrum(capFreqBins);
          captureHolo.updateAudio(0, 0, 0, state.level);
        } else {
          captureHolo.pushLiveSpectrum(null);
          captureHolo.updateAudio(0, 0, 0, 0);
        }
        captureHolo.render(t);
      }
    } else if (state.activeTab === 'live') {
      const room = getSelectedRoom();
      const tonePreviewOn = state.resRunning && state.toneMode === 'preview';
      const activeOut = state.isPlayingAudio || state.isLiveMic || tonePreviewOn || state.outputLevel > 0.006;

      if (state.isLiveMic && liveMicAnalyser && liveMicWaveBins) {
        liveMicAnalyser.getByteTimeDomainData(liveMicWaveBins);
        let mSq = 0;
        for (let i = 0; i < liveMicWaveBins.length; i++) {
          const v = (liveMicWaveBins[i] - 128) / 128;
          mSq += v * v;
        }
        const mRms = Math.sqrt(mSq / liveMicWaveBins.length);
        state.liveMicLevel = Math.min(1, mRms * 4.5);
        if (el('live-mic-meter-fill')) el('live-mic-meter-fill').style.width = `${Math.round(state.liveMicLevel * 100)}%`;
      } else if (el('live-mic-meter-fill')) {
        el('live-mic-meter-fill').style.width = '0%';
      }

      const proOpen = Boolean(el('live-pro-drawer')?.open);
      if (proOpen && room && floorplan3D) floorplan3D.render(room, activeOut, state.outputLevel, t);
      if (el('live-state-pill')) el('live-state-pill').textContent = activeOut ? 'Propagating Wavefront' : 'Idle';
      if (proOpen && el('live-output-canvas')) {
        drawLiveOutputMeter(el('live-output-canvas'), outFreqBins ? Array.from(outFreqBins).slice(0, 48) : null, outWaveBins, activeOut, t);
      }

      if (holoEngine) {
        let dryRms = 0, signedWave = 0, bass = 0, high = 0, mid = 0, modeExcite = 0;
        if (dryAnalyser && dryWaveBins && dryFreqBins && audioCtx) {
          dryAnalyser.getByteTimeDomainData(dryWaveBins);
          dryAnalyser.getByteFrequencyData(dryFreqBins);
          let sumSq = 0;
          let peakSigned = 0;
          for (let i = 0; i < dryWaveBins.length; i++) {
            const v = (dryWaveBins[i] - 128) / 128;
            sumSq += v * v;
            if (Math.abs(v) > Math.abs(peakSigned)) peakSigned = v;
          }
          dryRms = Math.sqrt(sumSq / dryWaveBins.length);
          signedWave = peakSigned;
          for (let i = 0; i < 6; i++) bass += dryFreqBins[i];
          for (let i = 6; i < 24; i++) mid += dryFreqBins[i];
          for (let i = 24; i < 72; i++) high += dryFreqBins[i];
          bass /= 6 * 255; mid /= 18 * 255; high /= 48 * 255;

          if (dryRms > 0.006) {
            const binHz = audioCtx.sampleRate / (dryAnalyser.fftSize || 2048);
            let hitMax = 0;
            for (const m of state.detectedModes) {
              const k = Math.max(1, Math.min(dryFreqBins.length - 1, Math.round(m.freq / binHz)));
              hitMax = Math.max(hitMax, dryFreqBins[k] / 255);
            }
            const kTone = Math.max(1, Math.min(dryFreqBins.length - 1, Math.round(state.resFreqHz / binHz)));
            modeExcite = Math.max(hitMax, tonePreviewOn ? (dryFreqBins[kTone] / 255) : 0);
          }
        }

        if (tonePreviewOn) {
          let bestProx = 0;
          for (const m of state.detectedModes) {
            const diff = Math.abs(m.freq - state.resFreqHz);
            const prox = Math.exp(-(diff * diff) / 360);
            if (prox > bestProx) bestProx = prox;
          }
          modeExcite = Math.max(modeExcite, (0.45 + 0.55 * bestProx) * Math.max(0.55, dryRms * 3.0));
        }

        const anyRms = Math.max(dryRms, state.outputLevel * 0.65);
        if (anyRms > 0.004 || activeOut) {
          holoEngine.pushAudioFrame(dryRms * 2.6 + state.outputLevel * 0.5, signedWave * 1.4, bass, high, modeExcite);
        } else {
          holoEngine.pushAudioFrame(0, 0, 0, 0, 0);
        }

        if (outFreqBins && activeOut) {
          holoEngine.pushLiveSpectrum(outFreqBins);
        } else {
          holoEngine.pushLiveSpectrum(null);
        }
        holoEngine.updateAudio(bass, mid, high, anyRms * 2.4);
        holoEngine.render(t);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

loadStore();
holoEngine = new HoloAcousticEngine(el('holo-canvas'));
captureHolo = new HoloAcousticEngine(el('capture-holo-canvas'));
captureHolo.setViewMode('spectrogram');
captureHolo.setSpectroSource('live');
captureHolo.autoOrbit = true;
resetCaptureSession();
syncConvolverIR();
bindEvents();
refreshMicList();
switchTab('spaces');
startAnimationLoop();
