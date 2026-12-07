// The slot machine screen: reels, spin button, wins, and the bonus features.
import { state, save, spend, addCoins, BETS, maxBetIndex } from '../state.js';
import { h, fmt, short, modal, toast, backBar, coinIcon } from '../ui.js';
import { play } from '../audio.js';
import { coinShower, confetti, sparkleEl, countUp, flyCoins, emojiBurst } from '../fx.js';
import { awardXP, bigWin, winTier, prizeWheel, refillIfNeeded, queue } from '../rewards.js';
import { machineById } from './machines.js';
import { spin as doSpin, fillerSymbol, wheelSpin, pickSequence, holdSpinStep, coinPayout, coinValue, isWild } from './engine.js';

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
  const banner = h('div', { class: 'feature-banner' }, m.blurb);
  const blurbTimer = setTimeout(() => !screen.classList.contains('free-mode') && !screen.classList.contains('hold-mode') && banner.classList.add('quiet'), 6000);
  const reelsEl = h('div', { class: `reels reels-${m.reels}` });
  const linesSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  linesSvg.classList.add('win-lines');
  linesSvg.setAttribute('viewBox', `0 0 ${m.reels} ${m.rows}`);
  linesSvg.setAttribute('preserveAspectRatio', 'none');
  const reelWindow = h('div', { class: 'reel-window' }, reelsEl, linesSvg);
  const cabinet = h('div', { class: 'cabinet' },
    h('div', { class: 'marquee' }, h('div', { class: 'bulbs' }), h('div', { class: 'marquee-title' }, m.name), h('div', { class: 'bulbs' })),
    reelWindow);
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
  screen.append(...[backBar('', infoBtn), jackpotBar, banner, cabinet, winMeter, lineInfo, controls].filter(Boolean));
  main.append(screen);

  // ---------- reels ----------
  const reelEls = [];
  let cell = 70;
  function sizeReels() {
    const avail = Math.min(screen.clientWidth - 28, 560);
    cell = Math.floor(Math.min(avail / m.reels, m.reels === 3 ? 120 : 104));
    const apply = () => {
      reelsEl.style.setProperty('--cell', cell + 'px');
      reelWindow.style.setProperty('--cell', cell + 'px');
    };
    apply();
    // Shrink the reels until the spin button fits on screen (phones are short!).
    const over = controls.getBoundingClientRect().bottom + 8 - innerHeight;
    if (over > 0) {
      cell = Math.max(50, Math.floor(cell - over / m.rows));
      apply();
    }
    if (reelEls.length && !busy) buildReels(current);
  }
  sizeReels();
  const onResize = () => sizeReels();
  addEventListener('resize', onResize);

  let coinsShown = {}; // "r,row" -> coin value on screen
  let wildMultsShown = {};
  function symEl(key, coin, mult) {
    const sym = m.symbols[key];
    const g = sym.g;
    const el = h('div', { class: `sym sym-${g.t}` });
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
    let res = doSpin(m, bet());
    // Test hook (used by automated checks only): keep spinning until a predicate matches.
    if (typeof window.__lpForce === 'function') for (let i = 0; i < 200000 && !window.__lpForce(res); i++) res = doSpin(m, bet());
    await animateReels(res);
    if (!alive) return;
    await settle(res, bet(), false);
    awardXP(bet() / 1000);

    // Features
    if (res.triggers.freeSpins) await runFreeSpins(res.triggers.freeSpins, res);
    else if (res.triggers.wheel) await runWheel(res);
    else if (res.triggers.pick) await runPick(res);
    else if (res.triggers.holdSpin) await runHoldSpin(res);

    save();
    setBusy(false);
    if (auto && alive) setTimeout(() => auto && alive && !busy && onSpin(), res.total ? 900 : 350);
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
        if (res.total >= b * 3) coinShower(1, 500);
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
    confetti(140);
    stopAuto();
    state.stats.features++;
    await modal(h('div', { class: 'feature-intro' }, h('div', { class: 'rays' }), h('div', { class: 'fi-title' }, title), h('div', { class: 'fi-line' }, line)), {
      buttons: [{ label: button, value: true }],
      className: 'modal-celebrate',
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

  // ----- Free spins -----
  async function runFreeSpins(count, trigger) {
    const b = bet();
    await wait(600);
    await featureIntro(m.feature.title, `You won ${count} FREE SPINS!` + (m.feature.multiplier > 1 ? ` Every win pays ×${m.feature.multiplier}!` : m.feature.sticky ? ' Crown wilds stay put!' : m.freeWildMults ? ' Wilds carry 2X, 3X or 5X!' : ''));
    screen.classList.add('free-mode');
    banner.classList.remove('quiet');
    let left = count;
    let done = 0;
    const ref = { total: 0 };
    const sticky = [];
    const updateBanner = () => {
      banner.innerHTML = '';
      banner.append(h('span', { class: 'fs-count' }, `FREE SPIN ${done} of ${done + left}`), h('span', { class: 'fs-total' }, ` · Won: ${short(ref.total)}`));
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
      const res = doSpin(m, b, Math.random, { free: true, multiplier: m.feature.multiplier, stickyReels: m.feature.sticky ? sticky : undefined });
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
  if (m.expandWild) how.push('A crown WILD grows to fill its whole reel.');
  if (f.type === 'freeSpins') how.push(`3 or more FREE SPINS symbols anywhere: ${f.awards[3]}, ${f.awards[4]} or ${f.awards[5]} free spins.` + (f.multiplier > 1 ? ` All free-spin wins pay ×${f.multiplier}.` : '') + (f.sticky ? ' Growing crowns stay for every free spin!' : '') + (m.freeWildMults ? ' Wilds carry 2X, 3X or 5X and multiply together!' : ''));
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
  else if (g.t === 'wild') el.append(h('span', { class: 'w' }, g.v));
  return el;
}
