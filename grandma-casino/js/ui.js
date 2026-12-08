// Shared UI: element helper, number formatting, header bar, pop-ups, toasts, router.
import { state, onChange, xpToNext } from './state.js';
import { item } from './catalog.js';
import { play } from './audio.js';
import { vipFor } from './glitz.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(kid));
  return el;
}

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export function short(n) {
  n = Math.round(n);
  const t = (x) => (x >= 100 ? Math.floor(x) : x >= 10 ? Math.floor(x * 10) / 10 : Math.floor(x * 100) / 100).toString();
  if (n >= 1e12) return t(n / 1e12) + 'T';
  if (n >= 1e9) return t(n / 1e9) + 'B';
  if (n >= 1e6) return t(n / 1e6) + 'M';
  if (n >= 1e5) return t(n / 1e3) + 'K';
  return fmt(n);
}

export const coinIcon = () => h('span', { class: 'coin-ico', 'aria-hidden': 'true' }, '$');

export function avatarEl(size = 56, avatarId = state.avatar, frameId = state.frame) {
  const av = item(avatarId) || item('av_rose');
  const fr = item(frameId) || item('fr_none');
  return h('div', { class: 'avatar', style: `width:${size}px;height:${size}px;${fr.css}` }, av.img ? h('img', { class: 'avatar-img', src: av.img, alt: av.name }) : h('div', { class: 'avatar-in', style: `font-size:${size * 0.55}px` }, av.e));
}

// ---------- header ----------
export function renderHeader() {
  const hdr = document.getElementById('hdr');
  hdr.innerHTML = '';
  const pct = Math.min(100, (state.xp / xpToNext(state.level)) * 100);
  hdr.append(
    h('button', { class: 'hdr-profile', 'aria-label': 'My profile', onclick: () => go('#/profile') }, avatarEl(52), h('span', { class: 'lvl-badge' }, state.level)),
    h('div', { class: 'hdr-xp', onclick: () => go('#/profile') },
      h('div', { class: 'xp-label' }, h('span', { class: 'xp-lvl' }, `Level ${state.level}`), h('span', { class: 'vip-chip', style: `--c:${vipFor(state.level).c}` }, `${vipFor(state.level).e} ${vipFor(state.level).name}`)),
      h('div', { class: 'xp-bar' }, h('div', { class: 'xp-fill', style: `width:${pct}%` }))),
    h('div', { id: 'hdr-coins', class: 'coin-pill' }, coinIcon(), h('span', { id: 'hdr-coin-num' }, short(state.coins))),
  );
}
let lastCoins = state.coins;
onChange(() => {
  const num = document.getElementById('hdr-coin-num');
  if (!num) return;
  if (state.coins !== lastCoins) {
    num.textContent = short(state.coins);
    lastCoins = state.coins;
  }
  const fill = document.querySelector('.xp-fill');
  if (fill) fill.style.width = Math.min(100, (state.xp / xpToNext(state.level)) * 100) + '%';
  const lbl = document.querySelector('.xp-lvl');
  if (lbl && lbl.textContent !== `Level ${state.level}`) renderHeader();
  const badge = document.querySelector('.lvl-badge');
  if (badge) badge.textContent = state.level;
});

// ---------- pop-ups ----------
/**
 * Show a pop-up. content: Node or string. buttons: [{label, value, class}]
 * Returns a promise with the chosen button's value.
 */
export function modal(content, { buttons = [{ label: 'OK', value: true }], className = '', dismissable = false } = {}) {
  return new Promise((resolve) => {
    const close = (v) => {
      back.classList.add('closing');
      setTimeout(() => back.remove(), 220);
      resolve(v);
    };
    const box = h('div', { class: 'modal ' + className, role: 'dialog' },
      typeof content === 'string' ? h('div', { class: 'modal-text' }, content) : content,
      buttons.length ? h('div', { class: 'modal-btns' }, buttons.map((b) => h('button', { class: 'btn ' + (b.class || 'btn-gold'), onclick: () => { play('tap'); close(b.value); } }, b.label))) : null,
    );
    const back = h('div', { class: 'modal-back', onclick: (e) => dismissable && e.target === back && close(null) }, box);
    box._close = close;
    document.body.append(back);
  });
}

export function toast(text, ms = 2600) {
  const t = h('div', { class: 'toast' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, ms);
}

// ---------- router ----------
const routes = [];
let cleanup = null;
export function route(pattern, render) {
  routes.push({ pattern, render });
}
export function go(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}
export function renderRoute() {
  const hash = location.hash || '#/lobby';
  const main = document.getElementById('main');
  for (const r of routes) {
    const m = hash.match(r.pattern);
    if (m) {
      if (typeof cleanup === 'function') cleanup();
      cleanup = null;
      main.innerHTML = '';
      main.scrollTop = 0;
      window.scrollTo(0, 0);
      document.body.dataset.screen = r.pattern.source.replace(/[^a-z]/g, '').slice(0, 12);
      cleanup = r.render(main, ...m.slice(1));
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', hash.startsWith(b.dataset.href)));
      return;
    }
  }
  go('#/lobby');
}
addEventListener('hashchange', renderRoute);

export function backBar(title, extra) {
  return h('div', { class: 'back-bar' },
    h('button', { class: 'btn-back', onclick: () => { play('tap'); go('#/lobby'); } }, '◀ Lobby'),
    h('div', { class: 'back-title' }, title),
    extra || h('div', { style: 'width:4.5rem' }));
}
