// Run: node grandma-casino/tools/sim.mjs [spins]
// Prints how much each machine pays back on average and how often features hit.
import { MACHINES } from '../js/slots/machines.js';
import { spin } from '../js/slots/engine.js';
import { resolveFeatureTotal } from '../js/slots/features.js';

const N = Number(process.argv[2] || 300000);
const bet = 10000;
for (const m of MACHINES) {
  let paid = 0, base = 0, feat = 0, featHits = 0, hits = 0, big = 0;
  for (let i = 0; i < N; i++) {
    const s = spin(m, bet);
    base += s.total;
    let win = s.total;
    if (Object.keys(s.triggers).length) {
      featHits++;
      const f = resolveFeatureTotal(m, bet, s);
      feat += f;
      win += f;
    }
    if (win > 0) hits++;
    if (win >= bet * 10) big++;
    paid += win;
  }
  const pct = (x) => ((x / (N * bet)) * 100).toFixed(1) + '%';
  console.log(`${m.name.padEnd(18)} RTP ${pct(paid)}  (base ${pct(base)}, feature ${pct(feat)})  feature 1 in ${(N / featHits).toFixed(0)}  win rate ${((hits / N) * 100).toFixed(0)}%  big win 1 in ${(N / big).toFixed(0)}`);
}
