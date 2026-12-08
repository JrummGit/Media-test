// Slot math: pure functions, no DOM. Used by the game screen and by tools/sim.mjs.
// All payouts are play coins only. There is no real money anywhere in this app.

export function pickWeighted(entries, rng = Math.random) {
  // entries: array of [value, weight]
  let total = 0;
  for (const [, w] of entries) total += w;
  let x = rng() * total;
  for (const [v, w] of entries) {
    x -= w;
    if (x < 0) return v;
  }
  return entries[entries.length - 1][0];
}

const weightCache = new WeakMap();
function reelEntries(m, reel) {
  let perMachine = weightCache.get(m);
  if (!perMachine) {
    perMachine = [];
    weightCache.set(m, perMachine);
  }
  if (!perMachine[reel]) {
    const entries = [];
    for (const [key, w] of Object.entries(m.weights)) {
      const sym = m.symbols[key];
      if (sym.reels && !sym.reels.includes(reel)) continue;
      const weight = Array.isArray(w) ? w[reel] : w;
      if (weight > 0) entries.push([key, weight]);
    }
    perMachine[reel] = entries;
  }
  return perMachine[reel];
}

export const isWild = (m, key) => !!m.symbols[key]?.wild;
const isSpecial = (m, key) => {
  const s = m.symbols[key];
  return !s || s.scatter || s.bonus || s.coin || s.blank;
};

export function fillerSymbol(m, rng = Math.random) {
  const keys = Object.keys(m.symbols).filter((k) => !m.symbols[k].blank);
  return keys[Math.floor(rng() * keys.length)];
}

export function coinValue(m, rng = Math.random) {
  return pickWeighted(m.feature.coinValues.map((c) => [c, c.w]), rng);
}

/**
 * Make one spin's grid. grid[reel][row] = symbol key.
 * opts.stickyReels: reels that are fully wild (sticky expanding wilds in free spins)
 * opts.free: true during free spins (some machines change weights)
 */
export function generateGrid(m, rng = Math.random, opts = {}) {
  const grid = [];
  const extras = { coins: {}, wildMults: {}, stacked: [], expanded: [], pre: {} };
  for (let r = 0; r < m.reels; r++) {
    const col = [];
    const stack = m.stackWild && m.stackWild.reels.includes(r) && rng() < m.stackWild.chance;
    if (stack || opts.stickyReels?.includes(r)) {
      for (let row = 0; row < m.rows; row++) col.push(m.wildKey);
      if (stack) extras.stacked.push(r);
      grid.push(col);
      continue;
    }
    // Mystery buds sometimes fill a whole reel (more often in free spins)
    if (m.mystery && rng() < (opts.free ? m.mystery.freeStack : m.mystery.stack)) {
      for (let row = 0; row < m.rows; row++) col.push(m.mystery.key);
      grid.push(col);
      continue;
    }
    const entries = reelEntries(m, r);
    for (let row = 0; row < m.rows; row++) {
      let key = pickWeighted(entries, rng);
      let guard = 0;
      while (m.symbols[key].onePerReel && col.includes(key) && guard++ < 20) key = pickWeighted(entries, rng);
      col.push(key);
      if (m.symbols[key].coin) extras.coins[`${r},${row}`] = coinValue(m, rng);
    }
    grid.push(col);
  }
  // Walking wilds stay on the screen for the respin (they've moved one reel left)
  if (opts.fixed) {
    for (const [pos, key] of Object.entries(opts.fixed)) {
      const [r, row] = pos.split(',').map(Number);
      grid[r][row] = key;
      delete extras.coins[pos];
    }
  }
  // Mystery buds all bloom into the same symbol
  if (m.mystery) {
    const cells = findCells(m, grid, (k) => k === m.mystery.key);
    if (cells.length) {
      const into = pickWeighted(m.mystery.reveal, rng);
      for (const [r] of cells) if (!extras.pre[r]) extras.pre[r] = grid[r].slice();
      for (const [r, row] of cells) grid[r][row] = into;
      extras.bloom = { cells, into };
    }
  }
  // Expanding wilds: a wild landing on certain reels fills the whole reel.
  if (m.expandWild) {
    for (const r of m.expandWild.reels) {
      if (grid[r].some((k) => k === m.wildKey) && !grid[r].every((k) => k === m.wildKey)) {
        extras.expanded.push(r);
        extras.pre[r] = grid[r].slice();
        grid[r] = grid[r].map(() => m.wildKey);
      }
    }
  }
  // Free-spin multiplier wilds (243 ways machine)
  if (opts.free && m.freeWildMults) {
    for (let r = 0; r < m.reels; r++)
      for (let row = 0; row < m.rows; row++)
        if (isWild(m, grid[r][row])) extras.wildMults[`${r},${row}`] = pickWeighted(m.freeWildMults, rng);
  }
  return { grid, extras };
}

