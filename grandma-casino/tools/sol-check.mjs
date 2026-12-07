// Plays many games by following Hint, to check the rules never break. Run: node grandma-casino/tools/sol-check.mjs
import * as R from '../js/solitaire-rules.js';
let wins = 0, games = 300, bad = 0;
for (let n = 0; n < games; n++) {
  const g = R.newGame(n % 2 === 1);
  let draws = 0;
  for (let step = 0; step < 3000; step++) {
    if (R.canAutoFinish(g)) { let m; while ((m = R.nextAutoMove(g))) R.applyMove(g, m.from, m.to); }
    if (R.isWon(g)) { wins++; break; }
    const h = R.hint(g);
    if (!h) break;
    if (h.type === 'draw') { if (++draws > g.stock.length + g.waste.length + 3) break; R.draw(g); continue; }
    if (!R.legal(g, h.from, h.to)) { bad++; break; }
    R.applyMove(g, h.from, h.to); draws = 0;
  }
  const count = g.stock.length + g.waste.length + g.found.flat().length + g.tab.flat().length;
  if (count !== 52) bad++;
}
console.log(`hint-only autoplay won ${wins}/${games}; rule problems: ${bad}`);
