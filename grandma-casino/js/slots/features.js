// Feature resolution shared by the simulator. The game screen runs the same steps one at a time with animation.
import { spin, wheelSpin, pickSequence, holdSpinStep, coinPayout } from './engine.js';

export function resolveFreeSpins(m, bet, count, rng = Math.random) {
  let left = count;
  let total = 0;
  let played = 0;
  const sticky = [];
  while (left > 0 && played < 500) {
    left--;
    played++;
    const s = spin(m, bet, rng, { free: true, multiplier: m.feature.multiplier, stickyReels: m.feature.sticky ? sticky : undefined });
    if (m.feature.sticky) for (const r of s.extras.expanded) if (!sticky.includes(r)) sticky.push(r);
    total += s.total;
    if (s.triggers.freeSpins) left += s.triggers.freeSpins;
  }
  return total;
}

export function resolveHoldSpin(m, bet, startCoins, rng = Math.random) {
  const locked = { ...startCoins };
  let respins = m.feature.respins;
  const cells = m.reels * m.rows;
  while (respins > 0 && Object.keys(locked).length < cells) {
    const fresh = holdSpinStep(m, locked, rng);
    if (Object.keys(fresh).length) {
      Object.assign(locked, fresh);
      respins = m.feature.respins;
    } else respins--;
  }
  let total = 0;
  for (const c of Object.values(locked)) total += coinPayout(m, c, bet);
  const grand = Object.keys(locked).length >= cells;
  if (grand) total += Math.round(m.feature.jackpots.grand * bet);
  return { total, grand };
}

export function resolveFeatureTotal(m, bet, s, rng = Math.random) {
  const f = m.feature;
  if (s.triggers.freeSpins) return resolveFreeSpins(m, bet, s.triggers.freeSpins, rng);
  if (s.triggers.wheel) return f.segments[wheelSpin(f.segments, rng)].x * bet;
  if (s.triggers.pick) return pickSequence(f, rng).reduce((a, b) => a + b, 0) * bet;
  if (s.triggers.holdSpin) return resolveHoldSpin(m, bet, s.extras.coins, rng).total;
  return 0;
}
