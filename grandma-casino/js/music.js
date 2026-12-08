// Background casino music: a little band made of synthesizers, playing a rotating
// playlist of original tunes. No music files to download, all generated live.
import { state, save } from './state.js';
import { onAudioReady, onDuck } from './audio.js';

const MUSIC_VOL = 0.34;
const SONG_SECONDS = 110; // switch to the next tune after about this long

// Chord shapes (semitones above the root)
const Q = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], 6: [0, 4, 7, 9], maj: [0, 4, 7, 12], m: [0, 3, 7, 12], m6: [0, 3, 7, 9] };
const NOTE = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const ch = (s) => s.split(' ').map((c) => {
  const [, r, q] = c.match(/^([A-G]b?)(.*)$/);
  return { root: NOTE[r], q: Q[q || 'maj'] };
});

// Melody strings: one bar = 16 sixteenth-notes. A digit is a chord tone (0 root, 1 third, 2 fifth,
// 3 seventh/sixth, 4+ the same an octave up), '-' holds the note, '.' is a rest.
export const SONGS = [
  {
    name: 'Velvet Lounge', bpm: 104, swing: 0.6, lead: 'vibes', bass: 'walk', comp: 'piano',
    chords: ch('Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7'),
    drums: { kick: 'x.......x.......', rim: '....x.......x...', ride: 'x...x.x.x...x.x.' },
    compPat: '..x.....x.x.....',
    mel: ['2-.-1-0-..3-2-..', '4---3-2-1-......', '0-1-2-4-..3-2-1-', '2-------........'],
  },
  {
    name: 'Disco Diamonds', bpm: 118, swing: 0, lead: 'synth', bass: 'octave', comp: 'strings',
    chords: ch('Am7 Dm7 G7 Cmaj7 Fmaj7 Dm7 E7 Am7'),
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..x...x...x...x.' },
    compPat: '..x...x...x...x.',
    mel: ['4.4.3.2...2.3.4.', '5-4-3-2-1-......', '2.2.4.2.3.2.1...', '0-------..1.2.3.'],
  },
  {
    name: 'High Roller Brass', bpm: 138, swing: 0.55, lead: 'brass', bass: 'walk', comp: 'piano',
    chords: ch('F6 D7 Gm7 C7 F6 F7 Bb6 C7'),
    drums: { kick: 'x.....x.x.......', snare: '....x.......x..x', ride: 'x...x.x.x...x.x.' },
    compPat: 'x......x..x.....',
    mel: ['4--2..4-..5-4-..', '3-2-..1-0-......', '4--2..4-..5-6-..', '5---4---........'],
  },
  {
    name: 'Bossa Royale', bpm: 96, swing: 0, lead: 'marimba', bass: 'bossa', comp: 'guitar',
    chords: ch('Dm7 G7 Cmaj7 A7 Dm7 G7 Em7 A7'),
    drums: { kick: 'x..x....x..x....', rim: 'x..x..x...x..x..', shaker: 'xxxxxxxxxxxxxxxx' },
    compPat: 'x..x..x...x..x..',
    mel: ['2--1--0-..3--2..', '1---0---........', '4--3--2-..1--2..', '3-------........'],
  },
  {
    name: 'Jackpot Shuffle', bpm: 122, swing: 0.65, lead: 'organ', bass: 'boogie', comp: 'piano',
    chords: ch('C7 C7 F7 C7 G7 F7 C7 G7'),
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    compPat: '..x...x...x...x.',
    mel: ['4-.-4-3-2-..0-..', '2-.-3-.-4-......', '4-.-4-5-4-..2-..', '0-------..2-3-..'],
  },
  {
    name: 'Starlight Ballroom', bpm: 88, swing: 0.5, lead: 'vibes', bass: 'walk', comp: 'strings',
    chords: ch('Ebmaj7 Cm7 Fm7 Bb7 Gm7 C7 Fm7 Bb7'),
    drums: { kick: 'x.......x.......', rim: '....x.......x...', ride: 'x...x.x.x...x.x.' },
    compPat: 'x.......x.......',
    mel: ['4---2-3-4---....', '5---4---2-......', '3---2-1-0---....', '2-------........'],
  },
];

let ctx = null;
let bus = null; // music volume (fades, ducking, on/off)
let songOut = null; // this song's output (crossfades)
let noiseBuf = null;
let verb = null; // a touch of ballroom echo
let song = Math.floor(Math.random() * SONGS.length);
let step = 0; // sixteenth-note counter within the song
let nextTime = 0;
let songStart = 0;
let fadingAt = 0;
let timer = null;
const listeners = [];
export const onSongChange = (fn) => listeners.push(fn);
export const currentSong = () => SONGS[song].name;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function osc(type, freq, t, dur, peak, { attack = 0.005, dest = songOut, filter = 0, detune = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.value = detune;
  env(g, t, peak, attack, dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    o.connect(f);
    node = f;
  }
  node.connect(g).connect(dest);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
  return o;
}
function noise(t, dur, peak, type, freq) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ctx.createGain();
  env(g, t, peak, 0.002, dur);
  src.connect(f).connect(g).connect(songOut);
  src.start(t, Math.random() * 0.5, dur + 0.05);
}

