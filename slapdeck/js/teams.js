// Teams, players, traits and the computer-run clubs.
import { validCard, PRESET_DECKS, DECK_SIZE } from './cards.js';
import { cleanCar } from './career.js';
import { cleanPlay, playOf, SIG_MAX } from './style.js';

export const STATS = ['Speed', 'Shot', 'Power', 'Hands'];
export const STAT_BUDGET = 16;   // points shared between the four stats
export const STAT_MAX = 7;
export const TRAITS = {
  sniper: { name: 'Sniper', text: 'Shots are harder to save.' },
  speedster: { name: 'Speedster', text: 'Hustling drains half the stamina.' },
  enforcer: { name: 'Enforcer', text: 'Harder checks, +25 fight health.' },
  dangler: { name: 'Dangler', text: 'Deke recharges 35% faster.' },
  playmaker: { name: 'Playmaker', text: 'Crisper passes that earn extra Hype.' },
  pest: { name: 'Pest', text: 'Checks steal Hype and stir up Grudge.' },
};
export const GOALIES = {
  butterfly: { name: 'Butterfly', text: 'Covers more net, moves slower.' },
  acrobat: { name: 'Acrobat', text: 'Very quick, covers less net.' },
  handler: { name: 'Puck handler', text: 'Fast outlet passes, saves earn more Hype.' },
};
export const SKINS = ['#f6d3b3', '#e8b48c', '#c98a5e', '#9a6240', '#6b4129', '#7fb069', '#8fa8d8'];
export const HAIRC = ['#2a1d1a', '#6b3f22', '#b9702f', '#e8c35a', '#c9402f', '#d8d8e0', '#3fa7a0', '#b45bb8'];
export const HAIRS = ['Short', 'Long', 'Mullet', 'Ponytail', 'Mohawk', 'Bald'];
export const HEADS = ['Helmet', 'Visor', 'Bare', 'Toque', 'Headband', 'Viking', 'Crown'];
export const BEARDS = ['None', 'Stubble', 'Full beard', 'Moustache'];
export const PATTERNS = ['Solid', 'Stripes', 'Yoke', 'Halves', 'Sash', 'Hoops'];
// 7x7 crests, one string of rows each
export const LOGOS = {
  Star: '...#... ...#... ####### .#####. ..###.. .##.##. .#...#.',
  Bolt: '...###. ..###.. .###... ######. ..###.. .###... .#.....',
  Skull: '.#####. ####### #..#..# ####### .##.##. .#####. .#.#.#.',
  Flame: '...#... ..##... ..###.. .####.# ####### ###.### .##.##.',
  Leaf: '...#... .#.#.#. ####### .#####. ####### ..###.. ...#...',
  Crown: '....... #..#..# ##.#.## ####### ####### ####### .......',
  Fish: '....... .###..# ####.## #.##### ####.## .###..# .......',
  Paw: '.#...#. ##.#.## #..#..# ..###.. .#####. .#####. ..#.#..',
  Heart: '.##.##. ####### ####### ####### .#####. ..###.. ...#...',
  Moon: '..###.. .###... ###.... ###.... ###.... .###..# ..####.',
};
export const LOGO_NAMES = Object.keys(LOGOS);
export const THEMES = ['arena', 'pond', 'neon', 'temple'];

const P = (name, num, st, trait, look) => ({ name, num, st, trait, skin: look[0], hair: look[1], hairc: look[2], head: look[3], beard: look[4] });
const G = (name, num, style, skin) => ({ name, num, style, skin });

export const defaultTeam = () => ({
  name: 'Northgate Comets', abbr: 'COM', c: ['#2459c9', '#f4f1e4', '#f2b632'], pat: 1, logo: 0,
  sk: [P('Marlow', 9, [5, 4, 3, 4], 'dangler', [1, 1, 3, 0, 0]), P('Brick', 44, [3, 3, 7, 3], 'enforcer', [3, 0, 0, 1, 2]), P('Sable', 17, [4, 6, 2, 4], 'sniper', [4, 3, 0, 4, 0])],
  g: G('Oona', 31, 'butterfly', 0), play: playOf('Balanced'), star: 0,
});

