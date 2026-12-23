// The match simulation: pure state in, state out, 60 ticks a second. No DOM, and only
// dmath.js trig, so two phones given the same seed and picks see the same game.
//
// A match alternates between decisions and hockey. When `waiting(S)` is not null both
// teams owe an input; hand them to `advance(S, [home, away])`, then keep calling `step(S)`.
//   'pick'   { c: [[hand index, skater 0-2], ...] in the order played, d: five playstyle dials (optional) }
import { cardOf, GEAR, STAR_CARD } from './cards.js';
import { levelFor } from './career.js';
import { SIGS, STYLE, levelOf, cleanPlay, cleanDials } from './style.js';
import { sin, cos, hyp, atan2, wrap, clamp, PI } from './dmath.js';
import { think, thinkFight } from './ai.js';

export const W = 640, H = 220, CY = H / 2, GL = 58, GR = W - 58, MOUTH = 22, DEPTH = 15, CORNER = 54;
export const B = { PASS: 1, SHOOT: 2, DEKE: 4, HUSTLE: 8 };
export const HYPE_MAX = 10, ENERGY = 3, SHIFT = 14 * 60;
const GAME = 1e9;

export function rnd(S) { // mulberry32
  let a = (S.seed = (S.seed + 0x6d2b79f5) | 0);
  a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const shuffle = (S, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// opts: career[2] (true where skaters' perks and injuries count), teams[2], decks[2], gear[2], lvl[2] (0.5 is even), shifts, seed, theme
export function createMatch(o) {
  const S = { seed: (o.seed ?? 1) | 0, tick: 0, clock: SHIFT, shift: 0, shifts: o.shifts ?? 6, ot: 0, dec: 0, score: [0, 0], phase: 'pick', pt: 0, stop: 0, teams: o.teams, lvl: o.lvl ?? [0.5, 0.5], theme: o.theme ?? 'arena',
    sk: [], pucks: [], haz: [], ev: [], evn: 0, fight: null, fought: false, poss: -1, goals: [], stats: [0, 1].map(() => ({ shots: 0, hits: 0, saves: 0, fights: 0, cards: 0 })) };
  S.T = [0, 1].map((t) => {
    const gear = o.gear?.[t] ?? [];
    const play = cleanPlay(o.teams[t].play, 9);
    return { gear, d: play.d, sig: play.s, roles: play.r, sty: { hit: 0, shot: 0, skill: 0, def: 0, chaos: 0 }, up: [], chain: 0, vol: 0, buffs: [], fl: {}, traps: [], played: [], grudge: 0, hype: 0, size: gear.includes('playbook') ? 6 : 5, draw: shuffle(S, [...o.decks[t]]), disc: [], hand: [], energy: 0, nextEnergy: (gear.includes('espresso') ? 2 : 0) + (gear.includes('armband') ? 1 : 0), nextDraw: 0 };
  });
  for (const t of [0, 1]) { o.teams[t].sk.forEach((p, i) => S.sk.push(mk(S.sk.length, t, i, p))); S.sk.push(mk(S.sk.length, t, 3, o.teams[t].g, true)); }
  for (const t of [0, 1]) { // the superstar: better at everything, and their card is always in the first hand
    const i = o.teams[t].star ?? -1, s = i >= 0 ? S.sk[t * 4 + i] : null, T = S.T[t]; T.star = s ? i : -1;
    if (o.career?.[t]) for (const k of [0, 1, 2]) { const c = o.teams[t].sk[k].car, q = S.sk[t * 4 + k]; if (!c) continue; q.pk = [...c.perks]; q.lame = c.hurt > 0; if (q.pk.includes('hands')) q.st = q.st.map((v, j) => v + (j === 3 ? 2 : 0)); }
    if (s) { s.star = true; s.st = s.st.map((v) => v + 1); T.draw.push(STAR_CARD[s.trait] + (o.career?.[t] && levelFor(o.teams[t].sk[i].car) >= 3 ? '+' : '')); }
  }
  for (const s of S.sk) s.role = s.g ? 'free' : S.T[s.team].roles[s.slot];
  lineup(S); openPick(S);
  return S;
}
const mk = (id, team, slot, p, g = false) => ({ id, team, slot, g, trait: p.trait, style: p.style, st: p.st ?? [4, 4, 4, 4], x: 0, y: 0, vx: 0, vy: 0, face: team ? PI : 0, down: 0, stun: 0, ice: 0, box: 0, chk: 0, chkCd: 0, slam: false, poke: 0, pokeCd: 0, deke: 0, dekeCd: 0, ghost: 0, magnet: 0, charge: 0, buf: 0, noPick: 0, stam: 100, hustling: false, pose: 'skate', pt: 0, hold: 0, prev: 0, ai: {}, fl: {}, pk: [], lame: false, star: false, n: { g: 0, h: 0, fw: 0, fl: 0, dn: 0, by: -1, beat: -1, won: 0 } });
const pk = (s, k) => s.pk.includes(k);

export const ev = (S, k, x, y, d) => { S.ev.push({ n: ++S.evn, k, x: Math.round(x), y: Math.round(y), d }); if (S.ev.length > 40) S.ev.shift(); };
const pose = (s, p) => { s.pose = p; s.pt = 0; };
export const on = (S, t) => S.sk.filter((s) => s.team === t && !s.g && !s.box);
export const carried = (S, s) => S.pucks.find((p) => p.by === s.id);
const carrier = (S) => S.sk[S.pucks[0].by];
export const mod = (S, t, k) => {
  let v = 1;
  for (const b of S.T[t].buffs) if (b.k === k) v *= b.v;
  for (const g of S.T[t].gear) v *= GEAR[g]?.mod?.[k] ?? 1;
  for (const g of S.T[t].sig) v *= SIGS[g].mod?.[k] ?? 1;
  for (const c in STYLE) if (STYLE[c].mod[0] === k) v *= 1 + STYLE[c].mod[1] * levelOf(S.T[t].sty[c]);
  return v;
};
const sig = (S, t, k) => S.T[t].sig.includes(k);
const has = (S, t, k) => S.T[t].buffs.some((b) => b.k === k);
const buff = (S, t, k, v, time = GAME) => { S.T[t].buffs.push({ k, v, t: time }); }; // gone when the shift ends
const keep = (S, t, k, v) => { S.T[t].buffs.push({ k, v, t: GAME, keep: true }); };
const hype = (S, t, n) => { const T = S.T[t]; T.hype = clamp(T.hype + (n > 0 ? n * mod(S, t, 'hype') : n), 0, HYPE_MAX); };
const grudge = (S, t, n) => { S.T[t].grudge = clamp(S.T[t].grudge + n, 0, 100); };
const nearest = (S, s, r = 1e9) => on(S, 1 - s.team).filter((v) => !v.down && hyp(v.x - s.x, v.y - s.y) < r).sort((a, b) => hyp(a.x - s.x, a.y - s.y) - hyp(b.x - s.x, b.y - s.y))[0];
const chirp = (S, s) => ev(S, 'say', s.x, s.y, pick(S, ['Nice skates, grandpa', 'Is that your real slapshot?', 'Your stick’s on backwards', 'My nan hits harder', 'Cute helmet']));

function lineup(S) {
  S.haz = S.haz ?? []; S.stop = 0; S.poss = -1;
  S.pucks = [{ x: W / 2, y: CY, vx: 0, vy: 0, by: -1, last: -1, shot: 0, passTo: -1, roll: 0, curve: 0 }];
  for (const s of S.sk) {
    const d = s.team ? 1 : -1;
    const at = s.g ? [(s.team ? GR - 12 : GL + 12), CY] : [[W / 2 + d * 20, CY], [W / 2 + d * 64, CY - 56], [W / 2 + d * 64, CY + 56]][s.slot];
    Object.assign(s, { x: at[0], y: at[1], vx: 0, vy: 0, face: s.team ? PI : 0, down: 0, stun: 0, ice: 0, chk: 0, poke: 0, deke: 0, charge: 0, buf: 0, stam: 100, hold: 0 });
    pose(s, 'skate');
  }
}

// --- decisions --------------------------------------------------------------
export const waiting = (S) => (S.phase === 'pick' ? 'pick' : null);
function drawTo(S, t, n) {
  const T = S.T[t];
  while (T.hand.length < n) {
    if (!T.draw.length) { if (!T.disc.length) break; T.draw = shuffle(S, T.disc); T.disc = []; }
    T.hand.push(T.draw.pop());
  }
}
function openPick(S) {
  S.phase = 'pick';
  for (const t of [0, 1]) {
    const T = S.T[t]; T.played = []; T.traps = []; T.fl = {}; T.buffs = T.buffs.filter((b) => b.keep);
    T.energy = ENERGY + T.nextEnergy; T.nextEnergy = 0; T.boost = false;
    if (T.hype >= HYPE_MAX) { T.hype = 0; T.energy++; T.boost = true; }
    if (sig(S, t, 'comeback') && S.score[t] < S.score[1 - t]) T.nextDraw++;
    drawTo(S, t, Math.min(8, T.size + T.nextDraw)); T.nextDraw = 0;
  }
  for (const s of S.sk) { s.fl = {}; s.magnet = 0; s.ghost = 0; }
  S.haz = []; S.fought = false;
}
export const styleOf = (e) => { const c = cardOf(e); return c.sty ?? c.kind; };
// Which of these plays can be afforded, in order. The UI and the match share this.
export function legal(S, t, plays) {
  const T = S.T[t], seen = new Set(), out = []; let e = T.energy;
  for (const q of Array.isArray(plays) ? plays : []) {
    const i = q?.[0], sk = [0, 1, 2].includes(q?.[1]) ? q[1] : 0;
    if (!Number.isInteger(i) || !T.hand[i] || seen.has(i)) continue;
    const c = cardOf(T.hand[i]); if (c.cost > e || (c.star && (T.star < 0 || S.sk[t * 4 + T.star].box > 0))) continue; // no superstar, no superstar card
    e += c.gain - c.cost; seen.add(i); out.push([i, sk]);
  }
  return { plays: out, energy: e };
}
export function advance(S, inputs) {
  const w = waiting(S); if (!w) return false;
  S.dec++;
  for (const t of [0, 1]) {
    const T = S.T[t], { plays } = legal(S, t, inputs[t]?.c);
    T.d = cleanDials(inputs[t]?.d, T.d);
    T.played = plays.map(([i, sk]) => ({ e: T.hand[i], sk, n: 0 }));
    T.disc.push(...T.hand.filter((e, i) => { const used = plays.some((q) => q[0] === i); return !(used && cardOf(e).kind === 'power'); })); // "All game" cards leave the deck once played
    T.hand = []; S.stats[t].cards += plays.length; T.up = [];
    for (const q of T.played) { const k = styleOf(q.e), was = levelOf(T.sty[k]); T.sty[k]++; if (levelOf(T.sty[k]) > was) T.up.push(k); }
  }
  S.phase = 'reveal'; S.pt = 130 + 34 * Math.max(S.T[0].played.length, S.T[1].played.length); ev(S, 'reveal', 0, 0);
  return true;
}
function startShift(S) {
  for (const t of [0, 1]) {
    const T = S.T[t];
    if (sig(S, t, 'comeback') && S.score[t] < S.score[1 - t]) buff(S, t, 'speed', 1.08);
    if (sig(S, t, 'grind')) buff(S, t, 'speed', 1 + 0.015 * Math.min(12, S.shift + S.ot));
    for (const q of T.played) {
      const c = cardOf(q.e), twice = T.fl.encore && c.id !== 'encore'; if (twice) T.fl.encore = 0;
      for (let n = 0; n < (twice ? 2 : 1); n++) {
        if (c.on) T.traps.push({ q, on: c.on }); else { let sk = S.sk[t * 4 + (c.star && T.star >= 0 ? T.star : q.sk)]; if (sk.box) sk = on(S, t)[0] ?? sk; c.play({ S, t, o: 1 - t, sk, u: c.u, A }); q.n++; }
      }
    }
  }
}
function trigger(S, t, when, sk) {
  const T = S.T[t], i = T.traps.findIndex((x) => x.on === when); if (i < 0) return;
  const [{ q }] = T.traps.splice(i, 1), c = cardOf(q.e); q.n++;
  ev(S, 'card', sk.x, sk.y, [t, q.e]); S.stop = 14;
  c.fire({ S, t, o: 1 - t, sk, u: c.u, A });
}

// --- actions ----------------------------------------------------------------
function loosen(S, s, vx, vy) {
  const p = carried(S, s); if (!p) return;
  Object.assign(p, { by: -1, vx, vy, shot: 0, passTo: -1, roll: 0, curve: 0 }); s.noPick = 24; s.charge = 0;
  if (inNet(p.x, p.y)) { p.x = s.x; p.y = s.y; }
}
function floor(S, s, t = 60, vx = s.vx, vy = s.vy) {
  if (!s || s.box || s.g) return;
  loosen(S, s, vx * 0.6 + (rnd(S) - 0.5) * 2, vy * 0.6 + (rnd(S) - 0.5) * 2);
  s.down = Math.max(s.down, t); s.vx = vx; s.vy = vy; s.chk = s.deke = 0; pose(s, 'down'); ev(S, 'fall', s.x, s.y);
}
function freeze(S, s, t) { loosen(S, s, s.vx * 0.5, s.vy * 0.5); s.ice = t; s.vx = s.vy = 0; ev(S, 'ice', s.x, s.y); }
function lunge(S, s, time = 13, slam = false) {
  const v = nearest(S, s, slam || time > 13 ? 200 : 60);
  if (v) { const k = 8, a = atan2(v.y + v.vy * k - s.y, v.x + v.vx * k - s.x); if (slam || time > 13 || cos(a - s.face) > 0.2) s.face = a; }
  const sp = 3 + s.st[0] * 0.08; s.vx = cos(s.face) * sp; s.vy = sin(s.face) * sp;
  s.chk = time; s.chkCd = 62; s.slam = slam; pose(s, 'check'); ev(S, 'whoosh', s.x, s.y);
}
function box(S, s, secs, why) {
  if (!s || s.box) return;
  if (on(S, s.team).length <= 2) { floor(S, s, 150); return; } // one in the box at a time
  loosen(S, s, 0, 0);
  s.box = secs * 60 * (S.T[s.team].gear.includes('whistle') ? 0.5 : 1); s.down = s.ice = s.chk = s.charge = 0;
  ev(S, 'box', s.x, s.y, why ?? 'Sent off!');
}
function blink(S, s, d) {
  ev(S, 'blink', s.x, s.y); const a = s.team ? PI : 0;
  s.x = clamp(s.x + cos(a) * d, GL + 30, GR - 30); s.face = a; s.vx = cos(a) * 3; s.ghost = Math.max(s.ghost, 45); wall(s, 7, 0); ev(S, 'blink', s.x, s.y);
}
function extraPucks(S, n, t) {
  for (let i = 0; i < n; i++) { const a = rnd(S) * 6.28; S.pucks.push({ x: t ? 190 : W - 190, y: CY + (rnd(S) - 0.5) * 120, vx: cos(a), vy: sin(a), by: -1, last: -1, shot: 0, passTo: -1, roll: 0, curve: 0 }); }
}
const ring = (S, x, y, r) => ev(S, 'ring', x, y, r);

function shoot(S, s, power, timed = false) {
  const p = carried(S, s); if (!p) return;
  const T = S.T[s.team], F = T.fl, gx = s.team ? GL : GR;
  const cannon = !!s.fl.cannon, eye = F.eye > 0, curve = F.curve > 0; if (cannon) s.fl.cannon--; if (eye) F.eye--; if (curve) F.curve--;
  if (s.fl.snap) power = Math.max(power, 0.85);
  const aimY = eye ? (rnd(S) < 0.5 ? -1 : 1) * (MOUTH - 4) : clamp((s.ai.aim ?? 0) * 17, -17, 17);
  const err = eye ? 0 : (rnd(S) - 0.5) * (30 - s.st[1] * 2.4) * (0.55 + power * 0.45);
  let sp = (4 + s.st[1] * 0.28 + power * 2.6) * mod(S, s.team, 'shot') * (pk(s, 'rocket') ? 1.12 : 1) * (cannon ? 1.35 : 1);
  const a = atan2(CY + aimY + err - p.y, gx - p.x);
  const off = curve ? (p.y > CY ? 1 : -1) * 0.38 : 0;
  Object.assign(p, { by: -1, vx: cos(a + off) * sp, vy: sin(a + off) * sp, last: s.id, shot: 1, passTo: -1, roll: 0, curve: curve ? 1 : 0,
    acc: (eye ? 0.34 : 0) + (cannon ? 0.42 : 0) + (curve ? 0.34 : 0) + (s.trait === 'sniper' ? 0.05 : 0) + (s.fl.acc ?? 0) + (timed && F.one ? F.one * 0.12 : 0) + (sig(S, s.team, 'volume') ? Math.min(8, T.vol) * 0.035 : 0) + (s.hot ? 0.06 : 0) + (pk(s, 'clutch') && S.shift >= S.shifts * 2 / 3 && S.score[s.team] <= S.score[1 - s.team] ? 0.15 : 0) + levelOf(T.sty.shot) * 0.06 - T.d[1] * (T.d[1] < 0 ? 0.06 : 0.02) + (s.fed > 0 ? Math.max(0, T.d[0]) * 0.06 : 0) + s.st[1] * 0.012 + power * 0.06, cannon });
  if (inNet(p.x, p.y)) { p.x = s.x; p.y = s.y; }
  s.noPick = 20; s.charge = 0; s.face = a; pose(s, 'shoot'); S.stats[s.team].shots++;
  ev(S, cannon ? 'cannon' : 'shot', s.x, s.y, power);
}
function pass(S, s, dx, dy) {
  const p = carried(S, s); if (!p) return;
  const a0 = dx || dy ? atan2(dy, dx) : s.face;
  let best = null, bs = -1e9;
  for (const m of on(S, s.team)) if (m !== s && !m.down && !m.ice) {
    const d = hyp(m.x - s.x, m.y - s.y), sc = cos(atan2(m.y - s.y, m.x - s.x) - a0) * 100 - d * 0.12;
    if (sc > bs) { bs = sc; best = m; }
  }
  const sp = (4.6 + s.st[3] * 0.12) * (s.trait === 'playmaker' ? 1.15 : 1) * (has(S, s.team, 'tape') ? 1.2 : 1) * (1 + S.T[s.team].d[0] * 0.05);
  let a = a0;
  if (best) { const t = hyp(best.x - p.x, best.y - p.y) / sp; a = atan2(best.y + best.vy * t * 0.8 - p.y, best.x + best.vx * t * 0.8 - p.x); }
  Object.assign(p, { by: -1, vx: cos(a) * sp, vy: sin(a) * sp, last: s.id, shot: 0, passTo: best ? best.id : -1, roll: 0, curve: 0 });
  if (inNet(p.x, p.y)) { p.x = s.x; p.y = s.y; }
  s.noPick = 22; s.charge = 0; s.face = a; pose(s, 'pass'); ev(S, 'pass', s.x, s.y);
}
function take(S, s, p) {
  const l = S.sk[p.last];
  if (p.passTo >= 0 && l && l.team === s.team && l !== s) { hype(S, s.team, 0.25 + (l.trait === 'playmaker' ? 0.3 : 0) + (S.T[s.team].fl.tape ?? 0) * 0.7); s.fed = 100; ev(S, 'tape', s.x, s.y);
    if (sig(S, s.team, 'tictac') && ++S.T[s.team].chain >= 3) { S.T[s.team].chain = 0; S.T[s.team].fl.eye = Math.max(1, S.T[s.team].fl.eye ?? 0); ev(S, 'say', s.x, s.y, 'Tic-tac-toe!'); } }
  Object.assign(p, { by: s.id, last: s.id, shot: 0, passTo: -1, roll: 0, curve: 0, cannon: false }); s.charge = 0; s.chk = 0;
  S.T[1 - s.team].chain = 0;
  if (S.poss !== s.team && S.poss >= 0 && !s.g) { S.poss = s.team; trigger(S, s.team, 'gain', s); } S.poss = s.team;
  const gx = s.team ? GL : GR;
  if (carried(S, s) && !s.g && (s.buf > 0 || (l && l !== s && l.team === s.team && S.T[s.team].fl.one && Math.abs(gx - s.x) < 200))) { s.buf = 0; s.ai.aim = rnd(S) < 0.5 ? -1 : 1; shoot(S, s, 0.9, true); ev(S, 'onetimer', s.x, s.y); }
}

function hit(S, s, v) {
  const slam = s.slam || s.fl.slam > 0 || has(S, s.team, 'slam'); if (s.fl.slam) s.fl.slam--; if (s.fl.hunt) s.fl.hunt--;
  const speed = hyp(s.vx - v.vx, s.vy - v.vy);
  const force = (0.75 + s.st[2] * 0.1) * mod(S, s.team, 'check') * (s.trait === 'enforcer' ? 1.15 : 1) * (s.role === 'hunter' ? 1.2 : 1) * (pk(s, 'wrecker') ? 1.2 : 1) * clamp(speed / 3, 0.6, 1.4);
  const r = force / (0.8 + v.st[2] * 0.08), a = atan2(v.y - s.y, v.x - s.x), k = 1.8 + r * 1.3;
  s.chk = 0; s.vx *= 0.3; s.vy *= 0.3; S.stats[s.team].hits++; s.n.h++;
  const T = S.T[v.team], F = S.T[s.team].fl;
  if (sig(S, s.team, 'blood') && (F.blood = (F.blood ?? 0) + 1) <= 10) buff(S, s.team, 'speed', 1.03);
  hype(S, s.team, 0.6 + (S.T[s.team].fl.hitHype ?? 0));
  if (S.T[s.team].gear.includes('rat') || s.trait === 'pest') { T.hype = Math.max(0, T.hype - 0.5); hype(S, s.team, 0.5); }
  grudge(S, v.team, 3 + r * 4 + (s.trait === 'pest' ? 4 : 0));
  if (slam || r > 0.95) { v.n.dn++; v.n.by = s.id; floor(S, v, clamp(46 + r * 24, 55, 105), cos(a) * k, sin(a) * k); S.stop = 5; ev(S, 'bighit', v.x, v.y, r); }
  else { loosen(S, v, cos(a) * 2.2, sin(a) * 2.2); v.stun = 24; v.vx += cos(a) * k * 0.7; v.vy += sin(a) * k * 0.7; pose(v, 'hurt'); S.stop = 2; ev(S, 'hit', v.x, v.y, r); }
  if (s.fl.brawl) fight(S, s, v, s.fl.brawl > 1 ? 25 : 0); else if (S.T[0].grudge >= 100 || S.T[1].grudge >= 100) fight(S, s, v, 0);
}

// --- fights -----------------------------------------------------------------
export const MOVES = { jab: { at: 8, len: 20 }, hay: { at: 27, len: 46 }, stag: { at: -1, len: 28 }, hurt: { at: -1, len: 13 } };
function fight(S, a, b, handicap) {
  if (!a || !b || S.phase !== 'play' || S.fought) return;
  S.fought = true; a.fl.brawl = 0;
  const F = [a, b].map((s) => { const m = 70 + s.st[2] * 5 + (s.trait === 'enforcer' ? 25 : 0) + bonus(S, s.team) + (pk(s, 'iron') ? 20 : 0) - (s.lame ? 15 : 0); return { id: s.id, hp: m, max: m, mv: null, t: 0, prev: 255 }; });
  F[1].hp -= handicap;
  for (const f of F) S.stats[S.sk[f.id].team].fights++;
  for (const s of [a, b]) loosen(S, s, 0, 0);
  S.fight = { F, t: 0, end: 0, win: -1 }; S.phase = 'fight'; S.pt = 0; ev(S, 'fight', (a.x + b.x) / 2, (a.y + b.y) / 2);
}
const bonus = (S, t) => S.T[t].buffs.reduce((n, b) => n + (b.k === 'fight' ? b.v : 0), 0) + (S.T[t].gear.includes('tooth') ? 30 : 0) + (sig(S, t, 'villain') ? 30 : 0);
function stepFight(S) {
  const X = S.fight;
  X.t++;
  if (X.end) { if (--X.end === 0) endFight(S); return; }
  if (X.t < 70) return; // square up
  X.F.forEach((f, i) => {
    const b = thinkFight(S, X.F, i, rnd);
    const press = b & ~f.prev; f.prev = b; f.t++;
    if (f.mv && f.mv !== 'block' && f.t >= MOVES[f.mv].len) f.mv = null;
    if (f.mv === 'block' && !(b & B.DEKE)) f.mv = null;
    if (!f.mv) {
      if (press & B.SHOOT) { f.mv = 'jab'; f.t = 0; } else if (press & B.PASS) { f.mv = 'hay'; f.t = 0; } else if (b & B.DEKE) { f.mv = 'block'; f.t = 0; }
    }
  });
  X.F.forEach((f, i) => {
    if ((f.mv !== 'jab' && f.mv !== 'hay') || f.t !== MOVES[f.mv].at) return;
    const e = X.F[1 - i], s = S.sk[f.id];
    if (f.mv === 'jab' && e.mv === 'block') { f.mv = 'stag'; f.t = 0; ev(S, 'block', 0, 0, 1 - i); return; }
    const d = f.mv === 'jab' ? 6 + s.st[2] * 0.8 : 17 + s.st[2] * 1.8;
    e.hp = Math.max(0, e.hp - d); e.mv = 'hurt'; e.t = f.mv === 'hay' ? -10 : 0; ev(S, f.mv === 'hay' ? 'hay' : 'jab', 0, 0, 1 - i);
  });
  const [p, q] = X.F;
  if (!p.hp || !q.hp || X.t > 70 + 60 * 9) { X.win = p.hp / p.max >= q.hp / q.max ? 0 : 1; X.end = 80; ev(S, 'ko', 0, 0, X.win); }
}
function endFight(S) {
  const w = S.sk[S.fight.F[S.fight.win].id], l = S.sk[S.fight.F[1 - S.fight.win].id];
  w.n.fw++; w.n.beat = l.id; l.n.fl++; l.n.by = w.id;
  S.fight = null; S.T[0].grudge = S.T[1].grudge = 0; hype(S, w.team, 4); buff(S, w.team, 'speed', 1.15); // the bench is fired up
  if (sig(S, w.team, 'villain')) S.T[w.team].nextEnergy += 2;
  S.phase = 'ready'; S.pt = 45; box(S, l, 12, 'Lost the scrap');
}

// --- geometry ---------------------------------------------------------------
const inNet = (x, y) => Math.abs(y - CY) < MOUTH + 2 && ((x <= GL && x > GL - DEPTH) || (x >= GR && x < GR + DEPTH));
function wall(o, r, e) { // rounded-rectangle boards; returns impact speed
  let nx = 0, ny = 0;
  const cx = clamp(o.x, CORNER, W - CORNER), cy = clamp(o.y, CORNER, H - CORNER), dx = o.x - cx, dy = o.y - cy;
  if (dx && dy) { const d = hyp(dx, dy); if (d > CORNER - r) { nx = -dx / d; ny = -dy / d; o.x = cx - nx * (CORNER - r); o.y = cy - ny * (CORNER - r); } }
  else {
    if (o.x < r) { o.x = r; nx = 1; } else if (o.x > W - r) { o.x = W - r; nx = -1; }
    if (o.y < r) { o.y = r; ny = 1; } else if (o.y > H - r) { o.y = H - r; ny = -1; }
  }
  if (!nx && !ny) return 0;
  const v = o.vx * nx + o.vy * ny; if (v < 0) { o.vx -= (1 + e) * v * nx; o.vy -= (1 + e) * v * ny; return -v; }
  return 0;
}

// --- one tick ---------------------------------------------------------------
export function step(S) {
  if (waiting(S)) return S;
  // before the tick counter: a coach may skip the reveal, and that must not change the game
  if (S.phase === 'reveal') { if (--S.pt <= 0) { startShift(S); S.phase = 'faceoff'; S.pt = 40; } return S; }
  S.tick++;
  if (S.stop > 0) { S.stop--; return S; }
  if (S.phase === 'fight') { stepFight(S); return S; }
  if (S.phase === 'over') { for (const s of S.sk) { s.pt++; drift(S, s); } return S; }
  if (S.phase === 'goal') { for (const s of S.sk) { s.pt++; drift(S, s); } if (--S.pt <= 0) { if (S.ot) finish(S); else { lineup(S); S.phase = 'faceoff'; S.pt = 60; } } return S; }
  if (S.phase === 'faceoff' || S.phase === 'ready') {
    if (--S.pt <= 0) { const p = S.pucks[0]; if (p.by < 0 && p.x === W / 2 && p.y === CY) { p.vy = (rnd(S) - 0.5) * 2.4; p.vx = (rnd(S) - 0.5) * 1.6; } S.phase = 'play'; ev(S, 'drop', W / 2, CY); }
    return S;
  }

  // play. A shot already on its way beats the buzzer.
  if (--S.clock <= 0 && (S.clock < -90 || !S.pucks.some((p) => p.shot))) return endShift(S);
  for (const t of [0, 1]) { const T = S.T[t]; for (const b of T.buffs) if (!b.keep) b.t--; T.buffs = T.buffs.filter((b) => b.t > 0); }
  // alternate who moves first so neither side gets an edge
  for (let i = 0; i < 8; i++) { const s = S.sk[S.tick & 1 ? 7 - i : i]; if (S.phase === 'play') (s.g ? goalie : skater)(S, s); }
  if (S.phase !== 'play') return S;
  bump(S);
  for (const p of [...S.pucks]) { puck(S, p); if (S.phase !== 'play') return S; }
  const c = carrier(S);
  if (c && !c.g) {
    const own = c.team ? GL : GR, foe = nearest(S, c, 34); // the net c is attacking
    if (Math.abs(c.x - own) < 185) { const d = on(S, 1 - c.team).sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y))[0]; if (d) trigger(S, 1 - c.team, 'threat', d); }
    if (foe) { trigger(S, c.team, 'press', c); if (carrier(S) === c && !foe.down) trigger(S, 1 - c.team, 'near', foe); }
  }
  return S;
}
function endShift(S) {
  S.shift++; S.clock = SHIFT;
  if (S.shift >= S.shifts && S.score[0] !== S.score[1]) return finish(S);
  if (S.shift >= S.shifts) { S.ot++; ev(S, 'ot', W / 2, CY); lineup(S); }
  else if (S.shift % (S.shifts / 3) === 0) { ev(S, 'horn', W / 2, CY); lineup(S); } // new period, new faceoff
  else ev(S, 'whistle', W / 2, CY);
  for (const s of S.sk) { s.pose = s.down ? 'down' : 'skate'; s.stam = 100; }
  openPick(S);
  return S;
}
function finish(S) { S.phase = 'over'; S.win = S.score[0] > S.score[1] ? 0 : 1; ev(S, 'over', 0, 0, S.win); for (const s of S.sk) pose(s, s.team === S.win ? 'cheer' : 'skate'); return S; }
function drift(S, s) { s.x += s.vx; s.y += s.vy; s.vx *= 0.96; s.vy *= 0.96; wall(s, 7, 0.2); }

