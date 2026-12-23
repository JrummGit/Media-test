import { CARDS, CLASSES, GEAR, KINDS, RARITY, PRESET_DECKS, DECK_SIZE, cardOf } from './cards.js';
import { CLUBS, STATS, STAT_BUDGET, STAT_MAX, TRAITS, GOALIES, SKINS, HAIRC, HAIRS, HEADS, BEARDS, PATTERNS, LOGO_NAMES, THEMES, clubDeck, cleanTeam, cleanDeck, defaultTeam } from './teams.js';
import { ROLES, SIGS, SIG_MAX, PLAYS, STEPS, playOf, describe } from './style.js';
import * as run from './run.js';
import { save, persist, teamCode, readCode } from './store.js';
import { app, $, esc, cardHTML, btn, dials, sigRow, paint, screen } from './ui.js';
import { icon, crest } from './sprites.js';
import { playMatch, stopMatch, demo } from './match.js';
import { openRoom, newCode, inClaude } from './net.js';
import { wake, sfx, setMute } from './audio.js';

addEventListener('pointerdown', wake); addEventListener('keydown', wake);
const LEVELS = [{ name: 'Rookie', lvl: 0.3, skill: 0.1 }, { name: 'Pro', lvl: 0.45, skill: 0.5 }, { name: 'All-star', lvl: 0.58, skill: 0.8 }, { name: 'Legend', lvl: 0.72, skill: 1 }];
const seed = () => (Math.random() * 2 ** 31) | 0;
let stopDemo = null, room = null;
const page = (title, body, handler, foot = '', back = 'home') => { stopDemo?.(); stopDemo = null; stopMatch(); const keep = $('.body')?.dataset.t === title ? $('.body').scrollTop : 0; screen(`<div class="page"><div class="bar">${btn(back, 'Back', 'plain sm')}<h2>${title}</h2></div><div class="body" data-t="${title}">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</div>`, (a, v, b, e) => { sfx.tap(); if (a === 'home') home(); else handler(a, v, b, e); }); $('.body').scrollTop = keep; };

// --- title ------------------------------------------------------------------
function home() {
  stopDemo?.(); stopMatch(); if (room) { room.leave(); room = null; }
  const R = save.run, live = R && !R.over;
  screen(`<div class="title"><div class="rink"><canvas></canvas></div><div class="veil"></div><div class="front"><div class="logo"><h1>Slap<br>deck</h1><p>Build a deck. Pick your cards. Watch the ice.</p></div>
    <div class="menu">${live ? btn('resume', 'Continue season', 'go wide', `${esc(R.team.abbr)}, stop ${R.row + 1} of ${run.ROWS + 1}`) : btn('season', 'New season', 'go wide', save.cups ? `${save.cups} Cup${save.cups > 1 ? 's' : ''} won` : 'Win the Cup before you run out of hearts')}
    ${btn('quick', 'Quick game')}${btn('friend', 'Play a friend')}${btn('style', 'My playstyle', 'wide', describe(save.team.play.d))}${btn('team', 'My team')}${btn('decks', 'My decks')}${live ? btn('season', 'New season', 'plain sm') : btn('mute', save.mute ? 'Sound: off' : 'Sound: on', 'plain sm')}${btn('help', 'How to play', 'plain sm')}</div></div></div>`,
  (a) => { sfx.tap(); ({ resume: season, season: classes, quick, friend, team: () => editor(), style: () => playstyle(save.team, home), decks, help, mute: () => { setMute(!save.mute); persist(); home(); } })[a]?.(); });
  const d = Object.values(PRESET_DECKS), c = CLUBS[Math.floor(Math.random() * CLUBS.length)]; stopDemo = demo($('.rink canvas'), { teams: [save.team, c], decks: [d[0], clubDeck(c)], shifts: 6, theme: c.theme, seed: seed() });
}

function help() {
  save.seen = true; persist();
  const p = (i, h, t) => `<div class="win row">${icon(i, '#fffaf0', '#0b2338', 4)}<div class="grow stack" style="gap:5px"><h3>${h}</h3><p>${t}</p></div></div>`;
  page('How to play', p('stick', 'You’re the coach', 'You never steer anyone. Before each 14-second shift you choose what your team will do, then watch it happen.') + p('bolt', 'Spend your energy', 'You get 3 Energy and 5 cards a shift. Tap cards to play them; tap again to take them back. Cards you don’t play are swapped for new ones next shift.')
    + p('fist', 'Set your playstyle', 'Five dials decide how your team skates, each skater gets a job, and signatures bend the rules in your favour. There’s no right answer, only what fits your deck. You can turn the dials between shifts.') + p('star', 'Level up a style', `Every card you play counts towards its style. At ${STEPS.join(', ')} cards that style levels up for the rest of the game, so a focused deck snowballs.`) + p('eye', 'Some cards wait', 'Cards with a dashed edge go off at the right moment, like when they carry the puck into your end.')
    + p('star', 'Hype and Grudge', 'Hits, saves, dekes and passes fill your gold Hype bar. Full means 1 extra Energy next shift. Getting hit fills your red Grudge bar. Full means a fight.') + p('glove', 'Fights', 'Fights play themselves. Power, traits, cards and signatures decide who’s left standing. The loser sits for 12 seconds and the winner’s bench gets fired up.')
    + p('skate', 'Players matter', `Speed and Shot are what they sound like. Power wins checks and fights. Hands help with passing, dekes and steals.`), () => {});
}

