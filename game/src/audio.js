// Emberwater — every sound is synthesized with WebAudio: no audio files,
// no network. The context is created on the first user gesture.

let ctx = null;
let muted = false;

function setMuted(m) { muted = m; }
function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.1, freq = 1200, q = 0.7, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

const sfx = {
  cast()   { noise(0.35, { gain: 0.05, freq: 2600, slide: -1800 }); },
  splash() { noise(0.28, { gain: 0.14, freq: 900, slide: -500 }); tone(220, 0.18, { gain: 0.05, slide: -120 }); },
  nibble() { tone(880, 0.07, { type: 'triangle', gain: 0.05 }); },
  bite()   { tone(1240, 0.1, { type: 'square', gain: 0.05 }); tone(1560, 0.14, { type: 'square', gain: 0.05, delay: 0.09 }); },
  hook()   { noise(0.15, { gain: 0.12, freq: 1600, slide: -900 }); tone(520, 0.12, { type: 'triangle', gain: 0.08, slide: 240 }); },
  reel()   { tone(1900 + Math.random() * 500, 0.03, { type: 'square', gain: 0.018 }); },
  strain() { tone(140, 0.16, { type: 'sawtooth', gain: 0.03, slide: 60 }); },
  snap()   { noise(0.12, { gain: 0.16, freq: 3200, slide: -2400 }); tone(900, 0.25, { gain: 0.07, slide: -700 }); },
  escape() { noise(0.4, { gain: 0.08, freq: 700, slide: -400 }); },
  coin()   { tone(1568, 0.09, { type: 'triangle', gain: 0.07 }); tone(2093, 0.16, { type: 'triangle', gain: 0.07, delay: 0.07 }); },
  buy()    { tone(988, 0.1, { type: 'triangle', gain: 0.08 }); tone(1319, 0.12, { type: 'triangle', gain: 0.08, delay: 0.08 }); tone(1760, 0.2, { type: 'triangle', gain: 0.08, delay: 0.16 }); },
  denied() { tone(196, 0.18, { type: 'square', gain: 0.05 }); tone(165, 0.24, { type: 'square', gain: 0.05, delay: 0.12 }); },
  catchJingle(rarity = 1) {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.09, delay: i * 0.09 }));
    if (rarity >= 4) [1319, 1568, 2093].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.08, delay: 0.38 + i * 0.1 }));
  },
  dayEnd() { [392, 330, 262].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.08, delay: i * 0.22 })); },
};
