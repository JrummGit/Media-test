// Small shared bits of markup.
import { DIALS, SIGS } from './style.js';
import { cardOf, KINDS } from './cards.js';
import { icon, sprite } from './sprites.js';
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const app = document.getElementById('app');
export const $ = (q, r = app) => r.querySelector(q);
export const cardHTML = (e, { i, cls = '', extra = '' } = {}) => { const c = cardOf(e); return `<button class="card k-${c.kind} r${c.rare} ${cls}" data-card="${i ?? e}" aria-label="${esc(`${c.name}, ${KINDS[c.kind]}, costs ${c.cost}. ${c.text}`)}"><span class="top"><span class="cost">${c.cost}</span>${icon(c.icon, '#fffaf0', '#1a1030')}</span><h4>${esc(c.name)}</h4><span>${esc(c.text)}</span>${extra}</button>`; };
// The five playstyle dials, as buttons.
export const dials = (d) => DIALS.map((D, i) => `<div class="dial"><p><b>${D.name}</b><span>${d[i] ? D.text[d[i] > 0 ? 1 : 0] : 'A bit of both.'}</span></p><div class="notch" role="group" aria-label="${D.name}"><span>${D.lo}</span>${[-2, -1, 0, 1, 2].map((v) => `<button data-act="dial:${i},${v}" class="${d[i] === v ? 'on' : ''}" aria-pressed="${d[i] === v}" aria-label="${v ? `${D[v > 0 ? 'hi' : 'lo']}${Math.abs(v) > 1 ? ', all the way' : ''}` : 'Even'}"></button>`).join('')}<span>${D.hi}</span></div></div>`).join('');
export const sigRow = (k) => `<div class="win row">${icon(SIGS[k].icon, '#ffd25a', '#0b2338', 3)}<div><b>${SIGS[k].name}</b><br>${SIGS[k].text}</div></div>`;
export const btn = (act, label, cls = '', small = '', dis = false) => `<button class="btn ${cls}" data-act="${act}" ${dis ? 'disabled' : ''}><span>${label}${small ? `<small>${small}</small>` : ''}</span></button>`;
// Puts live sprites into <canvas data-sp="slot,scale"> placeholders.
export function paint(root, teams) {
  root.querySelectorAll('canvas[data-sp]').forEach((c) => { const [t, slot, S, ps = 'stand', a = 1.2, f = 0] = c.dataset.sp.split(','), sp = sprite(teams[t], +slot, ps, +a, +f, +S).c; c.width = sp.width; c.height = sp.height; c.getContext('2d').drawImage(sp, 0, 0); c.style.width = `${sp.width * (+c.dataset.z || 1)}px`; });
}
let onAct = null;
export function screen(html, handler) { app.innerHTML = html; onAct = handler; }
app.addEventListener('click', (e) => { const b = e.target.closest('[data-act],[data-card]'); if (!b || b.disabled) return; const [act, ...arg] = (b.dataset.act ?? `card:${b.dataset.card}`).split(':'); onAct?.(act, arg.join(':'), b, e); });
