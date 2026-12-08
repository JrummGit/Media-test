// The slot machine screen: reels, spin button, wins, and the bonus features.
import { state, save, spend, addCoins, BETS, maxBetIndex, spinXP, track } from '../state.js';
import { h, fmt, short, modal, toast, backBar, coinIcon } from '../ui.js';
import { play } from '../audio.js';
import { coinShower, confetti, sparkleEl, countUp, flyCoins, emojiBurst } from '../fx.js';
import { awardXP, bigWin, winTier, prizeWheel, refillIfNeeded, queue } from '../rewards.js';
import { machineById } from './machines.js';
import { bulbs, gold, flash, shake, rays } from '../glitz.js';
import { MYSTERY_CHANCE, MYSTERY_TIERS, mysterySequence, mysteryValue, METER_SPINS, METER_SEGMENTS } from './extras.js';
import { spin as doSpin, fillerSymbol, wheelSpin, pickSequence, holdSpinStep, coinPayout, coinValue, isWild, skeeSequence, boardSequence } from './engine.js';
import { playSpin } from './features.js';

const LINE_COLORS = ['#ffe14d', '#ff4d6d', '#4dd2ff', '#7cff6b', '#ff9f43', '#c77dff', '#ffffff', '#00f5d4', '#f15bb5', '#fee440'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function renderSlots(main, id) {
  const m = machineById(id);
  if (!m || m.level > state.level) {
    location.hash = '#/lobby';
    return;
  }
  document.body.classList.add('in-game');
  let alive = true;

  // ---------- bet ----------
  let betIdx = Math.min(maxBetIndex(), Math.max(0, BETS.indexOf(state.lastBet[m.id] ?? BETS[1])));
  if (betIdx < 0) betIdx = 1;
  const bet = () => BETS[betIdx];

  // ---------- DOM ----------
  const infoBtn = h('button', { class: 'btn-round', 'aria-label': 'How to play', onclick: () => showPaytable(m, bet()) }, 'ⓘ');
  const screen = h('div', { class: `slots theme-${m.theme.key}`, style: `--accent:${m.theme.accent};--frame:${m.theme.frame};background:${m.theme.bg}` });
  const jackpotBar = m.feature.type === 'holdSpin' ? h('div', { class: 'jackpots' }) : null;
  const banner = h('div', { class: 'feature-banner quiet' }, m.blurb);
  const blurbTimer = setTimeout(() => !screen.classList.contains('free-mode') && !screen.classList.contains('hold-mode') && banner.classList.add('quiet'), 6000);
  const reelsEl = h('div', { class: `reels reels-${m.reels}` });
  const linesSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  linesSvg.classList.add('win-lines');
  linesSvg.setAttribute('viewBox', `0 0 ${m.reels} ${m.rows}`);
  linesSvg.setAttribute('preserveAspectRatio', 'none');
  const reelWindow = h('div', { class: 'reel-window' }, reelsEl, linesSvg);
  const meterFill = h('div', { class: 'meter-fill' });
  const meterTxt = h('div', { class: 'meter-txt' });
  const meter = h('div', { class: 'meter' }, h('div', { class: 'meter-ico' }, '⚡'), h('div', { class: 'meter-bar' }, meterFill, meterTxt));
  const topper = h('div', { class: 'topper' }, rays('rays-gold slow'), h('div', { class: 'topper-ico' }, m.theme.icon), h('div', { class: 'topper-name' }, gold(m.name.toUpperCase())));
  const cabinet = h('div', { class: 'cabinet' }, meter, h('div', { class: 'reel-frame' }, reelWindow, h('div', { class: 'glass' })));
  bulbs(cabinet, { x: 12, y: 9, inset: 3 });
  const decor = h('div', { class: 'decor' });
  const FLOAT = { classic: ['🍒', '⭐', '💰'], diamond: ['💎', '✨', '💠'], horseshoe: ['🪙', '✨', '🍀'], vegas: ['✨', '🎲', '⭐', '🍸'], cherry: ['🍒', '🍉', '🍋', '✨'], royal: ['👑', '💎', '✨'], boardwalk: ['🌊', '🐦', '☀️', '🎈'], pearl: ['🫧', '🐚', '✨', '🐠'], candy: ['🍬', '🍭', '✨', '🧁'], aurora: ['❄️', '✨', '⭐'], garden: ['🌸', '🦋', '🌷', '✨'], world: ['✈️', '🌍', '✨', '🗺️'] }[m.theme.key] || ['✨'];
  for (let i = 0; i < 14; i++) decor.append(h('span', { style: `left:${Math.random() * 100}%;animation-delay:${-Math.random() * 14}s;animation-duration:${10 + Math.random() * 8}s;font-size:${18 + Math.random() * 22}px` }, FLOAT[i % FLOAT.length]));
  const winLabel = h('div', { class: 'win-label' }, 'WIN');
  const winNum = h('div', { class: 'win-num' }, '0');
  const winMeter = h('div', { class: 'win-meter' }, winLabel, winNum);
  const lineInfo = h('div', { class: 'line-info' }, '');
  const betNum = h('div', { class: 'bet-num' }, betTxt(bet()));
  const minus = h('button', { class: 'btn-bet', 'aria-label': 'Lower bet', onclick: () => changeBet(-1) }, '−');
  const plus = h('button', { class: 'btn-bet', 'aria-label': 'Raise bet', onclick: () => changeBet(1) }, '+');
  const spinBtn = h('button', { class: 'btn-spin', onclick: () => onSpin() }, h('span', { class: 'spin-txt' }, 'SPIN'));
  const autoBtn = h('button', { class: 'btn-auto', onclick: () => toggleAuto() }, 'AUTO');
  if (!state.settings.autoSpin) autoBtn.style.visibility = 'hidden';
  const controls = h('div', { class: 'controls' },
    h('div', { class: 'bet-box' }, h('div', { class: 'bet-label' }, 'BET'), h('div', { class: 'bet-row' }, minus, betNum, plus)),
    spinBtn,
    autoBtn);
  const bar = backBar('', infoBtn);
  bar.querySelector('.back-title').replaceWith(topper);
  screen.append(...[decor, bar, jackpotBar, banner, cabinet, winMeter, lineInfo, controls].filter(Boolean));
  updateMeter();
  main.append(screen);

  // ---------- Lucky Meter ----------
  function updateMeter(bump) {
    const pct = Math.min(100, (state.meter.n / METER_SPINS) * 100);
    meterFill.style.width = pct + '%';
    meterTxt.textContent = pct >= 100 ? 'LUCKY BONUS!' : `LUCKY METER ${Math.floor(pct)}%`;
    if (bump) {
      meter.classList.remove('bump');
      void meter.offsetWidth;
      meter.classList.add('bump');
    }
  }

  // Glossy tiles behind the top-paying picture symbols
  const ranked = Object.entries(m.symbols).filter(([, sy]) => sy.pays && !sy.wild && sy.g.t !== 'letter').sort((a, b) => Math.max(...Object.values(b[1].pays)) - Math.max(...Object.values(a[1].pays)));
  const tierOf = {};
  ranked.forEach(([k], i) => (tierOf[k] = i < 2 ? 'tier-hi' : 'tier-mid'));

  // ---------- reels ----------
  const reelEls = [];
  let cell = 70;
  function sizeReels() {
    const avail = Math.min(screen.clientWidth - 64, 540);
    cell = Math.floor(Math.min(avail / m.reels, m.reels === 3 ? 120 : 104));
    const apply = () => {
      reelsEl.style.setProperty('--cell', cell + 'px');
      reelWindow.style.setProperty('--cell', cell + 'px');
    };
    apply();
    // Shrink the reels until the spin button fits on screen (phones are short!).
    for (let i = 0; i < 4; i++) {
      const over = controls.getBoundingClientRect().bottom + 8 - innerHeight;
      if (over <= 0 || cell <= 48) break;
      cell = Math.max(48, Math.floor(cell - over / m.rows) - 1);
      apply();
    }
    if (reelEls.length && !busy) buildReels(current);
  }
  sizeReels();
  requestAnimationFrame(() => { sizeReels(); setTimeout(sizeReels, 300); });
  const onResize = () => sizeReels();
  addEventListener('resize', onResize);

  let coinsShown = {}; // "r,row" -> coin value on screen
  let wildMultsShown = {};
  function symEl(key, coin, mult) {
    const sym = m.symbols[key];
    const g = sym.g;
    const el = h('div', { class: `sym sym-${g.t} ${tierOf[key] || ''}` });
    switch (g.t) {
      case 'emoji': el.append(h('span', { class: 'e' }, g.v)); break;
      case 'seven': el.classList.add('c-' + g.c); el.append(h('span', {}, '7')); break;
      case 'bar': for (let i = 0; i < g.n; i++) el.append(h('span', { class: 'bar' }, 'BAR')); break;
      case 'letter': el.append(h('span', { style: `color:${g.c}` }, g.v)); break;
      case 'wild':
        if (g.e) el.append(h('span', { class: 'e' }, g.e));
        el.append(h('span', { class: 'w' }, g.v));
        if (mult) el.append(h('span', { class: 'mult-badge' }, '×' + mult));
        break;
      case 'scatter':
      case 'bonus': el.append(h('span', { class: 'e' }, g.e), h('span', { class: 't' }, g.v)); break;
      case 'mystery': el.append(h('span', { class: 'e' }, g.e), h('span', { class: 'q' }, '?')); break;
      case 'coin': {
        const c = coin || coinValue(m);
        el.append(h('span', { class: c.jackpot ? 'jp' : '' }, c.jackpot ? c.jackpot.toUpperCase() : short(c.x * bet())));
        break;
      }
      default: break;
    }
    return el;
  }
  function cellEl(key, coin, mult) {
    return h('div', { class: 'cell' }, symEl(key, coin, mult));
  }

  let current = [];
  function buildReels(grid) {
    reelsEl.innerHTML = '';
    reelEls.length = 0;
    current = grid.map((c) => c.slice());
    for (let r = 0; r < m.reels; r++) {
      const strip = h('div', { class: 'strip' });
      for (let row = 0; row < m.rows; row++) strip.append(cellEl(grid[r][row], coinsShown[`${r},${row}`]));
      const reel = h('div', { class: 'reel' }, strip, h('div', { class: 'reel-cover' }));
      reelsEl.append(reel);
      reelEls.push(reel);
    }
  }
  // Start with a nice-looking random screen (no specials)
  const start = [];
  for (let r = 0; r < m.reels; r++) {
    const col = [];
    for (let row = 0; row < m.rows; row++) {
      let k;
      do k = fillerSymbol(m); while (m.symbols[k].scatter || m.symbols[k].bonus || m.symbols[k].coin);
      col.push(k);
    }
    start.push(col);
  }
  buildReels(start);

  function updateJackpots() {
    if (!jackpotBar) return;
    const j = m.feature.jackpots;
    jackpotBar.innerHTML = '';
    for (const k of ['mini', 'minor', 'major', 'grand'])
      jackpotBar.append(h('div', { class: 'jp-box jp-' + k }, h('div', { class: 'jp-name' }, k.toUpperCase()), h('div', { class: 'jp-val' }, short(j[k] * bet()))));
  }
  updateJackpots();

  function changeBet(d) {
    if (busy) return;
    const max = maxBetIndex();
    const n = betIdx + d;
    if (n < 0) return play('bad');
    if (n > max) {
      play('bad');
      toast(`Reach a higher level to unlock bigger bets!`);
      return;
    }
    betIdx = n;
    state.lastBet[m.id] = bet();
    save();
    betNum.textContent = betTxt(bet());
    play('tap');
    betNum.classList.remove('bump');
    void betNum.offsetWidth;
    betNum.classList.add('bump');
    updateJackpots();
    minus.disabled = betIdx === 0;
    plus.classList.toggle('dim', betIdx >= max);
  }
  minus.disabled = betIdx === 0;
  plus.classList.toggle('dim', betIdx >= maxBetIndex());

  // ---------- win display ----------
  let lineCycle = null;
  function clearWins() {
    clearInterval(lineCycle);
    lineCycle = null;
    linesSvg.innerHTML = '';
    reelsEl.querySelectorAll('.cell.win,.cell.dim').forEach((c) => c.classList.remove('win', 'dim'));
    lineInfo.textContent = '';
  }
  function cellAt(r, row) {
    return reelEls[r]?.querySelector('.strip').children[row];
  }
  function drawLine(li, color) {
    const pts = m.lines[li].map((row, r) => `${r + 0.5},${row + 0.5}`).join(' ');
    const ns = 'http://www.w3.org/2000/svg';
    const glow = document.createElementNS(ns, 'polyline');
    glow.setAttribute('points', pts);
    glow.setAttribute('class', 'wl-glow');
    glow.setAttribute('stroke', color);
    const pl = document.createElementNS(ns, 'polyline');
    pl.setAttribute('points', pts);
    pl.setAttribute('class', 'wl');
    pl.setAttribute('stroke', color);
    linesSvg.append(glow, pl);
  }
  function highlight(positions) {
    reelsEl.querySelectorAll('.cell').forEach((c) => c.classList.add('dim'));
    for (const [r, row] of positions) {
      const c = cellAt(r, row);
      c?.classList.remove('dim');
      c?.classList.add('win');
    }
  }
  function showWins(res) {
    clearWins();
    // sparkle burst on every winning symbol
    const cells = new Set();
    res.wins.forEach((w) => w.positions.forEach(([r, row]) => cells.add(cellAt(r, row))));
    cells.forEach((c) => c && sparkleEl(c, 8));
    const all = [];
    res.wins.forEach((w, i) => {
      all.push(...w.positions);
      if (w.line != null) drawLine(w.line, LINE_COLORS[i % LINE_COLORS.length]);
    });
    if (res.scatter?.amount) all.push(...res.scatter.cells);
    highlight(all);
    if (res.wins.length + (res.scatter?.amount ? 1 : 0) > 1) {
      // then cycle through each win so she can see what paid
      const items = [...res.wins];
      if (res.scatter?.amount) items.push({ positions: res.scatter.cells, amount: res.scatter.amount, scatter: true });
      let i = 0;
      lineCycle = setInterval(() => {
        if (!alive) return clearInterval(lineCycle);
        const w = items[i++ % items.length];
        linesSvg.innerHTML = '';
        reelsEl.querySelectorAll('.cell.win').forEach((c) => c.classList.remove('win'));
        if (w.line != null) drawLine(w.line, LINE_COLORS[(i - 1) % LINE_COLORS.length]);
        highlight(w.positions);
        lineInfo.textContent = describeWin(w);
      }, 1600);
    } else if (res.wins[0]) lineInfo.textContent = describeWin(res.wins[0]);
    else if (res.scatter?.amount) lineInfo.textContent = `Scatter pays ${fmt(res.scatter.amount)}`;
  }
  function describeWin(w) {
    if (w.scatter) return `Scatter pays ${fmt(w.amount)}`;
    const name = symName(m, w.sym);
    if (w.ways) return `${w.count} ${name} × ${w.ways} ways = ${fmt(w.amount)}`;
    return `Line ${w.line + 1}: ${w.count} ${name} = ${fmt(w.amount)}`;
  }

  // ---------- reel animation ----------
  async function animateReels(res, { quick = false } = {}) {
    const { grid, extras } = res;
    const anticipKey = m.scatterKey || m.bonusKey;
    const need = m.scatterKey ? 3 : m.feature.trigger;
    // A reel "teases" (spins longer with a glow) when the reels before it already hold enough bonus symbols.
    const teaseReel = [];
    let cum = 0;
    for (let r = 0; r < m.reels; r++) {
      teaseReel[r] = !!anticipKey && !quick && r > 0 && cum >= need - 1;
      cum += (extras.pre[r] || grid[r]).filter((k) => k === anticipKey).length;
    }
    let delay = 0;
    const stops = [];
    for (let r = 0; r < m.reels; r++) {
      const reel = reelEls[r];
      const strip = reel.querySelector('.strip');
      const cover = reel.querySelector('.reel-cover');
      const shown = extras.pre[r] || grid[r];
      const tease = teaseReel[r];
      const base = quick ? 380 + r * 110 : 700 + r * 260;
      if (tease) delay += 1300;
      const dur = base + delay;
      const fillerN = Math.round(dur / 55);
      strip.style.transition = 'none';
      const newCells = shown.map((k, row) => cellEl(k, extras.coins[`${r},${row}`], extras.wildMults[`${r},${row}`]));
      const filler = [];
      for (let i = 0; i < fillerN; i++) filler.push(cellEl(fillerSymbol(m)));
      const old = Array.from(strip.children);
      strip.replaceChildren(...newCells, ...filler, ...old);
      const startY = -(fillerN + m.rows) * cell;
      strip.style.transform = `translateY(${startY}px)`;
      void strip.offsetHeight;
      strip.classList.add('blur');
      strip.style.transition = `transform ${dur}ms cubic-bezier(.35,.1,.25,1.06)`;
      strip.style.transform = 'translateY(0)';
      const isSticky = cover.classList.contains('sticky');
      stops.push(
        wait(dur).then(() => {
          if (!alive) return;
          strip.classList.remove('blur');
          strip.style.transition = 'none';
          while (strip.children.length > m.rows) strip.lastChild.remove();
          if (!isSticky) play('reelStop');
          reel.classList.remove('tease', 'land');
          void reel.offsetWidth;
          reel.classList.add('land');
          if (anticipKey && shown.includes(anticipKey)) {
            play('lock');
            strip.children[shown.indexOf(anticipKey)]?.classList.add('special-land');
          }
          if (teaseReel[r + 1]) {
            reelEls[r + 1]?.classList.add('tease');
            play('tease');
          }
        }),
      );
    }
    await Promise.all(stops);
    if (extras.bloom && alive) await showBloom(extras.bloom);
    current = grid.map((c) => c.slice());
    coinsShown = { ...extras.coins };
    wildMultsShown = { ...extras.wildMults };
    // Expanding or stacked wilds get a big tall wild cover
    const tall = [...new Set([...(extras.expanded || []), ...(extras.stacked || [])])];
    for (const r of tall) {
      const cover = reelEls[r].querySelector('.reel-cover');
      if (cover.classList.contains('sticky')) continue;
      await showTallWild(r, extras.expanded.includes(r));
    }
  }

  // Mystery buds all open into the same symbol
  async function showBloom({ cells, into }) {
    await wait(250);
    play('tease');
    for (const [r, row] of cells) cellAt(r, row)?.classList.add('budding');
    await wait(700);
    play('feature');
    for (const [r, row] of cells) {
      const c = cellAt(r, row);
      if (!c) continue;
      c.classList.remove('budding');
      c.replaceChildren(symEl(into));
      c.classList.add('bloomed');
    }
    sparkleEl(reelWindow, 24);
    await wait(500);
    for (const [r, row] of cells) cellAt(r, row)?.classList.remove('bloomed');
  }

  // Sweet Cascades: winners pop, everything drops, new candies fall in, multiplier goes up
  async function runCascade(step) {
    await wait(700);
    clearWins();
    for (const [r, row] of step.removed) cellAt(r, row)?.classList.add('pop-out');
    play('pop');
    await wait(450);
    const removedReels = new Set(step.removed.map(([r]) => r));
    for (let r = 0; r < m.reels; r++) {
      if (!removedReels.has(r)) continue;
      const strip = reelEls[r].querySelector('.strip');
      const cells = step.grid[r].map((k, row) => {
        const c = cellEl(k);
        c.classList.add('drop-in');
        c.style.animationDelay = (m.rows - row) * 60 + 'ms';
        return c;
      });
      strip.replaceChildren(...cells);
    }
    play('reelStop');
    current = step.grid.map((c) => c.slice());
    multPop(`×${step.mult}`, 'TUMBLE');
    banner.classList.remove('quiet');
    banner.textContent = `🍬 Tumble ${step.cascade}! Wins now pay ×${step.mult}`;
    await wait(650);
    await settle(step, bet(), false);
  }

  // Walking wilds: each turtle swims one reel left and the rest of the reels respin for free
  async function runWalk(step) {
    await wait(800);
    clearWins();
    // Float the message over the jackpot row so the machine doesn't shift down mid-respin
    if (jackpotBar) { banner.classList.add('float'); banner.style.top = jackpotBar.offsetTop + 'px'; banner.style.height = jackpotBar.offsetHeight + 'px'; }
    banner.classList.remove('quiet');
    banner.textContent = '🐢 FREE respin! The turtles swim left';
    for (let r = 0; r < m.reels; r++)
      for (let row = 0; row < m.rows; row++) if (isWild(m, current[r][row]) && r > 0) cellAt(r, row)?.classList.add('walk');
    play('pop');
    await wait(550);
    await animateReels(step, { quick: true });
    if (!alive) return;
    for (const [r, row] of step.walkers) cellAt(r, row)?.classList.add('walked');
    await settle(step, bet(), false);
  }

  function multPop(text, sub = '') {
    const el = h('div', { class: 'mult-pop' }, sub ? h('small', {}, sub) : null, text);
    cabinet.append(el);
    play('lock');
    setTimeout(() => el.remove(), 1400);
  }

  async function showTallWild(r, expanding) {
    const reel = reelEls[r];
    const cover = reel.querySelector('.reel-cover');
    const g = m.symbols[m.wildKey].g;
    cover.innerHTML = '';
    cover.append(h('div', { class: 'tall-wild' }, g.e ? h('span', { class: 'e' }, g.e) : null, h('span', { class: 'w' }, 'WILD')));
    cover.classList.add('on');
    if (expanding) {
      play('feature');
      cover.classList.add('grow');
    } else play('lock');
    sparkleEl(reel, 20);
    // also turn the cells into wilds underneath
    const strip = reel.querySelector('.strip');
    strip.replaceChildren(...Array.from({ length: m.rows }, () => cellEl(m.wildKey)));
    await wait(expanding ? 700 : 350);
  }
  function clearCovers(keepSticky = false) {
    for (const reel of reelEls) {
      const cover = reel.querySelector('.reel-cover');
      if (keepSticky && cover.classList.contains('sticky')) continue;
      cover.className = 'reel-cover';
      cover.innerHTML = '';
    }
  }

  // ---------- spin ----------
  let busy = false;
  let auto = false;
  function toggleAuto() {
    play('tap');
    auto = !auto;
    autoBtn.classList.toggle('on', auto);
    autoBtn.textContent = auto ? 'STOP' : 'AUTO';
    if (auto && !busy) onSpin();
  }
  function stopAuto() {
    auto = false;
    autoBtn.classList.remove('on');
    autoBtn.textContent = 'AUTO';
  }
  function setBusy(b) {
    busy = b;
    spinBtn.disabled = b;
    spinBtn.classList.toggle('spinning', b);
    minus.disabled = b || betIdx === 0;
    plus.disabled = b;
  }

  async function onSpin() {
    if (busy || !alive) return;
    if (state.coins < bet()) {
      // Try a smaller bet first, otherwise the piggy bank refills.
      const affordable = BETS.findLastIndex((b, i) => i <= maxBetIndex() && b <= state.coins);
      if (affordable >= 0) {
        betIdx = affordable;
        betNum.textContent = betTxt(bet());
        updateJackpots();
        toast(`Bet lowered to ${short(bet())}`);
      } else {
        stopAuto();
        await refillIfNeeded(BETS[0]);
        return;
      }
    }
    setBusy(true);
    clearWins();
    clearCovers();
    spend(bet());
    play('spin');
    winLabel.textContent = 'WIN';
    winNum.textContent = '0';
    state.stats.spins++;
    state.stats.wagered += bet();
    const ms = (state.stats.machines[m.id] ||= { spins: 0, won: 0, best: 0 });
    ms.spins++;
    let play1 = playSpin(m, bet());
    // Test hook (used by automated checks only): keep spinning until a predicate matches.
    if (typeof window.__lpForce === 'function') for (let i = 0; i < 200000 && !window.__lpForce(play1); i++) play1 = playSpin(m, bet());
    const res = play1.steps[0];
    await animateReels(res);
    if (!alive) return;
    await settle(res, bet(), false);
    for (const step of play1.steps.slice(1)) {
      if (!alive) return;
      if (step.cascade) await runCascade(step);
      else if (step.walkers) await runWalk(step);
    }
    if (play1.steps.length > 1) {
      banner.textContent = m.blurb;
      banner.classList.add('quiet');
      banner.classList.remove('float');
      banner.style.top = banner.style.height = '';
      if (play1.total > res.total) {
        winLabel.textContent = 'TOTAL WIN';
        countUp(winNum, 0, play1.total, 600);
      }
    }
    const trig = play1.trig || { triggers: {} };
    awardXP(spinXP(bet()));
    state.jackpot.grand += Math.round(bet() * 0.015);
    state.meter.n++;
    state.meter.bets += bet();
    updateMeter(true);
    track('spin', { bet: bet(), win: play1.total, machine: m.id });
    if (Object.keys(trig.triggers).length) track('feature');

    // Features
    if (trig.triggers.freeSpins) await runFreeSpins(trig.triggers.freeSpins, trig);
    else if (trig.triggers.wheel) await runWheel(trig);
    else if (trig.triggers.pick) await runPick(trig);
    else if (trig.triggers.holdSpin) await runHoldSpin(trig);
    else if (trig.triggers.skee) await runSkee(trig);
    else if (trig.triggers.board) await runBoard(trig);

    // Surprises that can happen on any machine
    if (alive && (Math.random() < MYSTERY_CHANCE || window.__lpMystery)) {
      window.__lpMystery = false;
      await runMystery();
    }
    if (alive && state.meter.n >= METER_SPINS) await runMeter();

    save();
    setBusy(false);
    if (auto && alive) setTimeout(() => auto && alive && !busy && onSpin(), play1.total ? 900 : 350);
  }

  /** Show wins for a spin. In free spins, wins add to the running total instead of the balance. */
  async function settle(res, b, inFeature, featureTotalRef) {
    if (res.total > 0) {
      showWins(res);
      const tier = winTier(res.total, b);
      if (tier >= 1) {
        await queue(() => bigWin(res.total, b));
      } else {
        play(res.total >= b * 3 ? 'win' : 'smallWin');
        winMeter.classList.remove('flashy');
        void winMeter.offsetWidth;
        winMeter.classList.add('flashy');
        if (res.total >= b * 3) {
          coinShower(1, 600);
          shake(cabinet);
        }
        if (res.total >= b * 6) flash('#fff6c0');
      }
      if (!inFeature) {
        countUp(winNum, 0, res.total, 600);
        credit(res.total);
      } else featureTotalRef.total += res.total;
    }
  }
  function credit(amount) {
    if (amount <= 0) return;
    addCoins(amount);
    state.stats.won += amount;
    const ms = state.stats.machines[m.id];
    ms.won += amount;
    if (amount > ms.best) ms.best = amount;
    if (amount > state.stats.biggestWin) {
      state.stats.biggestWin = amount;
      state.stats.biggestWinMachine = m.name;
    }
    flyCoins(winMeter, Math.min(20, 4 + Math.round(Math.log10(amount + 1))));
    save();
  }

  async function featureIntro(title, line, button = 'Start!') {
    play('feature');
    flash();
    shake(cabinet, true);
    confetti(160);
    stopAuto();
    state.stats.features++;
    await new Promise((resolve) => {
      const ov = h('div', { class: 'takeover', style: `--accent:${m.theme.accent}` },
        rays('rays-gold'), rays('rays-2'),
        h('div', { class: 'to-inner' },
          h('div', { class: 'to-icon' }, m.theme.icon),
          h('div', { class: 'to-title' }, gold(title.toUpperCase())),
          h('div', { class: 'to-line' }, line),
          h('button', { class: 'btn btn-gold btn-huge', onclick: () => { play('tap'); ov.classList.add('closing'); setTimeout(() => { ov.remove(); resolve(); }, 300); } }, button)));
      document.body.append(ov);
      coinShower(2, 1200);
    });
  }
  async function featureEnd(title, total, b) {
    if (total <= 0) return;
    if (winTier(total, b) >= 1) await bigWin(total, b, title);
    else {
      coinShower(2, 900);
      play('win');
      await modal(h('div', { class: 'reward-box' }, h('div', { class: 'reward-title' }, title), h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(total))), {
        buttons: [{ label: 'Collect!', value: true }],
        className: 'modal-celebrate',
      });
    }
    winLabel.textContent = 'BONUS WIN';
    countUp(winNum, 0, total, 800);
    credit(total);
  }

  // ----- Mystery Jackpot -----
  async function runMystery() {
    const b = bet();
    stopAuto();
    await wait(400);
    await featureIntro('Mystery Jackpot!', 'Pick the gold coins. Find 3 that match to win that jackpot!', 'Pick coins!');
    const { winner, seq } = mysterySequence();
    const counts = { mini: 0, minor: 0, major: 0, grand: 0 };
    const plaques = {};
    const total = await new Promise((resolve) => {
      const plaqueRow = h('div', { class: 'myst-plaques' }, MYSTERY_TIERS.map((t) => (plaques[t.key] = h('div', { class: 'myst-plaque', style: `--c:${t.color}` },
        h('div', { class: 'mp-name' }, t.name), h('div', { class: 'mp-val' }, short(mysteryValue(t.key, b, state.jackpot.grand))), h('div', { class: 'mp-dots' }, h('i'), h('i'), h('i'))))));
      const grid = h('div', { class: 'myst-grid' });
      const box = h('div', { class: 'myst-box' }, rays('rays-gold slow'), h('div', { class: 'myst-title' }, gold('MYSTERY JACKPOT')), plaqueRow, grid);
      const back = h('div', { class: 'modal-back myst-back' }, box);
      let i = 0;
      let over = false;
      for (let k = 0; k < 12; k++) {
        const coin = h('button', { class: 'myst-coin' }, h('span', {}, '?'));
        coin.addEventListener('click', async () => {
          if (over || coin.classList.contains('open')) return;
          const tier = seq[i++];
          const t = MYSTERY_TIERS.find((x) => x.key === tier);
          coin.classList.add('open');
          coin.style.setProperty('--c', t.color);
          coin.replaceChildren(h('span', {}, t.name));
          counts[tier]++;
          plaques[tier].querySelectorAll('i').forEach((d, n) => d.classList.toggle('on', n < counts[tier]));
          play(counts[tier] === 2 ? 'tease' : 'coin');
          sparkleEl(coin, 12);
          if (counts[tier] === 3) {
            over = true;
            plaques[tier].classList.add('won');
            play('levelUp');
            flash(t.color);
            confetti(120);
            await wait(1400);
            back.classList.add('closing');
            setTimeout(() => back.remove(), 250);
            resolve(mysteryValue(winner, b, state.jackpot.grand));
          }
        });
        grid.append(coin);
      }
      document.body.append(back);
    });
    if (winner === 'grand') state.jackpot.grand = 25_000_000 + state.level * 1_000_000;
    state.stats.jackpots++;
    state.stats.mysteryWins++;
    track('feature');
    await featureEnd(`${winner.toUpperCase()} JACKPOT!`, total, b);
  }

  // ----- Lucky Meter bonus -----
  async function runMeter() {
    const avg = Math.round(state.meter.bets / Math.max(1, state.meter.n) / 1000) * 1000 || bet();
    state.meter.n = 0;
    state.meter.bets = 0;
    stopAuto();
    await featureIntro('Lucky Meter Full!', 'Your Lucky Meter is full! Spin the Lucky Bonus wheel!', 'Spin it!');
    const idx = wheelSpin(METER_SEGMENTS);
    await prizeWheel({ title: 'Lucky Bonus', segments: METER_SEGMENTS, labels: METER_SEGMENTS.map((x) => (x.label ? '★' + short(x.x * avg) : short(x.x * avg))), targetIndex: idx, subtitle: 'Prizes grow with your bets!' });
    updateMeter();
    await featureEnd('Lucky Bonus!', METER_SEGMENTS[idx].x * avg, avg);
  }

  // ----- Free spins -----
  async function runFreeSpins(count, trigger) {
    const b = bet();
    await wait(600);
    await featureIntro(m.feature.title, `You won ${count} FREE SPINS!` + (m.feature.climb ? ` The multiplier climbs after every win, all the way to ×${m.feature.climb}!` : m.mystery ? ` More mystery buds, and every win pays ×${m.feature.multiplier}!` : m.feature.multiplier > 1 ? ` Every win pays ×${m.feature.multiplier}!` : m.feature.sticky ? ' Crown wilds stay put!' : m.freeWildMults ? ' Wilds carry 2X, 3X or 5X!' : ''));
    screen.classList.add('free-mode');
    banner.classList.remove('quiet');
    let left = count;
    let done = 0;
    const ref = { total: 0 };
    const sticky = [];
    let climb = 1;
    const updateBanner = () => {
      banner.innerHTML = '';
      banner.append(h('span', { class: 'fs-count' }, `FREE SPIN ${done} of ${done + left}`), m.feature.climb ? h('span', { class: 'fs-climb' }, ` · ×${climb}`) : null, h('span', { class: 'fs-total' }, ` · Won: ${short(ref.total)}`));
    };
    updateBanner();
    void trigger;
    while (left > 0 && alive) {
      await wait(700);
      left--;
      done++;
      updateBanner();
      clearWins();
      clearCovers(true);
      play('spin');
      const res = doSpin(m, b, Math.random, { free: true, multiplier: (m.feature.multiplier || 1) * climb, stickyReels: m.feature.sticky ? sticky : undefined });
      await animateReels(res);
      if (!alive) return;
      if (m.feature.sticky) {
        for (const r of res.extras.expanded) if (!sticky.includes(r)) {
          sticky.push(r);
          const cover = reelEls[r].querySelector('.reel-cover');
          cover.classList.add('sticky');
          toast('👑 That crown stays for all your free spins!');
        }
        for (const r of sticky) {
          const cover = reelEls[r].querySelector('.reel-cover');
          if (!cover.innerHTML) {
            await showTallWild(r, false);
          }
          cover.classList.add('on', 'sticky');
        }
      }
      await settle(res, b, true, ref);
      if (m.feature.climb && res.total > 0 && climb < m.feature.climb) {
        climb++;
        await wait(300);
        multPop(`×${climb}`, 'MULTIPLIER UP');
        screen.style.setProperty('--climb', climb);
      }
      updateBanner();
      winLabel.textContent = 'FREE SPINS WIN';
      winNum.textContent = fmt(ref.total);
      if (res.triggers.freeSpins) {
        left += res.triggers.freeSpins;
        play('feature');
        confetti(80);
        toast(`🎉 +${res.triggers.freeSpins} more free spins!`);
        updateBanner();
      }
      if (res.total) await wait(900);
    }
    screen.classList.remove('free-mode');
    clearCovers();
    banner.textContent = m.blurb;
    banner.classList.add('quiet');
    await featureEnd(`${m.feature.title} total`, ref.total, b);
  }

  // ----- Wheel -----
  async function runWheel() {
    const b = bet();
    await wait(500);
    await featureIntro(m.feature.title, 'Spin the wheel for a big prize!', 'Let\'s go!');
    const segs = m.feature.segments;
    const idx = wheelSpin(segs);
    await prizeWheel({ title: m.feature.title, segments: segs, labels: segs.map((s) => (s.label ? '★' + short(s.x * b) : short(s.x * b))), targetIndex: idx, subtitle: `Bet ${short(b)}` });
    if (segs[idx].label) state.stats.jackpots++;
    await featureEnd(segs[idx].label ? 'JACKPOT!' : 'Lucky Wheel prize', segs[idx].x * b, b);
  }

  // ----- Pick'em -----
  async function runPick() {
    const b = bet();
    await wait(500);
    await featureIntro(m.feature.title, 'Pick the gifts to reveal prizes. Keep going until you find COLLECT!', 'Start picking!');
    const seq = pickSequence(m.feature);
    const total = await new Promise((resolve) => {
      let i = 0;
      let sum = 0;
      const totalEl = h('span', { class: 'pick-total' }, '0');
      const grid = h('div', { class: 'pick-grid' });
      const box = h('div', { class: 'pick-box' }, h('div', { class: 'pick-title' }, '🎁 Pick a gift! 🎁'), h('div', { class: 'pick-won' }, 'Won: ', totalEl), grid);
      const back = h('div', { class: 'modal-back pick-back' }, box);
      let over = false;
      const extras = [2, 3, 5, 8, 10, 20, 50];
      for (let k = 0; k < 12; k++) {
        const g = h('button', { class: 'gift' }, h('span', { class: 'gift-e' }, '🎁'));
        g.addEventListener('click', async () => {
          if (over || g.classList.contains('open')) return;
          g.classList.add('open');
          if (i < seq.length) {
            const v = seq[i++] * b;
            sum += v;
            play('coins');
            g.replaceChildren(h('span', { class: 'gift-v' }, short(v)));
            sparkleEl(g, 16);
            countUp(totalEl, sum - v, sum, 500);
          } else {
            over = true;
            play('feature');
            g.classList.add('collect');
            g.replaceChildren(h('span', { class: 'gift-v' }, 'COLLECT'));
            emojiBurst('💰', g.getBoundingClientRect().left + 30, g.getBoundingClientRect().top + 30, 12);
            await wait(800);
            grid.querySelectorAll('.gift:not(.open)').forEach((o) => {
              o.classList.add('open', 'unpicked');
              o.replaceChildren(h('span', { class: 'gift-v' }, short(extras[Math.floor(Math.random() * extras.length)] * b)));
            });
            await wait(1800);
            back.classList.add('closing');
            setTimeout(() => back.remove(), 250);
            resolve(sum);
          }
        });
        grid.append(g);
      }
      document.body.append(back);
    });
    await featureEnd('Prize Pick total', total, b);
  }

  // ----- Skee-Ball (Garden State Boardwalk) -----
  async function runSkee(res) {
    const b = bet();
    const f = m.feature;
    const balls = f.balls[res.bonus.count] || f.balls[3];
    await wait(500);
    await featureIntro('Skee-Ball!', `You've got ${balls} balls! Tap ROLL and send each one up the lane. The little holes at the top pay the most!`, 'Play ball!');
    const seq = skeeSequence(f, balls);
    // where each ring sits on the target, in % of the target box
    const POS = [[50, 88, 44], [50, 68, 34], [50, 50, 26], [50, 34, 20], [50, 17, 15], [86, 10, 11], [14, 10, 11]];
    const total = await new Promise((resolve) => {
      let i = 0;
      let sum = 0;
      const totalEl = h('span', {}, '0');
      const left = h('div', { class: 'sk-balls' });
      const drawBalls = () => {
        left.innerHTML = '';
        for (let k = 0; k < balls; k++) left.append(h('span', { class: k < i ? 'used' : '' }, '🟤'));
      };
      drawBalls();
      const target = h('div', { class: 'sk-target' }, f.rings.map((ring, k) => h('div', {
        class: 'sk-hole' + (k >= 5 ? ' corner' : ''),
        style: `left:${POS[k][0]}%;top:${POS[k][1]}%;width:${POS[k][2]}%;`,
      }, h('span', {}, short(ring.x * b)))));
      const ball = h('div', { class: 'sk-ball' });
      const lane = h('div', { class: 'sk-lane' }, target, ball);
      const rollBtn = h('button', { class: 'btn btn-gold btn-huge sk-roll' }, '🎳 ROLL!');
      const box = h('div', { class: 'sk-box' },
        h('div', { class: 'sk-title' }, gold('SKEE-BALL')),
        h('div', { class: 'sk-sub' }, 'Garden State Boardwalk'),
        lane, h('div', { class: 'sk-row' }, left, h('div', { class: 'sk-won' }, 'Won: ', totalEl)), rollBtn);
      const back = h('div', { class: 'modal-back sk-back' }, box);
      document.body.append(back);
      let rolling = false;
      rollBtn.addEventListener('click', async () => {
        if (rolling || i >= seq.length) return;
        rolling = true;
        const k = seq[i++];
        drawBalls();
        play('spin');
        ball.className = 'sk-ball';
        ball.style.left = '50%';
        ball.style.top = '108%';
        void ball.offsetWidth;
        ball.classList.add('go');
        ball.style.left = POS[k][0] + '%';
        ball.style.top = POS[k][1] + '%';
        await wait(1100);
        const hole = target.children[k];
        hole.classList.remove('hit');
        void hole.offsetWidth;
        hole.classList.add('hit');
        ball.classList.add('in');
        const v = f.rings[k].x * b;
        sum += v;
        play(k >= 4 ? 'bigWin' : 'coins');
        if (k >= 5) { flash('#fff6c0'); confetti(100); }
        sparkleEl(hole, 18);
        countUp(totalEl, sum - v, sum, 500);
        await wait(700);
        rolling = false;
        if (i >= seq.length) {
          rollBtn.textContent = 'Collect!';
          rollBtn.onclick = () => { back.classList.add('closing'); setTimeout(() => back.remove(), 250); resolve(sum); };
        }
      });
    });
    await featureEnd('Skee-Ball total', total, b);
  }

  // ----- World Trip board game (Around the World) -----
  async function runBoard() {
    const b = bet();
    const f = m.feature;
    await wait(500);
    await featureIntro('World Trip!', `Roll the dice ${f.rolls} times and fly around the world! Land on cities for prizes, ✖️ to grow your multiplier, 🎲 for an extra roll, and pass Home for a bonus.`, 'Let\'s fly!');
    const trip = boardSequence(f);
    // the 16 spaces sit around the edge of a 5 x 5 square
    const ring = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0]];
    const total = await new Promise((resolve) => {
      const board = h('div', { class: 'wt-board' });
      const spaces = f.spaces.map((sp, k) => {
        const el = h('div', { class: `wt-space wt-${sp.t}`, style: `grid-row:${ring[k][0] + 1};grid-column:${ring[k][1] + 1}` },
          h('span', { class: 'wt-e' }, sp.e),
          h('small', {}, sp.t === 'coin' || sp.t === 'jackpot' || sp.t === 'start' ? short(sp.x * b) : sp.t === 'mult' ? '×+1' : '+1 roll'));
        board.append(el);
        return el;
      });
      const die = h('div', { class: 'wt-die' }, '🎲');
      const sumEl = h('span', {}, '0');
      const multEl = h('span', {}, '×1');
      const rollsEl = h('span', {}, String(f.rolls));
      const msg = h('div', { class: 'wt-msg' }, 'Tap ROLL to start your trip!');
      const rollBtn = h('button', { class: 'btn btn-gold wt-rollbtn' }, '🎲 ROLL');
      const center = h('div', { class: 'wt-center' },
        h('div', { class: 'wt-title' }, gold('WORLD TRIP')), die,
        h('div', { class: 'wt-stats' }, h('div', {}, 'Won ', sumEl), h('div', {}, 'Multiplier ', multEl), h('div', {}, 'Rolls ', rollsEl)),
        msg, rollBtn);
      board.append(center);
      const plane = h('div', { class: 'wt-plane' }, '✈️');
      board.append(plane);
      const placePlane = (k) => {
        const el = spaces[k];
        plane.style.left = el.offsetLeft + el.offsetWidth / 2 + 'px';
        plane.style.top = el.offsetTop + el.offsetHeight / 2 + 'px';
      };
      const back = h('div', { class: 'modal-back wt-back' }, h('div', { class: 'wt-box' }, board));
      document.body.append(back);
      requestAnimationFrame(() => placePlane(0));
      let i = 0;
      let pos = 0;
      let busyRoll = false;
      rollBtn.addEventListener('click', async () => {
        if (busyRoll) return;
        if (i >= trip.moves.length) {
          back.classList.add('closing');
          setTimeout(() => back.remove(), 250);
          return resolve(trip.total * b);
        }
        busyRoll = true;
        const mv = trip.moves[i++];
        die.classList.add('rolling');
        play('spin');
        for (let t = 0; t < 8; t++) {
          die.textContent = '⚀⚁⚂⚃⚄⚅'[Math.floor(Math.random() * 6)];
          await wait(70);
        }
        die.classList.remove('rolling');
        die.textContent = '⚀⚁⚂⚃⚄⚅'[mv.d - 1];
        msg.textContent = `You rolled a ${mv.d}!`;
        await wait(400);
        for (let s2 = 0; s2 < mv.d; s2++) {
          pos = (pos + 1) % spaces.length;
          placePlane(pos);
          play('tick');
          if (pos === 0) { spaces[0].classList.add('hit'); msg.textContent = `🏠 Passed Home! +${short(f.spaces[0].x * b)}`; play('coins'); }
          await wait(260);
        }
        const sp = f.spaces[pos];
        const el = spaces[pos];
        el.classList.remove('hit');
        void el.offsetWidth;
        el.classList.add('hit');
        sparkleEl(el, 14);
        if (sp.t === 'coin' || sp.t === 'start') { play('coins'); msg.textContent = `${sp.e} ${sp.name}! +${short(sp.x * b)}`; }
        else if (sp.t === 'jackpot') { play('bigWin'); flash('#fff6c0'); confetti(140); msg.textContent = `💎 ${sp.name} JACKPOT! +${short(sp.x * b)}`; }
        else if (sp.t === 'mult') { play('levelUp'); msg.textContent = `✖️ Your multiplier is now ×${mv.mult}!`; }
        else if (sp.t === 'roll') { play('feature'); msg.textContent = '🎲 An extra roll!'; }
        countUp(sumEl, Number(sumEl.dataset.v || 0), mv.sum * b, 400, short);
        sumEl.dataset.v = mv.sum * b;
        multEl.textContent = '×' + mv.mult;
        rollsEl.textContent = String(mv.rolls);
        busyRoll = false;
        if (i >= trip.moves.length) {
          await wait(800);
          msg.textContent = mv.mult > 1 ? `Trip over! ${short(mv.sum * b)} × ${mv.mult} = ${short(trip.total * b)}` : `Trip over! You won ${short(trip.total * b)}`;
          rollBtn.textContent = 'Collect!';
          if (mv.mult > 1) play('win');
        }
      });
    });
    await featureEnd('World Trip total', total, b);
  }

  // ----- Hold & Spin -----
  async function runHoldSpin(res) {
    const b = bet();
    await wait(600);
    await featureIntro('HOLD & SPIN', 'Gold coins lock in place. Every new coin resets your spins to 3. Fill all 15 spots for the GRAND!', 'Start!');
    screen.classList.add('hold-mode');
    banner.classList.remove('quiet');
    const locked = { ...res.extras.coins };
    const total = m.reels * m.rows;
    // turn non-coin cells into empty slots
    const cellBox = {};
    reelsEl.innerHTML = '';
    reelEls.length = 0;
    for (let r = 0; r < m.reels; r++) {
      const strip = h('div', { class: 'strip' });
      for (let row = 0; row < m.rows; row++) {
        const k = `${r},${row}`;
        const c = h('div', { class: 'cell hold-cell' + (locked[k] ? ' locked' : '') });
        if (locked[k]) c.append(symEl('C', locked[k]));
        cellBox[k] = c;
        strip.append(c);
      }
      const reel = h('div', { class: 'reel' }, strip, h('div', { class: 'reel-cover' }));
      reelsEl.append(reel);
      reelEls.push(reel);
    }
    let respins = m.feature.respins;
    const dots = () => {
      banner.innerHTML = '';
      banner.append(h('span', { class: 'hs-label' }, 'SPINS LEFT '), ...[1, 2, 3].map((n) => h('span', { class: 'hs-dot' + (n <= respins ? ' on' : '') }, n)));
    };
    dots();
    while (respins > 0 && Object.keys(locked).length < total && alive) {
      await wait(800);
      const fresh = holdSpinStep(m, locked);
      const open = Object.keys(cellBox).filter((k) => !locked[k]);
      play('spin');
      open.forEach((k) => {
        cellBox[k].classList.add('rolling');
      });
      await wait(900);
      for (const k of open) {
        cellBox[k].classList.remove('rolling');
        if (fresh[k]) {
          cellBox[k].classList.add('locked', 'new');
          cellBox[k].replaceChildren(symEl('C', fresh[k]));
          play('lock');
          sparkleEl(cellBox[k], 14);
          await wait(250);
        }
      }
      if (Object.keys(fresh).length) {
        Object.assign(locked, fresh);
        respins = m.feature.respins;
      } else respins--;
      dots();
    }
    await wait(700);
    // tally
    let sum = 0;
    winLabel.textContent = 'HOLD & SPIN WIN';
    for (const [k, c] of Object.entries(locked)) {
      const v = coinPayout(m, c, b);
      const from = sum;
      sum += v;
      cellBox[k].classList.add('tally');
      play('coin');
      if (c.jackpot) {
        state.stats.jackpots++;
        toast(`🎉 ${c.jackpot.toUpperCase()} JACKPOT!`);
        confetti(80);
      }
      countUp(winNum, from, sum, 250);
      await wait(c.jackpot ? 700 : 260);
    }
    if (Object.keys(locked).length >= total) {
      const g = Math.round(m.feature.jackpots.grand * b);
      sum += g;
      state.stats.jackpots++;
      await featureIntro('GRAND JACKPOT!!!', `You filled the whole screen! ${fmt(g)} coins!`, 'Woo-hoo!');
    }
    screen.classList.remove('hold-mode');
    banner.textContent = m.blurb;
    banner.classList.add('quiet');
    await featureEnd('Hold & Spin total', sum, b);
    coinsShown = {};
    buildReels(current.map((col) => col.map((k) => (m.symbols[k].coin ? 'A' : k))));
  }

  return () => {
    alive = false;
    auto = false;
    clearInterval(lineCycle);
    clearTimeout(blurbTimer);
    removeEventListener('resize', onResize);
    document.body.classList.remove('in-game');
  };
}

