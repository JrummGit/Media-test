// One match on screen. `seats[t]` says who coaches side t:
//   { type: 'me' } picks on this device, { type: 'cpu', skill }, or
//   { type: 'net', get(i) } whose i-th decision arrives from another device.
import { createMatch, step, waiting, advance, legal, styleOf, HYPE_MAX } from './sim.js';
import { coachPick } from './ai.js';
import { cardOf } from './cards.js';
import { STYLE, STEPS, SIGS, levelOf, describe } from './style.js';
import { View } from './render.js';
import { icon, crest } from './sprites.js';
import { $, esc, cardHTML, btn, dials, sigRow, paint, screen } from './ui.js';
import { sfx, matchSound } from './audio.js';
import { save, persist } from './store.js';

let stopLast = null;
export const stopMatch = () => { stopLast?.(); stopLast = null; };

export function playMatch({ opts, seats, log = [], onLog, onEnd, onQuit, endButtons, quitText = 'Leave this game?' }) {
  stopMatch();
  const S = createMatch(opts), mine = [0, 1].filter((t) => seats[t].type === 'me'), hot = mine.length === 2, me = mine.length === 1 ? mine[0] : 0;
  const saved = log; log = []; // decisions so far, [home, away] each
  let inp = [null, null], turn = null, sel = { d: [], c: [] }, aim = null, ui = '', acc = 0, last = 0, dead = false, tick = '', goalT = 0, ended = false, asked = -1, late = 0;
  const T = (t) => S.teams[t], nm = (id) => { const s = S.sk[id]; return s ? (s.g ? T(s.team).g.name : T(s.team).sk[s.slot].name) : ''; };

  // catch up on a game already under way (reload, or joining to watch)
  const catchUp = () => { while (S.phase !== 'over') { const w = waiting(S); if (w) { const i = saved[log.length] ?? (seats.every((s) => s.type === 'net') ? seats.map((s) => s.get(log.length)) : null); if (!i?.[0] || !i[1]) break; log.push(i); advance(S, i); } step(S); } };
  catchUp();

  screen(`<div class="match"><header class="score">
    ${[0, 1].map((k) => { const t = k ? 1 - me : me; return `<div class="side ${k ? 'r' : ''}">${crest(T(t), 3)}<div class="meters"><b>${esc(T(t).abbr)}</b><div class="meter" title="Hype"><i id="hy${t}"></i></div><div class="meter g" title="Grudge"><i id="gr${t}"></i></div></div><span class="num" id="sc${t}">0</span></div>`; }).join('<div class="clock"><span class="num" id="clk"></span><span id="per"></span></div>')}
    <button class="x" data-act="menu" aria-label="Pause menu">II</button></header>
    <div class="ice"><canvas></canvas><div id="lay"></div></div><div class="dock" id="dock"></div></div>`, act);
  const view = new View($('.ice canvas')); view.flip = me === 1; view.seen = S.evn; view.size();
  const ro = new ResizeObserver(() => { view.size(); }); ro.observe($('.ice'));
  document.fonts?.load?.('20px "Jersey 15"');

  function hud() {
    for (const t of [0, 1]) { $('#sc' + t).textContent = S.score[t]; $('#hy' + t).style.width = `${(S.T[t].hype / HYPE_MAX) * 100}%`; $('#gr' + t).style.width = `${S.T[t].grudge}%`; }
    const c = Math.max(0, Math.ceil(S.clock / 60)), n = S.shifts / 3; $('#clk').textContent = `:${String(c).padStart(2, '0')}`; $('#per').textContent = S.ot ? 'Overtime' : `Period ${Math.min(3, Math.floor(S.shift / n) + 1)}, ${(S.shift % n) + 1}/${n}`;
  }
  const dock = (key, html) => { if (ui === key) return; ui = key; $('#dock').innerHTML = html; paint($('#dock'), S.teams); view.size(); };
  const lay = (h) => { $('#lay').innerHTML = h; paint($('#lay'), S.teams); };

  // --- choosing -----------------------------------------------------------
  function openTurn(t) { turn = t; sel = { d: [...S.T[t].d], c: [] }; aim = null; ui = ''; drawPick(); }
  function ask() { // called while a decision is owed
    const i = log.length;
    if (asked !== i) { asked = i; late = performance.now(); }
    for (const t of [0, 1]) if (!inp[t]) { const s = seats[t]; if (s.type === 'cpu') inp[t] = coachPick(S, t, s.skill, Math.random); else if (s.type === 'net') inp[t] = s.get(i) ?? null; else if (s.early) { inp[t] = s.early; s.early = null; } }
    if (inp[0] && inp[1]) { const both = inp; inp = [null, null]; turn = null; log.push(both); onLog?.(log); advance(S, both); lay(''); ui = ''; reveal(); return; }
    const t = mine.find((k) => !inp[k]);
    if (t !== undefined && turn !== t) { if (hot && turn !== 'pass' + t) { turn = 'pass' + t; ui = ''; lay(`<div class="over"><div class="win stack mid">${`<div class="row" style="justify-content:center">${crest(T(t), 6)}</div>`}<h2>Pass the phone to ${esc(T(t).name)}</h2><p>No peeking, other coach.</p>${btn('ready:' + t, 'I’m ready', 'go')}</div></div>`); dock('pass' + i + t, '<p class="scout">Choices stay hidden until both coaches lock in.</p>'); } else if (!hot) openTurn(t); }
    else if (t === undefined) dock('wait' + i + (performance.now() - late > 20000), `<p class="scout">${mine.length ? 'Locked in. Waiting for the other coach…' : 'Waiting for both coaches…'}${performance.now() - late > 20000 ? '<br>If they’ve gone, you can leave from the pause menu.' : ''}</p>`);
  }
  const foe = (t) => { const o = S.T[1 - t]; return `${esc(T(1 - t).name)}: <b class="gold">${describe(o.d)}</b>`; };
  // progress towards the next style level, counting cards picked but not yet played
  function levels(t, picked = []) {
    return `<div class="levels">${Object.entries(STYLE).map(([k, y]) => { const n = S.T[t].sty[k], add = picked.filter((e) => styleOf(e) === k).length, L = levelOf(n + add), next = STEPS[L]; return `<span class="lv k-${k} ${n + add ? '' : 'nil'} ${L > levelOf(n) ? 'up' : ''}" aria-label="${y.name} level ${L}, ${n + add} cards played">${icon(y.icon, '#fffaf0', '#1a1030', 1.8)}<b>${L ? 'Lv' + L : ''}</b><small>${next ? `${n + add}/${next}` : 'max'}</small></span>`; }).join('')}</div>`;
  }
  function styleSheet() {
    const t = turn, P = S.T[t], o = S.T[1 - t], names = (x) => x.sig.map((k) => SIGS[k].name).join(', ') || 'none';
    const y = $('#sheet .over')?.scrollTop ?? 0;
    const h = $('#sheet') ?? $('.match').appendChild(Object.assign(document.createElement('div'), { id: 'sheet' }));
    h.innerHTML = `<div class="over top"><div class="win stack"><h2>Playstyle</h2><p>Change how your team skates from this shift on.</p>${dials(sel.d)}${btn('styled', 'Done', 'go')}
      <h3>Style levels</h3><p>Every card you play counts towards its style, at ${STEPS.join(', ')} cards. For each level:</p><div class="set lvset">${Object.entries(STYLE).map(([k, q]) => `<b>${q.name} ${levelOf(P.sty[k]) || ''}</b><span>${q.text}</span>`).join('')}</div>
      <h3>Your signatures</h3>${P.sig.map(sigRow).join('') || '<p>None yet.</p>'}<h3>${esc(T(1 - t).name)}</h3><p>${describe(o.d)}. Signatures: ${names(o)}.</p></div></div>`; $('#sheet .over').scrollTop = y;
  }
  function drawPick() {
    const t = turn, H = S.T[t].hand, { energy } = legal(S, t, sel.c), order = sel.c.map((c) => c[0]), max = Math.max(3, S.T[t].energy);
    const orbs = max > 7 ? `<span>${energy} energy</span>` : Array.from({ length: Math.max(max, energy) }, (_, k) => `<i class="orb ${k < energy ? '' : 'off'}"></i>`).join('');
    const cards = H.map((e, i) => { const on = order.includes(i), c = cardOf(e), pick = sel.c.find((k) => k[0] === i); return cardHTML(e, { i, cls: on ? 'on' : c.cost > energy ? 'no' : '', extra: on ? `<span class="who">${c.aim ? esc(T(t).sk[pick[1]].name) : `#${order.indexOf(i) + 1}`}</span>` : '' }); }).join('');
    const go = `<div class="gobox"><div class="orbs" aria-label="${energy} energy left">${orbs}</div>${btn('go', S.pucks[0].by < 0 && S.pucks[0].x === 320 ? 'Drop the puck' : 'Next shift', 'go')}</div>`;
    const down = S.sk.filter((s) => s.team === t && s.box > 0).map((s) => `${esc(nm(s.id))} is in the box.`).join(' ');
    dock('pick' + Math.random(), aim !== null ? `<div class="aim"><p class="scout"><b class="gold">${esc(cardOf(H[aim]).name)}</b>: who gets it?</p><div class="row">${T(t).sk.map((p, k) => { const s = S.sk[t * 4 + k]; return `<button data-act="aim:${k}" ${s.box ? 'disabled' : ''}><canvas data-sp="${t},${k},2"></canvas>${esc(p.name)}<small>${s.box ? 'In the box' : `Spd ${p.st[0]} Sht ${p.st[1]}<br>Pow ${p.st[2]} Hnd ${p.st[3]}`}</small></button>`; }).join('')}</div>${btn('unaim', 'Back', 'plain sm')}</div>`
      : `<p class="scout">${down ? down + ' ' : ''}${S.T[t].boost ? '<b class="gold">Full Hype: 1 extra Energy!</b> ' : ''}${foe(t)}</p>
      <div class="stylebar">${levels(t, order.map((i) => H[i]))}${btn('style', 'Playstyle', 'sm')}</div>
      <div class="hand ${H.length > 5 ? 'many' : ''}">${cards}${go}</div>`);
  }
  function reveal() {
    const col = (t) => { const p = S.T[t]; return `<div><div class="win pl">${crest(T(t), 5)}<small>${describe(p.d)}</small></div>${p.up.map((k) => `<div class="rc lvup" style="animation-delay:.1s">${icon(STYLE[k].icon, '#1a1030', '#ffd25a', 2)}<span>${STYLE[k].name} level ${levelOf(p.sty[k])}!<br><small>${STYLE[k].text}</small></span></div>`).join('')}${p.played.map((q, i) => { const c = cardOf(q.e); return `<div class="rc k-${c.kind}" style="animation-delay:${0.35 + i * 0.45}s">${icon(c.icon, '#fffaf0', '#1a1030', 2)}<span>${esc(c.name)}${c.aim ? `<br><small>${esc(T(t).sk[q.sk].name)}</small>` : ''}</span></div>`; }).join('') || '<div class="rc" style="--c:#5a4684">No cards</div>'}</div>`; };
    lay(`<div class="reveal" data-act="skip">${col(me)}${col(1 - me)}</div>`);
  }

  // --- watching -----------------------------------------------------------
  function watch() {
    const chips = (t) => S.T[t].played.map((q) => { const c = cardOf(q.e); return `<span class="chip k-${c.kind} ${!c.on ? '' : q.n ? 'lit' : 'wait'}">${icon(c.icon, '#fffaf0', '#1a1030', 1.6)}${esc(c.name)}</span>`; }).join('');
    dock('watch' + S.T.map((t) => t.played.map((q) => q.n)).join() + save.speed + S.phase + log.length, `<div class="watch"><p class="tick" id="tick">${tick}</p><div class="chips">${chips(me)}</div><div class="speed">${[1, 2, 4].map((n) => `<button data-act="speed:${n}" class="${save.speed === n ? 'on' : ''}" aria-label="Speed ${n}">${n}×</button>`).join('')}</div><div class="chips r">${chips(1 - me)}</div></div>`);
  }
  const call = (s) => { tick = esc(s); const e = $('#tick'); if (e) e.innerHTML = tick; };
  function heard(e) {
    if (save.speed < 4 || ['goal', 'over', 'card', 'bighit', 'jab', 'hay'].includes(e.k)) matchSound(e, S, hot || !mine.length ? null : me);
    view.fightEvent(S, e);
    const near = () => { const s = S.sk.filter((k) => !k.box).sort((a, b) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) - Math.abs(b.x - e.x) - Math.abs(b.y - e.y))[0]; return nm(s?.id); };
    if (e.k === 'shot') call(`${nm(S.pucks[0].last)} shoots…`); else if (e.k === 'cannon') call(`${nm(S.pucks[0].last)} winds up the cannon!`); else if (e.k === 'save') call(`${near()} makes the save.`); else if (e.k === 'bighit') call(`${near()} gets absolutely flattened.`); else if (e.k === 'steal') call(`${near()} breaks it up.`); else if (e.k === 'post') call('Off the iron!'); else if (e.k === 'fight') call('The gloves are off!');
    else if (e.k === 'card') call(`${T(e.d[0]).abbr} trigger ${cardOf(e.d[1]).name}!`); else if (e.k === 'ot') call('Overtime. Next goal wins.'); else if (e.k === 'drop') call(''); else if (e.k === 'goal') { call(`${e.d[1]} scores for the ${T(e.d[0]).name}!`); lay(`<div class="goalb">GOAL!<small>${esc(e.d[1])}, ${esc(T(e.d[0]).abbr)}</small></div>`); goalT = 1; navigator.vibrate?.(60); }
  }
  function finish() {
    if (ended) return; ended = true; const w = S.win, st = S.stats, won = hot || !mine.length ? null : w === me, k = (n, l) => `<b class="num">${st[me][n]}</b><span class="soft">${l}</span><b class="num">${st[1 - me][n]}</b>`;
    onEnd?.(w, S);
    setTimeout(() => { if (dead) return; lay(`<div class="over"><div class="win stack mid"><h2 style="font-size:34px">${won === null ? `${esc(T(w).name)} win!` : won ? 'You win!' : 'You lose'}</h2><div class="row" style="justify-content:center;gap:16px"><canvas data-sp="${w},${S.goals.filter((g) => g[0] === w && g[2] >= 0).map((g) => S.sk[g[2]].slot).pop() ?? 0},3,cheer,1.57,2"></canvas><b class="num" style="font-size:52px">${S.score[me]}–${S.score[1 - me]}</b></div>
      <div class="res">${k('shots', 'Shots')}${k('hits', 'Hits')}${k('saves', 'Saves')}${k('cards', 'Cards played')}</div><p class="soft">${S.goals.map((g) => (g[2] >= 0 ? `${esc(nm(g[2]))} (${esc(T(g[0]).abbr)})` : 'Own goal')).join(', ')}</p>${endButtons?.(w) ?? btn('done', 'Continue', 'go')}</div></div>`); dock('over', '<p class="scout">Final horn.</p>'); }, 1500);
  }

  function act(a, v) {
    if (a === 'card' && waiting(S) === 'pick' && typeof turn === 'number') {
      const i = +v, at = sel.c.findIndex((c) => c[0] === i), H = S.T[turn].hand;
      if (at >= 0) { sel.c.splice(at, 1); sel.c = legal(S, turn, sel.c).plays; sfx.undo(); } else if (cardOf(H[i]).cost > legal(S, turn, sel.c).energy) { sfx.no(); return; } else if (cardOf(H[i]).aim) { aim = i; sfx.tap(); } else { sel.c.push([i, 0]); sfx.play(); }
      drawPick();
    } else if (a === 'aim') { sel.c.push([aim, +v]); aim = null; sfx.play(); drawPick(); } else if (a === 'unaim') { aim = null; drawPick(); } else if (a === 'style') { sfx.tap(); styleSheet(); } else if (a === 'dial') { const [i, n] = v.split(',').map(Number); sel.d[i] = n; sfx.tap(); styleSheet(); } else if (a === 'styled') { $('#sheet')?.remove(); sfx.tap(); }
    else if (a === 'go') { inp[turn] = { c: sel.c, d: sel.d }; seats[turn].put?.(log.length, inp[turn]); sfx.play(); turn = null; }
    else if (a === 'ready') { lay(''); openTurn(+v); } else if (a === 'skip') { if (S.phase === 'reveal') S.pt = 1; } else if (a === 'speed') { save.speed = +v; persist(); ui = ''; watch(); }
    else if (a === 'menu') { paused = true; const h = document.createElement('div'); h.id = 'pause'; h.innerHTML = `<div class="over" style="z-index:9"><div class="win stack mid"><h2>Paused</h2>${btn('resume', 'Keep playing', 'go')}${btn('mute', save.mute ? 'Turn sound on' : 'Turn sound off', 'plain')}${btn('quit', 'Leave game', 'plain', quitText)}</div></div>`; $('.match').append(h); }
    else if (a === 'resume') { paused = false; $('#pause')?.remove(); } else if (a === 'mute') { save.mute = !save.mute; import('./audio.js').then((m) => m.setMute(save.mute)); persist(); paused = false; $('#pause')?.remove(); }
    else if (a === 'quit') { stopMatch(); onQuit(); } else if (a === 'done') { stopMatch(); onQuit(true); } else { stopMatch(); onQuit(true, a); }
  }

  let paused = false;
  function frame(now) {
    if (dead) return; requestAnimationFrame(frame);
    const dt = Math.min(100, now - (last || now)); last = now; if (paused) return;
    if (S.phase === 'over') finish();
    if (waiting(S)) ask();
    if (!waiting(S)) {
      // a goal, fight or big card slows fast-forward down so you still see it
      const sp = S.phase === 'reveal' ? 1 : S.phase === 'goal' || S.phase === 'fight' ? Math.min(2, save.speed) : save.speed; acc += dt * 0.06 * sp;
      while (acc >= 1 && !waiting(S)) { acc--; const ph = S.phase; step(S); view.events(S, heard); if (ph === 'reveal' && S.phase !== 'reveal') lay(''); if (ph === 'goal' && S.phase !== 'goal' && goalT) { goalT = 0; if (S.phase !== 'over') lay(''); } }
      if (S.phase !== 'over' && !waiting(S)) watch();
    } else acc = 0;
    if (S.phase === 'fight') view.fight(S, dt * 0.06); else view.draw(S, dt * 0.06); hud();
  }
  requestAnimationFrame(frame);
  stopLast = () => { dead = true; ro.disconnect(); };
  return { S, poke() { ui = ''; } };
}

// A quiet computer match behind the title screen.
export function demo(canvas, opts) {
  let dead = false, last = 0, acc = 0, S = createMatch(opts); const v = new View(canvas); v.size(); const ro = new ResizeObserver(() => v.size()); ro.observe(canvas.parentElement);
  const f = (now) => { if (dead) return; requestAnimationFrame(f); acc += Math.min(80, now - (last || now)) * 0.06; last = now;
    while (acc >= 1) { acc--; if (waiting(S)) { advance(S, [0, 1].map((t) => coachPick(S, t, 0.6, Math.random))); S.pt = 1; } if (S.phase === 'over') { S = createMatch({ ...opts, seed: (Math.random() * 1e9) | 0 }); v.reset(); } step(S); v.events(S); }
    if (S.phase === 'fight') v.fight(S, 1); else v.draw(S, 1); };
  requestAnimationFrame(f); return () => { dead = true; ro.disconnect(); };
}
