// audio.js — tiny WebAudio synth: sword hits, arrows, fire, heals, UI clicks.
// No audio files, so the game stays fully offline.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 2400) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.06); },
  select() { tone(520, 0.08, 'triangle', 0.07); tone(780, 0.09, 'triangle', 0.06, null, 0.05); },
  step() { noise(0.05, 0.025, 0, 700); },
  sword() { noise(0.16, 0.13, 0, 5200); tone(190, 0.14, 'square', 0.05, 70); },
  arrow() { noise(0.2, 0.07, 0, 6000); tone(1150, 0.18, 'sine', 0.04, 420); },
  fire() { noise(0.45, 0.16, 0, 1100); tone(120, 0.4, 'sawtooth', 0.06, 45); },
  heal() { tone(523, 0.22, 'sine', 0.09); tone(659, 0.24, 'sine', 0.09, null, 0.1); tone(784, 0.34, 'sine', 0.09, null, 0.2); },
  shield() { tone(330, 0.2, 'triangle', 0.1); tone(495, 0.26, 'triangle', 0.09, null, 0.08); },
  miss() { noise(0.18, 0.06, 0, 3800); tone(900, 0.16, 'sine', 0.035, 1400); },
  hurt() { tone(160, 0.18, 'square', 0.07, 80); },
  death() { tone(220, 0.5, 'triangle', 0.11, 55); noise(0.4, 0.08, 0.05, 600); },
  poison() { tone(740, 0.3, 'sine', 0.06, 310); },
  banner() { tone(392, 0.24, 'triangle', 0.1); tone(523, 0.3, 'triangle', 0.1, null, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.11, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.2)); },
};
