// sound.js — tiny synthesized effects with WebAudio. No audio files,
// nothing loads from the network. M toggles mute.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.08, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw: () => noiseBurst(0.08, 0.05),
  play: () => { tone(320, 0.12, 'triangle', 0.1, 520); noiseBurst(0.06, 0.04); },
  summon: () => { tone(196, 0.25, 'triangle', 0.12, 392); tone(587, 0.2, 'sine', 0.06, null, 0.08); },
  attack: () => { noiseBurst(0.12, 0.1); tone(160, 0.15, 'sawtooth', 0.05, 70); },
  hit: () => tone(110, 0.18, 'square', 0.07, 55),
  heal: () => { tone(523, 0.2, 'sine', 0.07); tone(784, 0.3, 'sine', 0.07, null, 0.1); },
  freeze: () => tone(1400, 0.3, 'sine', 0.06, 700),
  death: () => tone(300, 0.35, 'triangle', 0.09, 60),
  turn: () => tone(440, 0.1, 'sine', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.09, null, i * 0.16)),
  click: () => tone(660, 0.05, 'sine', 0.05),
};