export const CLUBS = [
  { name: 'Puddle Pond Ducks', abbr: 'DUK', c: ['#4f9d54', '#f7e8a4', '#e2792c'], pat: 0, logo: 6, theme: 'pond', deck: 'Danglers', blurb: 'Mostly here for the snacks.',
    play: { d: [1, -1, -1, -1, 1], r: ['free', 'anchor', 'finisher'], s: ['comeback', 'hot'] },
    sk: [P('Quill', 8, [4, 3, 3, 4], 'playmaker', [0, 0, 1, 3, 0]), P('Mudge', 22, [3, 3, 5, 3], 'pest', [2, 2, 2, 0, 1]), P('Dab', 5, [4, 4, 2, 4], 'speedster', [1, 4, 3, 2, 0])], g: G('Waddle', 1, 'acrobat', 1) },
  { name: 'Rivet City Foundry', abbr: 'RIV', c: ['#8a4b2c', '#d9d2c0', '#2b2a30'], pat: 2, logo: 3, theme: 'arena', deck: 'Bruisers', blurb: 'They hit first and also second.',
    play: { d: [-1, 0, 1, 2, 0], r: ['hunter', 'free', 'free'], s: ['blood', 'heavy'] },
    sk: [P('Anvil', 77, [2, 3, 7, 3], 'enforcer', [1, 5, 0, 1, 2]), P('Torque', 6, [3, 4, 6, 3], 'enforcer', [3, 0, 0, 0, 3]), P('Cinder', 13, [5, 4, 4, 3], 'pest', [2, 3, 4, 4, 0])], g: G('Boiler', 30, 'butterfly', 2) },
  { name: 'Neon Harbour Volt', abbr: 'VLT', c: ['#d5338f', '#1fd1c8', '#1c1840'], pat: 4, logo: 1, theme: 'neon', deck: 'Danglers', blurb: 'Fast, loud, allergic to defence.',
    play: { d: [0, 2, 1, -1, 2], r: ['free', 'free', 'finisher'], s: ['solo', 'glass'] },
    sk: [P('Zip', 99, [7, 3, 1, 5], 'speedster', [4, 4, 6, 2, 0]), P('Arcade', 64, [5, 4, 2, 5], 'dangler', [2, 1, 7, 1, 0]), P('Static', 21, [6, 5, 2, 3], 'sniper', [0, 0, 5, 4, 1])], g: G('Glitch', 0, 'acrobat', 3) },
  { name: 'Saint Orrin Monks', abbr: 'ORR', c: ['#6b4fa0', '#ece6d2', '#c9a13b'], pat: 5, logo: 9, theme: 'temple', deck: 'The Trap', blurb: 'Patience is a weapon.',
    star: 1, play: { d: [1, -1, -2, -2, -1], r: ['free', 'free', 'anchor'], s: ['bend', 'pounce'] },
    sk: [P('Hush', 4, [4, 3, 4, 5], 'playmaker', [3, 5, 0, 2, 2]), P('Vesper', 12, [4, 5, 3, 4], 'sniper', [1, 5, 0, 2, 0]), P('Tome', 40, [3, 3, 6, 4], 'pest', [4, 5, 0, 2, 2])], g: G('Abbot', 33, 'butterfly', 1) },
  { name: 'Grimhold Reapers', abbr: 'GRM', c: ['#24262e', '#e6e6e6', '#b8242c'], pat: 3, logo: 2, theme: 'arena', deck: 'Bruisers', blurb: 'Rivals. They remember last year.',
    star: 2, play: { d: [0, 1, 2, 2, 0], r: ['free', 'hunter', 'net'], s: ['villain', 'blood'] },
    sk: [P('Grave', 66, [4, 4, 6, 2], 'enforcer', [0, 2, 0, 0, 1]), P('Hex', 13, [5, 5, 3, 3], 'pest', [6, 1, 5, 2, 0]), P('Omen', 88, [4, 6, 3, 3], 'sniper', [2, 4, 4, 2, 3])], g: G('Coffin', 35, 'handler', 6) },
  { name: 'Emberfall Drakes', abbr: 'EMB', c: ['#c7341f', '#f6a821', '#3a1420'], pat: 2, logo: 3, theme: 'temple', deck: 'Snipers', blurb: 'Every shot leaves a scorch mark.',
    play: { d: [0, 2, 0, 0, 1], r: ['finisher', 'free', 'net'], s: ['volume', 'glass'] },
    sk: [P('Scorch', 10, [4, 7, 2, 3], 'sniper', [5, 4, 4, 2, 0]), P('Flint', 27, [5, 5, 3, 3], 'speedster', [2, 0, 2, 4, 1]), P('Kiln', 55, [3, 5, 5, 3], 'enforcer', [3, 5, 0, 0, 2])], g: G('Ash', 29, 'acrobat', 4) },
  { name: 'Fjordheim Ravagers', abbr: 'FJD', c: ['#2f6f8f', '#dfe9ee', '#b5862b'], pat: 1, logo: 7, theme: 'pond', deck: 'Chaos', blurb: 'Rivals. The horns are load-bearing.',
    star: 1, play: { d: [-2, 1, 1, 1, 2], r: ['free', 'net', 'free'], s: ['grind', 'villain'] },
    sk: [P('Skald', 7, [4, 4, 5, 3], 'pest', [0, 1, 3, 5, 2]), P('Ulf', 91, [3, 4, 7, 2], 'enforcer', [1, 1, 4, 5, 2]), P('Runa', 3, [5, 5, 3, 3], 'playmaker', [0, 3, 3, 5, 0])], g: G('Troll', 32, 'butterfly', 5) },
  { name: 'The Gilded Dynasty', abbr: 'GLD', c: ['#e3b23c', '#5a1a3a', '#fff6d8'], pat: 5, logo: 5, theme: 'arena', deck: 'Snipers', boss: true, blurb: 'Eleven straight Cups. Yours to end.',
    play: { d: [2, 0, 1, 0, 1], r: ['finisher', 'free', 'net'], s: ['tictac', 'hot'] },
    sk: [P('Regent', 1, [5, 6, 4, 5], 'sniper', [1, 0, 3, 6, 0]), P('Duchess', 11, [6, 4, 3, 6], 'dangler', [3, 3, 0, 6, 0]), P('Baron', 50, [4, 4, 7, 4], 'enforcer', [0, 5, 0, 6, 3])], g: G('Monarch', 100 - 1, 'butterfly', 2) },
];
export const clubDeck = (club) => PRESET_DECKS[club.deck];

