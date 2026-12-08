// The Grand Tour: a trip around the world, one stop at a time. Every game earns travel miles; each stop
// sends a postcard, a prize and a souvenir. Every 5th stop unlocks a surprise message from the family.
import { state, save, addCoins, onTrack, today } from './state.js';
import { h, fmt, short, modal, go, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, coinShower, flyCoins } from './fx.js';
import { queue } from './rewards.js';
import { gold, rays } from './glitz.js';
import { family, openMessage, refreshMessages } from './family.js';

export const STOPS = [
  { name: 'Atlantic City', e: '🎡', sv: ['🍬', 'Saltwater Taffy'], sky: ['#7fd3ff', '#ffe3a3'], text: 'Greetings from the boardwalk! The ocean breeze is lovely and the taffy is sweet.' },
  { name: 'New Orleans', e: '🎷', sv: ['🎭', 'Mardi Gras Mask'], sky: ['#6a3fb5', '#ffb347'], text: 'Jazz on every corner and warm beignets for breakfast. Laissez les bons temps rouler!' },
  { name: 'Nashville', e: '🎸', sv: ['🤠', 'Cowboy Hat'], sky: ['#ff9a5a', '#ffe08a'], text: 'Music City! Somebody on stage tonight is singing your song.' },
  { name: 'The Grand Canyon', e: '🏜️', sv: ['🪨', 'Painted Rock'], sky: ['#ff7b54', '#ffd28a'], text: 'The view goes on forever, just like our love for you!' },
  { name: 'Hollywood', e: '🎬', sv: ['⭐', 'Walk of Fame Star'], sky: ['#ff6fa8', '#ffd86b'], text: 'Lights, camera, action! They\'ve put YOUR name in a star on the sidewalk.' },
  { name: 'Hawaii', e: '🏝️', sv: ['🌺', 'Flower Lei'], sky: ['#3fd0e0', '#fff0a8'], text: 'Aloha! Warm sand, swaying palms and a sunset that takes your breath away.' },
  { name: 'Alaska', e: '🐋', sv: ['🧣', 'Cozy Scarf'], sky: ['#8ad4ff', '#e8f6ff'], text: 'Whales are waving hello and the glaciers sparkle like diamonds. Bundle up!' },
  { name: 'New York City', e: '🗽', sv: ['🍎', 'Big Apple'], sky: ['#5a8be0', '#ffc8a8'], text: 'The city that never sleeps! Broadway lights and the best cheesecake in town.' },
  { name: 'Niagara Falls', e: '🌈', sv: ['☂️', 'Rain Poncho'], sky: ['#6ec8ff', '#c8f5d8'], text: 'The falls are roaring and there\'s a rainbow in the mist just for you.' },
  { name: 'London', e: '💂', sv: ['☕', 'Royal Teacup'], sky: ['#8a9ac8', '#e8d8ff'], text: 'Cheerio! Tea and scones at four o\'clock, and the guards say good afternoon.' },
  { name: 'Paris', e: '🥐', sv: ['🎨', 'Painter\'s Palette'], sky: ['#ff9ec8', '#ffe8b8'], text: 'Bonjour! The Eiffel Tower twinkles at night and the croissants are heavenly.' },
  { name: 'Venice', e: '🛶', sv: ['🏺', 'Glass Vase'], sky: ['#ffb07a', '#a8e0ff'], text: 'A gondola ride down the canals, with a gondolier singing just for you.' },
  { name: 'Rome', e: '🏛️', sv: ['🪙', 'Fountain Coin'], sky: ['#ffc46b', '#ffe8d0'], text: 'Toss a coin in the fountain and you\'ll come back to Rome someday!' },
  { name: 'The Greek Islands', e: '⛵', sv: ['🫒', 'Olive Branch'], sky: ['#2f9ee8', '#e8f8ff'], text: 'White houses, blue domes and the bluest sea you\'ve ever seen.' },
  { name: 'Monte Carlo', e: '🎰', sv: ['💎', 'Diamond Necklace'], sky: ['#c47bff', '#ffd6f0'], text: 'The fanciest casino in the world, and the high roller everyone\'s talking about is YOU.' },
  { name: 'Egypt', e: '🐫', sv: ['📜', 'Papyrus Scroll'], sky: ['#ffb347', '#fff0c0'], text: 'A camel ride to the pyramids! They\'ve stood for 4,500 years, and they\'re still not as grand as you.' },
  { name: 'The Swiss Alps', e: '🏔️', sv: ['🍫', 'Swiss Chocolate'], sky: ['#7fb8ff', '#ffffff'], text: 'Snowy peaks, cowbells in the meadows and hot cocoa by the fire.' },
  { name: 'Tokyo', e: '🌸', sv: ['🪭', 'Folding Fan'], sky: ['#ff9ec8', '#fff0f5'], text: 'The cherry blossoms are in bloom, pink as far as you can see.' },
  { name: 'Sydney', e: '🦘', sv: ['🪃', 'Boomerang'], sky: ['#3fb8ff', '#ffe8a8'], text: 'G\'day! The kangaroos hopped over to welcome you to Australia.' },
  { name: 'Las Vegas', e: '🎆', sv: ['👑', 'Champion\'s Crown'], sky: ['#3a0f5c', '#ff5cf0'], text: 'You\'ve been all the way around the world! Welcome back to Las Vegas, World Traveler!' },
];

