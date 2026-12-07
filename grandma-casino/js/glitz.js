// Casino sparkle: chasing marquee bulbs, shiny gold lettering, screen flash & shake, treasure chests.
import { h, fmt, coinIcon } from './ui.js';
import { play } from './audio.js';
import { coinShower, confetti, countUp, sparkleEl } from './fx.js';

/** Put a ring of chasing light bulbs around an element (which must be position:relative). */
export function bulbs(el, { x = 10, y = 6, inset = 0 } = {}) {
  const frame = h('div', { class: 'bulb-frame', style: inset ? `inset:${inset}px` : '' });
  let i = 0;
  const add = (l, t) => frame.append(h('span', { class: `bulb p${i++ % 3}`, style: `left:${l}%;top:${t}%` }));
  for (let k = 0; k < x; k++) add((k / (x - 1)) * 100, 0);
  for (let k = 1; k < y; k++) add(100, (k / y) * 100);
  for (let k = x - 1; k >= 0; k--) add((k / (x - 1)) * 100, 100);
  for (let k = y - 1; k >= 1; k--) add(0, (k / y) * 100);
  el.append(frame);
  return el;
}

/** Big shiny gold words. */
export const gold = (text, cls = '') => h('span', { class: 'gold ' + cls, 'data-t': text }, text);

export function flash(color = '#fff') {
  const f = h('div', { class: 'screen-flash', style: `background:${color}` });
  document.body.append(f);
  setTimeout(() => f.remove(), 600);
}

export function shake(el = document.getElementById('main'), strong = false) {
  if (!el) return;
  el.classList.remove('shake-it', 'shake-big');
  void el.offsetWidth;
  el.classList.add(strong ? 'shake-big' : 'shake-it');
  setTimeout(() => el.classList.remove('shake-it', 'shake-big'), 700);
}

export const rays = (cls = '') => h('div', { class: 'rays ' + cls });

// ---------- treasure chest ----------
export function chestSVG(size = 120) {
  const wrap = h('div', { class: 'chest', style: `width:${size}px;height:${size * 0.85}px` });
  wrap.innerHTML = `<svg viewBox="0 0 200 170" width="100%" height="100%" aria-hidden="true">
  <defs>
    <linearGradient id="cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8692c"/><stop offset="1" stop-color="#6b3510"/></linearGradient>
    <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#b8780a"/></linearGradient>
    <radialGradient id="cl"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd34d" stop-opacity=".9"/><stop offset="1" stop-color="#ffd34d" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse class="chest-glow" cx="100" cy="80" rx="95" ry="60" fill="url(#cl)"/>
  <g class="chest-coins">
    <circle cx="70" cy="80" r="14" fill="url(#cg)" stroke="#8a5a00" stroke-width="3"/>
    <circle cx="100" cy="74" r="16" fill="url(#cg)" stroke="#8a5a00" stroke-width="3"/>
    <circle cx="130" cy="80" r="14" fill="url(#cg)" stroke="#8a5a00" stroke-width="3"/>
  </g>
  <g class="chest-base">
    <rect x="18" y="80" width="164" height="80" rx="10" fill="url(#cw)" stroke="#3d1c05" stroke-width="4"/>
    <rect x="18" y="80" width="164" height="14" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <rect x="42" y="80" width="16" height="80" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <rect x="142" y="80" width="16" height="80" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <rect x="86" y="92" width="28" height="34" rx="5" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <circle cx="100" cy="106" r="5" fill="#3d1c05"/><rect x="98" y="108" width="4" height="10" fill="#3d1c05"/>
  </g>
  <g class="chest-lid">
    <path d="M18 82 Q18 30 100 28 Q182 30 182 82 Z" fill="url(#cw)" stroke="#3d1c05" stroke-width="4"/>
    <path d="M42 82 Q44 40 50 34 L58 33 Q54 44 58 82 Z" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <path d="M158 82 Q156 40 150 34 L142 33 Q146 44 142 82 Z" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <rect x="18" y="72" width="164" height="12" fill="url(#cg)" stroke="#3d1c05" stroke-width="3"/>
    <path d="M60 46 Q100 34 140 46" stroke="#fff8" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
  return wrap;
}

/** Full-screen chest: tap to open, coins burst out. Resolves when collected (the caller adds the coins). */
export function openChest({ title = 'Treasure Chest!', amount, lines = [] }) {
  return new Promise((resolve) => {
    const chest = chestSVG(Math.min(240, innerWidth * 0.6));
    const amt = h('div', { class: 'chest-amt' }, '');
    const btn = h('button', { class: 'btn btn-gold btn-huge' }, 'Tap to open!');
    const box = h('div', { class: 'chest-box' }, rays('rays-gold'), h('div', { class: 'chest-title' }, gold(title)), ...lines.map((l) => h('div', { class: 'chest-line' }, l)), chest, amt, btn);
    const back = h('div', { class: 'modal-back chest-back' }, box);
    document.body.append(back);
    play('pop');
    let opened = false;
    const open = async () => {
      if (opened) return;
      opened = true;
      btn.disabled = true;
      btn.textContent = '...';
      chest.classList.add('rattle');
      play('tease');
      await new Promise((r) => setTimeout(r, 1000));
      chest.classList.remove('rattle');
      chest.classList.add('open');
      flash('#fff3b0');
      play('bigWin');
      coinShower(3, 1400);
      confetti(120);
      sparkleEl(chest, 30);
      amt.append(coinIcon(), ' ', h('span', {}, '0'));
      await countUp(amt.lastChild, 0, amount, 1400, fmt, () => play('coin'));
      btn.disabled = false;
      btn.textContent = 'Collect!';
      btn.onclick = () => {
        play('coins');
        back.classList.add('closing');
        setTimeout(() => back.remove(), 250);
        resolve();
      };
    };
    btn.addEventListener('click', open);
    chest.addEventListener('click', open);
  });
}

export const VIP = [
  { min: 1, name: 'Bronze', e: '🥉', c: '#d08a4a' },
  { min: 5, name: 'Silver', e: '🥈', c: '#d9e2ec' },
  { min: 10, name: 'Gold', e: '🥇', c: '#ffd34d' },
  { min: 15, name: 'Platinum', e: '💠', c: '#9ff0ff' },
  { min: 20, name: 'Diamond', e: '💎', c: '#b9f2ff' },
  { min: 30, name: 'Royal', e: '👑', c: '#ff9cf0' },
];
export const vipFor = (level) => [...VIP].reverse().find((v) => level >= v.min);
