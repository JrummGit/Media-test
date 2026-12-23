// How much is each card worth? One side plays it every shift, the other plays nothing.
// Prints goal difference per game and win rate. Usage: node tools/cardpower.js [games] [filter]
import { createMatch, step, waiting, advance } from '../js/sim.js';
import { parallel } from './parallel.js';
import { CARDS, PLANS } from '../js/cards.js';
import { defaultTeam } from '../js/teams.js';
const N = +(process.argv[2] ?? 150), only = (process.argv[3] ?? '').split(','), T = defaultTeam();
const jobs = ['nothing', ...PLANS.map((p) => 'plan ' + p.name), ...Object.keys(CARDS)].filter((k) => only.some((o) => k.includes(o)));
const best = { charge: 1, gloves: 1, snap: 2, cannon: 2, ghost: 0 };
const res = await parallel(import.meta.url, jobs, (k) => {
  let diff = 0, win = 0, box = 0;
  for (let i = 0; i < N; i++) {
    const side = i & 1, S = createMatch({ teams: [T, T], decks: [['chirp'], ['chirp']], shifts: 6, seed: i * 101 + 9 });
    while (S.phase !== 'over') {
      if (waiting(S)) {
        const plan = PLANS.findIndex((p) => 'plan ' + p.name === k), me = { p: plan < 0 ? S.dec % 3 : plan, c: [] }, you = { p: S.dec % 3, c: [] };
        if (CARDS[k] && S.phase === 'pick' && !(CARDS[k].kind === 'power' && S.shift)) { S.T[side].hand = [k]; S.T[side].energy = 9; me.c = [[0, best[k] ?? 0]]; }
        advance(S, S.phase === 'fight' ? [{ f: i % 3 }, { f: (i >> 2) % 3 }] : side ? [you, me] : [me, you]);
      }
      step(S);
    }
    diff += S.score[side] - S.score[1 - side]; win += S.win === side; box += S.ot > 0;
  }
  return [k, diff / N, win / N, box / N];
});
if (res) for (const [k, d, w] of res.sort((a, b) => b[1] - a[1])) console.log(k.padEnd(14), `cost ${CARDS[k]?.cost ?? '-'}  goals ${d >= 0 ? '+' : ''}${d.toFixed(2)}  win ${(w * 100).toFixed(0)}%`);
