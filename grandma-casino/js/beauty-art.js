// Drawings of the beauty products (little SVG pictures), so each one has its own color and shape.
let uid = 0;
const GOLD = (id) => `<linearGradient id="g${id}" x1="0" x2="1"><stop offset="0" stop-color="#8a5a00"/><stop offset=".3" stop-color="#ffe680"/><stop offset=".55" stop-color="#d9a021"/><stop offset=".8" stop-color="#fff3a0"/><stop offset="1" stop-color="#8a5a00"/></linearGradient>`;
const SHADE = (id, c) => `<linearGradient id="s${id}" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset=".7" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".7"/></linearGradient>`;
const GLASS = (id, c) => `<linearGradient id="v${id}" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset=".25" stop-color="${c}" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity=".85"/><stop offset=".6" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity=".5"/></linearGradient>`;
const svg = (body, defs) => `<svg viewBox="0 0 100 120" width="100%" height="100%" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;

const DRAW = {
  lipstick(c) {
    const i = ++uid;
    return svg(`
      <path d="M38 22 Q38 10 50 6 L62 12 L62 46 L38 46 Z" fill="url(#s${i})" stroke="#0003" stroke-width="1"/>
      <rect x="34" y="44" width="32" height="14" rx="2" fill="url(#g${i})" stroke="#5a3a00" stroke-width="1"/>
      <rect x="30" y="58" width="40" height="56" rx="4" fill="url(#g${i})" stroke="#5a3a00" stroke-width="1.2"/>
      <rect x="30" y="74" width="40" height="5" fill="#0002"/>
      <circle cx="50" cy="94" r="7" fill="none" stroke="#5a3a00" stroke-width="1.5" opacity=".6"/>`, GOLD(i) + SHADE(i, c));
  },
  perfume(c, shape = 'round', cap = 'gold') {
    const i = ++uid;
    const capFill = cap === 'gold' ? `url(#g${i})` : cap === 'pearl' ? '#fff8ee' : cap;
    const bottles = {
      round: '<circle cx="50" cy="80" r="32" fill="url(#v1)" stroke="#fff8" stroke-width="2"/>',
      tall: '<rect x="30" y="44" width="40" height="72" rx="8" fill="url(#v1)" stroke="#fff8" stroke-width="2"/>',
      faceted: '<path d="M50 42 L80 60 L80 100 L50 118 L20 100 L20 60 Z" fill="url(#v1)" stroke="#fff8" stroke-width="2"/><path d="M50 42 L50 118 M20 60 L80 100 M80 60 L20 100" stroke="#fff4" stroke-width="1"/>',
      heart: '<path d="M50 116 C10 90 14 52 34 50 C44 49 50 58 50 62 C50 58 56 49 66 50 C86 52 90 90 50 116 Z" fill="url(#v1)" stroke="#fff8" stroke-width="2"/>',
      fluted: '<path d="M34 50 Q22 80 30 114 L70 114 Q78 80 66 50 Z" fill="url(#v1)" stroke="#fff8" stroke-width="2"/><path d="M42 54 Q36 84 40 112 M58 54 Q64 84 60 112 M50 52 L50 113" stroke="#fff5" stroke-width="1.4" fill="none"/>',
      square: '<rect x="22" y="50" width="56" height="64" rx="4" fill="url(#v1)" stroke="#fff8" stroke-width="2"/><rect x="32" y="66" width="36" height="22" rx="2" fill="#fff9"/>',
    };
    const neckY = shape === 'round' ? 44 : 38;
    return svg(`
      <rect x="44" y="${neckY}" width="12" height="10" fill="url(#g${i})"/>
      ${(bottles[shape] || bottles.round).replaceAll('url(#v1)', `url(#v${i})`)}
      <ellipse cx="40" cy="${shape === 'round' ? 70 : 70}" rx="5" ry="12" fill="#fff" opacity=".35"/>
      ${shape === 'round' ? `<path d="M50 ${neckY - 20} q16 4 14 20 h-28 q-2 -16 14 -20 Z" fill="${capFill}" stroke="#0003"/>` : `<rect x="38" y="${neckY - 24}" width="24" height="24" rx="${cap === 'pearl' ? 12 : 3}" fill="${capFill}" stroke="#0003"/>`}`,
    GOLD(i) + GLASS(i, c));
  },
  polish(c) {
    const i = ++uid;
    return svg(`
      <rect x="40" y="8" width="20" height="44" rx="4" fill="#1a1a1a"/><rect x="43" y="10" width="4" height="40" rx="2" fill="#fff3"/>
      <path d="M28 56 Q28 50 36 50 L64 50 Q72 50 72 56 L74 106 Q74 116 64 116 L36 116 Q26 116 26 106 Z" fill="url(#v${i})" stroke="#fff8" stroke-width="2"/>
      <ellipse cx="38" cy="80" rx="4" ry="16" fill="#fff" opacity=".4"/>`, GLASS(i, c));
  },
  compact(c, pattern = '') {
    const i = ++uid;
    return svg(`
      <ellipse cx="50" cy="104" rx="40" ry="10" fill="#0003"/>
      <circle cx="50" cy="66" r="40" fill="url(#g${i})" stroke="#5a3a00" stroke-width="1.5"/>
      <circle cx="50" cy="66" r="31" fill="${c}"/>
      <circle cx="50" cy="66" r="31" fill="url(#s${i})" opacity=".55"/>
      ${pattern === 'rose' ? '<path d="M50 52 q10 4 6 14 q-6 8 -14 2 q-6 -8 4 -12 q6 -2 8 4" stroke="#fff9" stroke-width="2.5" fill="none"/>' : pattern === 'star' ? '<path d="M50 48 l5 12 13 1 -10 8 3 13 -11 -7 -11 7 3 -13 -10 -8 13 -1z" fill="#fff8"/>' : '<circle cx="40" cy="56" r="8" fill="#fff6"/>'}`, GOLD(i) + SHADE(i, c));
  },
  palette(colors) {
    const i = ++uid;
    const pans = colors.slice(0, 6).map((col, k) => `<rect x="${18 + (k % 3) * 22}" y="${54 + Math.floor(k / 3) * 26}" width="18" height="20" rx="4" fill="${col}" stroke="#0002"/><rect x="${20 + (k % 3) * 22}" y="${56 + Math.floor(k / 3) * 26}" width="6" height="6" rx="2" fill="#fff5"/>`).join('');
    return svg(`
      <path d="M10 46 L90 46 L80 12 L20 12 Z" fill="#1a1a1a" stroke="url(#g${i})" stroke-width="3"/><rect x="26" y="20" width="48" height="20" rx="3" fill="#fff2"/>
      <rect x="10" y="46" width="80" height="62" rx="6" fill="#1a1a1a" stroke="url(#g${i})" stroke-width="3"/>${pans}`, GOLD(i));
  },
  mascara(c = '#1a1a1a') {
    const i = ++uid;
    return svg(`
      <rect x="40" y="6" width="20" height="40" rx="5" fill="url(#g${i})" stroke="#5a3a00"/>
      <rect x="38" y="44" width="24" height="72" rx="8" fill="${c}" stroke="url(#g${i})" stroke-width="2"/>
      <rect x="42" y="50" width="5" height="60" rx="2.5" fill="#fff3"/>`, GOLD(i));
  },
  jar(c, lid = 'gold') {
    const i = ++uid;
    return svg(`
      <ellipse cx="50" cy="112" rx="36" ry="6" fill="#0003"/>
      <path d="M16 68 L84 68 L80 108 Q80 114 72 114 L28 114 Q20 114 20 108 Z" fill="url(#v${i})" stroke="#fff8" stroke-width="2"/>
      <rect x="14" y="44" width="72" height="26" rx="6" fill="${lid === 'gold' ? `url(#g${i})` : lid}" stroke="#5a3a00" stroke-width="1"/>
      <rect x="20" y="48" width="60" height="5" rx="2" fill="#fff6"/>
      <rect x="32" y="80" width="36" height="16" rx="3" fill="#fff9"/>`, GOLD(i) + GLASS(i, c));
  },
  serum(c) {
    const i = ++uid;
    return svg(`
      <ellipse cx="50" cy="10" rx="10" ry="8" fill="#2a1a10"/><rect x="42" y="12" width="16" height="10" fill="#2a1a10"/>
      <rect x="40" y="22" width="20" height="10" fill="url(#g${i})"/>
      <rect x="28" y="32" width="44" height="84" rx="10" fill="url(#v${i})" stroke="#fff8" stroke-width="2"/>
      <rect x="47" y="34" width="6" height="60" fill="#fff6"/><rect x="34" y="70" width="32" height="18" rx="3" fill="#fff8"/>`, GOLD(i) + GLASS(i, c));
  },
  brushes() {
    const i = ++uid;
    const one = (x, rot, tip) => `<g transform="rotate(${rot} ${x} 110)"><rect x="${x - 3}" y="48" width="6" height="62" rx="3" fill="#2a1a10"/><rect x="${x - 4}" y="38" width="8" height="12" fill="url(#g${i})"/><path d="M${x - 5} 38 Q${x} ${tip} ${x + 5} 38 Z" fill="#f5d6c6" stroke="#0002"/></g>`;
    return svg(`<rect x="22" y="86" width="56" height="30" rx="6" fill="#ffc7d9" stroke="url(#g${i})" stroke-width="3"/>${one(38, -12, 10)}${one(50, 0, 4)}${one(62, 12, 14)}<rect x="22" y="86" width="56" height="30" rx="6" fill="#ffc7d9" opacity=".9"/><text x="50" y="106" text-anchor="middle" font-size="9" font-weight="800" fill="#b03070">PALACE</text>`, GOLD(i));
  },
  handmirror() {
    const i = ++uid;
    return svg(`<rect x="45" y="70" width="10" height="46" rx="5" fill="url(#g${i})" stroke="#5a3a00"/><circle cx="50" cy="42" r="34" fill="url(#g${i})" stroke="#5a3a00"/><circle cx="50" cy="42" r="27" fill="#cfe8ff"/><path d="M34 34 Q42 20 58 22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`, GOLD(i));
  },
  pearls() {
    const beads = [];
    for (let k = 0; k <= 14; k++) {
      const a = Math.PI * (0.1 + 0.8 * (k / 14));
      beads.push(`<circle cx="${50 - Math.cos(a) * 38}" cy="${30 + Math.sin(a) * 70}" r="6.5" fill="url(#p)" stroke="#d8c8b0"/>`);
    }
    return svg(beads.join('') + '<circle cx="50" cy="104" r="9" fill="url(#p)" stroke="#d8c8b0"/>', '<radialGradient id="p" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f5ece0"/><stop offset="1" stop-color="#cbb89c"/></radialGradient>');
  },
  puff(c) {
    const i = ++uid;
    return svg(`<ellipse cx="50" cy="96" rx="40" ry="14" fill="#0002"/><ellipse cx="50" cy="78" rx="42" ry="26" fill="url(#s${i})"/><ellipse cx="50" cy="70" rx="30" ry="12" fill="#fff6"/><path d="M38 60 Q50 40 62 60" stroke="#d9a021" stroke-width="4" fill="none"/><circle cx="50" cy="48" r="5" fill="#ffd34d"/>`, SHADE(i, c));
  },
};

export function productArt(p) {
  const d = DRAW[p.kind];
  return d ? d(p.c, p.shape, p.cap) : '';
}
export function paletteArt(colors) {
  return DRAW.palette(colors);
}
