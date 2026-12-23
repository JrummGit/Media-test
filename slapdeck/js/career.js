// The lives of your skaters: experience, perks, injuries, and how careers end. Careers only
// grow in seasons and only count there, so games against friends stay even. No DOM here, and
// the match reads this too, so nothing random except through the `r` passed in.
export const LEVELS = [8, 20, 38, 62, 95]; // experience needed for each level
export const levelFor = (c) => LEVELS.filter((x) => (c?.xp ?? 0) >= x).length;
export const PERKS = {
  clutch: { name: 'Clutch', icon: 'eye', text: 'Third period, tied or behind: their shots are much harder to save.' },
  iron: { name: 'Iron Jaw', icon: 'shield', text: 'Half as likely to get hurt. +20 fight health.' },
  wheels: { name: 'Wheels', icon: 'skate', text: 'Skates 5% faster.' },
  rocket: { name: 'Rocket', icon: 'bolt', text: 'Shots are 12% harder.' },
  hands: { name: 'Soft Hands', icon: 'glove', text: '+2 Hands.' },
  wrecker: { name: 'Wrecker', icon: 'fist', text: 'Checks hit 20% harder.' },
  thief: { name: 'Pickpocket', icon: 'stick', text: 'Steals the puck far more often.' },
  showtime: { name: 'Showtime', icon: 'horn', text: 'Their goals earn 3 more Hype.' },
  engine: { name: 'Big Engine', icon: 'heart', text: 'Tires half as fast.' },
  mentor: { name: 'Mentor', icon: 'star', text: 'Teammates earn half again as much experience.' },
};
export const HURT_GAMES = 2, BENCH_MAX = 3, RETIRE_AFTER = 3;
const NICKS = { g: ['Lights Out', 'The Sniper', 'Top Shelf', 'Money', 'The Answer'], h: ['The Freight', 'Thunder', 'The Hammer', 'Bonebox', 'Timber'], fw: ['Knuckles', 'The Judge', 'Bare Hands', 'Lefty', 'Trouble'], gp: ['Old Faithful', 'The Rock', 'Steady', 'The Glue', 'Clockwork'] };
const NAMES = 'Bram Tully Odette Kestrel Finch Juno Rook Maple Otis Birdie Hollis Vance Pike Clover Dov Ines Sully Teague Wren Basil Moxie Gord Lark Ziggy Nell Archer Bosco Fern Huck Io Magnus Pip Rosco Soren Tilda Ulla Wick Yara Zeke Echo'.split(' ');
const TRAIT_STAT = { sniper: 1, speedster: 0, enforcer: 2, dangler: 3, playmaker: 3, pest: 2 };

const n0 = (v, hi = 9999) => (Number.isFinite(+v) ? Math.max(0, Math.min(hi, Math.floor(+v))) : 0), text = (v, n) => (typeof v === 'string' ? v.replace(/[\p{C}]/gu, '').slice(0, n) : '');
export function cleanCar(c) {
  c = c && typeof c === 'object' ? c : {};
  const o = { id: text(c.id, 12), star: c.star === true, nick: text(c.nick, 16), hurt: n0(c.hurt, 9), spent: n0(c.spent, 5), log: (Array.isArray(c.log) ? c.log : []).map((l) => text(l, 90)).filter(Boolean).slice(-14) };
  for (const k of ['xp', 'gp', 'g', 'h', 'fw', 'seasons', 'cups']) o[k] = n0(c[k]);
  o.perks = [...new Set(Array.isArray(c.perks) ? c.perks : [])].filter((k) => typeof k === 'string' && Object.hasOwn(PERKS, k)).slice(0, 7);
  return o;
}
export const newId = (r) => Math.floor(r() * 1e9).toString(36) + Math.floor(r() * 1e9).toString(36).slice(0, 4);
const some = (r, a) => a[Math.floor(r() * a.length)];
export const tell = (p, s) => { p.car.log = [...p.car.log, s].slice(-14); };

export function rookie(r, taken = [], teacher = null) {
  const names = NAMES.filter((n) => !taken.includes(n)), trait = some(r, Object.keys(TRAIT_STAT)), st = [3, 3, 3, 3]; st[TRAIT_STAT[trait]] += 2; st[Math.floor(r() * 4)]++;
  const p = { name: some(r, names.length ? names : NAMES), num: 2 + Math.floor(r() * 97), st, trait, skin: Math.floor(r() * 5), hair: Math.floor(r() * 6), hairc: Math.floor(r() * 7), head: Math.floor(r() * 5), beard: Math.floor(r() * 4), car: cleanCar({ id: newId(r) }) };
  if (teacher?.car.perks.length) { const k = some(r, teacher.car.perks); p.car.perks.push(k); tell(p, `Learned ${PERKS[k].name} from ${teacher.name}.`); }
  return p;
}
export function rookies(r, n, taken, teacher) { const out = []; while (out.length < n) out.push(rookie(r, [...taken, ...out.map((p) => p.name)], teacher)); return out; }

// The chance a skater comes out of a game injured. `m` is what happened to them in it.
export const risk = (p, m) => Math.min(0.8, (0.04 + (m?.dn ?? 0) * 0.02 + (m?.fl ?? 0) * 0.2 + (p.car.hurt ? 0.25 : 0) + Math.max(0, p.car.seasons - 3) * 0.04) * (p.car.perks.includes('iron') ? 0.5 : 1));

// One finished game for one skater. Returns what to report.
export function played(p, m, { won, foe, score, boost, r, by }) {
  const c = p.car, was = levelFor(c), first = !c.g; const out = { id: c.id, g: m.g, h: m.h, fw: m.fw };
  c.gp++; c.g += m.g; c.h += m.h; c.fw += m.fw;
  out.xp = Math.round((2 + (won ? 1 : 0) + m.g * 2 + m.fw + m.h * 0.25) * (c.star ? 1.5 : 1) * boost); c.xp += out.xp;
  if (m.g >= 3) tell(p, `${m.g} goals against the ${foe}.`); else if (m.g && first) tell(p, `Scored their first goal, against the ${foe}.`); else if (m.won) tell(p, `Scored the overtime winner against the ${foe}.`);
  if (m.fw) tell(p, `Won a fight against ${m.beat || 'one'} of the ${foe}.`);
  if (levelFor(c) > was) out.up = levelFor(c);
  if (!c.nick && levelFor(c) >= 2) { const k = c.fw >= 4 ? 'fw' : c.g >= c.gp ? 'g' : c.h > c.gp * 5 ? 'h' : 'gp'; c.nick = some(r, NICKS[k]); tell(p, `The room starts calling them “${c.nick}”.`); out.nick = c.nick; }
  if (r() < risk(p, m)) {
    const who = by ? `${by} of the ${foe}` : `the ${foe}`;
    if (c.hurt) { out.over = `Played hurt. Finished by ${who}, ${score}.`; tell(p, `One hit too many, against ${who}.`); } else { c.hurt = HURT_GAMES; out.hurt = true; tell(p, `Hurt by ${who}.`); }
  }
  return out;
}
export const full = (p) => (p.car?.nick ? `${p.name} “${p.car.nick}”` : p.name);
