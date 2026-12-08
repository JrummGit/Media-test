// Word Search puzzles: themed word lists and a grid builder. Pure functions, no screen code.

export const THEMES = [
  { name: 'Las Vegas', e: '🎰', words: ['JACKPOT', 'CASINO', 'DICE', 'CHIPS', 'POKER', 'LUCKY', 'SEVENS', 'NEON', 'CHERRY', 'BONUS', 'WINNER', 'CARDS', 'SLOTS', 'ROULETTE', 'BINGO'] },
  { name: 'In the Garden', e: '🌷', words: ['ROSE', 'TULIP', 'DAISY', 'SEEDS', 'SHOVEL', 'BLOOM', 'GARDEN', 'LILAC', 'VIOLET', 'PANSY', 'IVY', 'FERN', 'PETAL', 'WATER', 'SUNNY'] },
  { name: 'Grandma\'s Kitchen', e: '🥧', words: ['APPLE', 'PIE', 'COOKIE', 'BREAD', 'OVEN', 'BUTTER', 'SUGAR', 'FLOUR', 'GRAVY', 'MUFFIN', 'RECIPE', 'TEAPOT', 'SPOON', 'HONEY', 'CINNAMON'] },
  { name: 'By the Sea', e: '🌊', words: ['OCEAN', 'BEACH', 'SHELL', 'WAVES', 'SAND', 'CRAB', 'DOLPHIN', 'WHALE', 'SAILBOAT', 'ANCHOR', 'PIER', 'TIDE', 'CORAL', 'SEAGULL', 'STARFISH'] },
  { name: 'Birds', e: '🐦', words: ['ROBIN', 'CARDINAL', 'BLUEJAY', 'SPARROW', 'OWL', 'EAGLE', 'FINCH', 'DOVE', 'HAWK', 'WREN', 'PARROT', 'CANARY', 'SWAN', 'HERON', 'PELICAN'] },
  { name: 'Sweet Treats', e: '🍰', words: ['CAKE', 'FUDGE', 'CANDY', 'COBBLER', 'PUDDING', 'TOFFEE', 'SUNDAE', 'DONUT', 'CUPCAKE', 'BROWNIE', 'TART', 'CARAMEL', 'MERINGUE', 'TRUFFLE', 'SHERBET'] },
  { name: 'Christmas', e: '🎄', words: ['SANTA', 'SNOW', 'TINSEL', 'STOCKING', 'REINDEER', 'COCOA', 'CAROLS', 'WREATH', 'GIFTS', 'ANGEL', 'STAR', 'SLEIGH', 'ELVES', 'GARLAND', 'MISTLETOE'] },
  { name: 'Family', e: '💛', words: ['GRANDMA', 'FAMILY', 'HUGS', 'KISSES', 'LOVE', 'DAUGHTER', 'GRANDSON', 'COUSIN', 'BABY', 'HOLIDAY', 'DINNER', 'PHOTOS', 'STORIES', 'LAUGHTER', 'HOME'] },
  { name: 'Flowers', e: '💐', words: ['ORCHID', 'LILY', 'IRIS', 'POPPY', 'PEONY', 'ASTER', 'ZINNIA', 'DAHLIA', 'MARIGOLD', 'LAVENDER', 'MAGNOLIA', 'CAMELLIA', 'SUNFLOWER', 'HIBISCUS', 'BEGONIA'] },
  { name: 'Card Games', e: '🃏', words: ['RUMMY', 'BRIDGE', 'HEARTS', 'SPADES', 'CANASTA', 'EUCHRE', 'POKER', 'CRIBBAGE', 'SOLITAIRE', 'GINRUMMY', 'ACES', 'KING', 'QUEEN', 'JOKER', 'SHUFFLE'] },
  { name: 'Weather', e: '🌦️', words: ['SUNSHINE', 'RAIN', 'CLOUDS', 'THUNDER', 'BREEZE', 'RAINBOW', 'FROST', 'SNOWFLAKE', 'STORM', 'FOGGY', 'HAIL', 'WARM', 'CHILLY', 'DRIZZLE', 'WINDY'] },
  { name: 'Music', e: '🎶', words: ['PIANO', 'VIOLIN', 'SING', 'DANCE', 'WALTZ', 'TRUMPET', 'GUITAR', 'MELODY', 'HARMONY', 'JAZZ', 'CHOIR', 'BANJO', 'DRUMS', 'RECORD', 'RADIO'] },
  { name: 'Pets', e: '🐶', words: ['PUPPY', 'KITTEN', 'BACI', 'LEASH', 'BONE', 'FETCH', 'TREAT', 'COLLAR', 'BASKET', 'GOLDFISH', 'BUNNY', 'PAWS', 'WHISKERS', 'BARK', 'PURR'] },
];

