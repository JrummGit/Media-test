// The lobby: greeting, family mail, bonuses and the game tiles.
import { state, save, addCoins } from './state.js';
import { h, fmt, short, go, modal, coinIcon, toast } from './ui.js';
import { play } from './audio.js';
import { MACHINES } from './slots/machines.js';
import { dailyReady, claimDaily, streakDay, hourlyLeft, claimHourly } from './rewards.js';
import { family, unreadMessages, openMessage, refreshMessages } from './family.js';
import { voiceButton, stopVoice } from './voice.js';
import { flyCoins } from './fx.js';
import { bulbs, gold, rays, chestSVG } from './glitz.js';
import { ensureMissions, missionsReady, missionsDone } from './missions.js';
import { solReward } from './solitaire.js';
import { wordReward } from './words.js';
import { tourBanner } from './tour.js';

function greeting() {
  const hr = new Date().getHours();
  const name = state.name || family.grandmaName || 'friend';
  if (hr < 12) return `Good morning, ${name}! ☀️`;
  if (hr < 17) return `Good afternoon, ${name}! 🌷`;
  return `Good evening, ${name}! 🌙`;
}

export function renderLobby(main) {
  let timer = null;
  let ticker = null;
  const wrap = h('div', { class: 'lobby' });
  main.append(wrap);

  function draw() {
    wrap.innerHTML = '';
    refreshMessages(); // a new day brings a new note
    // ---- marquee sign with the growing Grand Jackpot ----
    const jpNum = h('span', { class: 'jp-digits' }, fmt(state.jackpot.grand));
    const hero = h('div', { class: 'hero' },
      rays('rays-gold slow'),
      h('div', { class: 'hero-crown' }, '👑'),
      h('div', { class: 'hero-title' }, gold('LUCKY PALACE', 'xl')),
      h('div', { class: 'hero-jp' }, h('div', { class: 'jp-label' }, '★ GRAND JACKPOT ★'), h('div', { class: 'jp-led' }, coinIcon(), jpNum)),
      h('div', { class: 'hero-greet' }, greeting()));
    bulbs(hero, { x: 14, y: 7 });
    wrap.append(hero);
    clearInterval(ticker);
    ticker = setInterval(() => {
      state.jackpot.grand += Math.round(37 + Math.random() * 260) * (1 + state.level * 0.2);
      jpNum.textContent = fmt(state.jackpot.grand);
    }, 120);

    const unread = unreadMessages();
    if (unread.length) {
      const m = unread[0];
      wrap.append(h('button', { class: 'mail-banner', onclick: async () => { await openMessage(m); draw(); } },
        h('span', { class: 'mail-env' }, '💌'),
        h('span', { class: 'mail-txt' }, h('b', {}, `New message from ${m.from}!`), h('small', {}, unread.length > 1 ? `${unread.length} new messages — tap to read` : 'Tap to read')),
      ));
    }

    // ---- bonuses: wheel, chest, missions ----
    const dReady = dailyReady();
    const daily = h('button', { class: 'bonus-card' + (dReady ? ' ready' : ' done'), onclick: async () => {
      if (!dailyReady()) return play('bad');
      await claimDaily();
      draw();
    } }, h('div', { class: 'bonus-e' + (dReady ? ' spin-slow' : '') }, '🎡'), h('div', { class: 'bonus-t' }, 'Daily Wheel'), h('div', { class: 'bonus-s' }, dReady ? `SPIN NOW! Day ${streakDay()}` : `✓ Day ${state.daily.streak} done`));

    const hourlyS = h('div', { class: 'bonus-s' });
    const chestIco = chestSVG(64);
    const chest = h('button', { class: 'bonus-card', onclick: async () => {
      if (hourlyLeft()) {
        play('bad');
        toast('Your chest is still filling up with coins!');
        return;
      }
      await claimHourly();
      draw();
    } }, h('div', { class: 'bonus-chest' }, chestIco), h('div', { class: 'bonus-t' }, 'Chest'), hourlyS);
    const updHourly = () => {
      const l = hourlyLeft();
      if (!l) {
        hourlyS.textContent = 'OPEN ME!';
        chest.className = 'bonus-card ready';
        chestIco.classList.add('wiggle-loop');
      } else {
        const sec = Math.ceil(l / 1000);
        hourlyS.textContent = `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
        chest.className = 'bonus-card done';
      }
    };
    updHourly();
    clearInterval(timer);
    timer = setInterval(updHourly, 1000);

    const ready = missionsReady();
    const done = missionsDone();
    const missions = h('button', { class: 'bonus-card' + (ready ? ' ready' : ''), onclick: () => { play('tap'); go('#/missions'); } },
      ready ? h('div', { class: 'badge-count' }, ready) : null,
      h('div', { class: 'bonus-e' }, '📜'), h('div', { class: 'bonus-t' }, 'Missions'),
      h('div', { class: 'mini-dots' }, ensureMissions().map((m) => h('span', { class: m.progress >= m.goal ? 'on' : '' }))),
      h('div', { class: 'bonus-s' }, `${done} of 3 done`));
    wrap.append(h('div', { class: 'bonus-row' }, daily, chest, missions));
    wrap.append(tourBanner());

    // ---- slots ----
    wrap.append(h('h2', { class: 'section' }, gold('SLOT MACHINES')));
    const grid = h('div', { class: 'machine-grid' });
    const hot = MACHINES.filter((m) => m.level <= state.level)[new Date().getDate() % MACHINES.filter((m) => m.level <= state.level).length];
    for (const m of MACHINES) {
      const locked = m.level > state.level;
      const isNew = !locked && m.level > 1 && !state.stats.machines[m.id];
      const tile = h('button', {
        class: 'machine-tile' + (locked ? ' locked' : '') + ` art-${m.theme.key}`,
        style: `background:${m.theme.bg};--accent:${m.theme.accent}`,
        onclick: () => {
          if (locked) {
            play('bad');
            modal(`${m.name} unlocks at Level ${m.level}. Keep playing to level up — you're Level ${state.level}!`);
            return;
          }
          play('tap');
          go('#/slots/' + m.id);
        },
      },
      locked ? null : rays('tile-rays'),
      h('div', { class: 'tile-sheen' }),
      isNew ? h('div', { class: 'tile-ribbon new' }, 'NEW!') : m === hot ? h('div', { class: 'tile-ribbon hot' }, 'HOT 🔥') : null,
      h('div', { class: 'tile-icon' }, m.theme.icon),
      h('div', { class: 'tile-name' }, m.name),
      h('div', { class: 'tile-sub' }, locked ? `🔒 Level ${m.level}` : featureName(m)));
      if (!locked) bulbs(tile, { x: 7, y: 6, inset: 5 });
      grid.append(tile);
    }
    wrap.append(grid);

    wrap.append(h('h2', { class: 'section' }, gold('CARD GAMES')));
    const sol = h('button', { class: 'sol-tile', onclick: () => { play('tap'); go('#/solitaire'); } },
      h('div', { class: 'tile-sheen' }),
      h('div', { class: 'sol-tile-cards' }, h('span', { class: 'mc' }, 'A♠'), h('span', { class: 'mc red' }, 'K♥'), h('span', { class: 'mc' }, 'Q♣')),
      h('div', {}, h('div', { class: 'tile-name' }, 'Klondike Solitaire'), h('div', { class: 'tile-sub' }, `Win ${short(solReward())} coins a game!`)));
    bulbs(sol, { x: 12, y: 4, inset: 5 });
    wrap.append(sol);
    const bj = h('button', { class: 'sol-tile bj-tile', onclick: () => { play('tap'); go('#/blackjack'); } },
      h('div', { class: 'tile-sheen' }),
      h('div', { class: 'sol-tile-cards' }, h('span', { class: 'mc' }, 'A♠'), h('span', { class: 'mc red' }, 'K♦')),
      h('div', {}, h('div', { class: 'tile-name' }, 'Blackjack 21'), h('div', { class: 'tile-sub' }, 'Beat the dealer! Blackjack pays 3 to 2')));
    bulbs(bj, { x: 12, y: 4, inset: 5 });
    wrap.append(bj);

    wrap.append(h('h2', { class: 'section' }, gold('PUZZLES & ART')));
    const ws = h('button', { class: 'sol-tile word-tile', onclick: () => { play('tap'); go('#/words'); } },
      h('div', { class: 'tile-sheen' }),
      h('div', { class: 'word-tile-grid' }, ...'LUCKYWORD'.split('').map((ch, i) => h('span', { class: [0, 4, 8].includes(i) ? 'hl' : '' }, ch))),
      h('div', {}, h('div', { class: 'tile-name' }, 'Word Search'), h('div', { class: 'tile-sub' }, `Find the hidden words! Win ${short(wordReward())}+`)));
    bulbs(ws, { x: 12, y: 4, inset: 5 });
    wrap.append(ws);
    const art = h('button', { class: 'sol-tile art-tile', onclick: () => { play('tap'); go('#/art'); } },
      h('div', { class: 'tile-sheen' }),
      h('div', { class: 'art-tile-pal' }, ...['#e0284f', '#ffc21a', '#5cbf4a', '#4a7bd4'].map((c, i) => h('span', { style: `background:${c}` }, String(i + 1)))),
      h('div', {}, h('div', { class: 'tile-name' }, 'Art Room'), h('div', { class: 'tile-sub' }, 'Color by number and watch a picture appear! 🎨')));
    bulbs(art, { x: 12, y: 4, inset: 5 });
    wrap.append(art);

    if (family.messages.length) {
      wrap.append(h('button', { class: 'mailbox-link', onclick: () => go('#/mail') }, `💌 Family Mailbox (${family.messages.length})`));
    }
    if (state.voiceBox?.length) wrap.append(voiceLibraryLink());
    wrap.append(h('div', { class: 'footer-note' }, 'Just for fun — no real money, ever. 💛'));
  }

  draw();
  const onFamily = () => draw();
  addEventListener('family-loaded', onFamily);
  return () => {
    clearInterval(timer);
    clearInterval(ticker);
    save();
    removeEventListener('family-loaded', onFamily);
  };
}