function wildMultAt(m, grid, extras, r, row) {
  const key = grid[r][row];
  const ext = extras.wildMults?.[`${r},${row}`];
  if (ext) return ext;
  return m.symbols[key].mult || 1;
}

function evalLines(m, grid, extras, bet) {
  const lineBet = bet / m.lines.length;
  const wins = [];
  m.lines.forEach((line, li) => {
    const syms = line.map((row, r) => grid[r][row]);
    const runFor = (target, wildOnly) => {
      let count = 0;
      let mult = 1;
      for (let r = 0; r < syms.length; r++) {
        const s = syms[r];
        const wild = isWild(m, s);
        if (wildOnly ? wild : s === target || wild) {
          count++;
          if (wild) mult *= wildMultAt(m, grid, extras, r, line[r]);
        } else break;
      }
      return { count, mult };
    };
    let best = null;
    // all-wild run
    const wr = runFor(null, true);
    const wildPay = m.symbols[m.wildKey].pays?.[wr.count];
    if (wildPay) best = { sym: m.wildKey, count: wr.count, amount: wildPay * wr.mult * lineBet };
    const first = syms.find((s) => !isWild(m, s));
    if (first && !isSpecial(m, first)) {
      const run = runFor(first, false);
      const pay = m.symbols[first].pays?.[run.count];
      if (pay) {
        const amount = pay * run.mult * lineBet;
        if (!best || amount > best.amount) best = { sym: first, count: run.count, amount };
      }
    }
    if (best && best.amount > 0) {
      best.amount = Math.round(best.amount * (m.payScale || 1));
      best.line = li;
      best.positions = line.slice(0, best.count).map((row, r) => [r, row]);
      wins.push(best);
    }
  });
  return wins;
}

function evalWays(m, grid, extras, bet) {
  const unit = bet / m.waysDivisor;
  const wins = [];
  for (const [key, sym] of Object.entries(m.symbols)) {
    if (!sym.pays || sym.wild || isSpecial(m, key)) continue;
    let ways = 1;
    let count = 0;
    const positions = [];
    for (let r = 0; r < m.reels; r++) {
      let w = 0;
      for (let row = 0; row < m.rows; row++) {
        const k = grid[r][row];
        if (k === key) {
          w += 1;
          positions.push([r, row]);
        } else if (isWild(m, k)) {
          w += wildMultAt(m, grid, extras, r, row);
          positions.push([r, row]);
        }
      }
      if (w === 0) break;
      ways *= w;
      count++;
    }
    const pay = sym.pays[count];
    if (pay) {
      const keep = positions.filter(([r]) => r < count);
      wins.push({ sym: key, count, ways, amount: Math.round(pay * ways * unit * (m.payScale || 1)), positions: keep });
    }
  }
  return wins;
}

export function findCells(m, grid, pred) {
  const out = [];
  for (let r = 0; r < m.reels; r++) for (let row = 0; row < m.rows; row++) if (pred(grid[r][row])) out.push([r, row]);
  return out;
}

/** Evaluate a grid. Returns wins and any feature triggers. */
export function evaluate(m, spin, bet, opts = {}) {
  const { grid, extras } = spin;
  const wins = m.mode === 'ways' ? evalWays(m, grid, extras, bet) : evalLines(m, grid, extras, bet);
  let total = wins.reduce((a, w) => a + w.amount, 0);
  const result = { wins, triggers: {} };

  if (m.scatterKey) {
    const cells = findCells(m, grid, (k) => k === m.scatterKey);
    const n = cells.length;
    const sp = m.symbols[m.scatterKey].scatterPays?.[n];
    result.scatter = { cells, count: n, amount: sp ? Math.round(sp * bet) : 0 };
    total += result.scatter.amount;
    const fs = m.feature?.type === 'freeSpins' && m.feature.awards[n];
    if (fs) result.triggers.freeSpins = fs;
  }
  if (m.bonusKey) {
    const cells = findCells(m, grid, (k) => k === m.bonusKey);
    result.bonus = { cells, count: cells.length };
    if (cells.length >= m.feature.trigger) result.triggers[m.feature.type] = true;
  }
  if (m.feature?.type === 'holdSpin') {
    const cells = findCells(m, grid, (k) => m.symbols[k].coin);
    result.coinCells = cells;
    if (cells.length >= m.feature.trigger) result.triggers.holdSpin = true;
  }
  const mult = opts.multiplier || 1;
  if (mult !== 1) {
    for (const w of wins) w.amount *= mult;
    total *= mult;
  }
  result.total = Math.round(total);
  return result;
}

