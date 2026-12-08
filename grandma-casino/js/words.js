// Word Search: find the hidden words. Tap the first letter, then the last (or slide a finger across).
import { state, save, addCoins, track } from './state.js';
import { h, fmt, modal, backBar, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, coinShower, flyCoins, sparkleEl } from './fx.js';
import { awardXP, queue } from './rewards.js';
import { gold } from './glitz.js';
import * as W from './words-rules.js';

const COLORS = ['#ff6b9d', '#4dd2ff', '#7cff6b', '#ffb347', '#c77dff', '#ffe066', '#ff7b7b', '#5ef0c8', '#a0b4ff', '#ffa3e8'];
const MULT = { easy: 1, medium: 1.4, hard: 1.9 };
export const wordReward = (level = 'easy') => Math.round(((150_000 + state.level * 50_000) * MULT[level]) / 10_000) * 10_000;

export function renderWords(main) {
  document.body.classList.add('in-game', 'no-hdr');
  let p = state.wordSave && !W.isSolved(state.wordSave) ? state.wordSave : null;
  let anchor = null; // [r,c] where a selection started
  let waitingForEnd = false; // tapped one letter, waiting for the last one
  let dragging = false;
  let preview = [];
  let busy = false;

  const title = h('div', { class: 'ws-title' });
  const board = h('div', { class: 'ws-board' });
  const list = h('div', { class: 'ws-list' });
  const tip = h('div', { class: 'ws-tip' });
  const bar = h('div', { class: 'sol-bar ws-bar' },
    h('button', { class: 'sol-btn', onclick: () => chooseNew() }, h('span', { class: 'i' }, '🔄'), 'New puzzle'),
    h('button', { class: 'sol-btn', onclick: () => showHelp() }, h('span', { class: 'i' }, '❓'), 'How to play'));
  const back = backBar('', h('button', { class: 'btn-round ws-hint', 'aria-label': 'Hint', onclick: () => hint() }, '💡'));
  back.querySelector('.back-title').replaceWith(title);
  const screen = h('div', { class: 'ws' }, back, board, tip, list, bar);
  main.append(screen);

  const cellEls = [];
  function build() {
    title.innerHTML = '';
    title.append(h('span', { class: 'ws-e' }, p.themeE), gold(p.theme.toUpperCase()));
    board.innerHTML = '';
    cellEls.length = 0;
    board.style.setProperty('--n', p.size);
    for (let r = 0; r < p.size; r++) {
      cellEls.push([]);
      for (let c = 0; c < p.size; c++) {
        const el = h('div', { class: 'ws-cell', 'data-r': r, 'data-c': c }, p.grid[r][c]);
        cellEls[r].push(el);
        board.append(el);
      }
    }
    paint();
    size();
    requestAnimationFrame(() => { size(); setTimeout(size, 250); });
  }

  function size() {
    const avail = Math.min(screen.clientWidth - 20, 520);
    const top = board.getBoundingClientRect().top;
    const below = list.offsetHeight + tip.offsetHeight + bar.offsetHeight + 44;
    const tall = innerHeight - top - below;
    const cell = Math.max(28, Math.floor(Math.min(avail / p.size, tall / p.size)));
    board.style.setProperty('--cell', cell + 'px');
  }

  function paint() {
    for (const row of cellEls) for (const el of row) {
      el.className = 'ws-cell';
      el.style.removeProperty('--fc');
    }
    p.words.forEach((w, i) => {
      if (!w.found) return;
      for (const [r, c] of w.cells) {
        cellEls[r][c].classList.add('found');
        cellEls[r][c].style.setProperty('--fc', COLORS[i % COLORS.length]);
      }
    });
    for (const [r, c] of preview) cellEls[r][c].classList.add('sel');
    if (anchor) cellEls[anchor[0]][anchor[1]].classList.add('sel', 'anchor');
    list.innerHTML = '';
    p.words.forEach((w, i) => list.append(h('span', { class: 'ws-word' + (w.found ? ' done' : ''), style: `--fc:${COLORS[i % COLORS.length]}` }, w.word)));
    const left = p.words.filter((w) => !w.found).length;
    tip.textContent = waitingForEnd ? '👆 Now tap the LAST letter of the word' : left ? (left === p.words.length ? '👆 Tap the first letter of a word, then the last' : `Great! ${left} more to find`) : '';
  }

  // ---- selecting ----
  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    if (!el || !el.classList.contains('ws-cell')) return null;
    return [+el.dataset.r, +el.dataset.c];
  };
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  board.addEventListener('pointerdown', (e) => {
    if (busy) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    if (waitingForEnd && anchor && !same(cell, anchor)) {
      finish(anchor, cell);
      return;
    }
    if (waitingForEnd && same(cell, anchor)) {
      // tapped the same letter again: cancel
      waitingForEnd = false;
      anchor = null;
      preview = [];
      paint();
      return;
    }
    anchor = cell;
    dragging = true;
    preview = [cell];
    play('tick');
    board.setPointerCapture?.(e.pointerId);
    paint();
  });
  board.addEventListener('pointermove', (e) => {
    if (!dragging || !anchor) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (!cell) return;
    const line = W.lineCells(anchor, cell);
    if (line && line.length !== preview.length) play('tick');
    if (line) preview = line;
    paint();
  });
  board.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    const cell = cellAt(e.clientX, e.clientY) || preview[preview.length - 1];
    if (!cell || same(cell, anchor)) {
      waitingForEnd = true; // a tap: now wait for the last letter
      paint();
      return;
    }
    finish(anchor, cell);
  });

  function finish(a, b) {
    const cells = W.lineCells(a, b);
    anchor = null;
    waitingForEnd = false;
    preview = [];
    const w = cells && W.matchWord(p, cells);
    if (!w) {
      play('bad');
      if (cells) for (const [r, c] of cells) cellEls[r][c].classList.add('miss');
      setTimeout(paint, 450);
      return;
    }
    w.found = true;
    save();
    play('win');
    paint();
    const mid = w.cells[Math.floor(w.cells.length / 2)];
    sparkleEl(cellEls[mid[0]][mid[1]], 14);
    w.cells.forEach(([r, c], i) => setTimeout(() => cellEls[r][c].classList.add('pop'), i * 50));
    if (W.isSolved(p)) solved();
  }

  function hint() {
    if (busy) return;
    const w = p.words.find((x) => !x.found);
    if (!w) return;
    play('pop');
    p.hints++;
    const [r, c] = w.cells[0];
    const el = cellEls[r][c];
    el.classList.add('hint');
    sparkleEl(el, 10);
    tip.textContent = `💡 "${w.word}" starts with the glowing letter!`;
    setTimeout(() => el.classList.remove('hint'), 3500);
  }

  async function solved() {
    busy = true;
    state.wordSave = null;
    state.stats.wordWon++;
    track('wordWin');
    const reward = wordReward(p.level);
    save();
    await new Promise((r) => setTimeout(r, 700));
    play('bigWin');
    confetti(180);
    coinShower(3, 1800);
    await modal(h('div', { class: 'reward-box' },
      h('div', { class: 'reward-title' }, '🌟 Puzzle solved! 🌟'),
      h('div', { class: 'reward-line' }, `${p.themeE} ${p.theme} · ${W.LEVELS[p.level].name}`),
      h('div', { class: 'reward-line' }, `You found all ${p.words.length} words!`),
      h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(reward))), {
      buttons: [{ label: 'Collect!', value: true }],
      className: 'modal-celebrate',
    });
    addCoins(reward);
    flyCoins(null, 16);
    play('coins');
    awardXP(120 + state.level * 10);
    await queue(() => Promise.resolve());
    busy = false;
    const again = await modal('Play another puzzle?', { buttons: [{ label: 'Back to Lobby', value: false, class: 'btn-plain' }, { label: 'New puzzle!', value: true }] });
    if (again) chooseNew(true);
    else location.hash = '#/lobby';
  }

  function start(level, themeIndex) {
    p = W.newPuzzle(level, themeIndex);
    state.lastWordLevel = level;
    state.stats.wordPlayed++;
    state.wordSave = p;
    anchor = null;
    waitingForEnd = false;
    preview = [];
    save();
    build();
  }

  async function chooseNew(fromWin = false) {
    if (busy) return;
    play('tap');
    let level = state.lastWordLevel || 'easy';
    const levelRow = h('div', { class: 'seg ws-levels' });
    const drawLevels = () => {
      levelRow.innerHTML = '';
      for (const [k, L] of Object.entries(W.LEVELS)) levelRow.append(h('button', { class: level === k ? 'on' : '', onclick: () => { play('tap'); level = k; drawLevels(); } }, L.name));
    };
    drawLevels();
    const themes = h('div', { class: 'ws-themes' },
      h('button', { class: 'ws-theme surprise', onclick: (e) => e.currentTarget.closest('.modal')._close('any') }, '🎲 Surprise me!'),
      W.THEMES.map((t, i) => h('button', { class: 'ws-theme', onclick: (e) => e.currentTarget.closest('.modal')._close(i) }, h('span', {}, t.e), t.name)));
    const pickBox = h('div', { class: 'ws-pick' }, h('div', { class: 'reward-title' }, 'New Word Search'), h('div', { class: 'set-label' }, 'How hard?'), levelRow, h('div', { class: 'set-label' }, 'Pick a theme'), themes);
    const choice = await modal(pickBox, { buttons: fromWin || p ? [{ label: 'Cancel', value: null, class: 'btn-plain' }] : [], dismissable: !!p });
    if (choice === null || choice === undefined) {
      if (!p) start(level, null);
      return;
    }
    start(level, choice === 'any' ? null : choice);
  }

  function showHelp() {
    play('tap');
    modal(h('div', { class: 'ws-help' },
      h('div', { class: 'reward-title' }, 'How to play'),
      h('p', {}, '🔍 The words in the list are hidden in the letters. They go across, down', p.level === 'easy' ? '.' : ', on a slant, and (on Hard) even backwards!'),
      h('p', {}, '👆 Tap the FIRST letter of a word, then tap the LAST letter.'),
      h('p', {}, '✋ Or slide your finger across the word.'),
      h('p', {}, '💡 Stuck? Tap Hint and the first letter of a word will glow.'),
      h('p', {}, `🏆 Find them all to win coins! Easy ${fmt(wordReward('easy'))} · Medium ${fmt(wordReward('medium'))} · Hard ${fmt(wordReward('hard'))}`)));
  }

  if (p) build();
  else {
    p = W.newPuzzle(state.lastWordLevel || 'easy');
    state.stats.wordPlayed++;
    state.wordSave = p;
    save();
    build();
    if (!state.stats.wordWon && state.stats.wordPlayed <= 1) setTimeout(showHelp, 500);
  }
  const onResize = () => size();
  addEventListener('resize', onResize);
  return () => {
    removeEventListener('resize', onResize);
    document.body.classList.remove('in-game', 'no-hdr');
    save();
  };
}