function skater(S, s) {
  s.pt++;
  if (s.box > 0) { if (--s.box <= 0) { s.box = 0; s.x = W / 2; s.y = 12; s.vx = 0; s.vy = 1; pose(s, 'skate'); } return; }
  for (const k of ['chkCd', 'pokeCd', 'dekeCd', 'noPick', 'ghost', 'magnet', 'buf', 'fed', 'poke', 'deke']) if (s[k] > 0) s[k]--;
  if (s.ice > 0) { s.ice--; return; }
  if (s.down > 0) { if (--s.down === 0) { pose(s, 'skate'); s.ghost = Math.max(s.ghost, 25); } drift(S, s); return; }
  if (s.stun > 0) { if (--s.stun === 0) pose(s, 'skate'); drift(S, s); return; }
  const { x, y, b } = think(S, s, S.lvl[s.team], rnd), prev = s.prev; s.prev = b;
  const press = b & ~prev, p = carried(S, s), T = S.T[s.team];

  if (s.chk > 0) { // mid-check
    s.chk--; s.x += s.vx; s.y += s.vy; wall(s, 7, 0.2);
    for (const v of on(S, 1 - s.team)) if (!v.down && hyp(v.x - s.x, v.y - s.y) < 15) {
      if (v.ghost > 0) continue;
      if (v.deke > 0) { s.chk = 0; s.stun = 34; pose(s, 'hurt'); hype(S, v.team, 1); ev(S, 'whiff', v.x, v.y, 'Whiff!'); return; }
      return hit(S, s, v);
    }
    if (!s.chk) { s.stun = 8; s.vx *= 0.5; s.vy *= 0.5; }
    return;
  }
  if (p) {
    if (press & B.PASS) { pass(S, s, x, y); return; }
    if (press & B.SHOOT) { s.charge = 0.02;  }
    else if (s.charge > 0 && b & B.SHOOT) s.charge = Math.min(1, s.charge + 1 / 42);
    else if (s.charge > 0) { shoot(S, s, s.charge); return; }
    if (press & B.DEKE && !s.dekeCd) {
      const mitts = has(S, s.team, 'mitts'); s.deke = 17; s.dekeCd = 75 * (s.trait === 'dangler' ? 0.65 : 1) * (mitts ? 0.5 : 1) - s.st[3] * 3; s.charge = 0;
      const a = x || y ? atan2(y, x) : s.face, k = 2.7 + s.st[3] * 0.12, turn = cos(a - s.face);
      s.vx = cos(a) * k; s.vy = sin(a) * k; pose(s, 'deke');
      if (mitts) { hype(S, s.team, 0.8); s.ghost = Math.max(s.ghost, 45); } if (T.gear.includes('gum')) hype(S, s.team, 0.5);
      const near = nearest(S, s, 34); if (near) hype(S, s.team, 0.4);
      ev(S, 'deke', s.x, s.y, turn > 0.6 ? 'Toe drag' : turn < -0.5 ? 'Spin-o-rama' : 'Dangle');
    }
  } else {
    s.charge = 0;
    const coming = S.pucks.some((q) => q.passTo === s.id);
    if (press & B.SHOOT) { if (coming) s.buf = 40; else if (!s.chkCd) { lunge(S, s, s.fl.hunt ? 26 : 13); return; } }
    if (press & B.DEKE && !s.pokeCd) { s.poke = 12; s.pokeCd = 44; pose(s, 'poke'); ev(S, 'poke', s.x, s.y); }
    if (s.poke > 0) tryPoke(S, s);
  }

  // skating
  s.hustling = !!(b & B.HUSTLE) && s.stam > 0 && (x || y) && s.charge === 0;
  s.stam = clamp(s.stam + (s.hustling ? (s.trait === 'speedster' || s.role === 'hunter' ? -0.4 : -0.8) * (s.hustling && pk(s, 'engine') ? 0.5 : 1) : 0.33), s.hustling ? -20 : -20, 100);
  if (s.stam <= 0) s.hustling = false;
  s.held = p ? Math.min(180, (s.held ?? 0) + 1) : 0;
  const max = (1.45 + s.st[0] * 0.095) * (s.hot ? 1.08 : 1) * (s.fl.fast ?? 1) * (pk(s, 'wheels') ? 1.05 : 1) * (s.lame ? 0.93 : 1) * (p && s.fed > 0 ? 1 + Math.max(0, T.d[0]) * 0.07 : 1) * (sig(S, s.team, 'solo') ? 1 + s.held / 900 : 1) * mod(S, s.team, 'speed') * (s.hustling ? 1.28 : 1) * (p ? 0.94 : 1) * (s.charge > 0 ? 0.6 : 1) * (0.9 + S.lvl[s.team] * 0.16);
  if (s.deke > 0) { s.x += s.vx; s.y += s.vy; }
  else {
    const g = x || y ? 0.085 + s.st[3] * 0.004 : 0.035;
    s.vx += (x * max - s.vx) * g; s.vy += (y * max - s.vy) * g; s.x += s.vx; s.y += s.vy;
    if (s.pose !== 'skate' && s.pt > 18) pose(s, 'skate');
    if (x || y) { const d = wrap(atan2(y, x) - s.face); s.face += clamp(d, -0.2, 0.2); }
  }
  wall(s, 7, 0.1);
  for (const side of [0, 1]) { // skate around the nets
    const x0 = side ? GR : GL - DEPTH, x1 = x0 + DEPTH, r = 5, hh = MOUTH + 3 + r;
    if (s.x > x0 - r && s.x < x1 + r && Math.abs(s.y - CY) < hh) {
      const px = Math.min(s.x - (x0 - r), x1 + r - s.x), py = hh - Math.abs(s.y - CY);
      if (px < py) s.x += s.x < (x0 + x1) / 2 ? -px : px; else s.y += s.y < CY ? -py : py;
    }
  }
  for (const h of S.haz) if (h.team !== s.team && !s.ghost && hyp(h.x - s.x, (h.y - s.y) * 1.6) < h.r) { floor(S, s, 50, s.vx * 1.3, s.vy * 1.3); ev(S, 'slip', s.x, s.y); return; }
}

