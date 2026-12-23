// Plays computer-only matches and prints averages. Usage: npm run balance [games] [filter]
import { playOut } from './helpers.js';
import { parallel } from './parallel.js';
import { CLUBS, defaultTeam, clubDeck } from '../js/teams.js';
import { PRESET_DECKS } from '../js/cards.js';
const N = +(process.argv[2] ?? 100), only = (process.argv[3] ?? '').split(',');
const T = defaultTeam(), D = PRESET_DECKS, all = Object.values(D), pair = (i) => [all[i % 5], all[(i / 5 | 0) % 5]], same = [T, T];
const runs = {
  'mirror': (i) => ({ teams: same, decks: pair(i) }),
  'good vs random picks': (i) => ({ teams: same, decks: pair(i), skill: [1, 0] }),
  ...Object.fromEntries([0.3, 0.7, 0.9].map((l) => [`lvl ${l} vs 0.5`, (i) => ({ teams: same, decks: pair(i), lvl: [l, 0.5] })])),
  ...Object.fromEntries(Object.keys(D).map((k) => [`deck ${k}`, (i) => ({ teams: same, decks: [D[k], all[i % 5]] })])),
  ...Object.fromEntries(CLUBS.map((c) => [`club ${c.name}`, (i) => ({ teams: [c, T], decks: [clubDeck(c), all[i % 5]] })])),
};
const CH = 4, jobs = Object.keys(runs).filter((k) => only.some((o) => k.includes(o))).flatMap((k) => Array.from({ length: CH }, (_, c) => [k, c]));
const res = await parallel(import.meta.url, jobs, ([k, c]) => {
  const a = { win: 0, g0: 0, g1: 0, shots: 0, hits: 0, saves: 0, fights: 0, cards: 0, ot: 0, secs: 0 };
  for (let i = c; i < N; i += CH) {
    const { skill, ...o } = runs[k](i), S = playOut({ shifts: 6, seed: i * 7919 + 3, ...o }, skill);
    a.g0 += S.score[0]; a.g1 += S.score[1]; a.win += S.win === 0; a.ot += S.ot > 0; a.secs += S.ticks / 60;
    for (const q of ['shots', 'hits', 'saves', 'fights', 'cards']) a[q] += (S.stats[0][q] + S.stats[1][q]) / (q === 'fights' ? 2 : 1);
  }
  return a;
});
if (res) for (let i = 0; i < jobs.length; i += CH) console.log(jobs[i][0].padEnd(24), Object.keys(res[0]).map((k) => `${k} ${(res.slice(i, i + CH).reduce((n, r) => n + r[k], 0) / N).toFixed(2)}`).join('  '));
