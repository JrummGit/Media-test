// Rewards: level-ups, big win celebrations, prize wheels, daily & free bonus, piggy bank refill.
import { state, save, addCoins, addXP, levelReward, maxBetIndex, BETS, REFILL_COINS, today } from './state.js';
import { h, fmt, short, modal, coinIcon } from './ui.js';
import { play } from './audio.js';
import { coinShower, confetti, flyCoins, countUp, sparkleEl } from './fx.js';
import { MACHINES } from './slots/machines.js';
import { CATALOG } from './catalog.js';

// One celebration at a time.
let chain = Promise.resolve();
export function queue(fn) {
  chain = chain.then(fn).catch((e) => console.error(e));
  return chain;
}

// ---------- XP & level ups ----------
export function awardXP(n) {
  const levels = addXP(n);
  for (const L of levels) queue(() => levelUp(L));
  return levels;
}

async function levelUp(L) {
  const reward = levelReward(L);
  addCoins(reward);
  play('levelUp');
  confetti(160);
  const unlocks = [];
  for (const m of MACHINES) if (m.level === L) unlocks.push(`🎰 New slot machine: ${m.name}!`);
  if (maxBetIndex(L) > maxBetIndex(L - 1)) unlocks.push(`⬆️ Bigger bets: up to ${short(BETS[maxBetIndex(L)])}`);
  const newItems = CATALOG.filter((i) => i.level === L).length;
  if (newItems) unlocks.push(`🛍️ ${newItems} new treasure${newItems > 1 ? 's' : ''} in the shop`);
  if (L === 2) unlocks.push('🃏 Solitaire pays more coins every level');
  const box = h('div', { class: 'levelup' },
    h('div', { class: 'rays' }),
    h('div', { class: 'lu-title' }, 'LEVEL UP!'),
    h('div', { class: 'lu-star' }, h('span', {}, L)),
    h('div', { class: 'lu-reward' }, coinIcon(), ' ', fmt(reward)),
    unlocks.length ? h('ul', { class: 'lu-list' }, unlocks.map((u) => h('li', {}, u))) : null,
  );
  await modal(box, { buttons: [{ label: 'Collect!', value: true }], className: 'modal-celebrate' });
  flyCoins(null, 16);
  play('coins');
}

// ---------- big wins ----------
export const winTier = (amount, bet) => (amount >= bet * 100 ? 4 : amount >= bet * 50 ? 3 : amount >= bet * 25 ? 2 : amount >= bet * 10 ? 1 : 0);
const TIERS = ['', 'BIG WIN!', 'HUGE WIN!', 'MEGA WIN!', 'EPIC WIN!'];

export function bigWin(amount, bet, title) {
  return new Promise((resolve) => {
    const tierEl = h('div', { class: 'bw-tier t1' }, TIERS[1]);
    const amt = h('div', { class: 'bw-amount' }, '0');
    const sub = title ? h('div', { class: 'bw-sub' }, title) : null;
    const hint = h('div', { class: 'bw-hint' }, 'Tap to collect');
    const ov = h('div', { class: 'bigwin' }, h('div', { class: 'rays' }), h('div', { class: 'bw-inner' }, sub, tierEl, amt, hint));
    document.body.append(ov);
    play('bigWin');
    const target = winTier(amount, bet);
    const dur = 1800 + target * 900;
    let tier = 1;
    let done = false;
    coinShower(1 + target, dur);
    const iv = setInterval(() => play('coin'), 160);
    countUp(amt, 0, amount, dur, fmt, () => {
      const cur = parseInt(amt.textContent.replace(/,/g, ''), 10) || 0;
      const t = Math.max(1, winTier(cur, bet));
      if (t > tier) {
        tier = t;
        tierEl.textContent = TIERS[t];
        tierEl.className = 'bw-tier t' + t;
        void tierEl.offsetWidth;
        tierEl.classList.add('pop');
        play('levelUp');
        confetti(80);
      }
    }).then(() => {
      clearInterval(iv);
      done = true;
      tierEl.textContent = TIERS[target] || TIERS[1];
      tierEl.className = 'bw-tier pop t' + Math.max(1, target);
      setTimeout(finish, 3500);
    });
    function finish() {
      if (!ov.isConnected) return;
      ov.classList.add('closing');
      setTimeout(() => ov.remove(), 300);
      resolve();
    }
    ov.addEventListener('click', () => {
      if (!done) amt._skip = true;
      else finish();
    });
  });
}

