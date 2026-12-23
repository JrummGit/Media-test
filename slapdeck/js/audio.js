// All sound is made on the spot with Web Audio. Phones only allow it after a tap.
import { save } from './store.js';
let ac, out, noise;
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext ?? window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = save.mute ? 0 : 0.5; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const setMute = (m) => { save.mute = m; if (out) out.gain.value = m ? 0 : 0.5; };
function tone(f, t, { type = 'square', v = 0.15, to = f, at = 0 } = {}) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t); }
function hiss(t, f, v = 0.2, { q = 1, at = 0, type = 'bandpass', rise = 0 } = {}) { if (!ac) return; const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + at; n.buffer = noise; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(rise ? 0.001 : v, s); if (rise) g.gain.exponentialRampToValueAtTime(v, s + rise); g.gain.exponentialRampToValueAtTime(0.001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random()); n.stop(s + t); }
const organ = (notes, step = 0.12) => notes.forEach((n, i) => n && [1, 2, 3].forEach((h) => tone(n * h, step * 1.5, { type: 'sine', v: 0.09 / h, at: i * step })));
const cheer = (t = 1.6, v = 0.22) => { hiss(t, 900, v, { q: 0.5, rise: 0.15 }); hiss(t, 2200, v * 0.4, { q: 0.7, rise: 0.25 }); };
export const sfx = {
  tap: () => tone(520, 0.05, { v: 0.06 }), play: () => { tone(440, 0.07, { v: 0.09 }); tone(660, 0.09, { v: 0.09, at: 0.05 }); }, undo: () => tone(400, 0.08, { v: 0.07, to: 260 }), no: () => tone(150, 0.14, { v: 0.1 }), coin: () => { tone(988, 0.07, { v: 0.09 }); tone(1319, 0.18, { v: 0.09, at: 0.07 }); },
  shot: () => { hiss(0.08, 1800, 0.35); tone(190, 0.08, { type: 'triangle', v: 0.3, to: 80 }); }, cannon: () => { hiss(0.3, 700, 0.5); tone(140, 0.35, { type: 'sawtooth', v: 0.25, to: 40 }); }, pass: () => hiss(0.05, 2600, 0.12),
  hit: () => { hiss(0.12, 400, 0.4); tone(110, 0.12, { type: 'triangle', v: 0.3, to: 50 }); }, bighit: () => { hiss(0.25, 260, 0.7); tone(90, 0.28, { type: 'triangle', v: 0.5, to: 35 }); hiss(0.7, 1000, 0.1, { q: 0.5, rise: 0.1 }); },
  post: () => { tone(1570, 0.5, { type: 'sine', v: 0.2 }); tone(2350, 0.35, { type: 'sine', v: 0.1 }); }, save: () => { hiss(0.1, 600, 0.35); hiss(0.8, 1100, 0.08, { q: 0.5, rise: 0.2 }); }, board: () => hiss(0.06, 300, 0.25), steal: () => hiss(0.06, 3200, 0.16), deke: () => tone(300, 0.12, { type: 'sine', v: 0.08, to: 620 }),
  card: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, { v: 0.08, at: i * 0.05 })); }, ice: () => { tone(1800, 0.3, { type: 'sine', v: 0.1, to: 3200 }); hiss(0.3, 5000, 0.12); },
  goal: () => { for (const f of [185, 233, 277]) tone(f, 1.5, { type: 'sawtooth', v: 0.1 }); cheer(2.6, 0.3); }, whistle: () => { for (let i = 0; i < 6; i++) tone(2300 + (i % 2) * 180, 0.06, { type: 'sine', v: 0.1, at: i * 0.05 }); }, horn: () => { for (const f of [147, 185, 220]) tone(f, 0.9, { type: 'sawtooth', v: 0.1 }); },
  charge: () => organ([392, 523, 659, 784, 0, 659, 784, 784]), jab: () => { hiss(0.07, 900, 0.4); tone(220, 0.06, { type: 'triangle', v: 0.25, to: 90 }); }, hay: () => { sfx.bighit(); }, block: () => hiss(0.06, 500, 0.25), ko: () => { cheer(); organ([523, 659, 784, 1047], 0.09); }, win: () => { cheer(3, 0.3); organ([523, 523, 523, 659, 784, 659, 784, 1047], 0.13); }, lose: () => organ([392, 370, 349, 330, 0, 262], 0.2),
};
export function matchSound(e, S, mine) {
  const m = { shot: 'shot', cannon: 'cannon', pass: 'pass', hit: 'hit', bighit: 'bighit', post: 'post', save: 'save', board: 'board', steal: 'steal', deke: 'deke', card: 'card', ice: 'ice', goal: 'goal', whistle: 'whistle', horn: 'horn', box: 'whistle', fight: 'whistle', jab: 'jab', hay: 'hay', block: 'block', ko: 'ko', blink: 'ice', ot: 'horn', reveal: 'charge' }[e.k];
  if (e.k === 'over') (mine === null || e.d === mine ? sfx.win : sfx.lose)(); else if (m) sfx[m]();
}