// --- team editor --------------------------------------------------------------
let tab = 't';
function editor(done = null) {
  const T = save.team, g = tab === 'g', p = g ? T.g : T.sk[+tab], next = (a, i, d) => (i + d + a.length) % a.length, left = () => STAT_BUDGET - p.st.reduce((a, b) => a + b, 0);
  const stepr = (k, l, txt) => `<span>${l}</span><div class="step">${btn(`step:${k},-1`, '‹', 'plain')}<b>${esc(txt)}</b>${btn(`step:${k},1`, '›', 'plain')}</div>`;
  const sw = (k, cols, on) => `<div class="sw">${cols.map((c, i) => `<button data-act="set:${k},${i}" class="${on === i ? 'on' : ''}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>`;
  let h = `<div class="tabs">${[['t', 'Club'], ...T.sk.map((s, i) => [String(i), esc(s.name)]), ['g', esc(T.g.name)]].map(([k, l]) => `<button class="btn sm ${tab === k ? 'on' : ''}" data-act="tab:${k}">${l}</button>`).join('')}</div>`;
  if (tab === 't') h += `<div class="port"><div class="row" style="align-items:end;gap:0;margin-top:14px">${[1, 0, 2, 3].map((i) => `<canvas data-sp="0,${i},2,stand,1.4" data-z="1"></canvas>`).join('')}</div></div>
    <div class="win set"><label for="f-name">Name</label><input id="f-name" type="text" maxlength="24" data-k="name" value="${esc(T.name)}"><label for="f-abbr">Short name</label><input id="f-abbr" type="text" maxlength="3" data-k="abbr" value="${esc(T.abbr)}">${stepr('pat', 'Jersey', PATTERNS[T.pat])}${stepr('logo', 'Crest', LOGO_NAMES[T.logo])}<span>Colours</span><div class="row">${T.c.map((c, i) => `<input id="f-c${i}" type="color" data-k="c${i}" value="${c}" aria-label="Team colour ${i + 1}">`).join('')}${crest(T, 4)}</div></div>
    <div class="win stack"><p>Send this code to a friend, or paste theirs to load it.</p><textarea id="f-code" rows="2" spellcheck="false" aria-label="Team code">${teamCode(T)}</textarea><div class="row">${btn('copy', 'Copy code', 'sm')}${btn('load', 'Load pasted code', 'sm')}</div><p id="msg" class="gold"></p></div>${btn('reset', 'Start over with the default team', 'plain sm')}`;
  else {
    h += `<div class="port"><div class="row"><canvas data-sp="0,${g ? 3 : tab},4,stand,1.25"></canvas><canvas data-sp="0,${g ? 3 : tab},4,${g ? 'save,1.6' : 'stand,-1.57'}"></canvas></div></div>`;
    if (!g) h += `<div class="win stack"><p class="mid">${left() ? `<b class="gold">${left()} point${left() > 1 ? 's' : ''} left</b>` : 'All points spent. Lower something to move them.'}</p><div class="set">${STATS.map((s, i) => `<span>${s}</span><div class="step">${btn(`st:${i},-1`, '−', 'plain', '', p.st[i] <= 1)}<span class="pips" aria-label="${p.st[i]} of ${STAT_MAX}">${Array.from({ length: STAT_MAX }, (_, k) => `<i class="${k < p.st[i] ? 'f' : ''}"></i>`).join('')}</span>${btn(`st:${i},1`, '+', 'plain', '', p.st[i] >= STAT_MAX || !left())}</div>`).join('')}</div></div>
      <div class="list">${Object.entries(TRAITS).map(([k, t]) => `<button class="btn opt sm ${p.trait === k ? 'on' : ''}" data-act="trait:${k}"><span>${t.name}<small>${t.text}</small></span></button>`).join('')}</div>`;
    else h += `<div class="pick">${Object.entries(GOALIES).map(([k, t]) => `<button class="btn opt ${p.style === k ? 'on' : ''}" data-act="style:${k}"><span>${t.name}<small>${t.text}</small></span></button>`).join('')}</div>`;
    h += `<div class="win set"><label for="p-name">Name</label><input id="p-name" type="text" maxlength="12" data-k="p.name" value="${esc(p.name)}"><label for="p-num">Number</label><input id="p-num" type="number" min="0" max="99" inputmode="numeric" data-k="p.num" value="${p.num}"><span>Skin</span>${sw('skin', SKINS, p.skin)}${g ? '' : `${stepr('hair', 'Hair', HAIRS[p.hair])}<span>Hair colour</span>${sw('hairc', HAIRC, p.hairc)}${stepr('head', 'Headgear', HEADS[p.head])}${stepr('beard', 'Beard', BEARDS[p.beard])}`}</div>`;
  }
  const redo = () => { save.team = cleanTeam(save.team); persist(); editor(done); };
  page('My team', h, (a, v, b) => {
    if (a === 'tab') { tab = v; editor(done); $('.body').scrollTop = 0; } else if (a === 'step') { const [k, d] = v.split(','), o = k === 'pat' || k === 'logo' ? T : p, L = { pat: PATTERNS, logo: LOGO_NAMES, hair: HAIRS, head: HEADS, beard: BEARDS }[k]; o[k] = next(L, o[k], +d); redo(); } else if (a === 'set') { const [k, i] = v.split(','); p[k] = +i; redo(); }
    else if (a === 'st') { const [i, d] = v.split(',').map(Number); p.st[i] += d; redo(); } else if (a === 'trait') { p.trait = v; redo(); } else if (a === 'style') { p.style = v; redo(); }
    else if (a === 'copy') copy($('#f-code').value, b); else if (a === 'load') { const t = readCode($('#f-code').value); if (t) { save.team = t; redo(); } else $('#msg').textContent = 'That code doesn’t look right. Copy the whole thing and try again.'; } else if (a === 'reset') { save.team = defaultTeam(); redo(); }
  });
  paint(app, [T]);
  $('.body').onchange = (e) => { const k = e.target.dataset.k; if (!k) return; const v = e.target.value; if (k[0] === 'p') p[k.slice(2)] = k === 'p.num' ? +v : v; else if (/^c\d/.test(k)) T.c[+k[1]] = v; else T[k] = v; redo(); };
}
async function copy(text, b) { try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { const f = $('textarea,.code'); f?.select?.(); b.textContent = 'Press and hold to copy'; } }

