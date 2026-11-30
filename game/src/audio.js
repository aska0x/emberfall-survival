// audio.js — semua suara dibuat dari WebAudio (oscillator + noise), tanpa file audio.
// Satu tugas: bunyi-bunyian game. AudioContext baru dibuat saat pemain pertama kali berinteraksi.

export function createAudio() {
  return { ctx: null, master: null, crackleTimer: 0 };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.25;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

/** Dipanggil dari gesture pertama (klik / tombol) supaya browser mengizinkan suara. */
export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function blip(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, vol, filterFreq) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export function playChop(audio) { noiseBurst(audio, 0.09, 0.5, 900); blip(audio, 180, 0.08, 'triangle', 0.35, 90); }
export function playPickup(audio) { blip(audio, 660, 0.09, 'sine', 0.4, 990); }
export function playHit(audio) { noiseBurst(audio, 0.12, 0.6, 500); blip(audio, 120, 0.12, 'sawtooth', 0.3, 60); }
export function playEat(audio) { blip(audio, 320, 0.1, 'sine', 0.4, 520); blip(audio, 420, 0.1, 'sine', 0.3, 640); }
export function playBuild(audio) { noiseBurst(audio, 0.15, 0.5, 1400); blip(audio, 240, 0.15, 'triangle', 0.35, 180); }
export function playHurt(audio) { blip(audio, 220, 0.25, 'sawtooth', 0.45, 110); }
export function playGrowl(audio) { blip(audio, 70, 0.7, 'sawtooth', 0.35, 45); }
export function playWolfDie(audio) { blip(audio, 300, 0.4, 'sawtooth', 0.35, 50); }

/** Desis api unggun yang menyala: dipanggil tiap frame, bunyi pelan acak. */
export function updateFireSound(audio, firesNearby, dt) {
  if (!audio.ctx || firesNearby === 0) return;
  audio.crackleTimer -= dt;
  if (audio.crackleTimer <= 0) {
    audio.crackleTimer = 0.12 + Math.random() * 0.3;
    noiseBurst(audio, 0.05, 0.12, 2400);
  }
}
