export const AcousticDSP = (() => {
  // In-place iterative radix-2 Cooley-Tukey FFT
  function fft(re, im, inverse = false) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }

    const sign = inverse ? 1 : -1;
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const ang = (sign * 2 * Math.PI) / len;
      const wStepR = Math.cos(ang);
      const wStepI = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wR = 1;
        let wI = 0;
        for (let j = 0; j < half; j++) {
          const uR = re[i + j];
          const uI = im[i + j];
          const vR = re[i + j + half] * wR - im[i + j + half] * wI;
          const vI = re[i + j + half] * wI + im[i + j + half] * wR;
          re[i + j] = uR + vR;
          im[i + j] = uI + vI;
          re[i + j + half] = uR - vR;
          im[i + j + half] = uI - vI;
          const nextWR = wR * wStepR - wI * wStepI;
          wI = wR * wStepI + wI * wStepR;
          wR = nextWR;
        }
      }
    }

    if (inverse) {
      const invN = 1 / n;
      for (let i = 0; i < n; i++) {
        re[i] *= invN;
        im[i] *= invN;
      }
    }
  }

  function nextPow2(v) {
    let p = 1;
    while (p < v) p <<= 1;
    return p;
  }

  function generateLogSweep(sampleRate = 48000, duration = 3.0, fStart = 40, fEnd = 18000) {
    const count = Math.max(1024, Math.floor(duration * sampleRate));
    const sweep = new Float32Array(count);
    const inverse = new Float32Array(count);

    const w1 = 2 * Math.PI * fStart;
    const w2 = 2 * Math.PI * fEnd;
    const lnRatio = Math.log(w2 / w1);
    const k = (duration * w1) / lnRatio;
    const l = duration / lnRatio;

    const fadeIn = Math.min(Math.floor(count / 10), Math.floor(0.03 * sampleRate));
    const fadeOut = Math.min(Math.floor(count / 10), Math.floor(0.05 * sampleRate));

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      let s = Math.sin(k * (Math.exp(t / l) - 1));
      if (i < fadeIn) {
        s *= 0.5 * (1 - Math.cos((Math.PI * i) / Math.max(1, fadeIn)));
      } else if (i > count - fadeOut) {
        const rem = count - 1 - i;
        s *= 0.5 * (1 - Math.cos((Math.PI * rem) / Math.max(1, fadeOut)));
      }
      sweep[i] = s * 0.75;
    }

    let energy = 0;
    for (let i = 0; i < count; i++) {
      const rev = count - 1 - i;
      const t = rev / sampleRate;
      inverse[i] = sweep[rev] * Math.exp(-t / l);
      energy += sweep[i] * sweep[i];
    }
    if (energy > 1e-6) {
      const norm = 1 / Math.sqrt(energy);
      for (let i = 0; i < count; i++) inverse[i] *= norm;
    }
    return { sweep, inverse };
  }

  function deconvolve(recorded, inverse, sampleRate) {
    const fftSize = nextPow2(recorded.length + inverse.length);
    const recR = new Float32Array(fftSize);
    const recI = new Float32Array(fftSize);
    const invR = new Float32Array(fftSize);
    const invI = new Float32Array(fftSize);

    recR.set(recorded);
    invR.set(inverse);

    fft(recR, recI, false);
    fft(invR, invI, false);

    const outR = new Float32Array(fftSize);
    const outI = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      outR[i] = recR[i] * invR[i] - recI[i] * invI[i];
      outI[i] = recR[i] * invI[i] + recI[i] * invR[i];
    }
    fft(outR, outI, true);

    // Find direct-sound peak (compensates BT / audio output latency automatically)
    let peakVal = 0;
    let peakIdx = 0;
    const searchLimit = Math.min(outR.length, recorded.length);
    for (let i = 0; i < searchLimit; i++) {
      const m = Math.abs(outR[i]);
      if (m > peakVal) {
        peakVal = m;
        peakIdx = i;
      }
    }

    const pre = Math.floor(0.002 * sampleRate);
    const post = Math.floor(1.5 * sampleRate);
    const start = Math.max(0, peakIdx - pre);
    const end = Math.min(outR.length, start + pre + post);
    const sliced = outR.slice(start, end);

    let maxMag = 0;
    for (let i = 0; i < sliced.length; i++) {
      const m = Math.abs(sliced[i]);
      if (m > maxMag) maxMag = m;
    }
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < sliced.length; i++) sliced[i] *= norm;
    }
    return sliced;
  }

  function applyCalibration(roomIR, calIR) {
    if (!roomIR?.length || !calIR?.length) return roomIR;
    const fftSize = nextPow2(Math.max(roomIR.length, calIR.length));
    const rR = new Float32Array(fftSize);
    const rI = new Float32Array(fftSize);
    const cR = new Float32Array(fftSize);
    const cI = new Float32Array(fftSize);
    rR.set(roomIR);
    cR.set(calIR);

    fft(rR, rI, false);
    fft(cR, cI, false);

    let powerSum = 0;
    const half = fftSize >> 1;
    for (let k = 1; k < half; k++) {
      powerSum += cR[k] * cR[k] + cI[k] * cI[k];
    }
    const lambda = Math.max(1e-8, powerSum / Math.max(1, half - 1)) * 0.035;

    const outR = new Float32Array(fftSize);
    const outI = new Float32Array(fftSize);
    for (let k = 0; k < fftSize; k++) {
      const den = cR[k] * cR[k] + cI[k] * cI[k] + lambda;
      outR[k] = (rR[k] * cR[k] + rI[k] * cI[k]) / den;
      outI[k] = (rI[k] * cR[k] - rR[k] * cI[k]) / den;
    }
    fft(outR, outI, true);

    let sliced = outR.slice(0, roomIR.length);
    let peakVal = 0;
    let peakIdx = 0;
    for (let i = 0; i < Math.min(sliced.length, 4096); i++) {
      const m = Math.abs(sliced[i]);
      if (m > peakVal) { peakVal = m; peakIdx = i; }
    }
    if (peakIdx > 96) {
      const shift = peakIdx - 96;
      const aligned = new Float32Array(sliced.length);
      aligned.set(sliced.subarray(shift));
      sliced = aligned;
    }
    let maxMag = 0;
    for (let i = 0; i < sliced.length; i++) {
      const m = Math.abs(sliced[i]);
      if (m > maxMag) maxMag = m;
    }
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < sliced.length; i++) sliced[i] *= norm;
    }
    return sliced;
  }

  function estimateDecay(edcDb, startDb, endDb, scaleFactor, sampleRate) {
    let iStart = edcDb.findIndex((v) => v <= startDb);
    if (iStart < 0) iStart = 0;
    let iEnd = -1;
    for (let i = iStart; i < edcDb.length; i++) {
      if (edcDb[i] <= endDb) { iEnd = i; break; }
    }
    if (iEnd > iStart) {
      const dt = (iEnd - iStart) / sampleRate;
      return Math.max(0.12, Math.min(5.0, dt * scaleFactor));
    }
    return 0.45;
  }

  function computeLogSpectrum(ir, sampleRate, bins = 64) {
    const fftSize = 8192;
    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);
    const copyLen = Math.min(ir.length, fftSize);
    for (let i = 0; i < copyLen; i++) re[i] = ir[i];
    fft(re, im, false);

    const half = fftSize >> 1;
    const mags = new Float32Array(half);
    let maxMag = 1e-6;
    for (let k = 1; k < half; k++) {
      const m = Math.hypot(re[k], im[k]);
      mags[k] = m;
      if (m > maxMag) maxMag = m;
    }
    const magDb = new Float32Array(half);
    for (let k = 1; k < half; k++) {
      magDb[k] = Math.max(-80, 20 * Math.log10(Math.max(1e-5, mags[k] / maxMag)));
    }

    const result = new Array(bins).fill(-80);
    const fMin = 40;
    const fMax = Math.min(18000, sampleRate * 0.45);
    for (let b = 0; b < bins; b++) {
      const f0 = fMin * Math.pow(fMax / fMin, b / bins);
      const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / bins);
      const k0 = Math.max(1, Math.floor((f0 * fftSize) / sampleRate));
      const k1 = Math.min(half - 1, Math.max(k0, Math.floor((f1 * fftSize) / sampleRate)));
      let sum = 0;
      for (let k = k0; k <= k1; k++) sum += magDb[k];
      result[b] = sum / (k1 - k0 + 1);
    }
    return result;
  }

  function classifyTag(rt60, spectrumDb) {
    const lowCount = Math.min(16, spectrumDb.length) || 1;
    const lowAvg = spectrumDb.slice(0, lowCount).reduce((a, b) => a + b, 0) / lowCount;
    const highAvg = spectrumDb.slice(-lowCount).reduce((a, b) => a + b, 0) / lowCount;
    const bright = highAvg > lowAvg - 6;

    if (rt60 < 0.35) return bright ? 'Tight Booth' : 'Dry Studio';
    if (rt60 < 0.75) return bright ? 'Live Room' : 'Warm Lounge';
    if (rt60 < 1.35) return bright ? 'Tiled Hall' : 'Wood Chamber';
    return bright ? 'Concrete Atrium' : 'Cathedral';
  }

  function analyze(ir, sampleRate) {
    if (!ir || !ir.length) {
      return {
        rt60: 0.4, edt: 0.3, clarityC50: 8.0,
        bandRT60: [0.4, 0.4, 0.4, 0.35, 0.3, 0.25],
        etcEnvelope: new Array(120).fill(-80),
        reflections: [],
        spectrumDb: new Array(64).fill(-40),
        acousticTag: 'Empty'
      };
    }

    let peakVal = 0;
    let peakIdx = 0;
    const alignLimit = Math.min(ir.length, Math.floor(0.1 * sampleRate));
    for (let i = 0; i < alignLimit; i++) {
      const m = Math.abs(ir[i]);
      if (m > peakVal) { peakVal = m; peakIdx = i; }
    }
    const tail = ir.subarray(peakIdx);
    const n = tail.length;

    const sq = new Float32Array(n);
    for (let i = 0; i < n; i++) sq[i] = tail[i] * tail[i];

    const schroeder = new Float64Array(n);
    let running = 0;
    for (let i = n - 1; i >= 0; i--) {
      running += sq[i];
      schroeder[i] = running;
    }

    const totalE = Math.max(1e-12, schroeder[0]);
    const edcDb = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      edcDb[i] = Math.max(-80, 10 * Math.log10(Math.max(1e-8, schroeder[i] / totalE)));
    }

    const edt = estimateDecay(edcDb, 0, -10, 6.0, sampleRate);
    const rt60 = estimateDecay(edcDb, -5, -25, 3.0, sampleRate);

    const split50 = Math.min(n, Math.floor(0.05 * sampleRate));
    let earlyE = 0;
    let lateE = 0;
    for (let i = 0; i < split50; i++) earlyE += sq[i];
    for (let i = split50; i < n; i++) lateE += sq[i];
    const clarityC50 = 10 * Math.log10(Math.max(1e-6, earlyE) / Math.max(1e-6, lateE));

    const etcSamples = Math.min(n, Math.floor(0.6 * sampleRate));
    const binCount = 120;
    const step = Math.max(1, Math.floor(etcSamples / binCount));
    const etcEnvelope = new Array(binCount).fill(-80);
    const peakSq = Math.max(1e-9, peakVal * peakVal);
    for (let b = 0; b < binCount; b++) {
      const s = b * step;
      const e = Math.min(etcSamples, s + step);
      let localMax = 0;
      for (let j = s; j < e; j++) if (sq[j] > localMax) localMax = sq[j];
      etcEnvelope[b] = Math.max(-80, Math.min(0, 10 * Math.log10(Math.max(1e-8, localMax / peakSq))));
    }

    const minRefl = Math.floor(0.003 * sampleRate);
    const maxRefl = Math.min(n - 2, Math.floor(0.18 * sampleRate));
    const candidates = [];
    for (let i = minRefl + 1; i < maxRefl; i++) {
      const m = Math.abs(tail[i]);
      if (m > Math.abs(tail[i - 1]) && m >= Math.abs(tail[i + 1])) {
        const db = 20 * Math.log10(Math.max(1e-5, m / Math.max(1e-5, peakVal)));
        if (db > -36) candidates.push({ idx: i, db });
      }
    }
    candidates.sort((a, b) => b.db - a.db);
    const reflections = [];
    for (const c of candidates) {
      const tSec = c.idx / sampleRate;
      const tMs = tSec * 1000;
      if (reflections.every((p) => Math.abs(p.timeMs - tMs) > 4.5)) {
        reflections.push({
          timeMs: tMs,
          distanceMeters: tSec * 343.0,
          amplitudeDb: c.db
        });
        if (reflections.length >= 5) break;
      }
    }
    reflections.sort((a, b) => a.timeMs - b.timeMs);

    const spectrumDb = computeLogSpectrum(tail, sampleRate, 64);
    const bandCenters = [125, 250, 500, 1000, 2000, 4000];
    const bandRT60 = bandCenters.map((fc) => {
      const idx = Math.min(63, Math.max(0, Math.floor((Math.log10(fc / 40) / Math.log10(18000 / 40)) * 63)));
      const tilt = Math.max(0.55, Math.min(1.45, 1.0 + (spectrumDb[idx] + 24) * 0.015));
      return Math.max(0.12, Math.min(4.5, rt60 * tilt));
    });

    return {
      rt60,
      edt,
      clarityC50,
      bandRT60,
      etcEnvelope,
      reflections,
      spectrumDb,
      acousticTag: classifyTag(rt60, spectrumDb)
    };
  }

  function interpolateStereoIR(positions, listenerX, listenerY, decayScale, damping, stereoWidth, sampleRate) {
    if (!positions || !positions.length) {
      const dry = new Float32Array([1.0]);
      return { left: dry, right: dry };
    }
    const maxLen = Math.min(
      Math.floor(sampleRate * 1.5),
      Math.max(...positions.map((p) => p.irSamples.length), 1)
    );
    const mono = new Float32Array(maxLen);
    const weights = positions.map((p) => {
      const dx = p.x - listenerX;
      const dy = p.y - listenerY;
      const d = Math.max(0.03, Math.hypot(dx, dy));
      return 1 / (d * d);
    });
    const wSum = Math.max(1e-6, weights.reduce((a, b) => a + b, 0));

    positions.forEach((p, idx) => {
      const w = weights[idx] / wSum;
      const len = Math.min(maxLen, p.irSamples.length);
      for (let i = 0; i < len; i++) mono[i] += p.irSamples[i] * w;
    });

    const alpha = Math.max(0.05, Math.min(1.0, 1.0 - damping * 0.88));
    const decayRate = (1.0 - decayScale) * 4.5;
    const dryCutoff = Math.floor(0.003 * sampleRate);
    let lp = 0;
    for (let i = 0; i < maxLen; i++) {
      const t = i / sampleRate;
      const x = mono[i] * Math.exp(-decayRate * t);
      if (i > dryCutoff) {
        lp = lp + alpha * (x - lp);
        mono[i] = lp;
      } else {
        mono[i] = x;
        lp = x;
      }
    }

    const haasDelay = Math.floor(sampleRate * 0.00055 * stereoWidth);
    const crossfadeStart = Math.floor(0.012 * sampleRate);
    const left = mono;
    const right = new Float32Array(maxLen);
    for (let i = 0; i < maxLen; i++) {
      const src = i - haasDelay;
      const delayed = src >= 0 && src < maxLen ? mono[src] : 0;
      const blend = i > crossfadeStart ? 1.0 - stereoWidth * 0.35 : 1.0;
      const flip = i > crossfadeStart && Math.floor(i / 17) % 2 === 1 ? 1.0 - stereoWidth * 0.5 : 1.0;
      right[i] = delayed * blend * flip;
    }
    return { left, right };
  }

  function synthesizeDemoIR(rt60, brightness, predelayMs, sampleRate = 48000, seed = 101) {
    const len = Math.min(
      Math.floor(sampleRate * 1.5),
      Math.max(Math.floor(sampleRate * 0.6), Math.floor(rt60 * sampleRate * 1.1))
    );
    const ir = new Float32Array(len);
    ir[0] = 0.92;

    let state = BigInt(seed) + 0x9e3779b97f4a7c15n;
    const mask = (1n << 64n) - 1n;
    const nextUnit = () => {
      state = (state * 6364136223846793005n + 1442695040888963407n) & mask;
      const v = Number(state >> 33n) / 2147483648.0;
      return v * 2.0 - 1.0;
    };

    const pre = Math.floor(predelayMs * 0.001 * sampleRate);
    [6, 13, 21, 31, 44, 58].forEach((ms, idx) => {
      const rIdx = pre + Math.floor(ms * 0.001 * sampleRate);
      if (rIdx < len) {
        ir[rIdx] += (0.42 / (idx + 1)) * (idx % 2 === 0 ? 1.0 : -0.85);
      }
    });

    const tau = rt60 / 6.907755;
    let lp = 0;
    const coeff = Math.max(0.08, Math.min(0.95, brightness));
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sampleRate;
      const env = Math.exp(-t / tau) * 0.24;
      lp = lp + coeff * (nextUnit() - lp);
      ir[i] += lp * env;
    }

    let maxMag = 0;
    for (let i = 0; i < len; i++) {
      const m = Math.abs(ir[i]);
      if (m > maxMag) maxMag = m;
    }
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < len; i++) ir[i] *= norm;
    }
    return ir;
  }

  function synthesizeAudition(preset, sampleRate = 48000) {
    if (preset === 'Chord') {
      const count = Math.floor(sampleRate * 0.55);
      const out = new Float32Array(count);
      [220.0, 277.18, 329.63, 440.0, 554.37].forEach((f, idx) => {
        const offset = idx * Math.floor(0.022 * sampleRate);
        for (let i = offset; i < count; i++) {
          const t = (i - offset) / sampleRate;
          const env = Math.exp(-t * 6.2) * Math.min(1.0, t / 0.004);
          const s = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 10);
          out[i] += s * env * 0.22;
        }
      });
      return out;
    }
    if (preset === 'Snare') {
      const count = Math.floor(sampleRate * 0.16);
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const t = i / sampleRate;
        const noise = Math.random() * 2 - 1;
        const body = Math.sin(2 * Math.PI * 185 * t * Math.exp(-t * 14)) * Math.exp(-t * 28);
        const snap = noise * Math.exp(-t * 36);
        out[i] = (body * 0.55 + snap * 0.55) * 0.75;
      }
      return out;
    }
    const count = Math.floor(sampleRate * 0.65);
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * (i / count));
      const f0 = 261.63 * (1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * t));
      const s = 0.6 * Math.sin(2 * Math.PI * f0 * t)
        + 0.3 * Math.sin(2 * Math.PI * f0 * 2 * t)
        + 0.18 * Math.sin(2 * Math.PI * f0 * 3 * t);
      out[i] = s * env * 0.42;
    }
    return out;
  }

  function encodeWAV(left, right, sampleRate = 48000) {
    const frames = Math.min(left.length, right.length);
    const dataSize = frames * 4;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (offset, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, Math.floor(sampleRate), true);
    view.setUint32(28, Math.floor(sampleRate) * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    let ptr = 44;
    for (let i = 0; i < frames; i++) {
      const l = Math.max(-1, Math.min(1, left[i])) * 32767;
      const r = Math.max(-1, Math.min(1, right[i])) * 32767;
      view.setInt16(ptr, l, true);
      view.setInt16(ptr + 2, r, true);
      ptr += 4;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function extractLiveVisuals(samples) {
    if (!samples || !samples.length) {
      return { rms: 0, wave: new Array(64).fill(0), bars: new Array(48).fill(0.05) };
    }
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
    const rms = Math.min(1, Math.sqrt(sumSq / samples.length) * 5.0);

    const wave = new Array(64);
    const step = Math.max(1, Math.floor(samples.length / 64));
    for (let i = 0; i < 64; i++) {
      const idx = Math.min(samples.length - 1, i * step);
      wave[i] = Math.max(-1, Math.min(1, samples[idx] * 2.5));
    }

    const fftSize = 512;
    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);
    for (let i = 0; i < Math.min(samples.length, fftSize); i++) re[i] = samples[i];
    fft(re, im, false);
    const bars = new Array(48);
    for (let b = 0; b < 48; b++) {
      const k = 1 + Math.floor((b * 240) / 48);
      const mag = Math.hypot(re[k], im[k]);
      bars[b] = Math.min(1, Math.max(0.05, Math.log10(1 + mag * 4) * 0.45));
    }
    return { rms, wave, bars };
  }

  return {
    generateLogSweep,
    deconvolve,
    applyCalibration,
    analyze,
    classifyTag,
    interpolateStereoIR,
    synthesizeDemoIR,
    synthesizeAudition,
    encodeWAV,
    extractLiveVisuals
  };
})();