function tryPoke(S, s) {
  const reach = 23 * mod(S, s.team, 'poke');
  for (const p of S.pucks) {
    const v = S.sk[p.by]; if (!v || v.team === s.team || v.g) continue;
    if (hyp(p.x - s.x, p.y - s.y) > reach) continue;
    s.poke = 0;
    if (v.ghost > 0) return;
    if (v.deke > 0) { s.stun = 26; pose(s, 'hurt'); hype(S, v.team, 1); ev(S, 'whiff', v.x, v.y, 'Undressed!'); return; }
    if (has(S, s.team, 'poke') || rnd(S) < 0.42 + (s.st[3] - v.st[3]) * 0.06 + (s.role === 'anchor' ? 0.3 : 0) + (pk(s, 'thief') ? 0.22 : 0)) {
      const a = atan2(s.y - v.y, s.x - v.x) + (rnd(S) - 0.5); loosen(S, v, cos(a) * 2.4, sin(a) * 2.4); v.noPick = 34; hype(S, s.team, 0.4); ev(S, 'steal', p.x, p.y);
      if (sig(S, s.team, 'pounce')) buff(S, s.team, 'speed', 1.3, 120);
    }
    return;
  }
}

function goalie(S, s) {
  s.pt++;
  const gx = s.team ? GR : GL, out = s.team ? -1 : 1, m = mod(S, s.team, 'goalie'), held = carried(S, s);
  if (held) {
    s.vx = s.vy = 0;
    if (++s.hold > (s.style === 'handler' ? 24 : 55)) { s.hold = 0; const open = on(S, s.team).filter((k) => !k.down); s.face = s.team ? PI : 0; if (open.length) { const b = open.sort((a, c) => gap(S, c) - gap(S, a))[0]; pass(S, s, b.x - s.x, b.y - s.y); } else loosen(S, s, out * 4, (rnd(S) - 0.5) * 3); }
    return;
  }
  s.hold = 0;
  if (s.noPick > 0) s.noPick--;
  // follow the most dangerous puck
  const p = [...S.pucks].sort((a, b) => hyp(a.x - gx, a.y - CY) - hyp(b.x - gx, b.y - CY))[0];
  const dx = p.x - gx, behind = dx * out < 0;
  let ty = behind ? CY + Math.sign(p.y - CY) * 13 : CY + (p.y - CY) * clamp(17 / Math.max(17, Math.abs(dx)), 0, 1) * 1.15;
  if (p.shot && p.vx * out < 0) { const t = (s.x - p.x) / p.vx; if (t > 0) ty = p.y + p.vy * t; }
  ty = clamp(ty, CY - MOUTH + 4, CY + MOUTH - 4);
  const sp = ({ butterfly: 0.85, acrobat: 1.2, handler: 1 })[s.style] * (0.95 + S.lvl[s.team] * 0.16) * Math.sqrt(m);
  s.y += clamp(ty - s.y, -sp, sp); s.x += clamp(gx + out * 11 - s.x, -1, 1);
  s.vy = clamp(ty - s.y, -sp, sp);
  s.face = atan2(p.y - s.y, p.x - s.x);
  if (s.pose !== 'skate' && s.pt > 34) pose(s, 'skate');
  for (const q of S.pucks) if (q.by < 0 && !s.noPick && hyp(q.x - s.x, q.y - s.y) < 13 && hyp(q.vx, q.vy) < 3) { take(S, s, q); q.last = s.id; pose(s, 'save'); return; }
}
const gap = (S, s) => Math.min(...on(S, 1 - s.team).map((v) => hyp(v.x - s.x, v.y - s.y)), 200);

