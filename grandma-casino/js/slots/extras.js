// Extra excitement that works on every machine: Mystery Jackpot and the Lucky Meter. Pure math, no DOM.
import { pickWeighted } from './engine.js';

// ---- Mystery Jackpot: can strike on any paid spin. Pick coins until 3 match. ----
export const MYSTERY_CHANCE = 1 / 700;
export const MYSTERY_TIERS = [
  { key: 'mini', name: 'MINI', x: 20, w: 62, color: '#4dd2ff' },
  { key: 'minor', name: 'MINOR', x: 50, w: 26, color: '#7cff6b' },
  { key: 'major', name: 'MAJOR', x: 200, w: 10, color: '#c77dff' },
  { key: 'grand', name: 'GRAND', x: 1000, w: 2, color: '#ffd34d' },
];
export const GRAND_SEED = 25_000_000;

/** Value of a tier at this bet. The Grand is the bigger of 1000× bet and the growing lobby jackpot. */
export function mysteryValue(tierKey, bet, grandPool = 0) {
  const t = MYSTERY_TIERS.find((x) => x.key === tierKey);
  const v = Math.round(t.x * bet);
  return tierKey === 'grand' ? Math.max(v, Math.round(grandPool)) : v;
}

/** Decide the winning tier, then a reveal order where it reaches 3 first and no other tier reaches 3. */
export function mysterySequence(rng = Math.random) {
  const winner = pickWeighted(MYSTERY_TIERS.map((t) => [t.key, t.w]), rng);
  const others = MYSTERY_TIERS.map((t) => t.key).filter((k) => k !== winner);
  const pool = [];
  for (const k of others) {
    const n = Math.floor(rng() * 3); // 0..2 decoys of each other tier
    for (let i = 0; i < n; i++) pool.push(k);
  }
  pool.push(winner, winner);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  pool.push(winner); // the third match always comes last
  return { winner, seq: pool };
}

// ---- Lucky Meter: fills a little on every paid spin; when full, spin the Lucky Bonus wheel. ----
export const METER_SPINS = 100;
export const METER_SEGMENTS = [
  { x: 5, w: 16 }, { x: 10, w: 14 }, { x: 8, w: 15 }, { x: 25, w: 6 },
  { x: 6, w: 16 }, { x: 15, w: 10 }, { x: 50, w: 3 }, { x: 12, w: 12 },
  { x: 7, w: 15 }, { x: 20, w: 8 }, { x: 10, w: 14 }, { x: 100, w: 1, label: 'SUPER' },
];
