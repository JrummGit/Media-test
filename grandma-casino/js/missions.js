// Daily Missions: three new goals every day, each with a treasure chest. Finish all three for a Master Chest.
import { state, save, addCoins, onTrack, today } from './state.js';
import { h, short, toast, backBar, coinIcon } from './ui.js';
import { play } from './audio.js';
import { flyCoins, confetti } from './fx.js';
import { openChest, gold, chestSVG, bulbs } from './glitz.js';
import { MACHINES } from './slots/machines.js';

const POOL = [
  { type: 'spins', e: '🎰', goals: [40, 60, 100], text: (g) => `Spin any slot machine ${g} times` },
  { type: 'feature', e: '🎁', goals: [1, 2, 3], text: (g) => `Win ${g} bonus game${g > 1 ? 's' : ''} (free spins, wheels & more)` },
  { type: 'winCoins', e: '💰', goals: [20, 50, 100], text: (g) => `Win ${short(g * baseBet())} coins on the slots` },
  { type: 'bigWin', e: '🤩', goals: [1, 2], text: (g) => `Get ${g} BIG WIN${g > 1 ? 's' : ''} or better` },
  { type: 'solWin', e: '🃏', goals: [1, 2], text: (g) => `Win ${g} game${g > 1 ? 's' : ''} of Solitaire` },
  { type: 'wordWin', e: '🔤', goals: [1, 2], text: (g) => `Solve ${g} Word Search puzzle${g > 1 ? 's' : ''}` },
  { type: 'artDone', e: '🎨', goals: [1], text: () => 'Finish a painting in the Art Room' },
  { type: 'bjWin', e: '♠️', goals: [3, 5, 8], text: (g) => `Win ${g} hands of Blackjack` },
  { type: 'machines', e: '🎡', goals: [2, 3], text: (g) => `Play ${g} different slot machines` },
  { type: 'bet', e: '🪙', goals: [50, 100, 200], text: (g) => `Bet a total of ${short(g * baseBet())} coins` },
];

const baseBet = () => [10000, 10000, 25000, 25000, 50000, 50000, 100000][Math.min(6, Math.floor(state.level / 3))];
const rewardFor = (tier) => Math.round((400_000 + state.level * 120_000) * (1 + tier * 0.5) / 1000) * 1000;