function featureName(m) {
  return { freeSpins: 'Free Spins', wheel: 'Bonus Wheel', pick: 'Prize Pick', holdSpin: 'Hold & Spin Jackpots' }[m.feature.type];
}

export function renderMail(main) {
  const wrap = h('div', { class: 'mail-list' }, h('h1', { class: 'greet' }, '💌 Family Mailbox'));
  if (state.voiceBox?.length) wrap.append(voiceLibraryLink());
  const list = [...family.messages].reverse();
  if (!list.length) wrap.append(h('p', { class: 'empty' }, 'No messages yet.'));
  for (const m of list) {
    const claimed = state.mail.claimed.includes(m.id);
    wrap.append(h('div', { class: 'letter-card' },
      h('div', { class: 'letter-from' }, `From ${m.from}`, m.date ? h('small', {}, ' · ' + niceDate(m.date)) : null),
      h('div', { class: 'letter-text' }, m.text),
      m.audio ? voiceButton(m) : null,
      m.giftCoins && !claimed
        ? h('button', { class: 'btn btn-gold', onclick: (e) => {
            state.mail.claimed.push(m.id);
            if (!state.mail.read.includes(m.id)) state.mail.read.push(m.id);
            state.stats.giftsFromFamily += m.giftCoins;
            addCoins(m.giftCoins);
            flyCoins(e.currentTarget, 16);
            play('coins');
            save();
            e.currentTarget.replaceWith(h('div', { class: 'gift-claimed' }, `🎁 You got ${fmt(m.giftCoins)} coins!`));
          } }, '🎁 Open gift: ', coinIcon(), ' ', short(m.giftCoins))
        : m.giftCoins ? h('div', { class: 'gift-claimed' }, `🎁 Gift of ${fmt(m.giftCoins)} coins opened`) : null,
    ));
    if (!state.mail.read.includes(m.id)) state.mail.read.push(m.id);
  }
  save();
  main.append(wrap);
  return () => stopVoice();
}

const voiceLibraryLink = () => h('button', { class: 'mailbox-link vm-link', onclick: () => { play('tap'); go('#/voices'); } },
  state.voiceBox.length === 1 ? '🎙️ Listen to your voice message again' : `🎙️ Listen to all ${state.voiceBox.length} voice messages`);

export const niceDate = (d) => {
  const dt = new Date(d + 'T12:00:00');
  return isNaN(dt) ? d : dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};
