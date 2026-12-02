// BLOOM VALE — sound effects. WebAudio oscillator blips only, no audio files.
// Safe to import in Node: when there is no AudioContext the player is a no-op.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

/** Play one short oscillator blip. `freq` in Hz, `dur` in seconds, `type` a wave shape. */
export function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch (err) {
    // Sound is decoration: never let it break the game.
  }
}

export function playPlant() { blip(320, 0.12, 'triangle', 0.12, 520); }
export function playWater() { blip(900, 0.18, 'sine', 0.08, 420); }
export function playCoin() {
  blip(880, 0.1, 'square', 0.07);
  setTimeout(function () { blip(1320, 0.16, 'square', 0.07); }, 70);
}
export function playPest() { blip(180, 0.15, 'sawtooth', 0.09, 90); }
export function playSplash() {
  blip(700, 0.1, 'sine', 0.07, 300);
  setTimeout(function () { blip(950, 0.09, 'sine', 0.05, 380); }, 60);
  setTimeout(function () { blip(620, 0.12, 'sine', 0.05, 260); }, 120);
}
export function playHarvest() {
  blip(520, 0.08, 'triangle', 0.1, 780);
  setTimeout(function () { blip(880, 0.1, 'square', 0.06); }, 60);
  setTimeout(function () { blip(1320, 0.18, 'square', 0.06); }, 130);
}
export function playShoo() { blip(500, 0.08, 'triangle', 0.09, 900); }
export function playFanfare() {
  const notes = [523, 659, 784, 1047];
  notes.forEach(function (freq, i) {
    setTimeout(function () { blip(freq, 0.25, 'triangle', 0.1); }, i * 140);
  });
}
export function playDay() {
  blip(523, 0.12, 'triangle', 0.1);
  setTimeout(function () { blip(659, 0.12, 'triangle', 0.1); }, 110);
  setTimeout(function () { blip(784, 0.22, 'triangle', 0.1); }, 220);
}
export function playWilt() { blip(220, 0.3, 'sawtooth', 0.06, 110); }
export function playClick() { blip(600, 0.05, 'sine', 0.06); }

export function setMuted(value) { muted = !!value; }
export function isMuted() { return muted; }