// ---------- the band ----------
const DRUM = {
  kick(t) {
    const o = osc('sine', 150, t, 0.28, 0.9);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  },
  snare(t) { noise(t, 0.16, 0.32, 'bandpass', 1900); osc('triangle', 190, t, 0.08, 0.2); },
  rim(t) { noise(t, 0.035, 0.32, 'bandpass', 3400); },
  hat(t) { noise(t, 0.04, 0.12, 'highpass', 8000); },
  ohat(t) { noise(t, 0.2, 0.12, 'highpass', 7000); },
  ride(t) { noise(t, 0.28, 0.07, 'highpass', 6000); osc('sine', 5200, t, 0.25, 0.012); },
  shaker(t, i) { noise(t, 0.05, i % 4 === 0 ? 0.09 : 0.05, 'highpass', 6000); },
};

function bassNote(t, midi, dur) {
  osc('triangle', mtof(midi), t, dur, 0.55, { filter: 900 });
  osc('sine', mtof(midi), t, dur, 0.35);
}

function lead(kind, t, midi, dur) {
  const f = mtof(midi);
  switch (kind) {
    case 'vibes':
      osc('sine', f, t, Math.max(0.6, dur), 0.26);
      osc('sine', f * 4, t, 0.25, 0.03);
      break;
    case 'marimba':
      osc('sine', f, t, 0.35, 0.3);
      osc('sine', f * 3.9, t, 0.08, 0.05);
      break;
    case 'brass': {
      const o = osc('sawtooth', f, t, dur, 0.13, { attack: 0.03, filter: 1800 });
      osc('sawtooth', f, t, dur, 0.08, { attack: 0.03, filter: 1500, detune: 8 });
      void o;
      break;
    }
    case 'organ':
      osc('square', f, t, dur, 0.06, { attack: 0.01, filter: 2400 });
      osc('sine', f, t, dur, 0.18, { attack: 0.01 });
      osc('sine', f * 2, t, dur, 0.07, { attack: 0.01 });
      break;
    default: { // synth
      const o = osc('square', f, t, dur, 0.09, { attack: 0.01, filter: 2600 });
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.value = 6;
      lfo.connect(lg).connect(o.detune);
      lfo.start(t);
      lfo.stop(t + dur + 0.1);
      osc('triangle', f, t, dur, 0.12, { attack: 0.01 });
    }
  }
}

function compChord(kind, t, notes, dur) {
  for (const m of notes) {
    const f = mtof(m);
    if (kind === 'strings') {
      osc('sawtooth', f, t, Math.max(dur, 0.4), 0.035, { attack: 0.08, filter: 1300 });
      osc('sawtooth', f, t, Math.max(dur, 0.4), 0.025, { attack: 0.08, filter: 1100, detune: 10 });
    } else if (kind === 'guitar') {
      osc('triangle', f, t, 0.22, 0.07);
    } else { // piano
      osc('triangle', f, t, 0.45, 0.075);
      osc('sine', f * 2, t, 0.15, 0.015);
    }
  }
}

// A soft, warm chord that hangs under the whole bar so the music never feels empty.
function pad(t, notes, len) {
  for (const m of notes) {
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      f.type = 'lowpass';
      f.frequency.value = 900;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.35);
      g.gain.setValueAtTime(0.018, t + len - 0.25);
      g.gain.linearRampToValueAtTime(0, t + len + 0.1);
      o.connect(f).connect(g).connect(songOut);
      o.start(t);
      o.stop(t + len + 0.2);
    }
  }
}