export const LEVELS = {
  easy: { name: 'Easy', size: 9, count: 7, dirs: [[1, 0], [0, 1]] },
  medium: { name: 'Medium', size: 10, count: 8, dirs: [[1, 0], [0, 1], [1, 1], [1, -1]] },
  hard: { name: 'Hard', size: 10, count: 9, dirs: [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] },
};

const LETTERS = 'AAABCDEEEEFGHIIJKLLMNNOOOPRRSSSTTTUVWY';

/** Build a puzzle. Returns { theme, level, size, grid (rows of letters), words: [{word, cells:[[r,c]], found}] }. */
export function newPuzzle(levelKey = 'easy', themeIndex = null, rnd = Math.random) {
  const L = LEVELS[levelKey];
  const ti = themeIndex ?? Math.floor(rnd() * THEMES.length);
  const theme = THEMES[ti];
  for (let attempt = 0; attempt < 50; attempt++) {
    const grid = Array.from({ length: L.size }, () => Array(L.size).fill(''));
    const pool = theme.words.filter((w) => w.length <= L.size).sort(() => rnd() - 0.5);
    const placed = [];
    for (const word of pool) {
      if (placed.length >= L.count) break;
      const spot = place(grid, word, L, rnd);
      if (spot) placed.push({ word, cells: spot, found: false });
    }
    if (placed.length < L.count) continue;
    for (let r = 0; r < L.size; r++) for (let c = 0; c < L.size; c++) if (!grid[r][c]) grid[r][c] = LETTERS[Math.floor(rnd() * LETTERS.length)];
    placed.sort((a, b) => a.word.localeCompare(b.word));
    return { theme: theme.name, themeE: theme.e, themeIndex: ti, level: levelKey, size: L.size, grid, words: placed, hints: 0, started: Date.now() };
  }
  return newPuzzle(levelKey, (ti + 1) % THEMES.length, rnd);
}

function place(grid, word, L, rnd) {
  const n = grid.length;
  const options = [];
  for (const [dc, dr] of L.dirs) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const er = r + dr * (word.length - 1);
        const ec = c + dc * (word.length - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        let ok = true;
        let overlap = 0;
        for (let i = 0; i < word.length; i++) {
          const ch = grid[r + dr * i][c + dc * i];
          if (ch && ch !== word[i]) { ok = false; break; }
          if (ch) overlap++;
        }
        if (ok) options.push({ r, c, dr, dc, overlap });
      }
    }
  }
  if (!options.length) return null;
  // prefer a little crossing over, like a real puzzle book
  const crossing = options.filter((o) => o.overlap > 0);
  const o = crossing.length && rnd() < 0.5 ? crossing[Math.floor(rnd() * crossing.length)] : options[Math.floor(rnd() * options.length)];
  const cells = [];
  for (let i = 0; i < word.length; i++) {
    grid[o.r + o.dr * i][o.c + o.dc * i] = word[i];
    cells.push([o.r + o.dr * i, o.c + o.dc * i]);
  }
  return cells;
}

/** The straight line of cells from a to b, or null if they aren't in a line. */
export function lineCells([r1, c1], [r2, c2]) {
  const dr = Math.sign(r2 - r1);
  const dc = Math.sign(c2 - c1);
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (r1 !== r2 && c1 !== c2 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return null;
  const out = [];
  for (let i = 0; i <= len; i++) out.push([r1 + dr * i, c1 + dc * i]);
  return out;
}

/** Which unfound word (if any) these cells spell, forwards or backwards. */
export function matchWord(p, cells) {
  const key = (cs) => cs.map(([r, c]) => r + ',' + c).join('|');
  const k = key(cells);
  const kr = key([...cells].reverse());
  return p.words.find((w) => !w.found && (key(w.cells) === k || key(w.cells) === kr)) || null;
}

export const isSolved = (p) => p.words.every((w) => w.found);