// ---------- prize wheel (used by the daily bonus and the Lucky 7s bonus) ----------
const WHEEL_COLORS = ['#e63946', '#ffb703', '#2a9d8f', '#8338ec', '#fb5607', '#3a86ff'];

export function prizeWheel({ title, segments, labels, targetIndex, subtitle, buttonLabel = 'SPIN!' }) {
  // Returns a promise that resolves after the wheel stops on targetIndex.
  return new Promise((resolve) => {
    const n = segments.length;
    const seg = 360 / n;
    const R = 150;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '-160 -160 320 320');
    svg.classList.add('wheel-svg');
    const rot = document.createElementNS(svgNS, 'g');
    for (let i = 0; i < n; i++) {
      const a0 = ((i * seg - 90 - seg / 2) * Math.PI) / 180;
      const a1 = (((i + 1) * seg - 90 - seg / 2) * Math.PI) / 180;
      const p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`);
      p.setAttribute('fill', segments[i].label ? '#111' : WHEEL_COLORS[i % WHEEL_COLORS.length]);
      p.setAttribute('stroke', '#fff7d6');
      p.setAttribute('stroke-width', '3');
      rot.append(p);
      const t = document.createElementNS(svgNS, 'text');
      t.setAttribute('transform', `rotate(${i * seg}) translate(0 ${-R * 0.62}) rotate(90)`);
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dominant-baseline', 'middle');
      t.setAttribute('class', 'wheel-label' + (segments[i].label ? ' jackpot' : ''));
      t.textContent = labels[i];
      rot.append(t);
    }
    for (let i = 0; i < n; i++) {
      const c = document.createElementNS(svgNS, 'circle');
      const a = ((i * seg - 90 - seg / 2) * Math.PI) / 180;
      c.setAttribute('cx', (R + 1) * Math.cos(a));
      c.setAttribute('cy', (R + 1) * Math.sin(a));
      c.setAttribute('r', 5);
      c.setAttribute('class', 'wheel-bulb');
      rot.append(c);
    }
    const hub = document.createElementNS(svgNS, 'circle');
    hub.setAttribute('r', 26);
    hub.setAttribute('class', 'wheel-hub');
    svg.append(rot, hub);

    const btn = h('button', { class: 'btn btn-gold btn-huge wheel-go' }, buttonLabel);
    const wrap = h('div', { class: 'wheel-wrap' }, h('div', { class: 'wheel-pointer' }, '▼'), svg);
    const box = h('div', { class: 'wheel-box' }, h('div', { class: 'wheel-title' }, title), subtitle ? h('div', { class: 'wheel-sub' }, subtitle) : null, wrap, btn);
    const back = h('div', { class: 'modal-back wheel-back' }, box);
    document.body.append(back);

    btn.addEventListener('click', () => {
      btn.disabled = true;
      btn.textContent = 'Good luck!';
      play('spin');
      const jitter = (Math.random() - 0.5) * seg * 0.6;
      const end = 360 * 6 - targetIndex * seg + jitter;
      rot.style.transition = 'transform 5.2s cubic-bezier(.12,.7,.08,1)';
      rot.style.transform = `rotate(${end}deg)`;
      // ticking that slows down
      let t = 0, gap = 40;
      const tick = () => {
        play('tick');
        t += gap;
        gap *= 1.07;
        if (t < 5000) setTimeout(tick, gap);
      };
      tick();
      setTimeout(() => {
        play('win');
        wrap.classList.add('won');
        sparkleEl(wrap, 30);
        setTimeout(() => {
          back.classList.add('closing');
          setTimeout(() => back.remove(), 250);
          resolve();
        }, 1300);
      }, 5400);
    }, { once: true });
  });
}

// ---------- daily bonus ----------
const DAILY = [
  { v: 100_000, w: 14 }, { v: 250_000, w: 10 }, { v: 150_000, w: 13 }, { v: 500_000, w: 7 },
  { v: 200_000, w: 12 }, { v: 1_000_000, w: 4 }, { v: 300_000, w: 9 }, { v: 750_000, w: 5 },
  { v: 125_000, w: 13 }, { v: 2_000_000, w: 2 }, { v: 400_000, w: 8 }, { v: 5_000_000, w: 1, label: 'JACKPOT' },
];

export const dailyReady = () => state.daily.lastDay !== today();
export function streakDay() {
  // What day of the streak would today be (1..7)?
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const cont = state.daily.lastDay === today(y);
  return cont ? (state.daily.streak % 7) + 1 : 1;
}
const levelMult = () => 1 + (state.level - 1) * 0.1;

export async function claimDaily() {
  if (!dailyReady()) return;
  const day = streakDay();
  const total = DAILY.reduce((a, s) => a + s.w, 0);
  let x = Math.random() * total, idx = 0;
  for (; idx < DAILY.length; idx++) if ((x -= DAILY[idx].w) < 0) break;
  idx = Math.min(idx, DAILY.length - 1);
  await prizeWheel({
    title: 'Daily Bonus Wheel',
    subtitle: `Day ${day} in a row ⭐ Prizes ×${day}`,
    segments: DAILY,
    labels: DAILY.map((s) => (s.label ? '★' + short(s.v) : short(s.v))),
    targetIndex: idx,
  });
  const base = DAILY[idx].v;
  const amount = Math.round(base * day * levelMult());
  state.daily.lastDay = today();
  state.daily.streak = day;
  save();
  const days = h('div', { class: 'streak-row' }, [1, 2, 3, 4, 5, 6, 7].map((d) => h('div', { class: 'streak-day' + (d <= day ? ' done' : '') }, d <= day ? '✓' : d, h('small', {}, `Day ${d}`))));
  const content = h('div', { class: 'reward-box' },
    h('div', { class: 'reward-title' }, '🎉 Daily Bonus!'),
    h('div', { class: 'reward-line' }, `Wheel: ${fmt(base)}`),
    h('div', { class: 'reward-line' }, `Day ${day} streak: ×${day}`),
    state.level > 1 ? h('div', { class: 'reward-line' }, `Level ${state.level} bonus: ×${levelMult().toFixed(1)}`) : null,
    h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(amount)),
    days,
    h('div', { class: 'reward-note' }, 'Come back tomorrow for an even bigger bonus!'),
  );
  coinShower(3, 1200);
  await modal(content, { buttons: [{ label: 'Collect!', value: true }], className: 'modal-celebrate' });
  addCoins(amount);
  flyCoins(null, 18);
  play('coins');
}

// ---------- free coins every 2 hours ----------
export const HOURLY_MS = 2 * 60 * 60 * 1000;
export const hourlyLeft = () => Math.max(0, state.hourly.last + HOURLY_MS - Date.now());
export const hourlyAmount = () => Math.round(150_000 * levelMult() / 1000) * 1000;
export function claimHourly(fromEl) {
  if (hourlyLeft() > 0) return false;
  const amt = hourlyAmount();
  state.hourly.last = Date.now();
  addCoins(amt);
  play('coins');
  flyCoins(fromEl, 14);
  if (fromEl) sparkleEl(fromEl, 20);
  return amt;
}

// ---------- piggy bank refill ----------
export async function refillIfNeeded(minNeeded) {
  if (state.coins >= minNeeded) return false;
  state.stats.refills++;
  const content = h('div', { class: 'reward-box' },
    h('div', { class: 'piggy' }, '🐷'),
    h('div', { class: 'reward-title' }, 'Piggy Bank Refill!'),
    h('div', { class: 'reward-line' }, 'Running low? No problem.'),
    h('div', { class: 'reward-line' }, 'Here are free coins, on the house:'),
    h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(REFILL_COINS)),
  );
  await modal(content, { buttons: [{ label: 'Thank you!', value: true }], className: 'modal-celebrate' });
  addCoins(REFILL_COINS);
  flyCoins(null, 16);
  play('coins');
  return true;
}
