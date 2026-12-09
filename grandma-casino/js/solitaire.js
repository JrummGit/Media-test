// Klondike solitaire screen: big cards, tap to move, drag to move, undo, hints.
import { state, save, addCoins, track } from './state.js';
import { h, fmt, modal, toast, backBar, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, coinShower, flyCoins, sparkleEl } from './fx.js';
import { awardXP, queue } from './rewards.js';
import { item } from './catalog.js';
import * as R from './solitaire-rules.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const solReward = () => 150_000 + state.level * 50_000;

export function renderSolitaire(main) {
  document.body.classList.add('in-game');
  let alive = true;
  let g = state.solitaireSave && !R.isWon(state.solitaireSave) ? state.solitaireSave : null;
  let history = [];
  let drawsSinceMove = 0;

  const movesEl = h('span', {}, '0');
  const timeEl = h('span', {}, '0:00');
  const status = h('div', { class: 'sol-status' }, h('span', {}, 'Moves ', movesEl), h('span', {}, '⏱ ', timeEl));
  const board = h('div', { class: 'sol-board', style: `background:${item(state.felt)?.css || ''}` });
  const finishBtn = h('button', { class: 'btn btn-gold sol-finish', onclick: () => autoFinish() }, '✨ Finish for me!');
  const bar = h('div', { class: 'sol-bar' },
    h('button', { class: 'sol-btn', onclick: () => newGamePrompt() }, h('span', { class: 'i' }, '🔄'), 'New'),
    h('button', { class: 'sol-btn', onclick: () => undo() }, h('span', { class: 'i' }, '↩️'), 'Undo'),
    h('button', { class: 'sol-btn', onclick: () => showHint() }, h('span', { class: 'i' }, '💡'), 'Hint'),
    h('button', { class: 'sol-btn', onclick: () => settings() }, h('span', { class: 'i' }, '⚙️'), 'Options'),
  );
  const screen = h('div', { class: 'sol' }, backBar('Solitaire', status), board, finishBtn, bar);
  main.append(screen);

  // ---------- layout ----------
  let L = {};
  function layout() {
    const W = board.clientWidth;
    const H = board.clientHeight;
    const gap = Math.max(4, Math.round(W * 0.012));
    const cw = Math.floor((W - gap * 8) / 7);
    const ch = Math.round(cw * 1.42);
    L = { W, H, gap, cw, ch, top: gap * 1.5, tabY: gap * 1.5 + ch + gap * 3 };
    board.style.setProperty('--cw', cw + 'px');
    board.style.setProperty('--ch', ch + 'px');
  }
  const colX = (c) => L.gap + c * (L.cw + L.gap);

  // ---------- cards ----------
  const els = new Map();
  const back = item(state.cardBack)?.css || '';
  function cardEl(c) {
    let el = els.get(c.id);
    if (!el) {
      const red = R.isRed(c) ? ' red' : '';
      el = h('div', { class: 'card' + red, 'data-id': c.id },
        h('div', { class: 'face' },
          h('div', { class: 'corner' }, h('span', { class: 'rk' }, R.RANKS[c.r]), h('span', { class: 'st' }, R.SUITS[c.s])),
          h('div', { class: 'pip' }, R.SUITS[c.s])),
        h('div', { class: 'back', style: back }));
      if (c.r > 10) el.classList.add('court');
      el.addEventListener('pointerdown', (e) => onDown(e, c.id));
      board.append(el);
      els.set(c.id, el);
    }
    return el;
  }

  // slots (empty pile outlines)
  const slots = [];
  let lastStockAt = 0;
  function buildSlots() {
    slots.forEach((s) => s.remove());
    slots.length = 0;
    // On iPhone, tapping the last deck card moves it away and the phone then sends a click to the empty
    // deck spot under her finger, which would flip the pile straight back over. Ignore that echo.
    const stockSlot = h('div', { class: 'slot stock-slot', onclick: () => { if (Date.now() - lastStockAt > 600) onStock(); } }, '↻');
    slots.push(stockSlot);
    for (let s = 0; s < 4; s++) slots.push(h('div', { class: 'slot found-slot' + (s === 1 || s === 2 ? ' red' : '') }, R.SUITS[s]));
    for (let c = 0; c < 7; c++) slots.push(h('div', { class: 'slot tab-slot' }, 'K'));
    board.prepend(...slots);
  }

  function positionSlots() {
    const set = (el, x, y) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: L.cw + 'px', height: L.ch + 'px' });
    set(slots[0], colX(0), L.top);
    for (let s = 0; s < 4; s++) set(slots[1 + s], colX(3 + s), L.top);
    for (let c = 0; c < 7; c++) set(slots[5 + c], colX(c), L.tabY);
  }

  function tabOffsets(col) {
    const pile = g.tab[col];
    let dn = L.ch * 0.14;
    let upOff = L.ch * 0.34;
    const avail = L.H - L.tabY - L.ch - L.gap;
    const downs = pile.filter((c) => !c.up).length;
    const ups = Math.max(0, pile.length - downs - 1);
    const need = downs * dn + ups * upOff;
    if (need > avail && need > 0) {
      const k = avail / need;
      dn *= Math.max(0.45, k);
      upOff = Math.max(L.ch * 0.2, (avail - downs * dn) / Math.max(1, ups));
    }
    return { dn, upOff };
  }

  function place(el, x, y, z, up) {
    el.style.transform = `translate(${x}px,${y}px)`;
    el.style.zIndex = z;
    el.classList.toggle('up', up);
    el._x = x;
    el._y = y;
  }

  function render() {
    layout();
    positionSlots();
    // stock
    g.stock.forEach((c, i) => place(cardEl(c), colX(0) + Math.min(i, 4) * 0.5, L.top - Math.min(i, 4) * 0.5, 10 + i, false));
    slots[0].classList.toggle('empty-stock', !g.stock.length);
    // waste: fan the last 3 in draw-3
    const fan = g.drawThree ? 3 : 1;
    g.waste.forEach((c, i) => {
      const fromEnd = g.waste.length - 1 - i;
      const pos = fromEnd < fan ? fan - 1 - fromEnd : 0;
      const shift = g.drawThree ? Math.min(pos, g.waste.length - 1) : 0;
      place(cardEl(c), colX(1) + shift * L.cw * 0.42, L.top, 100 + i, true);
    });
    // foundations
    g.found.forEach((f, s) => f.forEach((c, i) => place(cardEl(c), colX(3 + s), L.top, 200 + i, true)));
    // tableau
    g.tab.forEach((pile, col) => {
      const { dn, upOff } = tabOffsets(col);
      let y = L.tabY;
      pile.forEach((c, i) => {
        place(cardEl(c), colX(col), y, 300 + i, c.up);
        y += c.up ? upOff : dn;
      });
    });
    movesEl.textContent = g.moves;
    finishBtn.classList.toggle('show', R.canAutoFinish(g));
    state.solitaireSave = g;
    save();
  }

  // ---------- locations ----------
  function locate(id) {
    if (R.top(g.waste)?.id === id) return { type: 'waste' };
    if (g.stock.some((c) => c.id === id)) return { type: 'stock' };
    for (let s = 0; s < 4; s++) if (R.top(g.found[s])?.id === id) return { type: 'found', s };
    for (let col = 0; col < 7; col++) {
      const idx = g.tab[col].findIndex((c) => c.id === id);
      if (idx >= 0) return { type: 'tab', col, idx };
    }
    return null;
  }

  function snapshot() {
    history.push(JSON.stringify(g));
    if (history.length > 300) history.shift();
  }

  function doMove(from, to) {
    snapshot();
    const flipped = R.applyMove(g, from, to);
    drawsSinceMove = 0;
    play(to.type === 'found' ? 'flip' : 'card');
    render();
    if (to.type === 'found') {
      const el = els.get(R.top(g.found[to.s]).id);
      setTimeout(() => el && sparkleEl(el, 10), 200);
    }
    if (flipped) setTimeout(() => play('flip'), 120);
    if (R.isWon(g)) win();
  }

  function onStock() {
    lastStockAt = Date.now();
    if (!g.stock.length && !g.waste.length) return;
    snapshot();
    const r = R.draw(g);
    drawsSinceMove++;
    play(r === 'recycle' ? 'pop' : 'card');
    render();
  }

  // ---------- pointer: tap or drag ----------
  let drag = null;
  function onDown(e, id) {
    if (busy) return;
    const loc = locate(id);
    if (!loc) return;
    if (loc.type === 'stock') {
      onStock();
      return;
    }
    const cards = R.pickUp(g, loc);
    if (!cards.length) return;
    e.preventDefault();
    drag = { loc, ids: cards.map((c) => c.id), x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId };
    board.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 10) return;
    drag.moved = true;
    drag.ids.forEach((id, i) => {
      const el = els.get(id);
      el.classList.add('dragging');
      el.style.zIndex = 1000 + i;
      el.style.transform = `translate(${el._x + dx}px,${el._y + dy}px) scale(1.05)`;
    });
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.ids.forEach((id) => els.get(id).classList.remove('dragging'));
    if (!d.moved) return tap(d.loc, d.ids[0]);
    // drop target from the dragged card's centre
    const first = els.get(d.ids[0]);
    const rect = board.getBoundingClientRect();
    const cx = first._x + (e.clientX - d.x0) + L.cw / 2;
    const cy = first._y + (e.clientY - d.y0) + L.ch / 2;
    void rect;
    let to = null;
    const col = Math.max(0, Math.min(6, Math.floor((cx - L.gap / 2) / (L.cw + L.gap))));
    if (cy < L.tabY - L.gap && col >= 3) to = { type: 'found', s: R.pickUp(g, d.loc)[0].s };
    else if (cy >= L.tabY - L.gap) to = { type: 'tab', col };
    if (to && R.legal(g, d.loc, to)) doMove(d.loc, to);
    else {
      play('bad');
      render();
    }
  }
  board.addEventListener('pointermove', onMove);
  board.addEventListener('pointerup', onUp);
  board.addEventListener('pointercancel', () => {
    drag = null;
    render();
  });

  function tap(loc, id) {
    const to = R.bestTarget(g, loc);
    if (to) doMove(loc, to);
    else {
      play('bad');
      const el = els.get(id);
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    }
  }

  // ---------- buttons ----------
  let busy = false;
  function undo() {
    if (busy) return;
    if (!history.length) {
      play('bad');
      toast('Nothing to undo yet');
      return;
    }
    g = JSON.parse(history.pop());
    play('tap');
    render();
  }

  function showHint() {
    if (busy) return;
    const hnt = R.hint(g);
    clearHints();
    if (!hnt) return stuck();
    if (hnt.type === 'draw') {
      const totalCycle = g.stock.length + g.waste.length;
      if (drawsSinceMove > totalCycle + 2) return stuck();
      slots[0].classList.add('hint');
      if (g.stock.length) els.get(R.top(g.stock).id).classList.add('hint');
      toast(g.stock.length ? 'Tap the deck to draw a card' : 'Tap the empty deck to flip it over');
    } else {
      R.pickUp(g, hnt.from).forEach((c) => els.get(c.id).classList.add('hint'));
      if (hnt.to.type === 'found') {
        const t = R.top(g.found[hnt.to.s]);
        (t ? els.get(t.id) : slots[1 + hnt.to.s]).classList.add('hint-to');
      } else {
        const t = R.top(g.tab[hnt.to.col]);
        (t ? els.get(t.id) : slots[5 + hnt.to.col]).classList.add('hint-to');
      }
    }
    play('pop');
    setTimeout(clearHints, 2600);
  }
  function clearHints() {
    board.querySelectorAll('.hint,.hint-to').forEach((e) => e.classList.remove('hint', 'hint-to'));
  }
  async function stuck() {
    play('bad');
    const v = await modal(h('div', { class: 'modal-text' }, 'No more moves this time. Try Undo a few times, or start a fresh game!'), {
      buttons: [{ label: '↩️ Undo', value: 'undo', class: 'btn-plain' }, { label: '🔄 New Game', value: 'new' }],
    });
    if (v === 'undo') undo();
    if (v === 'new') startNew();
  }

  async function newGamePrompt() {
    if (busy) return;
    if (g.moves > 0) {
      const v = await modal('Start a new game?', { buttons: [{ label: 'Keep playing', value: false, class: 'btn-plain' }, { label: 'New Game', value: true }] });
      if (!v) return;
    }
    startNew();
  }

  async function settings() {
    const pick = await modal(h('div', {}, h('div', { class: 'modal-title' }, 'Solitaire options'), h('div', { class: 'modal-text' }, `Right now: draw ${state.settings.drawThree ? '3 cards' : '1 card'} at a time. Draw 3 is harder but pays 50% more coins.`)), {
      buttons: [{ label: 'Draw 1 (easier)', value: 1, class: state.settings.drawThree ? 'btn-plain' : 'btn-gold' }, { label: 'Draw 3 (harder)', value: 3, class: state.settings.drawThree ? 'btn-gold' : 'btn-plain' }],
      dismissable: true,
    });
    if (!pick) return;
    const three = pick === 3;
    if (three !== state.settings.drawThree) {
      state.settings.drawThree = three;
      save();
      const v = g.moves > 0 ? await modal(`Start a new Draw ${pick} game now?`, { buttons: [{ label: 'Later', value: false, class: 'btn-plain' }, { label: 'Yes!', value: true }] }) : true;
      if (v) startNew();
      else toast(`Your next game will be Draw ${pick}`);
    }
  }

  async function autoFinish() {
    if (busy) return;
    busy = true;
    finishBtn.classList.remove('show');
    let mv;
    while (alive && (mv = R.nextAutoMove(g))) {
      R.applyMove(g, mv.from, mv.to);
      play('flip');
      render();
      await wait(110);
    }
    busy = false;
    if (R.isWon(g)) win();
  }

  // ---------- win ----------
  async function win() {
    busy = true;
    clearInterval(timer);
    const st = state.stats;
    st.solWon++;
    track('solWin');
    st.solStreak++;
    st.solBestStreak = Math.max(st.solBestStreak, st.solStreak);
    const secs = Math.round(g.elapsed);
    const best = !st.solBestSeconds || secs < st.solBestSeconds;
    if (best) st.solBestSeconds = secs;
    const reward = Math.round(solReward() * (g.drawThree ? 1.5 : 1));
    state.solitaireSave = null;
    save();
    await wait(400);
    play('bigWin');
    // cards leap off the foundations
    const all = g.found.flat().reverse();
    all.forEach((c, i) => {
      const el = els.get(c.id);
      setTimeout(() => {
        el.classList.add('fly');
        el.style.transform = `translate(${Math.random() * L.W - L.cw / 2}px,${L.H + 200}px) rotate(${(Math.random() - 0.5) * 720}deg)`;
        if (i % 6 === 0) play('card');
      }, i * 45);
    });
    confetti(200);
    coinShower(3, 2000);
    await wait(all.length * 45 + 600);
    await modal(h('div', { class: 'reward-box' },
      h('div', { class: 'reward-title' }, '🏆 You won! 🏆'),
      h('div', { class: 'reward-line' }, `Time: ${mmss(secs)}${best ? ' — your best ever!' : ''}`),
      h('div', { class: 'reward-line' }, `Moves: ${g.moves}`),
      st.solStreak > 1 ? h('div', { class: 'reward-line' }, `🔥 ${st.solStreak} wins in a row!`) : null,
      h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(reward))), {
      buttons: [{ label: 'Collect!', value: true }],
      className: 'modal-celebrate',
    });
    addCoins(reward);
    flyCoins(null, 16);
    play('coins');
    awardXP(150 + state.level * 10);
    await queue(() => Promise.resolve());
    busy = false;
    const again = await modal('Play another game?', { buttons: [{ label: 'Back to Lobby', value: false, class: 'btn-plain' }, { label: 'Deal again!', value: true }] });
    if (again) startNew();
    else location.hash = '#/lobby';
  }

  function startNew() {
    if (g && g.moves > 0 && !R.isWon(g)) state.stats.solStreak = 0;
    g = R.newGame(state.settings.drawThree);
    history = [];
    drawsSinceMove = 0;
    state.stats.solPlayed++;
    els.forEach((el) => el.remove());
    els.clear();
    render();
    // deal animation: cards fly out from the deck
    const all = g.tab.flat();
    all.forEach((c) => {
      const el = els.get(c.id);
      const final = el.style.transform;
      el.classList.add('no-anim');
      el.style.transform = `translate(${colX(0)}px,${L.top}px)`;
      el.classList.remove('up');
      setTimeout(() => {
        el.classList.remove('no-anim');
        el.style.transform = final;
        el.classList.toggle('up', c.up);
      }, 30);
    });
    g.tab.forEach((pile, col) => pile.forEach((c, i) => {
      const el = els.get(c.id);
      el.style.transitionDelay = (col * 0.04 + i * 0.06) + 's';
      setTimeout(() => (el.style.transitionDelay = ''), 1200);
    }));
    play('card');
    setTimeout(() => play('card'), 300);
    setTimeout(() => play('card'), 600);
    restartTimer();
  }

  // ---------- timer ----------
  let timer = null;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function restartTimer() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (!alive || busy || document.visibilityState !== 'visible') return;
      g.elapsed += 1;
      timeEl.textContent = mmss(g.elapsed);
    }, 1000);
  }

  buildSlots();
  const onResize = () => render();
  addEventListener('resize', onResize);
  if (g) {
    requestAnimationFrame(() => {
      render();
      timeEl.textContent = mmss(g.elapsed);
      restartTimer();
    });
  } else requestAnimationFrame(startNew);

  return () => {
    alive = false;
    clearInterval(timer);
    removeEventListener('resize', onResize);
    document.body.classList.remove('in-game');
    save();
  };
}