// --- playstyle -------------------------------------------------------------------
// T is the team being changed; in a season its signatures are won, not picked.
function playstyle(T, back, won = false) {
  const P = T.play, again = () => { persist(); playstyle(T, back, won); };
  page('Playstyle', `<p>How your team behaves when nobody’s telling them what to do. Pair it with your deck.</p><h3>Start from</h3><div class="tabs">${Object.entries(PLAYS).map(([k, q]) => `<button class="btn sm ${String(q.d) === String(P.d) && String(q.r) === String(P.r) ? 'on' : ''}" data-act="pre:${k}">${k}</button>`).join('')}</div>
    <div class="win stack">${dials(P.d)}</div><h3>Jobs</h3>${T.sk.map((s, i) => `<div class="win row"><canvas data-sp="0,${i},2"></canvas><div class="grow stack" style="gap:6px"><h3>${esc(s.name)}</h3><select data-r="${i}" aria-label="Job for ${esc(s.name)}">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${P.r[i] === k ? 'selected' : ''}>${r.name}</option>`).join('')}</select><p>${ROLES[P.r[i]].text}</p></div></div>`).join('')}
    <h3>Signatures${won ? '' : ` (${P.s.length} of ${SIG_MAX})`}</h3>${won ? `${P.s.map(sigRow).join('') || '<p>None yet.</p>'}<p class="soft">You win more as the season goes on.</p>` : `<p>Pick ${SIG_MAX}. A season starts with only the first one you picked; you win the rest.</p><div class="list">${Object.entries(SIGS).map(([k, s]) => `<button class="btn opt sm ${P.s.includes(k) ? 'on' : ''}" data-act="sig:${k}" aria-pressed="${P.s.includes(k)}">${icon(s.icon, '#ffd25a', '#0b2338', 3)}<span>${s.name}${P.s.includes(k) ? `, ${P.s.indexOf(k) ? '2nd' : '1st'}` : ''}<small>${s.text}</small></span></button>`).join('')}</div>`}`,
  (a, v) => {
    if (a === 'dial') { const [i, n] = v.split(',').map(Number); P.d[i] = n; again(); } else if (a === 'pre') { const q = playOf(v); P.d = q.d; P.r = q.r; if (!won) P.s = q.s; again(); }
    else if (a === 'sig') { if (P.s.includes(v)) P.s = P.s.filter((k) => k !== v); else { if (P.s.length >= SIG_MAX) P.s.shift(); P.s.push(v); } again(); } else if (a === 'back') { persist(); back(); }
  }, btn('back', 'Done', 'go'), 'back');
  paint(app, [T]); $('.body').onchange = (e) => { const i = e.target.dataset.r; if (i === undefined) return; P.r[+i] = e.target.value; again(); };
}

// --- decks ----------------------------------------------------------------------
let draft = null;
function decks() {
  const D = save.decks[save.deck]; draft ??= [...D.cards]; const cnt = (k) => draft.filter((c) => c === k).length, full = draft.length === DECK_SIZE;
  const kinds = Object.keys(KINDS), curve = [0, 1, 2, 3].map((n) => draft.filter((c) => CARDS[c].cost === n).length);
  page('My decks', `<div class="tabs">${save.decks.map((d, i) => `<button class="btn sm ${i === save.deck ? 'on' : ''}" data-act="slot:${i}">${esc(d.name)}</button>`).join('')}</div>
    <p>Used in quick games and against friends. Pick ${DECK_SIZE} cards, up to 2 of each. Tap a card to add it; tap past 2 to take it out.</p>
    <div class="set win"><label for="d-name">Deck name</label><input id="d-name" type="text" maxlength="16" value="${esc(D.name)}"><label for="d-pre">Start from</label><select id="d-pre"><option value="">Choose a ready-made deck</option>${Object.keys(PRESET_DECKS).map((k) => `<option>${k}</option>`).join('')}</select><span>Costs</span><span>${curve.map((n, i) => `${n} cost ${i}`).join(', ')}</span></div>
    ${kinds.map((k) => `<h3>${KINDS[k]}</h3><div class="lib">${Object.keys(CARDS).filter((c) => CARDS[c].kind === k).map((c) => cardHTML(c, { cls: cnt(c) ? 'on' : '', extra: (cnt(c) ? `<b class="cnt">×${cnt(c)}</b>` : '') + `<span class="rar">${CARDS[c].rare ? RARITY[CARDS[c].rare] : ''}</span>` })).join('')}</div>`).join('')}`,
  (a, v) => {
    if (a === 'slot') { draft = null; save.deck = +v; persist(); } else if (a === 'card') { const n = cnt(v); if (n >= 2 || (full && n)) draft = draft.filter((c) => c !== v); else if (full) { sfx.no(); return; } else draft.push(v); } else if (a === 'save') { D.cards = cleanDeck(draft); persist(); sfx.coin(); draft = null; home(); return; } decks();
  }, btn('save', full ? 'Save deck' : `${draft.length} of ${DECK_SIZE} cards`, 'go', '', !full));
  $('#d-name').onchange = (e) => { D.name = e.target.value.trim().slice(0, 16) || 'My deck'; persist(); decks(); }; $('#d-pre').onchange = (e) => { if (PRESET_DECKS[e.target.value]) { draft = [...PRESET_DECKS[e.target.value]]; decks(); } };
}
const deckPick = () => `<div class="win row"><div class="grow"><b>Playstyle: ${describe(save.team.play.d)}</b><br>${save.team.play.s.map((k) => SIGS[k].name).join(', ') || 'No signatures'}</div>${btn('play-style', 'Change', 'sm')}</div><h3>Your deck</h3><div class="tabs">${save.decks.map((d, i) => `<button class="btn sm ${i === save.deck ? 'on' : ''}" data-act="deck:${i}">${esc(d.name)}</button>`).join('')}</div>`;

// --- quick game --------------------------------------------------------------------
function quick() {
  const q = save.quick; q.club = CLUBS[q.club] ? q.club : 0; q.lvl = LEVELS[q.lvl] ? q.lvl : 1; const seg = (k, arr, on) => `<div class="tabs">${arr.map(([v, l]) => `<button class="btn sm ${on === v ? 'on' : ''}" data-act="q:${k},${v}">${l}</button>`).join('')}</div>`;
  page('Quick game', `<h3>Difficulty</h3>${seg('lvl', LEVELS.map((l, i) => [i, l.name]), q.lvl)}<h3>Length</h3>${seg('shifts', [[6, 'Short, 6 shifts'], [9, 'Full, 9 shifts']], q.shifts)}${deckPick()}<h3>Opponent</h3><div class="list">${CLUBS.map((c, i) => `<button class="btn opt ${q.club === i ? 'on' : ''}" data-act="q:club,${i}">${crest(c, 4)}<span>${c.name}<small>${describe(c.play.d)}</small></span></button>`).join('')}</div>`,
    (a, v) => { if (a === 'q') { const [k, x] = v.split(','); q[k] = +x; persist(); quick(); } else if (a === 'deck') { save.deck = +v; persist(); quick(); } else if (a === 'play-style') playstyle(save.team, quick); else if (a === 'play') quickGame(); }, btn('play', 'Face off', 'go'));
}
function quickGame() {
  const q = save.quick, c = CLUBS[q.club], L = LEVELS[q.lvl];
  playMatch({ opts: { teams: [save.team, cleanTeam(c, true)], decks: [save.decks[save.deck].cards, clubDeck(c)], lvl: [0.5, L.lvl], shifts: q.shifts, theme: c.theme, seed: seed() }, seats: [{ type: 'me' }, { type: 'cpu', skill: L.skill }], endButtons: () => `<div class="row">${btn('again', 'Rematch', 'go')}${btn('done', 'Done', 'plain')}</div>`, quitText: 'It won’t be saved', onQuit: (_, a) => (a === 'again' ? quickGame() : quick()) });
}

// --- friends -------------------------------------------------------------------------
let guest = { team: null, deck: 1 };
function friend(msg = '') {
  page('Play a friend', `<div class="win stack"><h3>On two devices</h3><p>One of you makes a room, the other types the code. Both bring your own team and deck. Extra friends can join to watch.</p>${deckPick()}${btn('make', 'Make a room', 'go')}<div class="row"><input id="code" type="text" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Room code" aria-label="Room code">${btn('join', 'Join')}</div><p id="msg" class="gold">${esc(msg)}</p></div>
    <div class="win stack"><h3>On this device</h3><p>Pick your cards, then pass it over. Choices stay hidden until both are in.</p>${btn('pass', 'Pass and play')}</div>`,
  (a, v) => { if (a === 'deck') { save.deck = +v; persist(); friend(); } else if (a === 'play-style') playstyle(save.team, friend); else if (a === 'make') lobby(newCode(), true); else if (a === 'join') { const c = $('#code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) lobby(c, false); else $('#msg').textContent = 'Room codes are 4 letters.'; } else if (a === 'pass') passSetup(); });
}
function passSetup() {
  const T = guest.team;
  page('Pass and play', `<div class="win row">${crest(save.team, 5)}<div class="grow"><h3>${esc(save.team.name)}</h3><p>Coach 1, ${esc(save.decks[save.deck].name)} deck</p></div></div><h3>Coach 2’s team</h3><div class="win stack"><p>Paste a team code, or pick a club below.</p><div class="row"><input id="code2" type="text" placeholder="SLAP1…" aria-label="Team code">${btn('load', 'Load', 'sm')}</div><p id="msg" class="gold"></p></div>
    <h3>Coach 2’s deck</h3><div class="tabs">${Object.keys(PRESET_DECKS).map((k, i) => `<button class="btn sm ${guest.deck === i ? 'on' : ''}" data-act="gd:${i}">${k}</button>`).join('')}</div>${T && !T.club ? `<div class="btn opt on">${crest(T.t, 4)}<span>${esc(T.t.name)}<small>From a team code</small></span></div>` : ''}<div class="list">${CLUBS.map((c, i) => (c.boss ? '' : `<button class="btn opt ${(T ? T.club - 1 : 0) === i ? 'on' : ''}" data-act="gt:${i}">${crest(c, 4)}<span>${c.name}</span></button>`)).join('')}</div>`,
  (a, v) => { if (a === 'friend') friend(); else if (a === 'gd') { guest.deck = +v; passSetup(); } else if (a === 'gt') { guest.team = { club: +v + 1, t: CLUBS[v] }; passSetup(); } else if (a === 'load') { const t = readCode($('#code2').value); if (t) { guest.team = { club: 0, t }; passSetup(); } else $('#msg').textContent = 'That code doesn’t look right.'; } else if (a === 'play') passGame(); }, btn('play', 'Face off', 'go'), 'friend');
}
const passGame = () => playMatch({ opts: { teams: [save.team, cleanTeam(guest.team?.t ?? CLUBS[0])], decks: [save.decks[save.deck].cards, Object.values(PRESET_DECKS)[guest.deck]], shifts: 6, theme: THEMES[Math.floor(Math.random() * 4)], seed: seed() }, seats: [{ type: 'me' }, { type: 'me' }], endButtons: () => `<div class="row">${btn('again', 'Rematch', 'go')}${btn('done', 'Done', 'plain')}</div>`, quitText: 'It won’t be saved', onQuit: (_, a) => (a === 'again' ? passGame() : passSetup()) });

// Online. The host publishes `go` (who plays, both teams and decks, the seed). After that
// each coach only publishes picks, and every device simulates the same match from them.
const inviteLink = (code) => `${location.origin}/#room-${code.toLowerCase()}`;
async function invite(code, b) { // the phone's own share sheet where there is one
  const url = inviteLink(code);
  if (navigator.share) { try { await navigator.share({ title: 'Slapdeck hockey', text: 'Play me at hockey', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { $('#invite').select(); }
}
function fromLink() { const m = /^#room-([a-z]{4})$/i.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname + location.search); lobby(m[1].toUpperCase(), false); return true; }
addEventListener('hashchange', fromLink);
const VER = 2; // raise when the match plays differently: both devices must run the same rules
const cid = (() => { try { return sessionStorage.cid ??= Math.random().toString(36).slice(2, 12); } catch { return Math.random().toString(36).slice(2, 12); } })();
async function lobby(code, host) {
  let mine = null, inGame = false, peers = [], seen = 0, lost = false, hist = { g: 0, i: [] }, shifts = 6; const key = `slapdeck.${code}`;
  try { const o = JSON.parse(sessionStorage.getItem(key)); if (o) ({ hist, host } = o); } catch { /* none */ }
  const keep = () => { try { sessionStorage.setItem(key, JSON.stringify({ hist, host })); } catch { /* fine */ } };
  page('Room ' + code, '<p class="mid">Finding the room…</p>', () => friend());
  try { room?.leave(); room = await openRoom(code, (l) => { if (!l) { lost = true; if (mine && !inGame) draw(); } else { peers = l; lost = false; update(); } }); } catch (e) { room = null; friend(e.message); return; }
  mine = room; const hostPeer = () => peers.find((p) => p.p?.host === 1), byCid = (c) => peers.find((p) => p.p?.cid === c);
  function update() { if (!mine || room !== mine) return; const go = hostPeer()?.p.go; if (go && go.v === VER && Number.isInteger(go.g) && go.g > seen && go.h && go.a && Array.isArray(go.teams) && Array.isArray(go.decks)) start(go); else if (!inGame) draw(); }
  function start(go) {
    seen = go.g; inGame = true; const seat = go.h === cid ? 0 : go.a === cid ? 1 : -1; if (hist.g !== go.g) hist = { g: go.g, i: [], go: host ? go : undefined }; keep(); room.set({ hist: { g: hist.g, i: hist.i } });
    const get = (c) => (i) => { const h = byCid(c)?.p.hist; const v = h?.g === go.g && Array.isArray(h.i) ? h.i[i] : null; return v && typeof v === 'object' ? v : null; }, seats = [go.h, go.a].map((c, t) => (t === seat ? { type: 'me', put(i, v) { hist.i[i] = v; keep(); room.set({ hist: { g: hist.g, i: hist.i } }); } } : { type: 'net', get: get(c) }));
    const both = [go.h, go.a].map(get), past = []; if (seat >= 0) for (let i = 0; i < hist.i.length; i++) { const o = both[1 - seat](i); if (!o) break; past.push(seat ? [o, hist.i[i]] : [hist.i[i], o]); }
    if (hist.i.length > past.length) seats[seat].early = hist.i[past.length];
    playMatch({ opts: { teams: go.teams.map((t) => cleanTeam(t)), decks: go.decks.map(cleanDeck), shifts: go.shifts === 9 ? 9 : 6, theme: THEMES.includes(go.theme) ? go.theme : 'arena', seed: go.seed | 0 }, seats, log: past, quitText: 'Your friend will be left waiting',
      endButtons: () => (host ? `<div class="row">${btn('again', 'Rematch', 'go')}${btn('done', 'Back to room', 'plain')}</div>` : `<p class="soft">The host can start a rematch.</p>${btn('done', 'Back to room', 'plain')}`), onQuit: (end, a) => { if (!end) { room.leave(); room = null; friend(); return; } if (a === 'again') begin(); else { stopMatch(); idle(); } } });
  }
  function idle() { inGame = false; draw(); }
  function begin() { const other = opponent(); if (!other) { idle(); return; } const go = { v: VER, g: (hist.g || 0) + 1, h: cid, a: other.p.cid, seed: seed(), shifts, theme: THEMES[Math.floor(Math.random() * 4)], teams: [save.team, cleanTeam(other.p.team)], decks: [save.decks[save.deck].cards, cleanDeck(other.p.deck)] }; room.set({ go }); }
  const opponent = () => peers.find((p) => !p.me && p.p?.cid && p.p.team);
  function draw() {
    const o = opponent(), others = peers.filter((p) => p.p?.cid), old = o && o.p.v !== VER;
    page('Room ' + code, `<div class="win stack mid"><p>Room code</p><div class="code">${code}</div><p class="soft">${inClaude() ? 'Friends open this same page, choose Play a friend, and type the code.' : `Friends open ${esc(location.host)}, choose Play a friend, and type the code. Or send them a link straight to this room:`}</p>${inClaude() ? '' : `<input id="invite" type="text" readonly value="${esc(inviteLink(code))}" aria-label="Invite link">${btn('invite', 'Send invite link')}`}</div>${lost ? '<p class="gold mid">Lost the connection. Go back and join again.</p>' : ''}
      <div class="pick">${others.map((p) => { const t = cleanTeam(p.p.team); return `<div class="win row">${crest(t, 4)}<div class="grow"><h3>${esc(t.name)}</h3><p class="soft">${p.me ? 'You' : 'Friend'}${p.p.host ? ', host' : ''}</p></div></div>`; }).join('')}</div>${old ? '<p class="gold mid">One of you has an older version of the game. Reload the page on both phones, then join again.</p>' : ''}${o ? '' : '<p class="mid">Waiting for a friend to join…</p>'}${host ? `<h3>Length</h3><div class="tabs">${[[6, 'Short'], [9, 'Full']].map(([n, l]) => `<button class="btn sm ${shifts === n ? 'on' : ''}" data-act="len:${n}">${l}</button>`).join('')}</div>` : ''}`,
    (a, v, b) => { if (a === 'friend') { room.leave(); room = null; friend(); } else if (a === 'invite') invite(code, b); else if (a === 'len') { shifts = +v; draw(); } else if (a === 'begin') begin(); }, host ? btn('begin', 'Face off', 'go', '', !o || old) : `<p class="mid">${o ? 'The host starts the game.' : ''}</p>`, 'friend');
  }
  room.set({ v: VER, cid, nm: save.team.name.slice(0, 24), host: host ? 1 : 0, team: save.team, deck: save.decks[save.deck].cards, hist, ...(host && hist.go ? { go: hist.go } : {}) });
}

// --- season --------------------------------------------------------------------------
let cls = 'enforcer', div = null, own = 1;
function classes() {
  div ??= save.div; const C = CLASSES[cls];
  page('New season', `<p>Choose a coach. They bring a starting deck and a power-up; you build from there.${save.run && !save.run.over ? ' <b class="gold">This replaces the season you have going.</b>' : ''}</p><div class="list">${Object.entries(CLASSES).map(([k, c]) => `<button class="btn opt ${k === cls ? 'on' : ''}" data-act="cls:${k}">${icon(c.icon, '#fffaf0', '#1a1030', 4)}<span>${c.name}<small>${c.blurb}</small></span></button>`).join('')}</div>
    ${save.div ? `<h3>Division</h3><div class="tabs">${Array.from({ length: Math.min(5, save.div + 1) }, (_, i) => `<button class="btn sm ${div === i ? 'on' : ''}" data-act="div:${i}">Division ${i + 1}</button>`).join('')}</div>` : ''}<div class="win row">${icon(GEAR[C.gear].icon, '#ffd25a', '#0b2338', 4)}<div><h3>${GEAR[C.gear].name}</h3><p>${GEAR[C.gear].text}</p></div></div><h3>Playstyle</h3><div class="tabs">${[[0, `Mine: ${describe(save.team.play.d)}`], [1, `Coach’s: ${C.play}`]].map(([k, l]) => `<button class="btn sm ${own === k ? 'on' : ''}" data-act="own:${k}">${l}</button>`).join('')}</div><p>You can change it any time from the season map. Your first signature is <b class="gold">${SIGS[(own ? playOf(C.play) : save.team.play).s[0]]?.name ?? 'one you’ll win'}</b>.</p><h3>Starting deck</h3><div class="lib">${[...new Set(C.deck)].map((e) => cardHTML(e, { extra: `<b class="cnt">×${C.deck.filter((x) => x === e).length}</b>` })).join('')}</div>`,
  (a, v) => { if (a === 'cls') { cls = v; classes(); } else if (a === 'div') { div = +v; classes(); } else if (a === 'own') { own = +v; classes(); } else if (a === 'start') { save.run = run.newRun(cls, own ? { ...save.team, play: playOf(C.play) } : save.team, div, seed()); persist(); season(); } }, btn('start', `Start with ${esc(save.team.name)}`, 'go'));
}
const purse = (R) => `<div class="win stat"><span>${Array.from({ length: Math.max(3, R.hearts) }, (_, i) => icon('heart', i < R.hearts ? '#ff6a7a' : '#2c5a70', '#ffd8dc', 2.4)).join('')}</span><span>${icon('coin', '#ffd25a', '#a8640c', 2.4)}${R.cash}</span>${btn('deck', `Deck (${R.deck.length})`, 'plain sm')}</div>`;
const gearRow = (R) => `<div class="list">${R.gear.map((g) => `<div class="win row">${icon(GEAR[g].icon, '#ffd25a', '#0b2338', 3)}<div><b>${GEAR[g].name}</b><br>${GEAR[g].text}</div></div>`).join('')}</div>`;
function season() {
  const R = save.run; if (!R) return classes(); persist();
  if (R.live) return game(R.live);
  if (R.over) return ending(R);
  if (R.at === 'game' || R.at === 'rival' || R.at === 'final') return preview(R);
  if (R.at) return stop(R);
  const ex = run.exits(R), can = (r, k) => ex.some((e) => e[0] === r && e[1] === k); let lines = ''; const N = R.map.length, y = (r) => (N - 1 - r) * 84 + 42, x = (k) => 16.67 + k * 33.33;
  for (let r = 0; r < N - 1; r++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (run.linked(R, r, a, b)) lines += `<line x1="${x(a)}" y1="${y(r)}" x2="${x(b)}" y2="${y(r + 1)}" stroke="${r === R.row && a === R.col ? '#ffd25a' : '#6d5596'}" stroke-width="${r === R.row && a === R.col ? 4 : 2}" stroke-dasharray="6 6" vector-effect="non-scaling-stroke"/>`;
  page('Season', `${purse(R)}<p class="mid">${R.row < 0 ? 'Pick your first game. The Cup is at the top.' : 'Where next?'}</p><div class="map"><svg class="lines" viewBox="0 0 100 ${N * 84}" preserveAspectRatio="none">${lines}</svg>${R.map.map((row, r) => `<div class="mrow">${row.map((n, k) => (n ? `<button class="nd ${can(r, k) ? 'can' : ''} ${r < R.row || (r === R.row && k === R.col) ? (r === R.row ? 'done here' : '') : ''}" ${can(r, k) ? `data-act="go:${r},${k}"` : 'disabled'} aria-label="${run.NODES[n.kind].name}${n.club !== null && n.club !== undefined ? `, ${CLUBS[n.club].name}` : ''}">${n.kind === 'game' || n.kind === 'rival' ? crest(CLUBS[n.club], n.kind === 'rival' ? 3 : 2.6) : icon(run.NODES[n.kind].icon, n.kind === 'final' ? '#ffd25a' : '#fffaf0', '#1a1030', 3)}</button>` : '<span></span>')).join('')}</div>`).reverse().join('')}</div>
    <div class="win stat" style="justify-content:center;font-size:18px">${['rest', 'shop', 'event', 'gear'].map((k) => `<span>${icon(run.NODES[k].icon, '#fffaf0', '#0b2338', 2)}${run.NODES[k].name}</span>`).join('')}<span>Bigger crest: rival, better prizes</span></div>${btn('style', 'Playstyle', '', describe(R.team.play.d))}<h3>Signatures</h3><div class="list">${R.team.play.s.map(sigRow).join('') || 'None yet.'}</div><h3>Power-ups</h3>${gearRow(R)}`,
  (a, v) => { if (a === 'style') return playstyle(R.team, season, true); if (a === 'go') { const [r, k] = v.split(',').map(Number); if (run.enter(R, r, k)) season(); } else if (a === 'deck') deckView(R); });
  ($('.nd.can') ?? $('.nd.here'))?.scrollIntoView({ block: 'center' });
}
const deckView = (R) => page('Season deck', `<div class="lib">${[...R.deck].sort((a, b) => cardOf(a).kind.localeCompare(cardOf(b).kind) || a.localeCompare(b)).map((e) => cardHTML(e)).join('')}</div>`, (a) => { if (a === 'back') season(); }, '', 'back');
function preview(R) {
  const n = run.node(R), c = CLUBS[n.club], tough = n.kind === 'final' ? 'The Cup final. 9 shifts.' : n.kind === 'rival' ? 'A rival. Tougher, but you win a power-up.' : 'League game. 6 shifts.';
  page(run.NODES[n.kind].name, `${purse(R)}<div class="port"><div class="row" style="align-items:end;gap:0;margin-top:14px">${[1, 0, 2, 3].map((i) => `<canvas data-sp="1,${i},2,stand,1.7" data-z="1"></canvas>`).join('')}</div></div><div class="win stack"><div class="row">${crest(c, 5)}<div><h2>${c.name}</h2><p class="soft">${c.blurb}</p></div></div><p>${tough} </p><p>Playstyle: <b class="gold">${describe(c.play.d)}</b></p>${c.play.s.map(sigRow).join('')}<div class="set">${c.sk.map((p) => `<b>${p.name}</b><span>${STATS.map((s, i) => `${s} ${p.st[i]}`).join(', ')}</span>`).join('')}</div></div>${R.hearts === 1 ? '<p class="gold mid">Last heart. Lose this and the season is over.</p>' : '<p class="mid">Losing costs a heart.</p>'}${btn('style', 'My playstyle', '', describe(R.team.play.d))}`,
    (a) => { if (a === 'deck') deckView(R); else if (a === 'style') playstyle(R.team, season, true); else if (a === 'play') { R.live = { opts: run.matchOpts(R), log: [] }; season(); } }, btn('play', 'Face off', 'go'));
  paint(app, [R.team, cleanTeam(c, true)]);
}
function game(L) {
  const R = save.run;
  playMatch({ opts: L.opts, log: L.log, seats: [{ type: 'me' }, { type: 'cpu', skill: L.opts.skill }], onLog: (l) => { L.log = l; persist(); }, quitText: 'You can carry on where you left off', onEnd: (w) => { run.finishGame(R, w === 0); if (R.over === 'won') { save.cups++; save.div = Math.min(4, Math.max(save.div, R.div + 1)); div = null; } persist(); }, onQuit: (end) => (end ? season() : home()) });
}
function ending(R) {
  const won = R.over === 'won';
  page(won ? 'Champions!' : 'Season over', `<div class="port" style="min-height:260px"><div class="stack" style="justify-items:center">${won ? icon('cup', '#ffd25a', '#a8640c', 9) : ''}<div class="row" style="gap:0">${[1, 0, 2].map((i) => `<canvas data-sp="0,${i},2.4,${won ? 'cheer' : 'hurt'},1.57,${i * 2}"></canvas>`).join('')}</div></div></div><div class="win stack mid"><h2>${won ? `${esc(R.team.name)} lift the Cup` : 'Out of hearts'}</h2><p>${R.wins} wins, ${R.losses} losses. ${won ? (R.div < 4 ? `Division ${R.div + 2} is open. It’s tougher.` : 'There is nowhere higher to climb.') : `You reached stop ${R.row + 1} of ${run.ROWS + 1}.`}</p></div><h3>Final deck</h3><div class="lib">${R.deck.map((e) => cardHTML(e)).join('')}</div>`,
    (a) => { if (a === 'new') { save.run = null; persist(); classes(); } }, btn('new', 'New season', 'go')); paint(app, [R.team]);
}

// rewards, shop, rest, events
function stop(R) {
  const O = R.offer, done = () => { run.leave(R); sfx.coin(); season(); }, gearBtn = (g, act, cost) => `<button class="btn opt" data-act="${act}:${g}" ${cost && R.cash < cost ? 'disabled' : ''}>${icon(GEAR[g].icon, '#ffd25a', '#0b2338', 4)}<span>${GEAR[g].name}${cost ? `, ${cost} cash` : ''}<small>${GEAR[g].text}</small></span></button>`;
  const need = (a) => { if (a === 'deck') deckView(R); };
  if (R.at === 'reward') return page('You won', `${purse(R)}<p class="mid">${O.cash} cash earned.</p>${O.sigs ? `<h3>Learn a signature</h3><div class="pick">${O.sigs.map((k) => `<button class="btn opt" data-act="sig:${k}">${icon(SIGS[k].icon, '#ffd25a', '#0b2338', 4)}<span>${SIGS[k].name}<small>${SIGS[k].text}</small></span></button>`).join('')}</div>` : ''}${O.gear ? `<h3>Take a power-up</h3><div class="pick">${O.gear.map((g) => gearBtn(g, 'gear')).join('')}</div>` : ''}${O.cards ? `<h3>Add a card to your deck</h3><div class="lib">${O.cards.map((e) => cardHTML(e, { extra: `<span class="rar">${cardOf(e).rare ? RARITY[cardOf(e).rare] : ''}</span>` })).join('')}</div>${btn('skip', 'Skip the card for 10 cash', 'plain sm')}` : ''}`,
    (a, v) => { if (a === 'sig') { R.team.play.s.push(v); O.sigs = null; sfx.coin(); } else if (a === 'gear') { R.gear.push(v); O.gear = null; sfx.coin(); } else if (a === 'card') { R.deck.push(v); O.cards = null; sfx.play(); } else if (a === 'skip') { R.cash += 10; O.cards = null; } else return need(a); persist(); if (!O.gear && !O.cards && !O.sigs) done(); else stop(R); });
  if (R.at === 'gear') return page('Power-up', `${purse(R)}<p class="mid">A box in the locker room with your name on it. Take one.</p><div class="pick">${O.gear.map((g) => gearBtn(g, 'gear')).join('')}</div>`, (a, v) => { if (a === 'gear') { R.gear.push(v); done(); } else need(a); });
  if (R.at === 'shop') return page('Pro shop', `${purse(R)}<h3>Cards</h3><div class="lib">${O.cards.map((e, i) => (O.sold.includes(i) ? '' : cardHTML(e, { i, cls: R.cash < run.price(e) ? 'no' : '', extra: `<b class="cnt">${run.price(e)}</b>` }))).join('')}</div><h3>Power-ups</h3><div class="pick">${O.gear.map((g) => gearBtn(g, 'buy', run.GEAR_PRICE)).join('') || 'Sold out.'}</div><h3>Services</h3><div class="row">${btn('up', 'Upgrade a card', '', `${O.up} cash`, R.cash < O.up || !run.upgradable(R).length)}${btn('cut', 'Remove a card', '', `${O.cut} cash`, R.cash < O.cut || R.deck.length <= 6)}</div>`,
    (a, v) => { if (a === 'card') { const e = O.cards[v]; if (R.cash < run.price(e)) { sfx.no(); return; } R.cash -= run.price(e); R.deck.push(e); O.sold.push(+v); sfx.coin(); } else if (a === 'buy') { R.cash -= run.GEAR_PRICE; R.gear.push(v); O.gear = O.gear.filter((g) => g !== v); sfx.coin(); } else if (a === 'up' || a === 'cut') return cardPicker(R, a === 'up' ? 'upgrade' : 'cut', () => { R.cash -= O[a]; O[a] += 20; stop(R); }, () => stop(R)); else if (a === 'done') return done(); else return need(a); persist(); stop(R); }, btn('done', 'Leave the shop', 'go'));
  if (R.at === 'rest') { const n = R.gear.includes('medkit') ? 2 : 1; return page('Day off', `${purse(R)}<p class="mid">No game today. How do you spend it?</p><div class="pick"><button class="btn opt" data-act="heal" ${R.hearts >= 4 ? 'disabled' : ''}>${icon('heart', '#ff6a7a', '#fff', 4)}<span>Rest up<small>Heal ${n} heart${n > 1 ? 's' : ''}</small></span></button><button class="btn opt" data-act="up">${icon('star', '#ffd25a', '#fff', 4)}<span>Study film<small>Upgrade a card</small></span></button><button class="btn opt" data-act="train">${icon('skate', '#fffaf0', '#0b2338', 4)}<span>Extra practice<small>One skater gains 1 in a stat</small></span></button></div>`,
    (a) => { if (a === 'heal') { run.heal(R, n); done(); } else if (a === 'up') cardPicker(R, 'upgrade', done, () => stop(R)); else if (a === 'train') trainer(R, done); else need(a); }); }
  if (R.at === 'event') { const E = run.EVENTS[O.event]; return page(E.title, `${purse(R)}<div class="win stack"><p style="font-size:23px;line-height:1.15">${E.text}</p></div><div class="pick">${E.opts.map((o, i) => `<button class="btn opt" data-act="ev:${i}" ${o.need && !o.need(R) ? 'disabled' : ''}><span>${o.label}<small>${o.hint}</small></span></button>`).join('')}</div>`,
    (a, v) => { if (a !== 'ev') return need(a); const o = E.opts[v], msg = o.do(R); const after = () => page(E.title, `${purse(R)}<div class="win"><p style="font-size:23px;line-height:1.15">${esc(msg)}</p></div>`, (b) => (b === 'on' ? season() : need(b)), btn('on', 'Continue', 'go')); if (o.then) cardPicker(R, o.then, () => { run.leave(R); persist(); after(); }, () => stop(R)); else { run.leave(R); persist(); after(); } }); }
  run.leave(R); season();
}
function cardPicker(R, mode, ok, back) {
  const up = mode === 'upgrade', L = up ? run.upgradable(R) : R.deck.map((e, i) => [e, i]);
  if (!L.length) { ok(); return; }
  page(up ? 'Upgrade a card' : 'Remove a card', `<p>${up ? 'Shown as they’ll be after the upgrade.' : 'Gone for the rest of the season.'}</p><div class="lib">${L.map(([e, i]) => cardHTML(up ? e + '+' : e, { i, extra: up && cardOf(e).cost !== cardOf(e + '+').cost ? `<b class="cnt">was ${cardOf(e).cost}</b>` : '' })).join('')}</div>`, (a, v) => { if (a === 'card') { (up ? run.upgrade : run.cut)(R, +v); sfx.coin(); ok(); } else back(); }, '', 'back');
}
function trainer(R, ok) {
  page('Extra practice', R.team.sk.map((p, i) => `<div class="win row"><canvas data-sp="0,${i},2"></canvas><div class="grow stack" style="gap:8px"><h3>${esc(p.name)}</h3><div class="list" style="grid-template-columns:1fr 1fr;gap:9px">${STATS.map((s, k) => btn(`tr:${i},${k}`, `${s} ${p.st[k]}`, 'sm plain', `to ${p.st[k] + 1}`, p.st[k] >= 10)).join('')}</div></div></div>`).join(''), (a, v) => { if (a === 'tr') { run.train(R, ...v.split(',').map(Number)); ok(); } else stop(R); }, '', 'back'); paint(app, [R.team]);
}

if (!fromLink()) home();