// Surprise messages at the big milestones. family.json "tourMessages" can replace them,
// e.g. "tourMessages": { "5": { "from": "Joey", "text": "...", "audio": "voice/joey-tour.m4a" } }
const MILESTONE_NOTES = {
  5: { from: 'Jordan', text: 'Grandma, you made it to Hollywood! 🎬 I always knew you were a star. I\'m so proud of you for coming this far on your trip. Love you! ❤️' },
  10: { from: 'Shell', text: 'Mom! London already? 💂 Halfway around the world! Have a cup of tea for me and keep going. We\'re all cheering for you! ☕❤️' },
  15: { from: 'Lex', text: 'Monte Carlo, Grandma! 🎰 The fanciest casino in the world and you belong right there. Only five more stops to go! 💎' },
  20: { from: 'The whole family', text: 'YOU DID IT! 🎆 All the way around the world! Shell, Jeff, Jordan, Lex, Rachel, Lori and Joey are all so proud of you. You\'re our World Traveler and our whole world. We love you! 👑❤️' },
};

export const legFor = (n) => 400 + (n - 1) * 300; // miles from stop n-1 to stop n
export const prizeFor = (n, lap = 1) => Math.round(((1_000_000 + n * 400_000) * (n % 5 === 0 ? 3 : 1) * lap) / 50_000) * 50_000;
const MILES = { feature: 15, bigWin: 10, solWin: 40, wordWin: 40, artDone: 60, levelUp: 25 };

export function tour() {
  state.tour ??= { stop: 0, miles: 0, lap: 1, total: 0, mail: [] };
  state.tour.mail ??= [];
  return state.tour;
}

function addMiles(n) {
  const T = tour();
  if (T.stop >= STOPS.length) return; // finished: waiting for her to start another lap
  T.miles += n;
  T.total += n;
  while (T.stop < STOPS.length && T.miles >= legFor(T.stop + 1)) {
    T.miles -= legFor(T.stop + 1);
    T.stop++;
    const n2 = T.stop;
    const lap = T.lap;
    queue(() => arrive(n2, lap));
  }
  save();
}

onTrack((type, data) => {
  let n = MILES[type] || 0;
  if (type === 'spin') n = data.win > 0 ? 2 : 1;
  if (type === 'bjHand') n = data.net > 0 ? 4 : 2;
  if (n) addMiles(n);
});

function postcard(n, big = true) {
  const s = STOPS[n - 1];
  return h('div', { class: 'postcard' + (big ? ' big' : ''), style: `--s1:${s.sky[0]};--s2:${s.sky[1]}` },
    h('div', { class: 'pc-greet' }, 'Greetings from'),
    h('div', { class: 'pc-name' }, s.name),
    h('div', { class: 'pc-land' }, s.e),
    h('div', { class: 'pc-stamp' }, s.sv[0]),
    big ? h('div', { class: 'pc-text' }, s.text) : null);
}

