// The season run: map, rewards, shop, events. No DOM, so it can be tested and balanced.
import { CARDS, CLASSES, GEAR, cardOf } from './cards.js';
import { SIGS } from './style.js';
import { CLUBS, cleanTeam, clubDeck, STATS } from './teams.js';

export const ROWS = 9; // plus the Cup final
export const NODES = {
  game: { name: 'Game', icon: 'stick' }, rival: { name: 'Rival', icon: 'skull' }, rest: { name: 'Day off', icon: 'heart' }, shop: { name: 'Pro shop', icon: 'bag' },
  event: { name: 'Mystery', icon: 'quest' }, gear: { name: 'Power-up', icon: 'star' }, final: { name: 'Cup final', icon: 'cup' },
};
const rand = (R) => { const a = (R.seed = (R.seed + 0x6d2b79f5) | 0); let b = Math.imul(a ^ (a >>> 15), a | 1); b ^= b + Math.imul(b ^ (b >>> 7), b | 61); return ((b ^ (b >>> 14)) >>> 0) / 4294967296; };
const choose = (R, a) => a[Math.floor(rand(R) * a.length)];

// Your playstyle comes with you, but only its first signature. The rest are won.
export function newRun(cls, team, div = 0, seed = 1) {
  const c = CLASSES[cls], R = { v: 2, seed: seed | 0, cls, div, team: cleanTeam(team), deck: [...c.deck], gear: [c.gear], hearts: 3, cash: 60, row: -1, col: 1, map: [], at: null, offer: null, wins: 0, losses: 0, live: null, over: null };
  R.team.play.s = R.team.play.s.slice(0, 1);
  const league = CLUBS.map((k, i) => i).filter((i) => !CLUBS[i].boss); // everyone meets a shuffled league
  for (let i = league.length - 1; i > 0; i--) { const j = Math.floor(rand(R) * (i + 1)); [league[i], league[j]] = [league[j], league[i]]; }
  let n = 0;
  for (let r = 0; r < ROWS; r++) {
    const skip = rand(R) < 0.45 && r && r < ROWS - 1 && r !== 4 ? choose(R, [0, 2]) : -1, row = [];
    for (let k = 0; k < 3; k++) {
      if (k === skip) { row.push(null); continue; }
      const x = rand(R); let kind = r === 0 ? 'game' : r === 4 ? 'gear' : r === ROWS - 1 ? 'rest' : x < 0.5 ? 'game' : x < 0.68 ? (r > 2 ? 'rival' : 'game') : x < 0.84 ? 'event' : x < 0.93 ? 'shop' : r > 1 ? 'rest' : 'event';
      if (r === 6 && k === 1) kind = 'shop'; if (r === 1 && k !== 1) kind = 'game';
      row.push({ kind, club: kind === 'game' || kind === 'rival' ? league[n++ % league.length] : null });
    }
    R.map.push(row);
  }
  R.map.push([null, { kind: 'final', club: CLUBS.findIndex((k) => k.boss) }, null]);
  return R;
}
export function exits(R) { // nodes you can go to next, as [row, col]
  const r = R.row + 1; if (r >= R.map.length || R.over) return [];
  const row = R.map[r], out = []; for (let k = 0; k < 3; k++) if (row[k] && (r === 0 || r === ROWS || Math.abs(k - R.col) <= 1)) out.push([r, k]);
  return out;
}
export const linked = (R, r, a, b) => !!(R.map[r][a] && R.map[r + 1]?.[b] && (r + 1 === ROWS || Math.abs(a - b) <= 1));
export function enter(R, r, k) {
  if (!exits(R).some(([a, b]) => a === r && b === k)) return false;
  R.row = r; R.col = k; const node = R.map[r][k]; R.at = node.kind; R.offer = null;
  if (R.at === 'shop') R.offer = shop(R); if (R.at === 'gear') R.offer = { gear: gears(R, 2) }; if (R.at === 'event') R.offer = { event: Math.floor(rand(R) * EVENTS.length) };
  return true;
}
export const node = (R) => R.map[R.row]?.[R.col];
export function matchOpts(R) { // you are the home side
  const n = node(R), c = CLUBS[n.club], hard = n.kind === 'final' ? -0.03 : n.kind === 'rival' ? 0.04 : 0, base = clubDeck(c), deck = base.map((e, i) => (i < R.row + R.div * 2 - 3 ? e + '+' : e));
  return { teams: [R.team, cleanTeam(c, true)], decks: [R.deck, deck], gear: [R.gear, n.kind === 'final' ? ['horseshoe'] : n.kind === 'rival' ? ['elbows'] : []], theme: c.theme, shifts: n.kind === 'final' ? 9 : 6,
    lvl: [0.5, 0.25 + R.row * 0.025 + R.div * 0.06 + hard], skill: Math.min(1, 0.15 + R.row * 0.08 + R.div * 0.15 + hard), seed: Math.floor(rand(R) * 2 ** 31) };
}
export function finishGame(R, won) {
  const n = node(R); R.live = null;
  if (!won) { R.losses++; R.hearts--; if (R.hearts <= 0) R.over = 'lost'; else if (n.kind !== 'final') R.at = null; return; }
  R.wins++; if (n.kind === 'final') { R.over = 'won'; return; }
  const cash = 25 + R.row * 2 + (n.kind === 'rival' ? 20 : 0) + (R.gear.includes('tickets') ? 20 : 0); R.cash += cash;
  R.at = 'reward'; R.offer = { cash, cards: cardsFor(R, 3, n.kind === 'rival' ? 0.2 : 0), gear: n.kind === 'rival' ? gears(R, 2) : null, sigs: SIG_WINS.includes(R.wins) ? sigsFor(R, 3) : null };
}
export const SIG_WINS = [1, 3, 5]; // wins that earn another signature
function sigsFor(R, n) { const pool = Object.keys(SIGS).filter((k) => !R.team.play.s.includes(k)), out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(R) * pool.length), 1)[0]); return out; }
export const leave = (R) => { R.at = null; R.offer = null; };

