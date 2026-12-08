// The family dogs (Baci, Kiba, Max and Puck) pop in now and then with love and encouragement.
import { state, save, onTrack, today } from './state.js';
import { h, modal } from './ui.js';
import { play } from './audio.js';
import { emojiBurst } from './fx.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const DOGS = [
  { id: 'baci', name: 'Baci', bark: 'woof', color: '#e0661b',
    own: ['Baci here! My tail is wagging just for you! 🐾', 'It\'s me, Baci! Have I told you you\'re the best? Because you are! 💛'] },
  { id: 'kiba', name: 'Kiba', bark: 'woof', color: '#a0522d',
    own: ['Kiba here! I fetched you some lucky coins! 🪙🐾', 'Kiba reporting for duty! Let\'s find a jackpot together! 🕵️🐶', 'Kiba says: ears up, here comes a winner! 👂✨'] },
  { id: 'max', name: 'Max', bark: 'yip', color: '#c9930a',
    own: ['Yip yip! Small dog, BIG luck! 🍀', 'Max here! I may be little, but I cheer the loudest! 📣', 'Yip! Max thinks you\'re absolutely wonderful! 💖'] },
  { id: 'puck', name: 'Puck', bark: 'ruff', color: '#4a5bd4',
    own: ['Puck here! Reporting for cuddle duty! 🤗🐾', 'Ruff ruff! Puck saved you a spot on the couch! 🛋️', 'Puck says: you\'re doing great, keep going! 💪'] },
];
let lastDog = null;
function pickDog() {
  const choices = DOGS.filter((d) => d !== lastDog);
  lastDog = pick(choices);
  return lastDog;
}
const who = () => state.name || 'friend';

const LINES = {
  greet: [
    () => `Woof woof! I missed you, ${who()}! 🐾 Let's have a lucky day!`,
    () => `You're here! You're here! *happy spins* 🐕💨`,
    () => `Good to see you, ${who()}! I saved you a spot right here. 🐾`,
    () => `Hi ${who()}! Don't forget your Daily Wheel. I've got a good feeling! 🎡`,
  ],
  bigWin: [
    () => 'WOOF! Look at all those coins! I\'m doing my happy dance! 💃🐾',
    () => 'Wow wow WOW! You\'re on fire! 🔥🐶',
    () => 'That was AMAZING! Can we celebrate with a treat? 🦴',
    () => 'Best. Spin. Ever! My tail can\'t stop wagging! 🐕',
  ],
  feature: [
    () => 'Ooh, a bonus! My tail is wagging so fast! 🐕',
    () => 'Bonus time! I can hardly sit still! 🐾✨',
    () => 'Here we go! I\'m crossing my paws for you! 🤞🐾',
  ],
  cold: [
    () => 'Don\'t worry, the next spin could be THE one! I believe in you! 🍀',
    () => 'Want to try a different machine? I\'ve got a good feeling about it! 🐾',
    () => 'Even the best players have quiet spells. You\'ve got this! 💪🐶',
    () => 'How about a game of Solitaire or a word puzzle? Then back for the jackpot! 🃏',
  ],
  smart: [
    () => 'You\'re so smart! Good job! 🦴',
    () => 'You did it! Who\'s a clever one? YOU are! 🐾',
    () => 'Brilliant! I knew you could do it! ⭐',
  ],
  levelUp: [
    () => 'A new level! I\'m SO proud of you! 🏆🐾',
    () => 'Level up! Look at you go! 🎉🐶',
  ],
  win: [
    () => 'Nice win! Woof woof! 🐾💰',
    () => 'Look at those coins! Can I have a treat now? 🦴',
    () => 'Ooh, you\'re on a roll! 🎰🐶',
    () => 'Ka-ching! That\'s my girl! 💛',
    () => 'Winner winner, puppy dinner! 🐾',
  ],
  blackjack: [
    () => 'BLACKJACK! You\'re a card shark! 🦈🃏',
    () => 'Twenty-one! I\'d give you a high five if I had thumbs! 🐾',
    () => 'You beat the dealer! Good girl! 🦴',
  ],
  game: [
    () => 'Ooh, this one\'s my favorite! Good luck! 🍀🐾',
    () => 'Can I watch? I\'ll be very quiet. Mostly. 🐶',
    () => 'I\'ve got a good feeling about this! ✨',
    () => 'Let\'s play! I\'m right beside you! 🐾',
  ],
  love: [
    () => `Just wanted to say I love you, ${who()}! 🐾❤️`,
    () => 'You\'re my favorite human! 🥰',
    () => 'Have you had a glass of water? Even champions need a drink! 💧',
    () => 'Can I have a belly rub? Pretty please? 🐶',
    () => '*happy tail wags* 🐕',
    () => 'You look wonderful today! ✨',
    () => 'Psst... is your treasure chest full yet? 🧰',
    () => 'I\'m right here cheering for you! 📣🐾',
    () => 'Remember to stretch those legs! I\'ll keep your seat warm. 🐾',
    () => 'Everybody in the family loves you SO much. Me most of all! 💛',
    () => 'Is it time for a snack? I think it\'s time for a snack. 🍪',
    () => 'You make every day brighter! ☀️🐶',
  ],
};