function milestoneNote(n, lap) {
  const custom = family.tourMessages?.[n];
  const base = custom && custom.text ? custom : MILESTONE_NOTES[n];
  if (!base) return null;
  return { id: `tour-${lap}-${n}`, from: base.from || 'Your family', date: today(), text: base.text, audio: base.audio, tour: true };
}

async function arrive(n, lap) {
  const s = STOPS[n - 1];
  const prize = prizeFor(n, lap);
  play('feature');
  confetti(140);
  await modal(h('div', { class: 'tour-arrive' },
    rays('rays-gold slow'),
    h('div', { class: 'reward-title' }, '✈️ You\'ve arrived!'),
    h('div', { class: 'ta-sub' }, `Stop ${n} of ${STOPS.length} on your Grand Tour`),
    postcard(n),
    h('div', { class: 'ta-souvenir' }, `Souvenir: ${s.sv[0]} ${s.sv[1]}`),
    h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(prize))), {
    buttons: [{ label: 'Collect! 🧳', value: true }],
    className: 'modal-celebrate',
  });
  addCoins(prize);
  flyCoins(null, 16);
  play('coins');
  coinShower(2, 1200);
  const note = n % 5 === 0 ? milestoneNote(n, lap) : null;
  if (note) {
    const T = tour();
    if (!T.mail.some((m) => m.id === note.id)) T.mail.push(note);
    save();
    refreshMessages();
    await modal(h('div', { class: 'reward-box' }, h('div', { class: 'reward-title' }, '💌 A surprise from home!'), h('p', {}, `${note.from} sent you something special for reaching ${s.name}!`)), { buttons: [{ label: 'Open it! 💌', value: true }] });
    await openMessage(note);
  }
  if (n === STOPS.length) {
    play('bigWin');
    confetti(260);
    await modal(h('div', { class: 'reward-box' },
      h('div', { class: 'reward-title' }, '👑 World Traveler! 👑'),
      h('p', {}, 'You finished the whole Grand Tour! Visit the Grand Tour page any time to see your postcards and souvenirs, and start another trip around the world for bigger prizes.')),
      { buttons: [{ label: 'Hooray! 🎉', value: true }], className: 'modal-celebrate' });
  }
}

/** The lobby banner: where she's headed and how close she is. */
export function tourBanner(clickable = true) {
  const T = tour();
  const done = T.stop >= STOPS.length;
  const next = STOPS[Math.min(T.stop, STOPS.length - 1)];
  const need = legFor(T.stop + 1);
  const pct = done ? 100 : Math.min(100, (100 * T.miles) / need);
  return h(clickable ? 'button' : 'div', { class: 'tour-banner', onclick: clickable ? () => { play('tap'); go('#/tour'); } : undefined },
    h('div', { class: 'tb-e' }, done ? '👑' : next.e),
    h('div', { class: 'tb-main' },
      h('div', { class: 'tb-title' }, '✈️ The Grand Tour', T.lap > 1 ? ` · Trip ${T.lap}` : ''),
      h('div', { class: 'tb-next' }, done ? 'You went around the world! Tap to go again' : `Next stop: ${next.name}`),
      h('div', { class: 'tour-bar' }, h('i', { style: `width:${pct}%` }), h('b', { style: `left:${pct}%` }, '✈️')),
      done ? null : h('div', { class: 'tb-miles' }, `${fmt(T.miles)} of ${fmt(need)} miles · Stop ${T.stop + 1} of ${STOPS.length}`)));
}

