// App start: header, bottom navigation, routes, family messages, break reminder.
import { state, save } from './state.js';
import { h, route, renderRoute, renderHeader, go, modal } from './ui.js';
import { play } from './audio.js';
import './music.js';
import { renderLobby, renderMail } from './lobby.js';
import { renderSlots } from './slots/view.js';
import { renderSolitaire } from './solitaire.js';
import { renderShop, renderHome, renderProfile } from './shop.js';
import { renderFamily, loadFamily, unreadMessages, applyTextSize } from './family.js';
import { renderMissions } from './missions.js';
import { renderWords } from './words.js';
import { renderBlackjack } from './blackjack.js';
import { renderArtRoom, renderPainting } from './art.js';
import { renderVoiceLibrary } from './voice-library.js';
import { renderTour } from './tour.js';
import { renderBeauty, renderVanity } from './beauty.js';
import { startBaci, meetBaci } from './baci.js';
import { grant, owns } from './state.js';

applyTextSize();
document.body.prepend(Object.assign(document.createElement('div'), { id: 'bg' }));
renderHeader();

const nav = document.getElementById('nav');
[['#/lobby', '🎰', 'Casino'], ['#/solitaire', '🃏', 'Solitaire'], ['#/words', '🔤', 'Words'], ['#/home', '🏡', 'Home'], ['#/shop', '🛍️', 'Shop']].forEach(([href, e, t]) =>
  nav.append(h('button', { class: 'nav-btn', 'data-href': href, onclick: () => { play('tap'); go(href); } }, h('span', { class: 'nav-e' }, e), h('span', { class: 'nav-t' }, t))));

route(/^#\/lobby$/, renderLobby);
route(/^#\/slots\/(\w+)$/, renderSlots);
route(/^#\/solitaire$/, renderSolitaire);
route(/^#\/shop$/, (m) => renderShop(m, 'home'));
route(/^#\/shop\/(\w+)$/, renderShop);
route(/^#\/home$/, renderHome);
route(/^#\/profile$/, renderProfile);
route(/^#\/mail$/, renderMail);
route(/^#\/family$/, renderFamily);
route(/^#\/missions$/, renderMissions);
route(/^#\/words$/, renderWords);
route(/^#\/blackjack$/, renderBlackjack);
route(/^#\/voices$/, renderVoiceLibrary);
route(/^#\/tour$/, renderTour);
route(/^#\/art$/, renderArtRoom);
route(/^#\/art\/([a-z0-9-]+)$/, renderPainting);
route(/^#\/beauty$/, (m) => renderBeauty(m));
route(/^#\/beauty\/(\w+)$/, renderBeauty);
route(/^#\/vanity$/, renderVanity);
document.addEventListener('equip', renderHeader);

renderRoute();

// The family dogs are everyone's friends: their pictures are free to use.
for (const id of ['av_baci', 'av_kiba', 'av_max', 'av_puck']) if (!owns(id)) grant(id);
save();
if (!state.dogsMet || state.dogsMet.length < 4) setTimeout(meetBaci, 1200);
else startBaci();

// Ask the browser to keep her saved progress for good (not clear it to save space).
try {
  navigator.storage?.persist?.();
} catch (e) {
  /* ignore */
}
// Coming back to the app on a new day: refresh the lobby so today's note shows up.
let lastDay = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || new Date().toDateString() === lastDay) return;
  lastDay = new Date().toDateString();
  if ((location.hash || '#/lobby') === '#/lobby') renderRoute();
});

loadFamily().then(() => {
  if (!state.name && unreadMessages().length === 0) return;
});
addEventListener('family-loaded', () => {
  if ((location.hash || '#/lobby') === '#/lobby' && unreadMessages().length) {
    document.querySelector('.mail-banner')?.classList.add('attention');
    play('mail');
  }
});

// Gentle break reminder (set in the Family Corner). Off unless family turns it on.
let sessionStart = Date.now();
let lastActive = Date.now();
addEventListener('pointerdown', () => {
  if (Date.now() - lastActive > 15 * 60 * 1000) sessionStart = Date.now();
  lastActive = Date.now();
}, { passive: true });
setInterval(async () => {
  const mins = state.settings.breakMinutes;
  if (!mins || document.visibilityState !== 'visible') return;
  if (Date.now() - sessionStart >= mins * 60 * 1000) {
    sessionStart = Date.now();
    await modal(h('div', { class: 'reward-box' }, h('div', { class: 'piggy' }, '☕'), h('div', { class: 'reward-title' }, 'Time for a little break?'), h('div', { class: 'reward-line' }, 'Stretch your legs, have a glass of water. Your coins will be right here!')), {
      buttons: [{ label: 'Okay!', value: true }],
    });
  }
}, 30_000);

// Offline support & home-screen app
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
save();