const int = (v, lo, hi, d = lo) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d);
const str = (v, n, d) => (typeof v === 'string' && v.trim() ? v.replace(/[\p{C}]/gu, '').slice(0, n) : d);
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);

export function cleanSkater(p, d, free = false) {
  p = p && typeof p === 'object' ? p : d;
  const st = STATS.map((_, k) => int(p.st?.[k], 1, free ? 10 : STAT_MAX, 4));
  if (!free) while (st[0] + st[1] + st[2] + st[3] > STAT_BUDGET) st[st.indexOf(Math.max(...st))]--;
  return { name: str(p.name, 12, d.name), num: int(p.num, 0, 99), st, trait: Object.hasOwn(TRAITS, p.trait) ? p.trait : 'sniper',
    skin: int(p.skin, 0, SKINS.length - 1), hair: int(p.hair, 0, HAIRS.length - 1), hairc: int(p.hairc, 0, HAIRC.length - 1), head: int(p.head, 0, HEADS.length - 1), beard: int(p.beard, 0, BEARDS.length - 1), car: cleanCar(p.car) };
}
// Teams arrive from share codes and from other players, so rebuild every field.
// `free` lifts the points budget (season training goes past it).
export function cleanTeam(t, free = false) {
  const d = defaultTeam();
  if (!t || typeof t !== 'object') return d;
  const out = { name: str(t.name, 24, d.name), abbr: str(t.abbr, 3, 'TM').toUpperCase(), c: [0, 1, 2].map((i) => hex(t.c?.[i], d.c[i])), pat: int(t.pat, 0, PATTERNS.length - 1), logo: int(t.logo, 0, LOGO_NAMES.length - 1) };
  out.sk = [0, 1, 2].map((i) => cleanSkater(t.sk?.[i], d.sk[i], free));
  out.star = int(t.star, free ? -1 : 0, 2, 0);
  const g = t.g ?? d.g;
  out.g = { name: str(g.name, 12, d.g.name), num: int(g.num, 0, 99), style: Object.hasOwn(GOALIES, g.style) ? g.style : 'butterfly', skin: int(g.skin, 0, SKINS.length - 1) };
  out.play = cleanPlay(t.play, free ? 9 : SIG_MAX);
  return out;
}
export function cleanDeck(d) {
  const n = {}, out = [];
  for (const e of Array.isArray(d) ? d : []) {
    if (!validCard(e) || e.endsWith('+') || (n[e] = (n[e] || 0) + 1) > 2) continue;
    if (out.push(e) === DECK_SIZE) break;
  }
  return out.length === DECK_SIZE ? out : [...PRESET_DECKS.Snipers];
}