function trySave(S, g, p) {
  const id = 1 << g.id; if (p.roll & id) return false; p.roll |= id;
  const reach = ({ butterfly: 15, acrobat: 12.5, handler: 13.5 })[g.style], d = Math.abs(p.y - g.y), sp = hyp(p.vx, p.vy);
  if (d > reach * 1.7) return false;
  let c = 0.98 - Math.max(0, d / reach - 0.35) * 0.62 - Math.max(0, sp - 4.5) * 0.035 - (p.acc ?? 0);
  c = clamp(c * (0.89 + S.lvl[g.team] * 0.09), 0, 1); const m = mod(S, g.team, 'goalie') * (1 - S.T[g.team].d[4] * (S.T[g.team].d[4] < 0 ? 0.075 : 0.025) + (S.T[g.team].roles.includes('anchor') ? 0.06 : 0)) * (1 - 0.12 * Math.min(4, S.ot)); // tired in overtime
  c = m >= 1 ? 1 - (1 - c) / (m * m) : c * m; // buffs shrink the miss chance, so stacking never reaches 100%
  if (on(S, 1 - g.team).some((v) => v.role === 'net' && !v.down && v.id !== p.last && hyp(v.x - g.x, v.y - g.y) < 42)) c *= 0.95; // can't see past them
  if (rnd(S) > c) return false;
  if (sig(S, g.team, 'bend')) buff(S, g.team, 'goalie', 1.1); S.T[1 - g.team].vol++;
  S.stats[g.team].saves++; hype(S, g.team, g.style === 'handler' ? 1 : 0.6); ev(S, 'save', g.x, g.y); pose(g, 'save');
  if (rnd(S) < 0.4 && !p.cannon && !S.T[g.team].fl.leaky) { take(S, g, p); } else {
    const out = g.team ? -1 : 1, a = (rnd(S) - 0.5) * 2.2, k = 1.8 + sp * 0.22;
    Object.assign(p, { vx: cos(a) * k * out, vy: sin(a) * k, shot: 0, curve: 0, passTo: -1, roll: 0, last: g.id }); p.x = g.x + out * 7; g.noPick = 30;
  }
  return true;
}

