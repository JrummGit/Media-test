// Run: node grandma-casino/tools/sim.mjs [spins]
// Prints how much each machine pays back on average (including Mystery Jackpot and Lucky Meter) and how often features hit.
import { MACHINES } from '../js/slots/machines.js';
import { wheelSpin } from '../js/slots/engine.js';
import { resolveFeatureTotal, playSpin } from '../js/slots/features.js';
import { MYSTERY_CHANCE, mysterySequence, mysteryValue, METER_SPINS, METER_SEGMENTS } from '../js/slots/extras.js';

const N = Number(process.argv[2] || 300000);
const only = process.argv[3];
const bet = 10000;
for (const m of MACHINES.filter((x) => !only || only.split(',').includes(x.id))) {
  let paid = 0, base = 0, feat = 0, featHits = 0, hits = 0, big = 0, extra = 0;
  for (let i = 0; i < N; i++) {
    const p = playSpin(m, bet);
    base += p.total;
    let win = p.total;
    if (p.trig) {
      featHits++;
      const f = resolveFeatureTotal(m, bet, p.trig);
      feat += f;
      win += f;
    }
    if (Math.random() < MYSTERY_CHANCE) extra += mysteryValue(mysterySequence().winner, bet, 0);
    if ((i + 1) % METER_SPINS === 0) extra += METER_SEGMENTS[wheelSpin(METER_SEGMENTS)].x * bet;
    if (win > 0) hits++;
    if (win >= bet * 10) big++;
    paid += win;
  }
  const pct = (x) => ((x / (N * bet)) * 100).toFixed(1) + '%';
  console.log(`${m.name.padEnd(18)} RTP ${pct(paid + extra)}  (base ${pct(base)}, feature ${pct(feat)}, jackpot+meter ${pct(extra)})  feature 1 in ${(N / featHits).toFixed(0)}  win rate ${((hits / N) * 100).toFixed(0)}%  big win 1 in ${(N / big).toFixed(0)}`);
}
