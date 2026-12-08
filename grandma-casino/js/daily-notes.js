// A fresh love note in her mailbox every morning, from a different family member each day,
// with a little coin gift. Made right in the app, so it arrives even when nobody remembers to
// write one. The family list (names and what each person calls her) lives in family.json.

import { state, today } from './state.js';

export const DEFAULT_SENDERS = [
  { name: 'Shell', calls: 'Mom' },
  { name: 'Jeff', calls: 'Mom' },
  { name: 'Jordan', calls: 'Grandma' },
  { name: 'Lex', calls: 'Grandma' },
  { name: 'Rachel', calls: 'Grandma' },
  { name: 'Lori', calls: 'Mom' },
  { name: 'Joey', calls: 'Gigi' },
];

// {n} becomes what that person calls her.
const ANYONE = [
  'Good morning, {n}! Just wanted to say I love you to the moon and back. Go win big today! 🌙',
  'Hi {n}! Thinking about you today. I hope those slot machines are treating you right! 🎰',
  '{n}, you\'re the luckiest lady I know, and the loveliest. Here\'s a little something for the slots! 🍀',
  'Rise and shine, {n}! Today feels like a JACKPOT kind of day. 💰',
  'Hi {n}! Here\'s a little bonus from me. Don\'t spend it all in one spin! 😄',
  'Sending you a big hug and a few coins, {n}! Love you lots. 🤗',
  '{n}, did you hear? The Diamond Deluxe machine has been asking about you. 💎 Better go say hi!',
  'Just a little note to say you\'re the best, {n}. Have a wonderful day! 🌷',
  'Hi {n}! I bet you can beat Solitaire today. Show those cards who\'s boss! 🃏',
  'Happy day, {n}! You make every one of us smile. Here\'s a gift to make YOU smile! 😊',
  '{n}, this is your official reminder that you are fabulous. ✨ That is all. (Okay, and here are some coins.)',
  'Hi {n}! A little bird told me it\'s your lucky day. 🐦🍀',
  'Good luck on the slots today, {n}! I\'m cheering for you! 📣',
  'Love you, {n}! Thank you for being the heart of this family. ❤️',
  'Hi {n}! Hope you\'ve got your cup of coffee and your lucky charm ready! ☕🍀',
  '{n}, if you hit the Grand Jackpot today, I want to hear all about it! 👑',
  'Just checking in, {n}! Hope you\'re having a cozy, happy day. 🏡',
  'Hi {n}! Here are some coins for that next big spin. Make it a good one! 🎡',
  'You\'re a real queen, {n}! 👑 Here\'s a little royal treasure for you.',
  'Hi {n}! Can\'t wait to see you again. Until then, here\'s a hug in coin form! 🤗💰',
  '{n}, you deserve all the jackpots in the world. Here\'s a start! 🎉',
  'Morning, {n}! Wishing you sunshine, good cards and triple sevens today! ☀️ 7️⃣7️⃣7️⃣',
  'Hi {n}! Nobody plays the slots with more style than you. 😎🎰',
  'Thinking of you and smiling, {n}. Have the best day! 💛',
  'Hey {n}! How\'s your Lucky Meter looking? Fill it up today! ⚡',
  '{n}, I hope your home in the app is looking fancy! Treat yourself to something new today. 🛋️',
  'Hi {n}! Here\'s to free spins, big wins and lots of grins! 🥂',
  'Sending love your way, {n}! You\'re one in a million. 💖',
  '{n}, you\'ve still got it! Go show those reels how it\'s done. 💪',
  'Hi {n}! Just a little gift because I love you. No reason needed! 🎁',
  'Knock knock, {n}! Who\'s there? A big pile of coins with your name on it! 🚪💰',
  'Hi {n}! Don\'t forget your Daily Wheel and your treasure chest today! 🎡🧰',
];

