// Family features: messages & gifts (from family.json) and the PIN-protected Family Corner.
import { state, save, addCoins, today, resetAll, exportCode, importCode, BETS } from './state.js';
import { refreshMusic } from './music.js';
import { voiceButton, stopVoice, recorderCard } from './voice.js';
import { h, fmt, short, modal, toast, go, backBar, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, coinShower, flyCoins } from './fx.js';
import { MACHINES } from './slots/machines.js';
import { dailyNotes, DEFAULT_SENDERS } from './daily-notes.js';

export const family = { grandmaName: '', pin: '1234', messages: [], fileMessages: [], dailyOn: true, senders: DEFAULT_SENDERS };

/** Messages from family.json plus the automatic daily notes, oldest first. */
export function refreshMessages() {
  const daily = family.dailyOn ? dailyNotes(family.senders) : [];
  family.messages = [...family.fileMessages, ...daily, ...(state.localMail || []), ...(state.tour?.mail || [])].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  archiveVoices();
}

/** Keep every voice message she has received, forever, so she can listen again in the Voice Messages library.
 *  The same recording is only kept once, under the first day it arrived. */
function archiveVoices() {
  state.voiceBox ??= [];
  const local = new Set((state.localMail || []).map((m) => 'idb:' + m.id));
  const before = state.voiceBox.length;
  // a recording deleted in the Family Corner leaves the library too
  state.voiceBox = state.voiceBox.filter((v) => !v.audio.startsWith('idb:') || local.has(v.audio));
  let changed = state.voiceBox.length !== before;
  const t = today();
  for (const m of family.messages) {
    if (!m.audio || (m.date && m.date > t) || state.voiceBox.some((v) => v.audio === m.audio)) continue;
    state.voiceBox.push({ audio: m.audio, from: m.from, date: m.date || t, text: m.text });
    changed = true;
  }
  if (changed) save();
}
refreshMessages();

export async function loadFamily() {
  try {
    const r = await fetch('family.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const data = await r.json();
    family.grandmaName = data.grandmaName || '';
    family.pin = String(data.familyPin || '1234');
    family.fileMessages = (data.messages || []).filter((m) => m && m.id && m.text);
    family.dailyOn = data.dailyNotes !== false;
    family.tourMessages = data.tourMessages || {};
    const fam = (data.dailyFamily || []).filter((p) => p && p.name);
    if (fam.length) family.senders = fam;
    refreshMessages();
    dispatchEvent(new Event('family-loaded'));
  } catch (e) {
    console.warn('family.json not loaded', e);
  }
}

export const unreadMessages = () => family.messages.filter((m) => !state.mail.read.includes(m.id));

export async function openMessage(m) {
  play('mail');
  const claimed = state.mail.claimed.includes(m.id);
  const letter = h('div', { class: 'letter' },
    h('div', { class: 'letter-env' }, '💌'),
    h('div', { class: 'letter-from' }, `A message from ${m.from}`),
    h('div', { class: 'letter-text' }, m.text),
    m.audio ? voiceButton(m, { autoplay: true }) : null,
    m.giftCoins && !claimed ? h('div', { class: 'letter-gift' }, '🎁 ', m.from, ' sent you a gift!') : null,
  );
  confetti(60);
  const hasGift = m.giftCoins && !claimed;
  await modal(letter, { buttons: [{ label: hasGift ? `🎁 Open gift` : 'Close', value: true }], className: 'modal-letter' });
  stopVoice();
  if (!state.mail.read.includes(m.id)) state.mail.read.push(m.id);
  if (hasGift) {
    state.mail.claimed.push(m.id);
    state.stats.giftsFromFamily += m.giftCoins;
    coinShower(3, 1200);
    await modal(h('div', { class: 'reward-box' }, h('div', { class: 'reward-title' }, `Gift from ${m.from}!`), h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(m.giftCoins))), {
      buttons: [{ label: 'Thank you! ❤️', value: true }],
      className: 'modal-celebrate',
    });
    addCoins(m.giftCoins);
    flyCoins(null, 18);
    play('coins');
  }
  save();
}

// ---------- Family Corner (PIN) ----------
let unlockedUntil = 0;

export function renderFamily(main) {
  if (Date.now() > unlockedUntil) {
    pinPad(main);
    return;
  }
  dashboard(main);
}

