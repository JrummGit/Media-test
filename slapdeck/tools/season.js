// Plays whole seasons with a decent computer coach to check the difficulty curve.
// Usage: node tools/season.js [runs per class]
import { playOut } from './helpers.js'; import { parallel } from './parallel.js';
import { CLASSES, cardOf } from '../js/cards.js'; import { defaultTeam } from '../js/teams.js';
import { playOf } from '../js/style.js'; import * as run from '../js/run.js';
const N = +(process.argv[2] ?? 24), jobs = [0, 1, 2].flatMap((d) => Object.keys(CLASSES).flatMap((c) => [0, 1].map((h) => [c, d, h])));
const res = await parallel(import.meta.url, jobs, ([cls, div, h]) => {
  const o = { cups: 0, rows: 0, games: 0, won: 0, final: 0 };
  for (let i = h; i < N; i += 2) {
    const R = run.newRun(cls, { ...defaultTeam(), play: playOf(CLASSES[cls].play) }, div, i * 977 + 5);
    while (!R.over) {
      if (R.at === 'game' || R.at === 'rival' || R.at === 'final') { const m = run.matchOpts(R), S = playOut(m, [0.85, m.skill]); o.games++; o.won += S.win === 0; if (R.at === 'final') o.final++; run.finishGame(R, S.win === 0); continue; }
      if (R.at === 'reward') { const b = R.offer.cards.sort((a, c) => cardOf(c).rare - cardOf(a).rare)[0]; if (R.deck.length < 15) R.deck.push(b); if (R.offer.gear) R.gear.push(R.offer.gear[0]); if (R.offer.sigs) R.team.play.s.push(R.offer.sigs[0]); run.leave(R); continue; }
      if (R.at === 'gear') { R.gear.push(R.offer.gear[0]); run.leave(R); continue; }
      if (R.at === 'rest') { if (R.hearts < 3) run.heal(R); else run.upgrade(R, run.upgradable(R)[0]?.[1]); run.leave(R); continue; }
      if (R.at === 'shop') { if (R.cash > 45) { run.upgrade(R, run.upgradable(R)[0]?.[1]); R.cash -= 45; } if (R.cash > 105) { R.gear.push(R.offer.gear[0]); R.cash -= 105; } run.leave(R); continue; }
      if (R.at === 'event') { const e = run.EVENTS[R.offer.event].opts.find((x) => !x.need || x.need(R)); e.do(R); run.leave(R); continue; }
      const x = run.exits(R); run.enter(R, ...x[i % x.length]);
    }
    o.cups += R.over === 'won'; o.rows += R.row;
  }
  return o;
});
if (res) for (let i = 0; i < jobs.length; i += 2) { const s = (k) => res[i][k] + res[i + 1][k]; console.log(`division ${jobs[i][1] + 1} ${jobs[i][0].padEnd(9)} cups ${(100 * s('cups') / N).toFixed(0)}%  reached final ${(100 * s('final') / N).toFixed(0)}%  games won ${(100 * s('won') / s('games')).toFixed(0)}%  games ${(s('games') / N).toFixed(1)}`); }