const PRICE = [35, 55, 85];
export const price = (e) => PRICE[cardOf(e).rare] + (e.endsWith('+') ? 20 : 0);
function cardsFor(R, n, luck = 0) {
  const out = []; let guard = 0;
  while (out.length < n && guard++ < 200) {
    const x = rand(R) - luck, want = x < 0.09 ? 2 : x < 0.4 ? 1 : 0, fav = CLASSES[R.cls].kinds;
    const pool = Object.keys(CARDS).filter((k) => CARDS[k].rare === want && !out.some((o) => o.startsWith(k))).flatMap((k) => (fav.includes(CARDS[k].kind) ? [k, k, k] : [k]));
    const k = choose(R, pool); out.push(rand(R) < 0.04 + R.row * 0.03 ? k + '+' : k);
  }
  return out;
}
function gears(R, n) { const pool = Object.keys(GEAR).filter((k) => !R.gear.includes(k)), out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(R) * pool.length), 1)[0]); return out; }
const shop = (R) => ({ cards: cardsFor(R, 4, 0.08), gear: gears(R, 2), sold: [], cut: 45, up: 45 });
export const GEAR_PRICE = 105;
export const upgradable = (R) => R.deck.map((e, i) => [e, i]).filter(([e]) => !e.endsWith('+'));
export const upgrade = (R, i) => { if (R.deck[i] && !R.deck[i].endsWith('+')) R.deck[i] += '+'; };
export const cut = (R, i) => { if (R.deck.length > 6) R.deck.splice(i, 1); };
export const train = (R, sk, st, n = 1) => { const p = R.team.sk[sk]; if (p) p.st[st] = Math.min(10, p.st[st] + n); };
export const heal = (R, n = 1) => { R.hearts = Math.min(4, R.hearts + n); };

// `need` disables a choice; `do` returns what happened. `then` opens a picker afterwards.
export const EVENTS = [
  { title: 'The zamboni driver', text: 'He leans out of the cab. “Forty bucks and I’ll sharpen everybody’s skates my way.”', opts: [
    { label: 'Pay 40 cash', hint: 'Every skater gains 1 Speed', need: (R) => R.cash >= 40, do: (R) => { R.cash -= 40; for (const i of [0, 1, 2]) train(R, i, 0); return 'The edges hum. Your team flies.'; } },
    { label: 'Ask to drive it', hint: 'Gain a Zamboni Leak card', do: (R) => { R.deck.push('slick+'); return 'You leave a puddle at centre ice. He is impressed.'; } }] },
  { title: 'Outdoor pond', text: 'Kids are playing shinny under a string of lights. They’re one short.', opts: [
    { label: 'Join in', hint: 'Heal 1 heart', do: (R) => { heal(R); return 'You remember why you started playing.'; } },
    { label: 'Give a clinic', hint: 'One skater gains 2 Hands', do: (R) => { const i = Math.floor(rand(R) * 3); train(R, i, 3, 2); return `${R.team.sk[i].name} learns more from the kids than they do.`; } }] },
  { title: 'The bus breaks down', text: 'Steam pours out of the hood. The next rink is a long way off.', opts: [
    { label: 'Push it', hint: 'Every skater gains 1 Power, lose 25 cash on parts', need: (R) => R.cash >= 25, do: (R) => { R.cash -= 25; for (const i of [0, 1, 2]) train(R, i, 2); return 'Leg day. Everyone is furious and stronger.'; } },
    { label: 'Watch old game film', hint: 'Upgrade a card', then: 'upgrade', do: () => 'You rewind the same play eleven times.' }] },
  { title: 'A shady agent', text: 'He slides a business card over. “I can get you anyone. Just don’t ask how.”', opts: [
    { label: 'Take the deal', hint: 'Lose 1 heart, gain a power-up', need: (R) => R.hearts > 1, do: (R) => { R.hearts--; const [g] = gears(R, 1); if (g) R.gear.push(g); return g ? `You got: ${GEAR[g].name}. The locker room is uneasy.` : 'He has nothing you need.'; } },
    { label: 'Throw him out', hint: 'Gain a Send a Message card', do: (R) => { R.deck.push('message+'); return 'The team stands a little taller.'; } }] },
  { title: 'Charity raffle', text: 'First prize is covered by a sheet. It is hockey shaped.', opts: [
    { label: 'Buy a ticket for 20', hint: 'Half the time, win 70', need: (R) => R.cash >= 20, do: (R) => { R.cash -= 20; if (rand(R) < 0.5) { R.cash += 70; return 'Your number! 70 cash.'; } return 'You win a commemorative mug. It is chipped.'; } },
    { label: 'Donate your old playbook', hint: 'Remove a card from your deck', then: 'cut', do: () => 'Lighter already.' }] },
  { title: 'Late-night diner', text: 'A retired legend is in the corner booth, drawing plays on a napkin.', opts: [
    { label: 'Buy them pie for 15', hint: 'Gain a rare card', need: (R) => R.cash >= 15, do: (R) => { R.cash -= 15; const k = choose(R, Object.keys(CARDS).filter((c) => CARDS[c].rare === 2)); R.deck.push(k); return `They hand you the napkin: ${CARDS[k].name}.`; } },
    { label: 'Challenge them to a shootout', hint: 'One skater gains 2 Shot', do: (R) => { const i = Math.floor(rand(R) * 3); train(R, i, 1, 2); return `They go five for five in loafers. ${R.team.sk[i].name} takes notes.`; } }] },
];
export { STATS };
