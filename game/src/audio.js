// audio.js — tiny WebAudio sound effects, synthesized in code (no audio
// files). Every sound is a short oscillator or noise burst shaped by an
// envelope; a mute toggle silences the whole set.

let ctx = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const t = ac.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch (err) {
    // Sound is decoration; never let it break the game.
  }
}

function noiseBurst(dur, gain, cutoff) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 900;
    const amp = ac.createGain();
    amp.gain.value = gain || 0.12;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    src.start();
  } catch (err) {
    // ignore
  }
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.05); },
  playCard() { tone(440, 0.09, 'triangle', 0.07, 720); },
  hit() { noiseBurst(0.12, 0.14, 1100); tone(160, 0.1, 'square', 0.05, 70); },
  block() { tone(240, 0.1, 'sine', 0.09, 180); },
  hurt() { tone(200, 0.16, 'sawtooth', 0.07, 90); },
  ember() { noiseBurst(0.18, 0.06, 2400); },
  coin() { tone(980, 0.07, 'square', 0.04); setTimeout(() => tone(1320, 0.1, 'square', 0.04), 60); },
  heal() { tone(520, 0.14, 'sine', 0.06, 780); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.07), i * 90)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.07), i * 120)); },
  turn() { tone(380, 0.07, 'triangle', 0.05, 300); },
};
