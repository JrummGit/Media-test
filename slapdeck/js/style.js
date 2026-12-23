// How a team plays: dials, a job for each skater, signatures, and the style levels that
// cards build up during a match. No option is meant to beat another; tools/balance.js checks.

// Each dial runs from -2 (left word) to 2 (right word). ai.js reads them.
export const DIALS = [
  { name: 'With the puck', lo: 'Carry it', hi: 'Pass it', text: ['Hold on, deke, go through people.', 'Quick passes catch the goalie moving.'] },
  { name: 'Shooting', lo: 'Wait for it', hi: 'Fire away', text: ['Fewer shots, better placed.', 'Shoot from anywhere, accuracy be damned.'] },
  { name: 'Without the puck', lo: 'Protect the net', hi: 'Hunt the puck', text: ['Back off and block the way in.', 'Chase in numbers, leave space behind.'] },
  { name: 'Contact', lo: 'Stick checks', hi: 'Big hits', text: ['Poke the puck loose.', 'Go through the body.'] },
  { name: 'Attack', lo: 'Stay home', hi: 'All in', text: ['Keep someone back to help the goalie.', 'Everybody goes. The goalie is on their own.'] },
];
export const ROLES = {
  free: { name: 'Free', text: 'Plays the team’s style.' },
  finisher: { name: 'Finisher', text: 'Teammates look for them. Shoots more, passes less.' },
  hunter: { name: 'Hunter', text: 'Always chasing the puck. Hits harder, tires slower.' },
  anchor: { name: 'Anchor', text: 'Stays back, steals more and helps the goalie.' },
  net: { name: 'Net-front', text: 'Parks by their goalie, blocking the view.' },
};
export const SIG_MAX = 2; // outside a season
export const SIGS = {
  blood: { name: 'Blood in the Water', icon: 'flame', text: 'Every hit makes your team 3% faster until the shift ends.' },
  tictac: { name: 'Tic-Tac-Toe', icon: 'stick', text: 'Every third pass in a row makes your next shot much harder to save.' },
  bend: { name: 'Bend, Don’t Break', icon: 'wall', text: 'Every save makes your goalie better until the shift ends.' },
  volume: { name: 'Knock Until It Opens', icon: 'puck', text: 'Every saved shot makes your next one harder to save, until you score.' },
  heavy: { name: 'Slow and Heavy', icon: 'train', text: 'Checks hit 45% harder. Your team is 3% slower.', mod: { check: 1.45, speed: 0.97 } },
  glass: { name: 'Glass Cannon', icon: 'burst', text: 'Shots are 16% harder. Your goalie is 4% worse.', mod: { shot: 1.16, goalie: 0.96 } },
  pounce: { name: 'Pounce', icon: 'wing', text: 'Poke the puck loose and your team sprints for 2 seconds.' },
  hot: { name: 'Hot Hand', icon: 'star', text: 'Anyone who scores is faster and deadlier for the rest of the game.' },
  villain: { name: 'Love to Be Hated', icon: 'skull', text: '+30 fight health. Win a fight: 2 more Energy next shift.' },
  comeback: { name: 'Never Say Die', icon: 'heart', text: 'While you’re losing: 8% faster and 1 more card.' },
  solo: { name: 'One-Skater Show', icon: 'skate', text: 'The longer one skater holds the puck, the faster they get.' },
  grind: { name: 'Wear Them Down', icon: 'swap', text: 'Your team gets 1.5% faster with every shift played.' },
};
// Play cards of a kind to level that style up for the rest of the match.
export const STYLE = {
  hit: { name: 'Hit', icon: 'fist', text: 'checks hit 15% harder', mod: ['check', 0.15] },
  shot: { name: 'Shot', icon: 'eye', text: 'shots are faster and harder to save', mod: ['shot', 0.08] },
  skill: { name: 'Finesse', icon: 'skate', text: 'your team is 1.5% faster', mod: ['speed', 0.015] },
  def: { name: 'Defence', icon: 'shield', text: 'your goalie is 6% better', mod: ['goalie', 0.06] },
  chaos: { name: 'Chaos', icon: 'burst', text: 'you earn Hype 25% faster', mod: ['hype', 0.25] },
};
export const STEPS = [3, 6, 10];
export const levelOf = (n) => STEPS.filter((s) => n >= s).length;

// Ready-made playstyles to start from.
export const PLAYS = {
  'Balanced': { d: [0, 0, 0, 0, 0], r: ['free', 'free', 'free'], s: ['hot', 'grind'] },
  'Demolition': { d: [-1, 0, 1, 2, 0], r: ['free', 'hunter', 'free'], s: ['blood', 'heavy'] },
  'Tic-tac-toe': { d: [2, -1, 0, -1, 1], r: ['free', 'free', 'finisher'], s: ['tictac', 'pounce'] },
  'Run and gun': { d: [0, 2, 1, 0, 1], r: ['free', 'net', 'finisher'], s: ['volume', 'glass'] },
  'Shutdown': { d: [0, -1, -2, -1, -2], r: ['free', 'anchor', 'free'], s: ['bend', 'pounce'] },
  'One-skater show': { d: [-2, 0, 0, 0, -1], r: ['finisher', 'anchor', 'free'], s: ['solo', 'hot'] },
};
const copy = (p) => ({ d: [...p.d], r: [...p.r], s: [...p.s] });
export const playOf = (name) => copy(PLAYS[name]);
export const cleanDials = (d, or = [0, 0, 0, 0, 0]) => DIALS.map((_, i) => { const v = Array.isArray(d) ? d[i] : NaN; return Number.isInteger(v) ? Math.max(-2, Math.min(2, v)) : or[i]; });
export function cleanPlay(p, max = SIG_MAX) {
  if (!p || typeof p !== 'object') return playOf('Balanced');
  const s = [...new Set(Array.isArray(p.s) ? p.s : [])].filter((k) => typeof k === 'string' && Object.hasOwn(SIGS, k)).slice(0, max);
  return { d: cleanDials(p.d), r: [0, 1, 2].map((i) => (typeof p.r?.[i] === 'string' && Object.hasOwn(ROLES, p.r[i]) ? p.r[i] : 'free')), s };
}
// The two strongest leanings, in words.
export function describe(d) {
  const top = d.map((v, i) => [v, i]).filter(([v]) => v).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]) || a[1] - b[1]).slice(0, 2);
  return top.map(([v, i]) => DIALS[i][v > 0 ? 'hi' : 'lo']).join(', ') || 'Balanced';
}
