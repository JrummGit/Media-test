// Everything saved in this browser. Loads defensively: storage may be missing or edited.
import { cleanTeam, cleanDeck, defaultTeam } from './teams.js';
import { cleanPlay } from './style.js';
import { PRESET_DECKS } from './cards.js';
const KEY = 'slapdeck.v1';
let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* start fresh */ }
export const save = {
  team: d.team ? cleanTeam(d.team) : defaultTeam(),
  decks: [0, 1, 2].map((i) => ({ name: String(d.decks?.[i]?.name ?? ['Snipers', 'Bruisers', 'Danglers'][i]).slice(0, 16), cards: d.decks?.[i] ? cleanDeck(d.decks[i].cards) : [...Object.entries(PRESET_DECKS).find(([k]) => k === ['Snipers', 'Bruisers', 'Danglers'][i])[1]] })),
  deck: [0, 1, 2].includes(d.deck) ? d.deck : 0,
  run: d.run && typeof d.run === 'object' ? d.run : null,
  cups: d.cups | 0, div: d.div | 0, mute: !!d.mute, speed: [1, 2, 4].includes(d.speed) ? d.speed : 1, seen: !!d.seen,
  quick: d.quick && typeof d.quick === 'object' ? d.quick : { club: 0, lvl: 1, shifts: 6 },
};
// Seasons begun before playstyles existed: add one, and restart any game that was under way.
if (save.run && save.run.v !== 2 && save.run.team) { save.run.v = 2; save.run.team.play = cleanPlay(null); if (save.run.live) save.run.live.log = []; if (save.run.live?.opts?.teams) save.run.live.opts.teams[0] = save.run.team; }
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const teamCode = (t) => 'SLAP1.' + btoa(unescape(encodeURIComponent(JSON.stringify(t))));
export function readCode(s) { try { const m = /SLAP1\.([A-Za-z0-9+/=]+)/.exec(s); return m ? cleanTeam(JSON.parse(decodeURIComponent(escape(atob(m[1]))))) : null; } catch { return null; } }