function seeded(str) {
  let x = 0;
  for (const c of str) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function ensureMissions() {
  const d = today();
  if (state.missions.day === d && state.missions.list.length) return state.missions.list;
  const rnd = seeded(d);
  const types = POOL.slice();
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  // always include a slot-spinning mission, plus two others
  const chosen = [POOL[0], ...types.filter((t) => t.type !== 'spins').slice(0, 2)];
  state.missions = {
    day: d,
    masterClaimed: false,
    list: chosen.map((t) => {
      const tier = Math.floor(rnd() * t.goals.length);
      const goal = t.goals[tier];
      return { type: t.type, goal, tier, progress: 0, seen: [], reward: rewardFor(tier), text: t.text(goal), e: t.e, claimed: false };
    }),
  };
  save();
  return state.missions.list;
}

onTrack((type, data) => {
  const list = ensureMissions();
  let changed = false;
  for (const m of list) {
    if (m.progress >= m.goal) continue;
    const before = m.progress;
    if (type === 'spin') {
      if (m.type === 'spins') m.progress++;
      if (m.type === 'winCoins') m.progress += (data.win || 0) / baseBet();
      if (m.type === 'bet') m.progress += data.bet / baseBet();
      if (m.type === 'machines' && !m.seen.includes(data.machine)) {
        m.seen.push(data.machine);
        m.progress = m.seen.length;
      }
    }
    if (type === 'feature' && m.type === 'feature') m.progress++;
    if (type === 'bigWin' && m.type === 'bigWin') m.progress++;
    if (type === 'solWin' && m.type === 'solWin') m.progress++;
    if (type === 'wordWin' && m.type === 'wordWin') m.progress++;
    if (type === 'artDone' && m.type === 'artDone') m.progress++;
    if (type === 'bjHand') {
      if (m.type === 'bjWin' && data.net > 0) m.progress++;
      if (m.type === 'bet') m.progress += data.bet / baseBet();
      if (m.type === 'winCoins') m.progress += (data.win || 0) / baseBet();
    }
    if (m.progress !== before) {
      changed = true;
      m.progress = Math.min(m.goal, m.progress);
      if (m.progress >= m.goal) {
        play('levelUp');
        confetti(60);
        toast(`✅ Mission complete! Open your chest in Missions`);
      }
    }
  }
  if (changed) save();
});

export const missionsReady = () => ensureMissions().filter((m) => m.progress >= m.goal && !m.claimed).length + (masterReady() ? 1 : 0);
const masterReady = () => ensureMissions().every((m) => m.claimed) && !state.missions.masterClaimed;
export const missionsDone = () => ensureMissions().filter((m) => m.progress >= m.goal).length;

export function renderMissions(main) {
  const list = ensureMissions();
  const wrap = h('div', { class: 'missions' }, backBar(''));
  const hero = h('div', { class: 'mission-hero' }, gold('DAILY MISSIONS', 'big'), h('div', { class: 'mh-sub' }, 'New missions every day! Finish all 3 for the Master Chest.'));
  bulbs(hero, { x: 12, y: 4 });
  wrap.append(hero);
  const draw = () => {
    wrap.querySelectorAll('.mission,.master').forEach((e) => e.remove());
    for (const m of list) {
      const done = m.progress >= m.goal;
      const pct = Math.min(100, (m.progress / m.goal) * 100);
      const row = h('div', { class: 'mission' + (done ? ' done' : '') + (m.claimed ? ' claimed' : '') },
        h('div', { class: 'm-e' }, m.e),
        h('div', { class: 'm-body' },
          h('div', { class: 'm-text' }, m.text),
          h('div', { class: 'm-bar' }, h('div', { class: 'm-fill', style: `width:${pct}%` }), h('span', { class: 'm-num' }, `${Math.floor(m.progress)} / ${m.goal}`)),
          h('div', { class: 'm-reward' }, 'Reward: ', coinIcon(), ' ', short(m.reward))),
        m.claimed ? h('div', { class: 'm-check' }, '✅') : done ? h('button', { class: 'btn btn-gold m-claim', onclick: async () => {
          await openChest({ title: 'Mission Chest!', amount: m.reward });
          m.claimed = true;
          state.stats.missionsDone++;
          state.stats.chests++;
          addCoins(m.reward);
          flyCoins(null, 16);
          save();
          draw();
        } }, 'Open!') : h('div', { class: 'm-lock' }, chestSVG(54)));
      wrap.append(row);
    }
    const all = list.every((m) => m.claimed);
    const masterAmt = list.reduce((a, m) => a + m.reward, 0) * 2;
    const master = h('div', { class: 'master' + (all && !state.missions.masterClaimed ? ' ready' : '') },
      chestSVG(90),
      h('div', {}, h('div', { class: 'm-text' }, state.missions.masterClaimed ? 'Master Chest opened! See you tomorrow 💛' : 'Master Chest'), h('div', { class: 'm-reward' }, coinIcon(), ' ', short(masterAmt))),
      all && !state.missions.masterClaimed ? h('button', { class: 'btn btn-gold m-claim', onclick: async () => {
        await openChest({ title: 'MASTER CHEST!', amount: masterAmt, lines: ['You finished every mission today!'] });
        state.missions.masterClaimed = true;
        state.stats.chests++;
        addCoins(masterAmt);
        flyCoins(null, 20);
        save();
        draw();
      } }, 'Open!') : null);
    wrap.append(master);
  };
  draw();
  wrap.append(h('div', { class: 'footer-note' }, `Tip: try ${MACHINES.find((m) => m.level <= state.level && !state.stats.machines[m.id])?.name || 'a new machine'} today!`));
  main.append(wrap);
}