function pinPad(main) {
  let entry = '';
  const dots = h('div', { class: 'pin-dots' });
  const upd = () => {
    dots.innerHTML = '';
    for (let i = 0; i < 4; i++) dots.append(h('span', { class: i < entry.length ? 'on' : '' }));
  };
  upd();
  const press = (k) => {
    play('tap');
    if (k === '⌫') entry = entry.slice(0, -1);
    else if (entry.length < 4) entry += k;
    upd();
    if (entry.length === 4) {
      if (entry === family.pin) {
        unlockedUntil = Date.now() + 10 * 60 * 1000;
        main.innerHTML = '';
        dashboard(main);
      } else {
        play('bad');
        dots.classList.add('shake');
        setTimeout(() => {
          dots.classList.remove('shake');
          entry = '';
          upd();
        }, 500);
      }
    }
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  main.append(h('div', { class: 'family pin-screen' },
    backBar('Family Corner'),
    h('p', { class: 'pin-note' }, 'This area is for family. Enter the family PIN.'),
    dots,
    h('div', { class: 'pin-pad' }, keys.map((k) => (k ? h('button', { class: 'pin-key', onclick: () => press(k) }, k) : h('span')))),
  ));
}

function stat(label, value) {
  return h('div', { class: 'fam-stat' }, h('div', { class: 'fam-val' }, value), h('div', { class: 'fam-lbl' }, label));
}

function ago(ts) {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} minutes ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const d = Math.round(hrs / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

function minutesChart() {
  // 14 days, one series: plain bars, one hue, labels only on the busiest day and today.
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ key: today(d), d, v: state.stats.minutesByDay[today(d)] || 0 });
  }
  const max = Math.max(30, ...days.map((x) => x.v));
  const peak = days.reduce((a, b) => (b.v > a.v ? b : a), days[0]);
  const tip = h('div', { class: 'chart-tip' }, 'Tap a bar to see the minutes');
  const bars = h('div', { class: 'chart-bars', role: 'img', 'aria-label': 'Minutes played per day, last 14 days' },
    days.map((x, i) => {
      const label = `${x.d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${Math.round(x.v)} min`;
      const showVal = (x === peak && x.v > 0) || i === 13;
      return h('button', { class: 'chart-col', title: label, onclick: () => (tip.textContent = label), onmouseenter: () => (tip.textContent = label) },
        showVal ? h('span', { class: 'chart-val' }, Math.round(x.v)) : null,
        h('span', { class: 'chart-bar' + (x.v ? '' : ' zero'), style: `height:${Math.max(x.v ? 4 : 0, (x.v / max) * 100)}%` }),
        h('span', { class: 'chart-x' }, i === 13 ? 'Today' : x.d.toLocaleDateString('en-US', { weekday: 'narrow' })));
    }));
  const total = days.reduce((a, b) => a + b.v, 0);
  const daysPlayed = days.filter((x) => x.v > 0).length;
  return h('div', { class: 'fam-card' },
    h('h3', {}, 'Minutes played, last 14 days'),
    bars,
    tip,
    h('p', { class: 'fam-small' }, `Played on ${daysPlayed} of 14 days · ${Math.round(total)} minutes in all · about ${Math.round(total / Math.max(1, daysPlayed))} min on days she plays`));
}