// Notes only that person would send. Anyone not listed here uses the notes above.
const PERSONAL = {
  Shell: [
    'Hi {n}! It\'s Shell. I\'m so lucky to have you as my mom. Now go get lucky on the slots! 🍀❤️',
    'Morning, {n}! Shell here. Don\'t forget to drink some water between jackpots! 💧😄 Love you!',
    '{n}, you taught me so much, but never how to win at slots. Show me how it\'s done! 😄',
    'Hi {n}! Shell here, sending you a big squeeze and some coins. Have fun today! 🤗',
  ],
  Jeff: [
    'Hi {n}, it\'s Jeff! Word on the street is you\'re the high roller of the family. 🎲😎',
    '{n}! Jeff here. I put a few coins in the machine for you. Go win us a jackpot! 💰',
    'Hey {n}! Jeff checking in. Hope your day is as great as your Solitaire skills! 🃏',
    'Hi {n}! Jeff here. Thanks for always making me feel like family. Enjoy the coins! 🙌',
  ],
  Jordan: [
    'Hi {n}! Jordan here. How do you like your casino? I\'m making it better all the time! 🎰❤️',
    '{n}! Jordan here. You\'re my favorite slot player in the whole wide world. 🌎',
    'Morning, {n}! Jordan sending a little bonus. Let me know if you hit a jackpot! 📞',
    'Hi {n}! It\'s Jordan. Love you so much! Go spin that Daily Wheel! 🎡',
  ],
  Lex: [
    'Hi {n}! Lex here! Sending you good luck and a big hug! 🍀🤗',
    '{n}! It\'s Lex. I heard you\'re on a winning streak. Keep it going! 🔥',
    'Hey {n}! Lex checking in. You\'re the coolest, and that\'s a fact. 😎',
    'Hi {n}! Lex here. Here are some coins. Go treat yourself in the Shop! 🛍️',
  ],
  Rachel: [
    'Hi {n}! It\'s Rachel. Sending you so much love today! 💕',
    '{n}! Rachel here. You always make me feel at home. Here\'s a little gift back! 🏡🎁',
    'Morning, {n}! Rachel here. Wishing you a cozy day full of big wins! ☕🎰',
    'Hi {n}! Rachel here. You\'re such a blessing to all of us. Enjoy your coins! 🌸',
  ],
  Lori: [
    'Hi {n}! It\'s Lori. Love you more than all the coins in Las Vegas! 💰❤️',
    '{n}! Lori here. Hope the cards are falling your way today! 🃏🍀',
    'Morning, {n}! Lori sending sunshine and a little bonus. Have a great day! ☀️',
    'Hi {n}! It\'s Lori. You\'re the best mom anyone could ask for. 💐',
  ],
  Joey: [
    'Hi {n}! Joey here! I made you a big heart! ❤️❤️❤️',
    '{n}! It\'s Joey! I hope you win the BIGGEST jackpot! 🤩💰',
    'Hi {n}! Joey says: you\'re AWESOME! 🦖✨',
    '{n}! Joey here! Sending you a great big high five! ✋😄',
    'Love you, {n}! From Joey 🧸',
  ],
};

const dayNum = (d) => Math.round(new Date(d + 'T00:00:00Z').getTime() / 86400000);
const isoOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** The note for one day: who sends it, what it says, and the gift. Same answer every time for a given day. */
export function noteFor(date, senders = DEFAULT_SENDERS) {
  const d = dayNum(date);
  const s = senders[((d % senders.length) + senders.length) % senders.length];
  const r = rng(d * 7919);
  r();
  // each person cycles through their own notes before repeating, mixed with the shared ones
  const own = PERSONAL[s.name] || [];
  const turn = Math.floor(d / senders.length);
  const usePersonal = own.length && (turn + (d % senders.length)) % 2 === 0;
  const text = usePersonal
    ? own[Math.floor(turn / 2) % own.length]
    : ANYONE[(((d * 13) % ANYONE.length) + ANYONE.length) % ANYONE.length];
  const gift = Math.round(((500_000 + (state.level || 1) * 60_000) * (1 + r())) / 50_000) * 50_000;
  // a voice clip from that person, if the family added some to family.json ("voices": [...])
  const audio = s.voices && s.voices.length ? s.voices[turn % s.voices.length] : undefined;
  return { id: 'daily-' + date, from: s.name, date, text: text.replaceAll('{n}', s.calls || 'Grandma'), giftCoins: gift, daily: true, audio };
}

/** Today's note plus any she missed in the last week (only since she started playing). */
export function dailyNotes(senders) {
  const t = dayNum(today());
  const first = Math.max(dayNum(state.stats.firstDay || today()), t - 6);
  const out = [];
  for (let n = first; n <= t; n++) out.push(noteFor(isoOf(n), senders));
  return out;
}