// ---------- the sequencer ----------
function scheduleStep(s, t, dur16) {
  const S = SONGS[song];
  const bar = Math.floor(s / 16);
  const i = s % 16;
  const chord = S.chords[bar % S.chords.length];
  const next = S.chords[(bar + 1) % S.chords.length];
  const pass = Math.floor(bar / S.chords.length);

  for (const [name, pat] of Object.entries(S.drums)) if (pat[i] === 'x') DRUM[name](t, i);

  // bass
  const low = 36 + chord.root;
  const bassRoot = low > 45 ? low - 12 : low;
  if (S.bass === 'walk' && i % 4 === 0) {
    const beat = i / 4;
    const nextRoot = 36 + next.root > 45 ? 24 + next.root : 36 + next.root;
    const n = [bassRoot, bassRoot + chord.q[1], bassRoot + chord.q[2], nextRoot + (beat % 2 ? 1 : -1)][beat];
    bassNote(t, n, dur16 * 3.6);
  } else if (S.bass === 'octave' && i % 2 === 0) {
    bassNote(t, bassRoot + (i % 4 === 2 ? 12 : 0), dur16 * 1.6);
  } else if (S.bass === 'bossa' && [0, 6, 8, 14].includes(i)) {
    bassNote(t, bassRoot + (i === 6 || i === 14 ? 7 : 0), dur16 * (i === 0 || i === 8 ? 5 : 2));
  } else if (S.bass === 'boogie' && i % 2 === 0) {
    bassNote(t, bassRoot + [0, 4, 7, 9, 10, 9, 7, 4][i / 2], dur16 * 1.7);
  }

  // chords
  const base = 55 + ((chord.root + 5) % 12) - 5; // voice around G3-C4
  const notes = chord.q.slice(1).map((q) => base + q);
  if (i === 0) pad(t, notes, dur16 * 16);
  if (S.compPat[i] === 'x') {
    compChord(S.comp, t, notes, S.comp === 'strings' ? dur16 * 7 : dur16 * 2);
  }

  // melody: plays two passes, rests one, so the tune breathes
  if (pass % 3 !== 2) {
    const pat = S.mel[bar % S.mel.length];
    const c = pat[i];
    if (c >= '0' && c <= '9') {
      let len = 1;
      while (pat[i + len] === '-') len++;
      const k = +c;
      const top = 72 + ((chord.root + 6) % 12) - 6;
      const tones = chord.q.length === 4 && chord.q[3] !== 12 ? chord.q : [0, chord.q[1], chord.q[2], 12];
      const midi = top + tones[k % 4] + 12 * Math.floor(k / 4) - 12;
      lead(S.lead, t, midi, dur16 * len * 0.95);
    }
  }
}

function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const S = SONGS[song];
  const dur16 = 60 / S.bpm / 4;
  if (nextTime < ctx.currentTime - 0.1) nextTime = ctx.currentTime + 0.05; // after being paused
  while (nextTime < ctx.currentTime + 0.2) {
    // switch songs at the end of a phrase once it has played long enough
    if (!fadingAt && step % (16 * S.chords.length) === 0 && step > 0 && ctx.currentTime - songStart > SONG_SECONDS) {
      fadingAt = nextTime;
      songOut.gain.setTargetAtTime(0, nextTime - 1.2, 0.4);
    }
    if (fadingAt && nextTime >= fadingAt + 0.2) {
      changeSong((song + 1) % SONGS.length);
      return;
    }
    if (!fadingAt) {
      const swingDelay = step % 4 === 2 ? S.swing * dur16 * 0.67 : 0;
      scheduleStep(step, nextTime + swingDelay, dur16);
    }
    nextTime += dur16;
    step++;
  }
}

function changeSong(i) {
  song = i;
  step = 0;
  fadingAt = 0;
  if (songOut) {
    const old = songOut;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => old.disconnect(), 1500);
  }
  songOut = ctx.createGain();
  songOut.gain.value = 1;
  songOut.connect(bus);
  songOut.connect(verb);
  nextTime = ctx.currentTime + 0.15;
  songStart = ctx.currentTime;
  listeners.forEach((fn) => fn(SONGS[song].name));
}

export function nextSong() {
  if (!ctx) return;
  changeSong((song + 1) % SONGS.length);
}

/** Turn the music on or off (and remember it). */
export function setMusic(on) {
  state.settings.music = on;
  save();
  applyVolume();
}
function applyVolume() {
  if (!bus) return;
  const on = state.settings.music !== false && state.settings.sound !== false;
  bus.gain.cancelScheduledValues(ctx.currentTime);
  bus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.4);
}
export const refreshMusic = applyVolume;

/** Turn the music almost all the way down (while a voice message plays), then back up. */
export function hush(on) {
  if (!bus) return;
  if (!on) return applyVolume();
  bus.gain.cancelScheduledValues(ctx.currentTime);
  bus.gain.setTargetAtTime(MUSIC_VOL * 0.08, ctx.currentTime, 0.15);
}

onAudioReady((c, musicBus) => {
  ctx = c;
  bus = musicBus;
  const len = ctx.sampleRate;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // reverb: a decaying burst of noise as the "room"
  const rl = Math.floor(ctx.sampleRate * 2.2);
  const ir = ctx.createBuffer(2, rl, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = ir.getChannelData(c);
    for (let i = 0; i < rl; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  conv.connect(wet).connect(bus);
  verb = conv;
  changeSong(song);
  applyVolume();
  timer = setInterval(tick, 30);
  void timer;
});

// Hush when the app is in the background; pick right back up on return.
document.addEventListener('visibilitychange', () => {
  if (!bus) return;
  if (document.hidden) {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setValueAtTime(0, ctx.currentTime);
  } else applyVolume();
});

onDuck((secs) => {
  if (!bus || state.settings.music === false || state.settings.sound === false) return;
  const t = ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setTargetAtTime(MUSIC_VOL * 0.25, t, 0.05);
  bus.gain.setTargetAtTime(MUSIC_VOL, t + secs, 0.6);
});