function puck(S, p) {
  if (p.by >= 0) {
    const s = S.sk[p.by], sway = s.g ? 0 : s.deke > 0 ? sin(s.deke * 0.6) * 7 : sin(S.tick * 0.16) * 2.4, r = s.g ? 7 : 12;
    p.x = s.x + cos(s.face) * r - sin(s.face) * (sway + 3); p.y = s.y + (sin(s.face) * r + cos(s.face) * (sway + 3)) * 0.85;
    p.vx = s.vx; p.vy = s.vy; p.x = clamp(p.x, 3, W - 3); p.y = clamp(p.y, 3, H - 3); return;
  }
  const ox = p.x, oy = p.y;
  if (p.curve) { const g = S.sk[p.last]?.team ? GL : GR, sp = hyp(p.vx, p.vy); let d = atan2(CY - Math.sign(oy - CY) * 12 - p.y, g - p.x) - atan2(p.vy, p.vx); d = clamp(wrap(d), -0.045, 0.045); const a = atan2(p.vy, p.vx) + d; p.vx = cos(a) * sp; p.vy = sin(a) * sp; }
  for (const s of S.sk) if (s.magnet > 0 && !s.down && !s.box) { const d = hyp(s.x - p.x, s.y - p.y); if (d < 260) { p.vx += ((s.x - p.x) / d) * 0.6; p.vy += ((s.y - p.y) / d) * 0.6; p.vx *= 0.97; p.vy *= 0.97; } }
  p.x += p.vx; p.y += p.vy;
  const f = p.shot || p.passTo >= 0 ? 0.997 : 0.986; p.vx *= f; p.vy *= f;
  if (p.shot && hyp(p.vx, p.vy) < 3) p.shot = 0;
  for (const g of S.sk) if (g.g && (ox - g.x) * (p.x - g.x) <= 0 && ox !== p.x && hyp(p.vx, p.vy) >= 1.6 && Math.abs(p.y - g.y) < 28 && (g.team ? p.vx > 0 : p.vx < 0)) if (trySave(S, g, p)) return;
  // nets
  for (const side of [0, 1]) {
    const gx = side ? GR : GL, inn = side ? -1 : 1;
    if ((ox - gx) * inn > 0 && (p.x - gx) * inn <= 0) {
      const y = oy + (p.y - oy) * ((gx - ox) / (p.x - ox)), d = Math.abs(y - CY);
      if (d < MOUTH) return goal(S, side ? 0 : 1, p, gx, y);
      if (d < MOUTH + 4) { p.x = ox; p.y = oy; p.vx *= -0.6; p.vy += (rnd(S) - 0.5) * 2; p.shot = 0; ev(S, 'post', gx, y); return; }
    }
  }
  if (inNet(p.x, p.y)) { if (Math.abs(oy - CY) >= MOUTH + 2) p.vy *= -0.6; else p.vx *= -0.6; p.x = ox; p.y = oy; }
  const w = wall(p, 3, 0.72); if (w > 1.5) { p.shot = 0; p.passTo = p.passTo >= 0 && w < 4 ? p.passTo : -1; ev(S, 'board', p.x, p.y, w); }
  // pick up, block, intercept
  const sp = hyp(p.vx, p.vy), l = S.sk[p.last], near = S.sk.filter((s) => !s.g && !s.box && !s.down && !s.ice && !s.stun && !s.noPick && !s.chk).map((s) => [hyp(s.x + cos(s.face) * 5 - p.x, s.y + sin(s.face) * 5 - p.y), s]).filter(([d]) => d < 12).sort((a, b) => a[0] - b[0]);
  for (const [, s] of near) {
    const id = 1 << s.id;
    if (p.shot) {
      if (!l || l.team === s.team || p.roll & id) continue; p.roll |= id;
      if (p.cannon) { floor(S, s, 60, p.vx * 0.4, p.vy * 0.4); ev(S, 'bighit', s.x, s.y, 1); continue; }
      if (rnd(S) < 0.26 + s.st[2] * 0.02) { Object.assign(p, { vx: -p.vx * 0.25 + (rnd(S) - 0.5) * 2, vy: (rnd(S) - 0.5) * 4, shot: 0, curve: 0, last: s.id }); ev(S, 'block', p.x, p.y); return; }
      continue;
    }
    if (p.passTo >= 0 && l && l.team !== s.team) { if (p.roll & id) continue; p.roll |= id; if (has(S, l.team, 'tape') || rnd(S) > 0.3 + s.st[3] * 0.05) continue; ev(S, 'steal', s.x, s.y); p.passTo = -1; }
    else if (sp > 5.5 && s.id !== p.passTo) continue;
    take(S, s, p); return;
  }
}
function goal(S, t, p, gx, y) {
  const by = S.sk[p.last], own = !by || by.team !== t; S.score[t]++;
  p.x = gx + (gx === GR ? 8 : -8); p.y = y; p.vx = p.vy = 0; S.pucks = [p];
  hype(S, t, 1); hype(S, 1 - t, 2);
  if (by && !own) { by.n.g++; if (S.ot) by.n.won = 1; hype(S, t, (by.star ? 2 : 0) + (pk(by, 'showtime') ? 3 : 0)); }
  S.phase = 'goal'; S.pt = 170; S.scorer = by && !own ? by.id : -1; S.goals.push([t, S.shift, S.scorer]);
  S.T[t].vol = 0; if (by && !own && sig(S, t, 'hot')) by.hot = 1;
  if (S.T[t].gear.includes('cowbell')) S.T[t].nextEnergy++;
  for (const s of S.sk) { s.charge = 0; if (s.team === t && !s.down) pose(s, 'cheer'); }
  const who = by && !own ? S.teams[t][by.g ? 'g' : 'sk'] : null;
  ev(S, 'goal', gx, y, [t, who ? (by.g ? who.name : who[by.slot].name) : 'Own goal']);
}
function bump(S) {
  const a = S.sk.filter((s) => !s.box && !s.down);
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    const s = a[i], q = a[j], dx = q.x - s.x, dy = q.y - s.y, d = hyp(dx, dy) || 1, m = 11; if (d >= m || s.ghost > 0 || q.ghost > 0) continue;
    const k = (m - d) / 2 / d, ks = s.g ? 0 : q.g ? 2 : 1, kq = q.g ? 0 : s.g ? 2 : 1; s.x -= dx * k * ks; s.y -= dy * k * ks; q.x += dx * k * kq; q.y += dy * k * kq;
  }
}
const A = { rnd, pick, buff, keep, hype, grudge, nearest, on, carrier, chirp, ev, floor, freeze, box, blink, extraPucks, ring };
