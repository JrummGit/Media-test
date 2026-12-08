// Feature resolution shared by the simulator. The game screen runs the same steps one at a time with animation.
import { spin, evaluate, wheelSpin, pickSequence, holdSpinStep, coinPayout, nextWalkers, cascadeStep, skeeSequence, boardSequence, findCells } from './engine.js';

export const emptyExtras = () => ({ coins: {}, wildMults: {}, stacked: [], expanded: [], pre: {} });
export const cascadeMult = (m, step) => m.cascade.mults[Math.min(step, m.cascade.mults.length - 1)];

/**
 * One paid spin, including the free extras that follow it on some machines:
 * walking-wild respins and cascades. Returns every step, the total and the first feature trigger.
 */
export function playSpin(m, bet, rng = Math.random, opts = {}) {
  const first = spin(m, bet, rng, opts);
  const steps = [first];
  let total = first.total;
  let trig = Object.keys(first.triggers).length ? first : null;
  if (m.cascade) {
    let cur = first;
    for (let i = 1; cur.wins.length && i < 25; i++) {
      const rm = [];
      cur.wins.forEach((w) => rm.push(...w.positions));
      const { grid, fresh } = cascadeStep(m, cur.grid, rm, rng);
      const extras = emptyExtras();
      const mult = (opts.multiplier || 1) * cascadeMult(m, i);
      const res = evaluate(m, { grid, extras }, bet, { multiplier: mult });
      cur = { grid, extras, ...res, fresh, removed: rm, cascade: i, mult };
      steps.push(cur);
      total += cur.total;
      if (!trig && Object.keys(cur.triggers).length) trig = cur;
    }
  }
  if (m.walkWild && !opts.free) {
    let walkers = nextWalkers(m, first.grid);
    for (let i = 0; walkers.length && i < 12; i++) {
      const fixed = {};
      for (const [r, row] of walkers) fixed[`${r},${row}`] = m.wildKey;
      const s = spin(m, bet, rng, { ...opts, fixed });
      s.walkers = walkers;
      steps.push(s);
      total += s.total;
      if (!trig && Object.keys(s.triggers).length) trig = s;
      walkers = nextWalkers(m, s.grid);
    }
  }
  return { steps, total, trig };
}

export function resolveFreeSpins(m, bet, count, rng = Math.random) {
  let left = count;
  let total = 0;
  let played = 0;
  let climb = 1;
  const sticky = [];
  while (left > 0 && played < 500) {
    left--;
    played++;
    const s = spin(m, bet, rng, { free: true, multiplier: (m.feature.multiplier || 1) * climb, stickyReels: m.feature.sticky ? sticky : undefined });
    if (m.feature.climb && s.total > 0) climb = Math.min(m.feature.climb, climb + 1);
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
  if (s.triggers.skee) return skeeSequence(f, f.balls[s.bonus.count] || f.balls[3], rng).reduce((a, i) => a + f.rings[i].x, 0) * bet;
  if (s.triggers.board) return boardSequence(f, rng).total * bet;
  return 0;
}