let lastShown = 0;
let lastCold = 0;
let lossRun = 0;
let showing = null;

const busyScreen = () => document.querySelector('.modal-back, .takeover, .chest-back');

/** Show Baci with something to say. Waits politely until any pop-up is closed. */
export function baciSay(text, { force = false, wait = 0, own = false } = {}) {
  if (state.settings.baci === false) return;
  if (!force && Date.now() - lastShown < 25_000) return;
  lastShown = Date.now();
  let tries = 0;
  const attempt = () => {
    if ((busyScreen() || showing) && tries++ < 90) return setTimeout(attempt, 1000);
    if (busyScreen() || showing) return;
    const dog = pickDog();
    // now and then, a line that's just that dog's own
    show(typeof text === 'function' ? text(dog) : (own && Math.random() < 0.4 ? pick(dog.own) : text), dog);
  };
  setTimeout(attempt, wait);
}

function show(text, dog) {
  const hdr = document.getElementById('hdr');
  const top = (hdr ? hdr.getBoundingClientRect().bottom : 70) + 8;
  const face = h('button', { class: 'baci-face', 'aria-label': 'Pet ' + dog.name }, h('img', { src: `img/${dog.id}-face.jpg`, alt: dog.name }));
  const bubble = h('div', { class: 'baci-bubble' }, h('b', { style: `color:${dog.color}` }, dog.name), h('span', {}, text));
  const el = h('div', { class: 'baci-pop', style: `top:${top}px`, role: 'status' }, face, bubble);
  document.body.append(el);
  showing = el;
  play(dog.bark);
  requestAnimationFrame(() => el.classList.add('in'));
  let timer = setTimeout(close, 6500);
  function close() {
    clearTimeout(timer);
    el.classList.remove('in');
    setTimeout(() => {
      el.remove();
      if (showing === el) showing = null;
    }, 450);
  }
  face.addEventListener('click', (e) => {
    e.stopPropagation();
    play(dog.bark);
    const r = face.getBoundingClientRect();
    for (const e2 of ['❤️', '🐾', '💛']) emojiBurst(e2, r.left + r.width / 2, r.top + r.height / 2, 5);
    face.classList.remove('wag');
    void face.offsetWidth;
    face.classList.add('wag');
    clearTimeout(timer);
    timer = setTimeout(close, 4000);
  });
  bubble.addEventListener('click', close);
}

