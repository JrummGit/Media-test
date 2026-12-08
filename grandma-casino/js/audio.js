// Little synthesized sounds, so there are no sound files to download.
import { state } from './state.js';

let ctx = null;
let master = null;
let musicBus = null;
const readyFns = [];
/** Run fn(ctx, musicBus) once audio is ready (after her first tap). */
export function onAudioReady(fn) {
  if (ctx) fn(ctx, musicBus);
  else readyFns.push(fn);
}

// A tiny silent WAV. Playing it through an <audio> element on the first tap moves an
// iPhone's audio into "playback" mode, so sounds work even with the Ring/Silent switch on silent.
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let primed = false;

export function unlockAudio() {
  try {
    // Safari 17+: ask for real "playback" audio, which ignores the silent switch.
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
  } catch (e) {
    /* ignore */
  }
  if (!primed && !navigator.audioSession) {
    primed = true;
    try {
      const a = new Audio(SILENT);
      a.setAttribute('playsinline', '');
      a.play().catch(() => (primed = false));
    } catch (e) {
      primed = false;
    }
  }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // everything runs through a gentle compressor so it can be loud without crackling
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 1.0;
    master.connect(comp);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(comp);
    for (const fn of readyFns) fn(ctx, musicBus);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, unlockAudio, { passive: true, capture: true }));
// iPhones pause audio when the app goes to the background; wake it up on return.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
});

function tone(freq, start, dur, { type = 'sine', vol = 0.3, slide = 0, attack = 0.005 } = {}) {
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(start, dur, vol = 0.2, freq = 2000) {
  const t = ctx.currentTime + start;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

const N = (n) => 440 * Math.pow(2, (n - 69) / 12);

const SOUNDS = {
  tap() { tone(900, 0, 0.06, { type: 'triangle', vol: 0.15 }); },
  spin() { noise(0, 0.35, 0.15, 1200); tone(300, 0, 0.3, { type: 'sawtooth', vol: 0.05, slide: 400 }); },
  reelStop() { tone(180, 0, 0.09, { type: 'square', vol: 0.12 }); noise(0, 0.05, 0.15, 3000); },
  tease() { [0, 0.12, 0.24, 0.36].forEach((t, i) => tone(N(72 + i * 2), t, 0.12, { type: 'square', vol: 0.06 })); },
  smallWin() { [72, 76, 79].forEach((n, i) => tone(N(n), i * 0.08, 0.18, { type: 'triangle', vol: 0.2 })); },
  win() { [72, 76, 79, 84, 79, 84].forEach((n, i) => tone(N(n), i * 0.09, 0.22, { type: 'triangle', vol: 0.22 })); },
  bigWin() {
    const seq = [60, 64, 67, 72, 76, 79, 84, 88, 91, 96];
    seq.forEach((n, i) => { tone(N(n), i * 0.07, 0.3, { type: 'square', vol: 0.08 }); tone(N(n - 12), i * 0.07, 0.3, { type: 'triangle', vol: 0.15 }); });
    [0, 0.25, 0.5].forEach((t) => [72, 76, 79, 84].forEach((n) => tone(N(n), 0.8 + t, 0.4, { type: 'triangle', vol: 0.1 })));
  },
  coin() { tone(N(88), 0, 0.08, { type: 'square', vol: 0.06 }); tone(N(95), 0.06, 0.2, { type: 'square', vol: 0.06 }); },
  coins() { for (let i = 0; i < 8; i++) { tone(N(88 + (i % 3) * 2), i * 0.06, 0.1, { type: 'square', vol: 0.05 }); } },
  feature() {
    [67, 72, 76, 79, 84].forEach((n, i) => tone(N(n), i * 0.11, 0.35, { type: 'sawtooth', vol: 0.07 }));
    tone(N(48), 0, 0.9, { type: 'triangle', vol: 0.2 });
  },
  levelUp() {
    [72, 74, 76, 77, 79, 81, 83, 84].forEach((n, i) => tone(N(n), i * 0.06, 0.25, { type: 'triangle', vol: 0.18 }));
    [84, 88, 91].forEach((n) => tone(N(n), 0.55, 0.8, { type: 'triangle', vol: 0.12 }));
  },
  tick() { tone(1400, 0, 0.03, { type: 'square', vol: 0.06 }); },
  card() { noise(0, 0.07, 0.25, 2500); },
  flip() { noise(0, 0.05, 0.2, 4000); tone(600, 0, 0.04, { type: 'triangle', vol: 0.05 }); },
  bad() { tone(200, 0, 0.15, { type: 'triangle', vol: 0.15, slide: -60 }); },
  lock() { tone(N(79), 0, 0.12, { type: 'square', vol: 0.08 }); tone(N(91), 0.05, 0.25, { type: 'triangle', vol: 0.15 }); },
  mail() { [79, 84, 88].forEach((n, i) => tone(N(n), i * 0.15, 0.4, { type: 'sine', vol: 0.25 })); },
  woof() {
    // a friendly little two-part bark
    [0, 0.22].forEach((t, i) => {
      tone(i ? 520 : 460, t, 0.13, { type: 'sawtooth', vol: 0.12, slide: -220, attack: 0.01 });
      tone(i ? 260 : 230, t, 0.13, { type: 'triangle', vol: 0.2, slide: -90, attack: 0.01 });
      noise(t, 0.08, 0.12, 900);
    });
  },
  yip() {
    // a tiny high yip
    [0, 0.16].forEach((t) => {
      tone(980, t, 0.08, { type: 'square', vol: 0.06, slide: 500, attack: 0.005 });
      tone(760, t, 0.09, { type: 'triangle', vol: 0.16, slide: 380, attack: 0.005 });
    });
  },
  ruff() {
    // a low, scruffy ruff-ruff
    [0, 0.26].forEach((t) => {
      tone(300, t, 0.16, { type: 'sawtooth', vol: 0.13, slide: -120, attack: 0.012 });
      tone(150, t, 0.16, { type: 'triangle', vol: 0.22, slide: -50, attack: 0.012 });
      noise(t, 0.1, 0.14, 600);
    });
  },
  spritz() {
    noise(0, 0.12, 0.12, 7000);
    noise(0.14, 0.3, 0.1, 6000);
  },
  brush() { noise(0, 0.16, 0.16, 1500); tone(N(84), 0.02, 0.1, { type: 'sine', vol: 0.07, slide: 300 }); },
  pop() { tone(500, 0, 0.12, { type: 'sine', vol: 0.25, slide: 500 }); },
};

// Big moments briefly turn the music down so the fanfare shines.
const DUCK = { bigWin: 4, feature: 2.5, levelUp: 2.5, win: 1.2 };
const duckFns = [];
export const onDuck = (fn) => duckFns.push(fn);

export function play(name) {
  if (!state.settings.sound || !ctx) return;
  if (ctx.state !== 'running') {
    // still waking up (first tap, or back from the background): play as soon as it's ready
    ctx.resume().then(() => play(name)).catch(() => {});
    return;
  }
  if (DUCK[name]) duckFns.forEach((fn) => fn(DUCK[name]));
  try {
    SOUNDS[name]?.();
  } catch (e) {
    /* ignore */
  }
}