function betTxt(b) {
  return b >= 1e6 ? b / 1e6 + 'M' : b / 1e3 + 'K';
}

function symName(m, key) {
  const g = m.symbols[key].g;
  if (isWild(m, key)) return 'Wilds';
  if (g.t === 'seven') return '7s';
  if (g.t === 'bar') return `${'BAR '.repeat(g.n).trim()}s`.replace('BAR BAR BARs', 'Triple BARs').replace('BAR BARs', 'Double BARs');
  if (g.t === 'letter') return g.v + 's';
  return g.v;
}

function showPaytable(m, bet) {
  play('tap');
  const unit = m.mode === 'ways' ? bet / m.waysDivisor : bet / m.lines.length;
  const rows = [];
  for (const [key, s] of Object.entries(m.symbols)) {
    if (!s.pays) continue;
    const pays = Object.entries(s.pays).map(([n, p]) => h('div', { class: 'pt-pay' }, h('b', {}, `${n}×`), ' ', short(p * unit * (m.payScale || 1))));
    rows.push(h('div', { class: 'pt-row' }, h('div', { class: 'pt-sym' }, glyphMini(m, key)), h('div', { class: 'pt-pays' }, pays)));
  }
  const f = m.feature;
  const how = [];
  if (m.mode === 'ways') how.push('243 ways: matching symbols on reels next to each other, starting from the left, pay. No lines to worry about!');
  else how.push(`${m.lines.length} lines. Wins pay left to right.`);
  if (m.symbols.W3) how.push('2X and 3X wilds stand in for any symbol and multiply your win. Two wilds on a line can multiply ×6!');
  else how.push('WILD stands in for any symbol except bonus symbols.');
  if (m.stackWild) how.push('Sometimes a whole reel turns WILD!');
  if (m.expandWild) how.push('A WILD on the middle reels grows to fill its whole reel.');
  if (m.walkWild) how.push('Walking wilds: every turtle WILD gives a FREE respin, swimming one reel to the left each time until it walks off the screen.');
  if (m.cascade) how.push(`Sweet Cascades: winning candies pop and new ones tumble in for free. Each tumble in a row pays more: ×2, ×3, ×5, then ×8!`);
  if (m.mystery) how.push('Mystery buds 🌱 all bloom into the same symbol, sometimes filling whole reels. It could even be a WILD!');
  if (f.type === 'freeSpins') how.push(`3 or more FREE SPINS symbols anywhere: ${f.awards[3]}, ${f.awards[4]} or ${f.awards[5]} free spins.` + (f.multiplier > 1 ? ` All free-spin wins pay ×${f.multiplier}.` : '') + (f.climb ? ` The multiplier starts at ×1 and climbs by 1 after every winning free spin, up to ×${f.climb}!` : '') + (m.mystery ? ' Extra mystery buds in free spins!' : '') + (f.sticky ? ' Growing crowns stay for every free spin!' : '') + (m.freeWildMults ? ' Wilds carry 2X, 3X or 5X and multiply together!' : ''));
  if (f.type === 'skee') how.push('3 or more SKEE-BALL tickets: play Skee-Ball with 3, 4 or 5 balls. The little holes at the top pay 25× and 100× your bet!');
  if (f.type === 'board') how.push(`3 or more planes: the World Trip board game! ${f.rolls} rolls of the dice around the world. Cities pay prizes, ✖️ spaces raise your multiplier (up to ×${f.maxMult}), 🎲 gives an extra roll and Monte Carlo pays ${f.spaces.find((x) => x.t === 'jackpot').x}×.`);
  if (f.type === 'wheel') how.push('3 BONUS symbols: spin the Lucky Wheel for up to 250× your bet!');
  if (f.type === 'pick') how.push('3 or more BONUS gifts: Prize Pick! Pick gifts for prizes until you find COLLECT.');
  if (f.type === 'holdSpin') how.push('6 or more gold coins start Hold & Spin. Coins stick, new coins reset spins to 3. Fill all 15 spots for the GRAND jackpot!');
  const box = h('div', { class: 'paytable' }, h('h2', {}, m.name), h('ul', { class: 'pt-how' }, how.map((t) => h('li', {}, t))), h('h3', {}, `Prizes at bet ${short(bet)}`), h('div', { class: 'pt-grid' }, rows));
  modal(box, { buttons: [{ label: 'Got it!', value: true }], className: 'modal-wide', dismissable: true });
}

function glyphMini(m, key) {
  const g = m.symbols[key].g;
  const el = h('div', { class: `sym mini sym-${g.t}` });
  if (g.t === 'emoji') el.append(h('span', { class: 'e' }, g.v));
  else if (g.t === 'seven') { el.classList.add('c-' + g.c); el.append(h('span', {}, '7')); }
  else if (g.t === 'bar') for (let i = 0; i < g.n; i++) el.append(h('span', { class: 'bar' }, 'BAR'));
  else if (g.t === 'letter') el.append(h('span', { style: `color:${g.c}` }, g.v));
  else if (g.t === 'wild') { if (g.e) el.append(h('span', { class: 'e' }, g.e)); el.append(h('span', { class: 'w' }, g.v)); }
  return el;
}
