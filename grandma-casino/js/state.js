// Everything is saved on this phone only (localStorage). No accounts, no servers, no real money.

const KEY = 'luckyPalace.v1';

export const BETS = [5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000];
export const START_COINS = 1_000_000;
export const REFILL_COINS = 1_000_000;

export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fresh() {
  return {
    version: 1,
    coins: START_COINS,
    xp: 0,
    level: 1,
    name: '',
    avatar: 'av_rose',
    frame: 'fr_none',
    cardBack: 'cb_red',
    felt: 'felt_green',
    owned: ['av_rose', 'fr_none', 'cb_red', 'felt_green', 'room_cottage'],
    home: { room: 'room_cottage' },
    homeName: '',
    lastBet: {},
    settings: { sound: true, music: true, baci: true, textSize: 'large', drawThree: false, breakMinutes: 0, autoSpin: true, leftHanded: false },
    daily: { lastDay: null, streak: 0 },
    hourly: { last: 0 },
    jackpot: { grand: 25_000_000 },
    meter: { n: 0, bets: 0 },
    missions: { day: null, list: [], masterClaimed: false },
    mail: { read: [], claimed: [] },
    stats: {
      spins: 0, wagered: 0, won: 0, biggestWin: 0, biggestWinMachine: '', features: 0, jackpots: 0,
      machines: {},
      solPlayed: 0, solWon: 0, solBestSeconds: 0, solStreak: 0, solBestStreak: 0,
      minutesByDay: {}, firstDay: today(), lastSeen: Date.now(), refills: 0, giftsFromFamily: 0, mysteryWins: 0, missionsDone: 0, chests: 0, wordPlayed: 0, wordWon: 0,
    },
    solitaireSave: null,
    wordSave: null,
    art: { progress: {}, done: [] },
    localMail: [],
    voiceBox: [],
    tour: { stop: 0, miles: 0, lap: 1, total: 0, mail: [] },
    beauty: { owned: [], vanity: 'cozy', vanities: ['cozy'], buys: 0, sets: [] },
    baciDay: null,
  };
}

function merge(base, saved) {
  for (const k of Object.keys(saved)) {
    if (saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]))
      merge(base[k], saved[k]);
    else base[k] = saved[k];
  }
  return base;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(fresh(), JSON.parse(raw));
  } catch (e) {
    console.warn('Could not load save', e);
  }
  return fresh();
}

export const state = load();

const listeners = new Set();
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
  listeners.forEach((fn) => fn(state));
}
export function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not save', e);
  }
}
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());

// Ask Safari to keep our data even if storage gets tight.
navigator.storage?.persist?.().catch(() => {});

// ---------- events (missions listen to these) ----------
const trackers = new Set();
export function onTrack(fn) {
  trackers.add(fn);
}
/** Report something she did: 'spin' {bet, win, machine}, 'feature', 'bigWin', 'solWin', 'jackpot'. */
export function track(type, data = {}) {
  trackers.forEach((fn) => fn(type, data));
}

// ---------- coins ----------
export function addCoins(n) {
  state.coins = Math.max(0, Math.round(state.coins + n));
  save();
}
export function spend(n) {
  if (state.coins < n) return false;
  state.coins -= n;
  save();
  return true;
}

// ---------- levels ----------
export const xpToNext = (level) => Math.round(100 * Math.pow(level, 1.6));
export const levelReward = (level) => 250_000 * level;
// Up to 2.5M by Level 12, then 5M at Level 20 and 10M at Level 30.
export const maxBetIndex = (level = state.level) => Math.min(8, 2 + Math.floor(level / 2)) + (level >= 20 ? 1 : 0) + (level >= 30 ? 1 : 0);
/** XP for one bet: a little more for bigger bets, but not so much that big bets race through the levels. */
export const spinXP = (bet) => 8 + 2 * Math.max(0, BETS.findLastIndex((b) => b <= bet));

/** Adds XP and returns the list of new levels reached (usually empty). */
export function addXP(n) {
  state.xp += Math.round(n);
  const gained = [];
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    gained.push(state.level);
  }
  save();
  return gained;
}

// ---------- shop ----------
export const owns = (id) => state.owned.includes(id);
export function grant(id) {
  if (!owns(id)) state.owned.push(id);
  save();
}

// ---------- play time ----------
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  if (document.visibilityState === 'visible' && now - lastTick < 90_000) {
    const d = today();
    state.stats.minutesByDay[d] = Math.round(((state.stats.minutesByDay[d] || 0) + (now - lastTick) / 60000) * 10) / 10;
    state.stats.lastSeen = now;
    // keep the last 60 days only
    const days = Object.keys(state.stats.minutesByDay).sort();
    while (days.length > 60) delete state.stats.minutesByDay[days.shift()];
    saveNow();
  }
  lastTick = now;
}, 30_000);

export function resetAll() {
  localStorage.removeItem(KEY);
  location.reload();
}

export function exportCode() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
export function importCode(code) {
  const data = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (typeof data.coins !== 'number') throw new Error('Not a backup code');
  localStorage.setItem(KEY, JSON.stringify(data));
  location.reload();
}