// ---------- the Grand Tour page ----------
export function renderTour(main) {
  const T = tour();
  const done = T.stop >= STOPS.length;
  const wrap = h('div', { class: 'tour-page' },
    h('div', { class: 'back-bar' }, h('button', { class: 'btn-back', onclick: () => { play('tap'); go('#/lobby'); } }, '◀ Lobby'), h('div', { class: 'back-title' })));
  main.append(wrap);
  wrap.append(tourBanner(false));

  if (done) {
    wrap.append(h('div', { class: 'tour-done' },
      h('div', { class: 'reward-title' }, '👑 World Traveler!'),
      h('p', {}, `You've been all the way around the world${T.lap > 1 ? ` ${T.lap} times` : ''}! Ready for another trip? Every prize is ${T.lap + 1}× bigger next time.`),
      h('button', { class: 'btn btn-gold', onclick: async () => {
        T.lap++;
        T.stop = 0;
        T.miles = 0;
        save();
        play('levelUp');
        confetti(120);
        go('#/tour');
      } }, `🧳 Start trip ${T.lap + 1}!`)));
  }

  wrap.append(h('div', { class: 'tour-how' },
    h('div', { class: 'th-title' }, 'Earn miles by playing anything:'),
    h('div', { class: 'th-grid' },
      ...[['🎰', 'Each spin', '1–2'], ['♠️', 'Blackjack hand', '2–4'], ['🎁', 'Bonus game', '15'], ['🃏', 'Solitaire win', '40'], ['🔤', 'Word Search', '40'], ['🎨', 'Painting', '60'], ['⭐', 'Level up', '25']]
        .map(([e, t, m]) => h('div', { class: 'th-item' }, h('span', {}, e), h('b', {}, t), h('i', {}, `${m} mi`))))));

  // the route, as a winding trail of stops
  const route = h('div', { class: 'tour-route' });
  STOPS.forEach((s, i) => {
    const n = i + 1;
    const visited = n <= T.stop;
    const current = n === T.stop + 1;
    const node = h('button', {
      class: 'tr-stop' + (visited ? ' visited' : current ? ' current' : ' future') + (i % 2 ? ' right' : ' left'),
      onclick: () => {
        play('tap');
        if (visited) showPostcard(n);
        else modal(h('div', { class: 'reward-box' },
          h('div', { class: 'reward-title' }, `${s.e} ${s.name}`),
          h('p', {}, current ? `Your next stop! ${fmt(legFor(n) - T.miles)} more miles to go.` : `Stop ${n} of your trip. Keep playing to get there!`),
          h('p', {}, `Prize when you arrive: ${short(prizeFor(n, T.lap))} coins${n % 5 === 0 ? ' and a surprise message from your family 💌' : ''}`)));
      },
    },
    h('div', { class: 'tr-dot' }, visited ? s.e : current ? '✈️' : n % 5 === 0 ? '💌' : String(n)),
    h('div', { class: 'tr-label' }, h('b', {}, s.name), h('small', {}, visited ? `✓ ${s.sv[0]} ${s.sv[1]}` : current ? 'Next stop!' : `Stop ${n}`)));
    route.append(node);
  });
  wrap.append(h('h2', { class: 'section' }, gold('YOUR ROUTE')), route);

  // souvenirs
  const got = STOPS.slice(0, T.stop);
  wrap.append(h('h2', { class: 'section' }, gold('SOUVENIRS')),
    h('div', { class: 'tour-shelf' }, got.length
      ? got.map((s, i) => h('button', { class: 'ts-item', onclick: () => showPostcard(i + 1) }, h('span', {}, s.sv[0]), h('small', {}, s.sv[1])))
      : h('p', { class: 'empty' }, 'Your souvenirs will sit here as you travel. 🧳')));
  wrap.append(h('div', { class: 'footer-note' }, `${fmt(T.total)} miles traveled in all. ✈️`));
}

function showPostcard(n) {
  play('mail');
  const note = n % 5 === 0 ? tour().mail.filter((m) => m.id.endsWith('-' + n)).at(-1) : null;
  modal(h('div', { class: 'tour-arrive' }, postcard(n), h('div', { class: 'ta-souvenir' }, `Souvenir: ${STOPS[n - 1].sv[0]} ${STOPS[n - 1].sv[1]}`)), {
    buttons: [...(note ? [{ label: '💌 Read the family message', value: 'note', class: 'btn-plain' }] : []), { label: 'Close', value: true }],
  }).then((v) => v === 'note' && openMessage(note));
}
