// Everything saved in this browser. Loads defensively: storage may be missing or edited.
import { cleanTeam, cleanSkater, cleanDeck, defaultTeam } from './teams.js';
import { cleanCar, newId, BENCH_MAX } from './career.js';
import { crew, fixStar } from './run.js';
import { cleanPlay } from './style.js';
import { PRESET_DECKS } from './cards.js';
const KEY = 'slapdeck.v1';
let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* start fresh */ }
export const save = {
  team: cleanTeam(d.team),
  bench: (Array.isArray(d.bench) ? d.bench : []).slice(0, BENCH_MAX).map((p) => cleanSkater(p, defaultTeam().sk[0])),
  hall: (Array.isArray(d.hall) ? d.hall : []).filter((h) => h?.p && h.team).slice(0, 80).map((h) => ({ p: cleanSkater(h.p, defaultTeam().sk[0], true), how: String(h.how ?? '').slice(0, 140), club: String(h.club ?? '').slice(0, 30), kind: h.kind === 'retired' ? 'retired' : 'fallen', note: String(h.note ?? '').slice(0, 120), team: (({ name, c, pat, logo }) => ({ name, c, pat, logo }))(cleanTeam(h.team)) })),
  decks: [0, 1, 2].map((i) => ({ name: String(d.decks?.[i]?.name ?? ['Snipers', 'Bruisers', 'Danglers'][i]).slice(0, 16), cards: d.decks?.[i] ? cleanDeck(d.decks[i].cards) : [...Object.entries(PRESET_DECKS).find(([k]) => k === ['Snipers', 'Bruisers', 'Danglers'][i])[1]] })),
  deck: [0, 1, 2].includes(d.deck) ? d.deck : 0,
  run: d.run && typeof d.run === 'object' ? d.run : null,
  cups: d.cups | 0, div: d.div | 0, mute: !!d.mute, speed: [1, 2, 4].includes(d.speed) ? d.speed : 1, seen: !!d.seen,
  quick: d.quick && typeof d.quick === 'object' ? d.quick : { club: 0, lvl: 1, shifts: 6 },
};
// Your club outlives any one season. After anything happens in a season, copy it back here.
export function mirror(R) {
  save.hall.unshift(...(R.fallen ?? []).splice(0).map((h) => ({ ...h })));
  const old = new Map([...save.team.sk, ...save.bench].map((p) => [p.car.id, p])), back = (p) => { const o = old.get(p.car.id), q = { ...(o ?? p), st: o ? o.st : (p.st0 ?? p.st), car: p.car }; delete q.st0; return q; };
  if (!crew(R).some((p) => old.has(p.car.id))) return; // you have loaded a different club since
  save.team = { ...save.team, sk: R.team.sk.map(back), star: R.team.star }; save.bench = R.bench.map(back);
}
// Names and looks edited mid-season show up straight away. Stats and traits wait for the next one.
export function dress(R) { for (const p of crew(R)) { const o = [...save.team.sk, ...save.bench].find((q) => q.car.id === p.car.id); if (o) for (const k of ['name', 'num', 'skin', 'hair', 'hairc', 'head', 'beard']) p[k] = o[k]; } R.team = { ...R.team }; }
export const inSeason = () => !!save.run && !save.run.over && crew(save.run).some((p) => save.team.sk.some((q) => q.car.id === p.car.id));
function name() { for (const p of [...save.team.sk, ...save.bench]) p.car.id ||= newId(Math.random); if (save.team.sk.some((p) => p.car.star) || !save.bench.some((p) => p.car.star)) save.team.sk.forEach((p, i) => { p.car.star = i === save.team.star; }); }
export const persist = () => { name(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const lean = (t) => ({ ...t, sk: t.sk.map(({ car, ...p }) => (void car, p)) }); // a team without its skaters' life stories
export const teamCode = (t) => 'SLAP1.' + btoa(unescape(encodeURIComponent(JSON.stringify(lean(t)))));
export function readCode(s) { try { const m = /SLAP1\.([A-Za-z0-9+/=]+)/.exec(s); return m ? cleanTeam(JSON.parse(decodeURIComponent(escape(atob(m[1]))))) : null; } catch { return null; } }
name();
// Seasons begun by an older version: fill in what they lack, and restart any game that was under way.
if (save.run && !(save.run.v >= 3)) try {
  const R = save.run, live = R.live; R.v = 3; R.todo = []; R.fallen = []; R.bench = []; R.team.play ??= cleanPlay(null);
  R.team.sk.forEach((p, i) => { p.st0 = [...save.team.sk[i].st]; p.car = cleanCar(save.team.sk[i].car); }); fixStar(R, 0);
  if (live) { live.log = []; live.opts.career = [true, false]; live.opts.teams[0] = R.team; live.opts.teams[1].star ??= 0; }
} catch { save.run = null; }