function dashboard(main) {
  const st = state.stats;
  const fav = Object.entries(st.machines).sort((a, b) => b[1].spins - a[1].spins)[0];
  const favName = fav ? MACHINES.find((m) => m.id === fav[0])?.name : '—';
  const wrap = h('div', { class: 'family' }, backBar('Family Corner'));

  wrap.append(h('div', { class: 'fam-card' },
    h('h3', {}, `How ${state.name || family.grandmaName || 'she'} is doing`),
    h('div', { class: 'fam-grid' },
      stat('Last played', ago(st.lastSeen)),
      stat('Level', state.level),
      stat('Coins', short(state.coins)),
      stat('Today', `${Math.round(st.minutesByDay[today()] || 0)} min`),
      stat('Slot spins', fmt(st.spins)),
      stat('Biggest win', short(st.biggestWin)),
      stat('Favorite slot', favName),
      stat('Bonus games', fmt(st.features)),
      stat('Jackpots', fmt(st.jackpots)),
      stat('Solitaire wins', `${st.solWon} of ${st.solPlayed}`),
      stat('Beauty treasures', `${(state.beauty?.owned || []).length}`),
      stat('Blackjack hands won', `${st.bjWins || 0} of ${st.bjHands || 0} (${st.bjBlackjacks || 0} blackjacks)`),
      stat('Grand Tour', state.tour ? `Stop ${state.tour.stop} of 20${state.tour.lap > 1 ? ` (trip ${state.tour.lap})` : ''}` : 'Not started'),
      stat('Paintings finished', `${st.artDone || 0}`),
      stat('Word Search solved', `${st.wordWon || 0} of ${st.wordPlayed || 0}`),
      stat('Best solitaire', st.solBestSeconds ? `${Math.floor(st.solBestSeconds / 60)}:${String(st.solBestSeconds % 60).padStart(2, '0')}` : '—'),
      stat('Daily streak', `${state.daily.streak} day${state.daily.streak === 1 ? '' : 's'}`),
      stat('Shop treasures', state.owned.length - 5),
      stat('Piggy refills', st.refills),
      stat('Playing since', st.firstDay),
      stat('Gifts from family', short(st.giftsFromFamily)),
    )));

  wrap.append(minutesChart());

  // Give coins right now (on this phone)
  wrap.append(h('div', { class: 'fam-card' },
    h('h3', {}, 'Send a surprise gift now'),
    h('p', { class: 'fam-small' }, 'Adds coins on this phone right away. To send a gift from far away, use family.json (see below).'),
    h('div', { class: 'fam-row' }, [1_000_000, 5_000_000, 25_000_000].map((n) => h('button', { class: 'btn btn-gold', onclick: async () => {
      addCoins(n);
      st.giftsFromFamily += n;
      save();
      play('coins');
      coinShower(2, 800);
      toast(`Added ${short(n)} coins`);
    } }, '+' + short(n)))),
  ));

  // Settings
  const name = h('input', { class: 'fam-input', value: state.name || '', placeholder: family.grandmaName || 'Her name' });
  const sel = (label, key, opts) => h('label', { class: 'fam-set' }, h('span', {}, label),
    h('select', { class: 'fam-input', onchange: (e) => { state.settings[key] = JSON.parse(e.target.value); save(); applyTextSize(); refreshMusic(); toast('Saved'); } },
      opts.map(([v, t]) => h('option', { value: JSON.stringify(v), selected: state.settings[key] === v ? true : null }, t))));
  wrap.append(h('div', { class: 'fam-card' },
    h('h3', {}, 'Settings'),
    h('label', { class: 'fam-set' }, h('span', {}, 'Her name (for greetings)'), name),
    h('button', { class: 'btn btn-plain', onclick: () => { state.name = name.value.trim(); save(); toast('Name saved'); } }, 'Save name'),
    sel('Text size', 'textSize', [['large', 'Large'], ['xlarge', 'Extra large'], ['huge', 'Huge']]),
    sel('Auto-spin button', 'autoSpin', [[true, 'Show'], [false, 'Hide']]),
    sel('Gentle break reminder', 'breakMinutes', [[0, 'Off'], [45, 'After 45 minutes'], [60, 'After 1 hour'], [90, 'After 1½ hours'], [120, 'After 2 hours']]),
    sel('Sound effects', 'sound', [[true, 'On'], [false, 'Off']]),
    sel('Background music', 'music', [[true, 'On'], [false, 'Off']]),
    sel('Dog pop-ups (Baci, Kiba, Max, Puck)', 'baci', [[true, 'On'], [false, 'Off']]),
  ));

  // Messages how-to
  wrap.append(h('div', { class: 'fam-card' },
    h('h3', {}, 'Sending messages & gifts from anywhere'),
    h('p', { class: 'fam-small' }, 'Messages live in the file family.json next to this app. Add a message to its list, with a new "id", and redeploy. The next time she opens the app she gets an envelope pop-up, and any giftCoins as a present she can open.'),
    h('pre', { class: 'fam-code' }, `{
  "id": "xmas-2026",
  "from": "Jordan",
  "date": "2026-12-25",
  "text": "Merry Christmas Grandma! ❤️",
  "giftCoins": 10000000
}`),
    h('p', { class: 'fam-small' }, `${family.messages.length} message(s) loaded · ${state.mail.read.length} read`),
  ));

  wrap.append(recorderCard(family.senders, () => refreshMessages()));

  // Backup
  wrap.append(h('div', { class: 'fam-card' },
    h('h3', {}, 'Backup & new phone'),
    h('p', { class: 'fam-small' }, 'Progress is saved on this phone only. Copy a backup code to move her progress to a new phone.'),
    h('div', { class: 'fam-row' },
      h('button', { class: 'btn btn-plain', onclick: async () => {
        const code = exportCode();
        try {
          await navigator.clipboard.writeText(code);
          toast('Backup code copied');
        } catch {
          modal(h('textarea', { class: 'fam-input', rows: 6 }, code));
        }
      } }, 'Copy backup code'),
      h('button', { class: 'btn btn-plain', onclick: async () => {
        const ta = h('textarea', { class: 'fam-input', rows: 6, placeholder: 'Paste backup code' });
        const ok = await modal(h('div', {}, h('div', { class: 'modal-title' }, 'Restore from backup'), ta), { buttons: [{ label: 'Cancel', value: false, class: 'btn-plain' }, { label: 'Restore', value: true }] });
        if (ok) {
          try {
            importCode(ta.value);
          } catch {
            toast('That code did not work');
          }
        }
      } }, 'Restore'),
    ),
    h('button', { class: 'btn btn-danger', onclick: async () => {
      const a = await modal('Erase ALL progress, coins and purchases on this phone?', { buttons: [{ label: 'Cancel', value: false, class: 'btn-plain' }, { label: 'Erase', value: true, class: 'btn-danger' }] });
      if (!a) return;
      const b = await modal('Are you completely sure? This cannot be undone.', { buttons: [{ label: 'No', value: false, class: 'btn-plain' }, { label: 'Yes, erase', value: true, class: 'btn-danger' }] });
      if (b) resetAll();
    } }, 'Erase everything'),
  ));
  wrap.append(h('div', { class: 'footer-note' }, `Bets range ${short(BETS[0])} to ${short(BETS[BETS.length - 1])} play coins. Nothing here can ever cost real money.`));
  main.append(wrap);
}

export function applyTextSize() {
  document.documentElement.dataset.text = state.settings.textSize;
}

export { go };
