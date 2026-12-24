// Tiny synthesized sound: chimes, splashes, sword swishes and a soft pad.
// No audio files — every note is made with WebAudio oscillators.

let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  shard() { tone(880, 0.35, 'sine', 0.14); tone(1318, 0.5, 'sine', 0.1, null, 0.07); tone(1760, 0.6, 'triangle', 0.07, null, 0.14); },
  coin() { tone(988, 0.12, 'square', 0.05); tone(1319, 0.22, 'square', 0.05, null, 0.06); },
  swing() { tone(620, 0.14, 'sawtooth', 0.035, 180); },
  hit() { tone(160, 0.16, 'square', 0.09, 70); },
  hurt() { tone(300, 0.22, 'sawtooth', 0.08, 140); },
  talk() { tone(523, 0.1, 'triangle', 0.07); tone(659, 0.12, 'triangle', 0.07, null, 0.07); },
  quest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.11)); },
  beacon() { [392, 587, 784, 1175].forEach((f, i) => tone(f, 0.9, 'sine', 0.12, null, i * 0.16)); },
  discover() { tone(740, 0.3, 'sine', 0.1); tone(1108, 0.45, 'sine', 0.09, null, 0.1); },
  mount() { tone(440, 0.18, 'triangle', 0.09, 660); },
  splash() { tone(240, 0.25, 'sine', 0.06, 90); },
  fanfare() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, null, i * 0.14)); },
};