// ---------- when Baci shows up ----------
onTrack((type, data) => {
  if (type === 'spin') {
    lossRun = data.win > 0 ? 0 : lossRun + 1;
    if (lossRun >= 15 && Date.now() - lastCold > 10 * 60_000) {
      lastCold = Date.now();
      lossRun = 0;
      baciSay(pick(LINES.cold)(), { wait: 1500 });
    }
    // a nice (not big) win now and then
    if (data.win >= data.bet * 4 && data.win < data.bet * 10 && Math.random() < 0.35) baciSay(pick(LINES.win)(), { wait: 900 });
  } else if (type === 'bigWin') baciSay(pick(LINES.bigWin)(), { wait: 800, force: true });
  else if (type === 'feature' && Math.random() < 0.8) baciSay(pick(LINES.feature)(), { wait: 400 });
  else if (type === 'bjHand' && data.net > 0) {
    if (data.win >= data.bet * 2.5) baciSay(pick(LINES.blackjack)(), { wait: 900, force: true });
    else if (Math.random() < 0.3) baciSay(pick(LINES.win)(), { wait: 900 });
  }
  else if (type === 'solWin' || type === 'wordWin' || type === 'artDone') baciSay(pick(LINES.smart)(), { wait: 600, force: true });
  else if (type === 'levelUp') baciSay(pick(LINES.levelUp)(), { wait: 600, force: true });
});

// Walking into a game: sometimes a pup comes along to wish her luck.
addEventListener('hashchange', () => {
  if (/^#\/(slots|solitaire|blackjack|words|art\/)/.test(location.hash) && Math.random() < 0.4) baciSay(pick(LINES.game)(), { wait: 1800 });
});

// A hello on the first visit of the day, then a little love every 2 to 4 minutes of play.
export function startBaci() {
  if (state.baciDay !== today()) {
    state.baciDay = today();
    save();
    baciSay(pick(LINES.greet)(), { wait: 2500, force: true });
  }
  const gap = () => (2 + Math.random() * 2) * 60_000;
  let next = Date.now() + gap();
  let lastTouch = Date.now();
  addEventListener('pointerdown', () => (lastTouch = Date.now()), { passive: true });
  setInterval(() => {
    if (document.hidden) return;
    const active = Date.now() - lastTouch < 2 * 60_000;
    if (!active) return;
    if (Date.now() > next) {
      next = Date.now() + gap();
      baciSay(pick(LINES.love)(), { own: true });
    }
  }, 15_000);
}

/** Introduce the dogs she hasn't met yet (Baci first, then the rest of the pack). */
export async function meetBaci() {
  if (busyScreen()) return setTimeout(meetBaci, 1500);
  const met = state.dogsMet || (state.baciMet ? ['baci'] : []);
  const fresh = DOGS.filter((d) => !met.includes(d.id));
  if (!fresh.length) return startBaci();
  const names = fresh.map((d) => d.name);
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names.at(-1) : names[0];
  play(fresh[0].bark);
  const box = h('div', { class: 'baci-meet' },
    h('div', { class: 'pack-row n' + fresh.length }, fresh.map((d) => h('figure', {}, h('img', { class: 'pack-portrait', src: `img/${d.id}.jpg`, alt: d.name }), h('figcaption', {}, d.name)))),
    h('div', { class: 'reward-title' }, `Meet ${list}! 🐾`),
    h('p', {}, met.length ? `Baci brought friends! ${list} will take turns popping in to cheer you on and send you love.` : `${list} will pop in now and then to cheer you on and send you love.`),
    h('p', {}, 'Tap a pup any time for a happy bark. Their pictures are free in the Shop for your profile!'));
  await modal(box, { buttons: [{ label: fresh.length > 1 ? 'Hi pups! 👋' : `Hi ${names[0]}! 👋`, value: 'hi' }], className: 'modal-celebrate' });
  state.dogsMet = DOGS.map((d) => d.id);
  state.baciMet = true;
  state.baciDay = today();
  save();
  startBaci();
  baciSay(() => 'Yay! We\'re so happy to be here with you! 🐾❤️', { wait: 600, force: true });
}

/** Baci's lines for a given mood, for other screens to use. */
export const baciLine = (mood) => pick(LINES[mood] || LINES.love)();
