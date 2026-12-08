// Art Room: color by number. Pick a color, tap the squares with its number, and a picture appears.
// Tapping one square paints every touching square of the same number, so big areas fill in one tap.
import { state, save, addCoins, track } from './state.js';
import { h, fmt, short, modal, go, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, coinShower, flyCoins, sparkleEl } from './fx.js';
import { awardXP, queue } from './rewards.js';
import { gold } from './glitz.js';
import { PICTURES } from './art-pictures.js';

export const artReward = (pic) => Math.round(((200_000 + state.level * 60_000) * (1 + pic.level * 0.15)) / 10_000) * 10_000;

function artState() {
  state.art ??= { progress: {}, done: [] };
  state.art.progress ??= {};
  state.art.done ??= [];
  return state.art;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** A faint gray "ghost" of a color, so the unpainted picture hints at its shapes. */
function ghost(c) {
  const [r, g, b] = hex(c);
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const v = Math.round(228 + (lum - 140) * 0.22);
  return `rgb(${v},${v},${v + 4})`;
}
// Dark text on light colors, light text on dark ones.
const inkOn = (c) => { const [r, g, b] = hex(c); return 0.3 * r + 0.59 * g + 0.11 * b > 150 ? '#2a0a45' : '#ffffff'; };

function picInfo(pic) {
  const rows = pic.grid.length;
  const cols = pic.grid[0].length;
  const num = {};
  pic.palette.forEach(([k], i) => (num[k] = i));
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(num[pic.grid[r][c]]);
  return { rows, cols, cells };
}

/** A little drawing of the picture: painted squares in color, the rest as a faint ghost. */
function thumb(pic, filled, size = 120) {
  const { rows, cols, cells } = picInfo(pic);
  const cv = h('canvas', { class: 'art-thumb', width: cols, height: rows });
  cv.style.width = size + 'px';
  cv.style.height = Math.round((size * rows) / cols) + 'px';
  const g = cv.getContext('2d');
  cells.forEach((n, i) => {
    const col = pic.palette[n][1];
    g.fillStyle = filled === true || (filled && filled[i] === '1') ? col : ghost(col);
    g.fillRect(i % cols, Math.floor(i / cols), 1, 1);
  });
  return cv;
}

// ---------- the gallery ----------
export function renderArtRoom(main) {
  const A = artState();
  const wrap = h('div', { class: 'art-room' });
  main.append(wrap);
  const back = h('div', { class: 'back-bar' },
    h('button', { class: 'btn-back', onclick: () => { play('tap'); go('#/lobby'); } }, '◀ Lobby'),
    h('div', { class: 'back-title art-room-title' }, '🎨 Art Room'));
  wrap.append(back,
    h('p', { class: 'art-intro' }, '🎨 Pick a picture, then paint each square with the color that matches its number. Watch it come to life!'));
  const grid = h('div', { class: 'art-gallery' });
  for (const pic of PICTURES) {
    const prog = A.progress[pic.id];
    const done = A.done.includes(pic.id);
    const total = pic.grid.length * pic.grid[0].length;
    const pct = prog ? Math.round((100 * [...prog].filter((x) => x === '1').length) / total) : 0;
    const status = prog && pct > 0
      ? h('div', { class: 'art-status' }, h('div', { class: 'art-pbar' }, h('i', { style: `width:${pct}%` })), `${pct}% painted`)
      : done ? h('div', { class: 'art-status done' }, '✅ Finished! Paint it again')
      : h('div', { class: 'art-status' }, `🪙 ${short(artReward(pic))} · ${'⭐'.repeat(Math.min(3, Math.ceil(pic.level / 2.5)))}`);
    const card = h('button', { class: 'art-card' + (done ? ' done' : ''), onclick: () => { play('tap'); go('#/art/' + pic.id); } },
      h('div', { class: 'art-frame' }, thumb(pic, prog && pct > 0 ? prog : done, 130)),
      h('div', { class: 'art-name' }, pic.name),
      status);
    grid.append(card);
  }
  wrap.append(grid);
  wrap.append(h('div', { class: 'footer-note' }, `You've finished ${A.done.length} of ${PICTURES.length} paintings. 🖌️`));
}

// ---------- painting one picture ----------
export function renderPainting(main, id) {
  const pic = PICTURES.find((p) => p.id === id);
  if (!pic) return go('#/art');
  const A = artState();
  document.body.classList.add('in-game', 'no-hdr');
  const { rows, cols, cells } = picInfo(pic);
  const total = cells.length;
  let filled = (A.progress[id] && A.progress[id].length === total ? A.progress[id] : '0'.repeat(total)).split('');
  let sel = firstUnfinished(0);
  let zoom = false;
  let busy = false;
  let finished = false;

  const board = h('div', { class: 'art-board' });
  const scroller = h('div', { class: 'art-scroll' }, board);
  const pbar = h('i');
  const ptext = h('span');
  const progress = h('div', { class: 'art-progress' }, h('div', { class: 'art-pbar big' }, pbar), ptext);
  const tip = h('div', { class: 'art-tip' });
  const pal = h('div', { class: 'art-pal' });
  const zoomBtn = h('button', { class: 'sol-btn', onclick: () => toggleZoom() }, h('span', { class: 'i' }, '🔍'), 'Bigger');
  const bar = h('div', { class: 'sol-bar art-bar' },
    h('button', { class: 'sol-btn', onclick: () => { play('tap'); go('#/art'); } }, h('span', { class: 'i' }, '🖼️'), 'Pictures'),
    zoomBtn,
    h('button', { class: 'sol-btn', onclick: () => showHelp() }, h('span', { class: 'i' }, '❓'), 'Help'));
  const back = h('div', { class: 'back-bar' },
    h('button', { class: 'btn-back', onclick: () => { play('tap'); go('#/art'); } }, '◀ Art'),
    h('div', { class: 'back-title' }, gold(pic.name.toUpperCase())),
    h('button', { class: 'btn-round ws-hint', 'aria-label': 'Hint', onclick: () => hint() }, '💡'));
  const screen = h('div', { class: 'art' }, back, progress, scroller, tip, pal, bar);
  main.append(screen);

  // squares
  board.style.setProperty('--cols', cols);
  const els = cells.map((n, i) => {
    const el = h('div', { class: 'art-cell', 'data-i': i }, String(n + 1));
    el.style.setProperty('--ghost', ghost(pic.palette[n][1]));
    el.style.setProperty('--paint', pic.palette[n][1]);
    board.append(el);
    return el;
  });

  // color swatches
  const swatches = pic.palette.map(([, col, name], n) => {
    const s = h('button', { class: 'art-swatch', style: `--c:${col};--ink:${inkOn(col)}`, onclick: () => choose(n) },
      h('span', { class: 'art-num' }, String(n + 1)),
      h('span', { class: 'art-cname' }, name));
    pal.append(s);
    return s;
  });

  function firstUnfinished(from) {
    for (let k = 0; k < pic.palette.length; k++) {
      const n = (from + k) % pic.palette.length;
      if (cells.some((c, i) => c === n && filled[i] !== '1')) return n;
    }
    return from;
  }
  const leftOf = (n) => cells.reduce((a, c, i) => a + (c === n && filled[i] !== '1' ? 1 : 0), 0);

  function refresh() {
    els.forEach((el, i) => {
      const on = filled[i] === '1';
      el.classList.toggle('on', on);
      el.classList.toggle('sel', !on && cells[i] === sel);
    });
    swatches.forEach((s, n) => {
      s.classList.toggle('active', n === sel);
      s.classList.toggle('done', leftOf(n) === 0);
    });
    const count = filled.filter((x) => x === '1').length;
    const pct = Math.floor((100 * count) / total);
    pbar.style.width = pct + '%';
    ptext.textContent = `${pct}%`;
    const left = leftOf(sel);
    if (!finished) tip.textContent = left ? `Paint the squares marked ${sel + 1} · ${pic.palette[sel][2]} (${left} left)` : 'Pick another color below 👇';
  }

  function choose(n) {
    if (busy) return;
    play('tap');
    sel = n;
    refresh();
  }

  /** Paint the square and every touching square with the same number. */
  function paintFrom(i) {
    if (busy || finished || filled[i] === '1') return;
    if (cells[i] !== sel) {
      play('bad');
      const el = els[i];
      el.classList.remove('miss');
      void el.offsetWidth;
      el.classList.add('miss');
      const n = cells[i];
      tip.textContent = `That square is number ${n + 1} (${pic.palette[n][2]}). Tap ${n + 1} below to use that color!`;
      swatches[n].classList.add('nudge');
      setTimeout(() => swatches[n].classList.remove('nudge'), 1200);
      return;
    }
    const seen = new Set([i]);
    let ring = [i];
    let wave = 0;
    while (ring.length) {
      const next = [];
      for (const j of ring) {
        filled[j] = '1';
        const el = els[j];
        el.style.setProperty('--d', Math.min(wave, 24) * 22 + 'ms');
        const r = Math.floor(j / cols), c = j % cols;
        for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
          if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
          const k = rr * cols + cc;
          if (!seen.has(k) && cells[k] === sel && filled[k] !== '1') {
            seen.add(k);
            next.push(k);
          }
        }
      }
      ring = next;
      wave++;
    }
    play('brush');
    A.progress[id] = filled.join('');
    save();
    refresh();
    if (leftOf(sel) === 0) colorDone();
  }

  function colorDone() {
    const n = sel;
    sparkleEl(swatches[n], 12);
    if (filled.every((x) => x === '1')) return complete();
    play('lock');
    setTimeout(() => {
      sel = firstUnfinished(n + 1);
      refresh();
      tip.textContent = `🌟 All the ${pic.palette[n][2]} is done! Now try ${sel + 1} · ${pic.palette[sel][2]}`;
    }, 400);
  }

  function hint() {
    if (finished) return;
    const todo = els.filter((el, i) => cells[i] === sel && filled[i] !== '1');
    if (!todo.length) return;
    play('pop');
    todo.forEach((el) => el.classList.add('glow'));
    if (zoom) todo[0].scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    tip.textContent = `💡 The glowing squares need ${pic.palette[sel][2]}!`;
    setTimeout(() => todo.forEach((el) => el.classList.remove('glow')), 2600);
  }

  function toggleZoom() {
    play('tap');
    zoom = !zoom;
    zoomBtn.lastChild.textContent = zoom ? 'Smaller' : 'Bigger';
    screen.classList.toggle('zoomed', zoom);
    size();
  }

  async function complete() {
    finished = true;
    busy = true;
    delete A.progress[id];
    const first = !A.done.includes(id);
    if (first) A.done.push(id);
    state.stats.artDone = (state.stats.artDone || 0) + 1;
    const reward = first ? artReward(pic) : Math.round(artReward(pic) / 2 / 10_000) * 10_000;
    save();
    track('artDone', { id });
    tip.textContent = '🎉 Your masterpiece is finished!';
    if (zoom) toggleZoom();
    await new Promise((r) => setTimeout(r, 900));
    screen.classList.add('finished');
    play('bigWin');
    confetti(200);
    coinShower(3, 1800);
    await new Promise((r) => setTimeout(r, 1300));
    await modal(h('div', { class: 'reward-box' },
      h('div', { class: 'reward-title' }, '🎨 Masterpiece!'),
      h('div', { class: 'art-frame big' }, thumb(pic, true, 180)),
      h('div', { class: 'reward-line' }, `"${pic.name}" is beautiful!`),
      h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(reward))), {
      buttons: [{ label: 'Collect!', value: true }],
      className: 'modal-celebrate',
    });
    addCoins(reward);
    flyCoins(null, 16);
    play('coins');
    awardXP(100 + pic.level * 20 + state.level * 8);
    await queue(() => Promise.resolve());
    busy = false;
    const next = PICTURES.find((p) => !A.done.includes(p.id) && p.id !== id);
    const again = await modal(next ? `Ready to paint "${next.name}" next?` : 'You\'ve painted every picture! Paint one again?', {
      buttons: [{ label: 'Pictures', value: 'gallery', class: 'btn-plain' }, ...(next ? [{ label: 'Paint it! 🖌️', value: 'next' }] : [])],
    });
    if (again === 'next' && next) go('#/art/' + next.id);
    else go('#/art');
  }

  function showHelp() {
    play('tap');
    modal(h('div', { class: 'ws-help' },
      h('div', { class: 'reward-title' }, 'How to paint'),
      h('p', {}, '🎨 Tap a color at the bottom. Its squares light up yellow.'),
      h('p', {}, '👆 Tap a square with that number. It fills in, along with every touching square of the same number!'),
      h('p', {}, '✋ You can also slide your finger to paint.'),
      h('p', {}, '🔍 Squares too small? Tap Bigger, then scroll around the picture.'),
      h('p', {}, '💡 Can\'t find the last few? Tap the light bulb and they\'ll glow.'),
      h('p', {}, `🏆 Finish the picture to win ${fmt(artReward(pic))} coins. Your painting is saved as you go.`)));
  }

  // ---- touch: tap or slide to paint (slide only when not zoomed, so zoomed pictures can scroll) ----
  let down = false;
  let last = -1;
  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el && el.classList.contains('art-cell') ? +el.dataset.i : -1;
  };
  board.addEventListener('pointerdown', (e) => {
    if (zoom) return;
    e.preventDefault();
    down = true;
    last = cellAt(e.clientX, e.clientY);
    board.setPointerCapture?.(e.pointerId);
    if (last >= 0) paintFrom(last);
  });
  board.addEventListener('pointermove', (e) => {
    if (!down) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0 && i !== last) {
      last = i;
      if (cells[i] === sel) paintFrom(i); // sliding over other colors is fine, no scolding
    }
  });
  const up = () => { down = false; last = -1; };
  board.addEventListener('pointerup', up);
  board.addEventListener('pointercancel', up);
  board.addEventListener('click', (e) => {
    if (!zoom) return;
    const i = e.target.dataset?.i;
    if (i !== undefined) paintFrom(+i);
  });

  function size() {
    const availW = Math.min(screen.clientWidth - 16, 560);
    const top = scroller.getBoundingClientRect().top;
    const below = tip.offsetHeight + pal.offsetHeight + bar.offsetHeight + 26;
    const tall = innerHeight - top - below;
    let cell = Math.floor(Math.min(availW / cols, tall / rows));
    cell = Math.max(16, cell);
    if (zoom) cell = Math.min(56, Math.max(40, Math.round(cell * 1.6)));
    board.style.setProperty('--cell', cell + 'px');
    scroller.style.maxHeight = Math.max(160, tall) + 'px';
  }

  refresh();
  size();
  requestAnimationFrame(() => { size(); setTimeout(size, 250); });
  if (!A.done.length && !filled.includes('1')) setTimeout(showHelp, 500);
  addEventListener('resize', size);
  return () => {
    removeEventListener('resize', size);
    document.body.classList.remove('in-game', 'no-hdr');
    save();
  };
}