export function spin(m, bet, rng = Math.random, opts = {}) {
  const s = generateGrid(m, rng, opts);
  const res = evaluate(m, s, bet, opts);
  return { ...s, ...res };
}

// ---------- Feature helpers ----------

export function wheelSpin(segments, rng = Math.random) {
  return pickWeighted(segments.map((s, i) => [i, s.w]), rng);
}

/** Pick-em: a list of prize multipliers (of bet). After the last one, the player finds COLLECT. */
export function pickSequence(f, rng = Math.random) {
  const n = pickWeighted(f.picks, rng);
  const out = [];
  for (let i = 0; i < n; i++) out.push(pickWeighted(f.prizes, rng));
  return out;
}

/**
 * Hold & Spin respin. locked: {"r,row": coin}. Returns new coins landed this respin.
 */
export function holdSpinStep(m, locked, rng = Math.random) {
  const fresh = {};
  for (let r = 0; r < m.reels; r++)
    for (let row = 0; row < m.rows; row++) {
      const k = `${r},${row}`;
      if (locked[k]) continue;
      if (rng() < m.feature.respinChance) fresh[k] = coinValue(m, rng);
    }
  return fresh;
}

/** Walking wilds: every wild on the screen steps one reel to the left for a free respin (off the edge, it's gone). */
export function nextWalkers(m, grid) {
  return findCells(m, grid, (k) => isWild(m, k)).filter(([r]) => r > 0).map(([r, row]) => [r - 1, row]);
}

/** Cascades: winning symbols pop, the rest drop down, and new ones fall in from the top. */
export function cascadeStep(m, grid, removeCells, rng = Math.random) {
  const rm = new Set(removeCells.map(([r, row]) => r + ',' + row));
  const out = [];
  const fresh = [];
  for (let r = 0; r < m.reels; r++) {
    const keep = grid[r].filter((k, row) => !rm.has(r + ',' + row));
    const adds = [];
    const entries = reelEntries(m, r);
    while (adds.length + keep.length < m.rows) {
      let key = pickWeighted(entries, rng);
      let guard = 0;
      while (m.symbols[key].onePerReel && (keep.includes(key) || adds.includes(key)) && guard++ < 20) key = pickWeighted(entries, rng);
      adds.push(key);
    }
    adds.forEach((_, row) => fresh.push([r, row]));
    out.push([...adds, ...keep]);
  }
  return { grid: out, fresh };
}

/** Skee-Ball: which ring each ball rolls into. */
export function skeeSequence(f, balls, rng = Math.random) {
  return Array.from({ length: balls }, () => pickWeighted(f.rings.map((x, i) => [i, x.w]), rng));
}

/** World Trip board game: roll the dice and travel around the board collecting prizes. */
export function boardSequence(f, rng = Math.random) {
  const n = f.spaces.length;
  let pos = 0;
  let rolls = f.rolls;
  let sum = 0;
  let mult = 1;
  const moves = [];
  while (rolls > 0 && moves.length < 40) {
    rolls--;
    const d = 1 + Math.floor(rng() * 6);
    let np = pos + d;
    let passed = false;
    if (np >= n) {
      np -= n;
      passed = true;
      sum += f.spaces[0].x;
    }
    pos = np;
    const sp = f.spaces[pos];
    if (sp.t === 'coin' || sp.t === 'jackpot') sum += sp.x;
    else if (sp.t === 'mult') mult = Math.min(f.maxMult, mult + 1);
    else if (sp.t === 'roll') rolls++;
    moves.push({ d, pos, passed, sum, mult, rolls });
  }
  return { moves, total: sum * mult };
}

export function coinPayout(m, coin, bet) {
  if (coin.jackpot) return Math.round(m.feature.jackpots[coin.jackpot] * bet);
  return Math.round(coin.x * bet);
}
