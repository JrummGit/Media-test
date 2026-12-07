// The lobby: greeting, family mail, bonuses and the game tiles.
import { state, save, addCoins } from './state.js';
import { h, fmt, short, go, modal, coinIcon } from './ui.js';
import { play } from './audio.js';
import { MACHINES } from './slots/machines.js';
import { dailyReady, claimDaily, streakDay, hourlyLeft, hourlyAmount, claimHourly } from './rewards.js';
import { family, unreadMessages, openMessage } from './family.js';
import { flyCoins } from './fx.js';
import { solReward } from './solitaire.js';

function greeting() {
  const hr = new Date().getHours();
  const name = state.name || family.grandmaName || 'friend';
  if (hr < 12) return `Good morning, ${name}! ☀️`;
  if (hr < 17) return `Good afternoon, ${name}! 🌷`;
  return `Good evening, ${name}! 🌙`;
}

export function renderLobby(main) {
  let timer = null;
  const wrap = h('div', { class: 'lobby' });
  main.append(wrap);

  function draw() {
    wrap.innerHTML = '';
    wrap.append(h('h1', { class: 'greet' }, greeting()));

    const unread = unreadMessages();
    if (unread.length) {
      const m = unread[0];
      wrap.append(h('button', { class: 'mail-banner', onclick: async () => { await openMessage(m); draw(); } },
        h('span', { class: 'mail-env' }, '💌'),
        h('span', { class: 'mail-txt' }, h('b', {}, `New message from ${m.from}!`), h('small', {}, unread.length > 1 ? `${unread.length} new messages — tap to read` : 'Tap to read')),
      ));
    }

    // bonuses
    const daily = dailyReady()
      ? h('button', { class: 'bonus-card ready', onclick: async () => { await claimDaily(); draw(); } },
          h('div', { class: 'bonus-e spin-slow' }, '🎡'), h('div', { class: 'bonus-t' }, 'Daily Bonus'), h('div', { class: 'bonus-s' }, `Spin the wheel! Day ${streakDay()} ×${streakDay()}`))
      : h('div', { class: 'bonus-card done' },
          h('div', { class: 'bonus-e' }, '✅'), h('div', { class: 'bonus-t' }, 'Daily Bonus'), h('div', { class: 'bonus-s' }, `Collected! Day ${state.daily.streak} streak. See you tomorrow!`));
    const left = hourlyLeft();
    const hourlyS = h('div', { class: 'bonus-s' });
    const hourly = h('button', { class: 'bonus-card ' + (left ? 'wait' : 'ready'), onclick: () => {
      if (hourlyLeft()) return play('bad');
      claimHourly(hourly);
      draw();
    } }, h('div', { class: 'bonus-e' }, '💰'), h('div', { class: 'bonus-t' }, 'Free Coins'), hourlyS);
    const updHourly = () => {
      const l = hourlyLeft();
      if (!l) {
        hourlyS.textContent = `Collect ${short(hourlyAmount())}!`;
        hourly.className = 'bonus-card ready';
      } else {
        const s = Math.ceil(l / 1000);
        hourlyS.textContent = `Ready in ${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      }
    };
    updHourly();
    clearInterval(timer);
    timer = setInterval(updHourly, 1000);
    wrap.append(h('div', { class: 'bonus-row' }, daily, hourly));

    // slots
    wrap.append(h('h2', { class: 'section' }, '🎰 Slot Machines'));
    const grid = h('div', { class: 'machine-grid' });
    for (const m of MACHINES) {
      const locked = m.level > state.level;
      const isNew = !locked && m.level > 1 && !state.stats.machines[m.id];
      grid.append(h('button', {
        class: 'machine-tile' + (locked ? ' locked' : ''),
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
      h('div', { class: 'tile-lights' }),
      isNew ? h('div', { class: 'tile-new' }, 'NEW!') : null,
      h('div', { class: 'tile-icon' }, m.theme.icon),
      h('div', { class: 'tile-name' }, m.name),
      h('div', { class: 'tile-sub' }, locked ? `🔒 Level ${m.level}` : featureName(m)),
      ));
    }
    wrap.append(grid);

    wrap.append(h('h2', { class: 'section' }, '🃏 Card Games'));
    wrap.append(h('button', { class: 'sol-tile', onclick: () => { play('tap'); go('#/solitaire'); } },
      h('div', { class: 'sol-tile-cards' }, h('span', { class: 'mc' }, 'A♠'), h('span', { class: 'mc red' }, 'K♥'), h('span', { class: 'mc' }, 'Q♣')),
      h('div', {}, h('div', { class: 'tile-name' }, 'Klondike Solitaire'), h('div', { class: 'tile-sub' }, `Win ${short(solReward())} coins a game!`)),
    ));

    if (family.messages.length) {
      wrap.append(h('button', { class: 'mailbox-link', onclick: () => go('#/mail') }, `💌 Family Mailbox (${family.messages.length})`));
    }
    wrap.append(h('div', { class: 'footer-note' }, 'Just for fun — no real money, ever. 💛'));
  }

  draw();
  const onFamily = () => draw();
  addEventListener('family-loaded', onFamily);
  return () => {
    clearInterval(timer);
    removeEventListener('family-loaded', onFamily);
  };
}

function featureName(m) {
  return { freeSpins: 'Free Spins', wheel: 'Bonus Wheel', pick: 'Prize Pick', holdSpin: 'Hold & Spin Jackpots' }[m.feature.type];
}

export function renderMail(main) {
  const wrap = h('div', { class: 'mail-list' }, h('h1', { class: 'greet' }, '💌 Family Mailbox'));
  const list = [...family.messages].reverse();
  if (!list.length) wrap.append(h('p', { class: 'empty' }, 'No messages yet.'));
  for (const m of list) {
    const claimed = state.mail.claimed.includes(m.id);
    wrap.append(h('div', { class: 'letter-card' },
      h('div', { class: 'letter-from' }, `From ${m.from}`, m.date ? h('small', {}, ' · ' + niceDate(m.date)) : null),
      h('div', { class: 'letter-text' }, m.text),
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
}

export const niceDate = (d) => {
  const dt = new Date(d + 'T12:00:00');
  return isNaN(dt) ? d : dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};
