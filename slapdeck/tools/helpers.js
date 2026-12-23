import { createMatch, step, waiting, advance } from '../js/sim.js';
import { coachPick, coachFight } from '../js/ai.js';
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let a = Math.imul(s ^ (s >>> 15), s | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
// Plays a whole match between two computer coaches; `log` collects the inputs.
export function playOut(opts, skill = [0.7, 0.7], log, each) {
  const S = createMatch(opts), r = rng(opts.seed * 31 + 5); let n = 0;
  while (S.phase !== 'over') {
    const w = waiting(S);
    if (w) { const i = [0, 1].map((t) => (w === 'pick' ? coachPick(S, t, skill[t], r) : coachFight(r))); log?.push(i); advance(S, i); }
    step(S); each?.(S);
    if (++n > 60 * 1200) throw new Error(`match never ended: seed ${opts.seed}, phase ${S.phase}, score ${S.score}`);
  }
  S.ticks = n; return S;
}
