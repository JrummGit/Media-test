// Klondike solitaire rules. Pure functions, no DOM.
// Card: { id, s (suit 0..3: ♠ ♥ ♦ ♣), r (1..13), up }

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const isRed = (c) => c.s === 1 || c.s === 2;

export function newGame(drawThree = false, rng = Math.random) {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ id: s * 13 + r - 1, s, r, up: false });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tab = [[], [], [], [], [], [], []];
  for (let c = 0; c < 7; c++)
    for (let k = 0; k <= c; k++) {
      const card = deck.pop();
      card.up = k === c;
      tab[c].push(card);
    }
  return { stock: deck, waste: [], found: [[], [], [], []], tab, drawThree, moves: 0, elapsed: 0, recycles: 0 };
}

export const top = (pile) => pile[pile.length - 1];

export function canFound(g, card) {
  const f = g.found[card.s];
  return f.length ? top(f).r === card.r - 1 : card.r === 1;
}
export function canTab(g, card, col) {
  const t = top(g.tab[col]);
  if (!t) return card.r === 13;
  return t.up && isRed(t) !== isRed(card) && t.r === card.r + 1;
}

/** The cards that would move if this location is picked up. */
export function pickUp(g, from) {
  if (from.type === 'waste') return g.waste.length ? [top(g.waste)] : [];
  if (from.type === 'found') return g.found[from.s].length ? [top(g.found[from.s])] : [];
  if (from.type === 'tab') {
    const pile = g.tab[from.col];
    if (from.idx < 0 || from.idx >= pile.length || !pile[from.idx].up) return [];
    return pile.slice(from.idx);
  }
  return [];
}

export function legal(g, from, to) {
  const cards = pickUp(g, from);
  if (!cards.length) return false;
  if (to.type === 'found') return cards.length === 1 && from.type !== 'found' && canFound(g, cards[0]) && to.s === cards[0].s;
  if (to.type === 'tab') {
    if (from.type === 'tab' && from.col === to.col) return false;
    return canTab(g, cards[0], to.col);
  }
  return false;
}

/** Apply a move (assumes legal). Returns true if a face-down card was turned over. */
export function applyMove(g, from, to) {
  let cards;
  if (from.type === 'waste') cards = [g.waste.pop()];
  else if (from.type === 'found') cards = [g.found[from.s].pop()];
  else cards = g.tab[from.col].splice(from.idx);
  if (to.type === 'found') g.found[to.s].push(...cards);
  else g.tab[to.col].push(...cards);
  g.moves++;
  if (from.type === 'tab') {
    const t = top(g.tab[from.col]);
    if (t && !t.up) {
      t.up = true;
      return true;
    }
  }
  return false;
}

export function draw(g) {
  if (!g.stock.length) {
    if (!g.waste.length) return false;
    g.stock = g.waste.reverse().map((c) => ({ ...c, up: false }));
    g.waste = [];
    g.recycles++;
    g.moves++;
    return 'recycle';
  }
  const n = g.drawThree ? 3 : 1;
  for (let i = 0; i < n && g.stock.length; i++) {
    const c = g.stock.pop();
    c.up = true;
    g.waste.push(c);
  }
  g.moves++;
  return 'draw';
}

/** Best destination when the player taps a card. */
export function bestTarget(g, from) {
  const cards = pickUp(g, from);
  if (!cards.length) return null;
  const c = cards[0];
  if (cards.length === 1 && from.type !== 'found' && canFound(g, c)) return { type: 'found', s: c.s };
  // tableau: prefer a column that already has cards
  let empty = null;
  for (let col = 0; col < 7; col++) {
    const to = { type: 'tab', col };
    if (!legal(g, from, to)) continue;
    if (g.tab[col].length) return to;
    if (empty == null) empty = to;
  }
  // don't shuffle a king from one empty spot to another
  if (empty && !(from.type === 'tab' && from.idx === 0)) return empty;
  return null;
}

/** A helpful next move, or {type:'draw'}, or null if nothing at all can be done. */
export function hint(g) {
  const moves = [];
  // 1. anything to the foundation (aces & twos first)
  const sources = [];
  if (g.waste.length) sources.push({ type: 'waste' });
  for (let col = 0; col < 7; col++) if (g.tab[col].length) sources.push({ type: 'tab', col, idx: g.tab[col].length - 1 });
  for (const from of sources) {
    const c = pickUp(g, from)[0];
    if (canFound(g, c)) moves.push({ from, to: { type: 'found', s: c.s }, score: 100 - c.r });
  }
  // 2. tableau moves that uncover a face-down card or empty a column for a king
  for (let col = 0; col < 7; col++) {
    const pile = g.tab[col];
    const firstUp = pile.findIndex((c) => c.up);
    if (firstUp < 0) continue;
    const from = { type: 'tab', col, idx: firstUp };
    for (let to = 0; to < 7; to++) {
      if (!legal(g, from, { type: 'tab', col: to })) continue;
      if (firstUp === 0 && !g.tab[to].length) continue; // pointless king shuffle
      moves.push({ from, to: { type: 'tab', col: to }, score: firstUp > 0 ? 60 + firstUp : 30 });
      break;
    }
  }
  // 3. waste to tableau
  if (g.waste.length) {
    for (let to = 0; to < 7; to++) {
      if (legal(g, { type: 'waste' }, { type: 'tab', col: to })) {
        moves.push({ from: { type: 'waste' }, to: { type: 'tab', col: to }, score: g.tab[to].length ? 40 : 25 });
        break;
      }
    }
  }
  moves.sort((a, b) => b.score - a.score);
  if (moves.length) return moves[0];
  if (g.stock.length || g.waste.length) return { type: 'draw' };
  return null;
}

export const isWon = (g) => g.found.every((f) => f.length === 13);
export const canAutoFinish = (g) => !g.stock.length && !g.waste.length && g.tab.every((p) => p.every((c) => c.up)) && !isWon(g);

/** Next card to send home during auto-finish. */
export function nextAutoMove(g) {
  let best = null;
  for (let col = 0; col < 7; col++) {
    const c = top(g.tab[col]);
    if (c && canFound(g, c) && (!best || c.r < best.c.r)) best = { c, from: { type: 'tab', col, idx: g.tab[col].length - 1 }, to: { type: 'found', s: c.s } };
  }
  return best;
}
