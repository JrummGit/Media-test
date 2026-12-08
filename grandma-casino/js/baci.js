// Baci, the family dog, pops in now and then with love and encouragement.
import { state, save, onTrack, today } from './state.js';
import { h, modal } from './ui.js';
import { play } from './audio.js';
import { emojiBurst } from './fx.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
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
export function baciSay(text, { force = false, wait = 0 } = {}) {
  if (state.settings.baci === false) return;
  if (!force && Date.now() - lastShown < 45_000) return;
  lastShown = Date.now();
  let tries = 0;
  const attempt = () => {
    if ((busyScreen() || showing) && tries++ < 30) return setTimeout(attempt, 1000);
    if (busyScreen() || showing) return;
    show(text);
  };
  setTimeout(attempt, wait);
}

function show(text) {
  const hdr = document.getElementById('hdr');
  const top = (hdr ? hdr.getBoundingClientRect().bottom : 70) + 8;
  const face = h('button', { class: 'baci-face', 'aria-label': 'Pet Baci' }, h('img', { src: 'img/baci-face.jpg', alt: 'Baci' }));
  const bubble = h('div', { class: 'baci-bubble' }, h('b', {}, 'Baci'), h('span', {}, text));
  const el = h('div', { class: 'baci-pop', style: `top:${top}px`, role: 'status' }, face, bubble);
  document.body.append(el);
  showing = el;
  play('woof');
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
    play('woof');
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
  } else if (type === 'bigWin' && Math.random() < 0.6) baciSay(pick(LINES.bigWin)(), { wait: 800 });
  else if (type === 'feature' && Math.random() < 0.4) baciSay(pick(LINES.feature)(), { wait: 400 });
  else if (type === 'solWin' || type === 'wordWin') baciSay(pick(LINES.smart)(), { wait: 600, force: true });
  else if (type === 'levelUp') baciSay(pick(LINES.levelUp)(), { wait: 600, force: true });
});

// A hello on the first visit of the day, then a little love every 5 to 9 minutes of play.
export function startBaci() {
  if (state.baciDay !== today()) {
    state.baciDay = today();
    save();
    baciSay(pick(LINES.greet)(), { wait: 2500, force: true });
  }
  let next = Date.now() + (5 + Math.random() * 4) * 60_000;
  let lastTouch = Date.now();
  addEventListener('pointerdown', () => (lastTouch = Date.now()), { passive: true });
  setInterval(() => {
    if (document.hidden) return;
    const active = Date.now() - lastTouch < 2 * 60_000;
    if (!active) return;
    if (Date.now() > next) {
      next = Date.now() + (5 + Math.random() * 4) * 60_000;
      baciSay(pick(LINES.love)());
    }
  }, 15_000);
}

/** The first time: a big hello from Baci, with the option to use Baci as her picture. */
export async function meetBaci() {
  if (busyScreen()) return setTimeout(meetBaci, 1500);
  play('woof');
  const box = h('div', { class: 'baci-meet' },
    h('img', { class: 'baci-portrait', src: 'img/baci.jpg', alt: 'Baci the dog' }),
    h('div', { class: 'reward-title' }, 'Meet Baci! 🐾'),
    h('p', {}, 'Baci is joining you in Lucky Palace! Baci will pop in now and then to cheer you on and send you love.'),
    h('p', {}, 'Tap Baci any time for a happy woof!'));
  const choice = await modal(box, { buttons: [{ label: 'Hi Baci! 👋', value: 'hi', class: 'btn-plain' }, { label: '📸 Make Baci my picture', value: 'pic' }], className: 'modal-celebrate' });
  state.baciMet = true;
  if (choice === 'pic') {
    state.avatar = 'av_baci';
    document.dispatchEvent(new Event('equip'));
  }
  save();
  play('woof');
  state.baciDay = today();
  save();
  startBaci();
  baciSay(`Yay! I'm so happy to be here with you! 🐾❤️`, { wait: 600, force: true });
}

/** Baci's lines for a given mood, for other screens to use. */
export const baciLine = (mood) => pick(LINES[mood] || LINES.love)();
