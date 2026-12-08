// Shop, My Home and Profile screens.
import { state, save, spend, owns, grant, xpToNext } from './state.js';
import { h, fmt, short, go, modal, toast, avatarEl, coinIcon } from './ui.js';
import { play } from './audio.js';
import { setMusic, nextSong, currentSong, onSongChange, refreshMusic } from './music.js';
import { sparkleEl, confetti, emojiBurst } from './fx.js';
import { CATALOG, SHOP_TABS, HOME_SLOTS, item } from './catalog.js';
import { family } from './family.js';
import { BEAUTY, beautyCount, vanityScene } from './beauty.js';

function equipped(it) {
  if (it.cat === 'avatar') return state.avatar === it.id;
  if (it.cat === 'frame') return state.frame === it.id;
  if (it.cat === 'cardback') return state.cardBack === it.id;
  if (it.cat === 'felt') return state.felt === it.id;
  if (it.cat === 'home') return state.home[it.slot] === it.id;
  return false;
}
function equip(it) {
  if (it.cat === 'avatar') state.avatar = it.id;
  if (it.cat === 'frame') state.frame = it.id;
  if (it.cat === 'cardback') state.cardBack = it.id;
  if (it.cat === 'felt') state.felt = it.id;
  if (it.cat === 'home') state.home[it.slot] = it.id;
  save();
  document.dispatchEvent(new Event('equip'));
}

function preview(it) {
  if (it.cat === 'avatar') return avatarEl(64, it.id, state.frame);
  if (it.cat === 'frame') return avatarEl(64, state.avatar, it.id);
  if (it.cat === 'cardback') return h('div', { class: 'prev-card', style: it.css });
  if (it.cat === 'felt') return h('div', { class: 'prev-felt', style: `background:${it.css}` }, h('span', {}, 'A♠'));
  if (it.slot === 'room') return h('div', { class: 'prev-room', style: `background:${it.wall}` }, h('span', {}, it.e));
  if (it.img) return h('div', { class: 'prev-emoji' }, h('img', { class: 'prev-img', src: it.img, alt: it.name }));
  return h('div', { class: 'prev-emoji' }, it.e);
}

export async function buy(it, el) {
  if (owns(it.id)) {
    equip(it);
    play('pop');
    return true;
  }
  if (it.level > state.level) {
    play('bad');
    modal(`${it.name} unlocks at Level ${it.level}. You're Level ${state.level} — keep playing!`);
    return false;
  }
  if (state.coins < it.price) {
    play('bad');
    modal(`${it.name} costs ${fmt(it.price)} coins. You need ${fmt(it.price - state.coins)} more. Win them in the games!`);
    return false;
  }
  const ok = await modal(h('div', { class: 'buy-box' }, preview(it), h('div', { class: 'modal-title' }, it.name), h('div', { class: 'buy-price' }, coinIcon(), ' ', fmt(it.price))), {
    buttons: [{ label: 'Not now', value: false, class: 'btn-plain' }, { label: 'Buy it!', value: true }],
  });
  if (!ok || !spend(it.price)) return false;
  grant(it.id);
  equip(it);
  play('levelUp');
  if (el) sparkleEl(el, 24);
  confetti(70);
  toast(`🎉 ${it.name} is yours!`);
  return true;
}

export function renderShop(main, tab = 'home') {
  const wrap = h('div', { class: 'shop' }, h('h1', { class: 'greet' }, '🛍️ Treasure Shop'));
  const tabs = h('div', { class: 'tabs' }, SHOP_TABS.map((t) => h('button', { class: 'tab' + (t.key === tab ? ' on' : ''), onclick: () => { play('tap'); go('#/shop/' + t.key); } }, h('span', { class: 'tab-e' }, t.e), t.name)));
  wrap.append(h('button', { class: 'beauty-banner', onclick: () => { play('tap'); go('#/beauty'); } },
    h('span', { class: 'bb-e' }, '💄'), h('span', {}, h('b', {}, 'The Beauty Counter'), h('small', {}, 'Lipsticks, perfumes & pretty treasures')), h('span', { class: 'bb-go' }, '›')));
  wrap.append(tabs);
  const grid = h('div', { class: 'shop-grid' });
  const draw = () => {
    grid.innerHTML = '';
    let list = CATALOG.filter((i) => i.cat === tab);
    for (const it of list) {
      const own = owns(it.id);
      const locked = !own && it.level > state.level;
      const eq = equipped(it);
      let action;
      if (eq) action = h('div', { class: 'shop-act inuse' }, '✓ In use');
      else if (own) action = h('div', { class: 'shop-act use' }, 'Use');
      else if (locked) action = h('div', { class: 'shop-act lock' }, `🔒 Level ${it.level}`);
      else action = h('div', { class: 'shop-act price' + (state.coins >= it.price ? '' : ' dim') }, coinIcon(), ' ', short(it.price));
      const card = h('button', { class: 'shop-item' + (locked ? ' locked' : '') + (eq ? ' eq' : ''), onclick: async () => { if (await buy(it, card)) draw(); } },
        h('div', { class: 'shop-prev' }, preview(it)),
        h('div', { class: 'shop-name' }, it.name),
        it.slot ? h('div', { class: 'shop-slot' }, HOME_SLOTS.find((s) => s.slot === it.slot)?.name) : null,
        action);
      grid.append(card);
    }
  };
  draw();
  wrap.append(grid);
  if (tab === 'home') wrap.append(h('button', { class: 'btn btn-gold wide', onclick: () => go('#/home') }, '🏡 Go see My Home'));
  main.append(wrap);
}

// ---------- My Home ----------
export function homeValue() {
  return state.owned.reduce((a, id) => a + (item(id)?.price || 0), 0);
}

export function renderHome(main) {
  const room = item(state.home.room) || item('room_cottage');
  const who = state.name || family.grandmaName || 'My';
  const title = state.homeName || `${who}${who === 'My' ? '' : "'s"} ${room.title}`;
  const it = (slot) => item(state.home[slot]);
  const spot = (slot, cls) => {
    const x = it(slot);
    if (!x) return h('button', { class: `spot ${cls} empty`, onclick: () => go('#/shop/home') }, '+');
    const el = h('button', { class: `spot ${cls}`, onclick: () => {
      el.classList.remove('wiggle');
      void el.offsetWidth;
      el.classList.add('wiggle');
      play('pop');
      const r = el.getBoundingClientRect();
      if (x.sound) {
        const bub = h('div', { class: 'speech' }, x.sound);
        el.append(bub);
        setTimeout(() => bub.remove(), 1600);
      }
      emojiBurst(slot === 'pet' ? '❤️' : '✨', r.left + r.width / 2, r.top + 10, 5);
    } }, h('span', { class: 'spot-e' }, x.e));
    return el;
  };
  const view = it('window');
  const scene = h('div', { class: 'room' + (room.dark ? ' dark' : ''), style: `--wall:${room.wall};--floor:${room.floor}` },
    h('div', { class: 'wall' },
      h('div', { class: 'window' + (view ? '' : ' plain') }, view ? h('span', { class: 'view-e' }, view.e) : h('span', { class: 'view-e dim' }, '☁️'), h('div', { class: 'win-bars' })),
      spot('wall', 'on-wall'),
      spot('light', 'light')),
    h('div', { class: 'floor' },
      spot('sofa', 'sofa'),
      spot('table', 'table'),
      spot('plant', 'plant'),
      spot('music', 'music'),
      spot('pet', 'pet')),
    h('div', { class: 'drive' }, spot('ride', 'ride')));

  const filled = HOME_SLOTS.filter((s) => state.home[s.slot]).length;
  const wrap = h('div', { class: 'home' },
    h('h1', { class: 'greet', onclick: async () => {
      const inp = h('input', { class: 'fam-input', value: title });
      const ok = await modal(h('div', {}, h('div', { class: 'modal-title' }, 'Name your home'), inp), { buttons: [{ label: 'Cancel', value: false, class: 'btn-plain' }, { label: 'Save', value: true }] });
      if (ok) {
        state.homeName = inp.value.trim();
        save();
        main.innerHTML = '';
        renderHome(main);
      }
    } }, '🏡 ', title, h('span', { class: 'edit-pen' }, ' ✏️')),
    h('div', { class: 'home-stats' }, h('span', {}, `Home value: `, coinIcon(), ' ', short(homeValue())), h('span', {}, `${filled} of ${HOME_SLOTS.length} spots decorated`)),
    scene,
    h('p', { class: 'home-tip' }, 'Tap your things to play with them! Tap a + to decorate.'),
    h('button', { class: 'vanity-card', onclick: () => { play('tap'); go('#/vanity'); } },
      vanityScene(state.beauty.vanity || 'cozy', true),
      h('span', {}, h('b', {}, '🪞 My Vanity'), h('small', {}, `${beautyCount()} of ${BEAUTY.length} beauty treasures`)), h('span', { class: 'bb-go' }, '›')),
    h('div', { class: 'slot-row' }, HOME_SLOTS.map((s) => {
      const owned = CATALOG.filter((i) => i.slot === s.slot && owns(i.id));
      return h('button', { class: 'slot-pick', onclick: () => pickFor(s, owned, main) }, h('span', { class: 'tab-e' }, it(s.slot)?.e || s.e), s.name, h('small', {}, `${owned.length} owned`));
    })),
    h('button', { class: 'btn btn-gold wide', onclick: () => go('#/shop/home') }, '🛍️ Shop for my home'));
  main.append(wrap);
}

async function pickFor(s, owned, main) {
  play('tap');
  if (!owned.length) {
    go('#/shop/home');
    return;
  }
  const v = await modal(h('div', {}, h('div', { class: 'modal-title' }, `Choose: ${s.name}`),
    h('div', { class: 'pick-owned' }, owned.map((i) => h('button', { class: 'owned-btn' + (state.home[s.slot] === i.id ? ' on' : ''), onclick: (e) => e.currentTarget.closest('.modal')._close(i.id) }, h('span', { class: 'tab-e' }, i.e), i.name)))), {
    buttons: [s.slot !== 'room' && state.home[s.slot] ? { label: 'Remove', value: '__none', class: 'btn-plain' } : null, { label: 'Close', value: null, class: 'btn-plain' }].filter(Boolean),
    dismissable: true,
  });
  if (v === '__none') delete state.home[s.slot];
  else if (v) state.home[s.slot] = v;
  else return;
  save();
  play('pop');
  main.innerHTML = '';
  renderHome(main);
}

// ---------- Profile ----------
export function renderProfile(main) {
  const nowName = h('b', {}, currentSong());
  onSongChange((n) => { nowName.textContent = n; });
  const st = state.stats;
  const nameShown = state.name || family.grandmaName || 'Player';
  const wrap = h('div', { class: 'profile' },
    h('div', { class: 'prof-top' }, avatarEl(120), h('div', { class: 'prof-name' }, nameShown), h('div', { class: 'prof-lvl' }, `Level ${state.level} · ${fmt(state.xp)} / ${fmt(xpToNext(state.level))} XP`)),
    h('div', { class: 'prof-row' },
      h('button', { class: 'btn btn-gold', onclick: () => go('#/shop/avatar') }, '🙂 Change picture'),
      h('button', { class: 'btn btn-gold', onclick: () => go('#/shop/frame') }, '🖼️ Change frame')),
    h('div', { class: 'prof-stats' },
      h('div', {}, h('b', {}, short(st.biggestWin)), h('small', {}, 'Biggest win')),
      h('div', {}, h('b', {}, fmt(st.features)), h('small', {}, 'Bonus games')),
      h('div', {}, h('b', {}, fmt(st.solWon)), h('small', {}, 'Solitaire wins')),
      h('div', {}, h('b', {}, fmt(state.owned.length - 5)), h('small', {}, 'Treasures'))),
    h('h2', { class: 'section' }, '⚙️ Settings'),
    h('div', { class: 'prof-set' },
      h('div', { class: 'set-label' }, 'Text size'),
      h('div', { class: 'seg' }, [['large', 'Large'], ['xlarge', 'Bigger'], ['huge', 'Biggest']].map(([v, t]) => h('button', { class: state.settings.textSize === v ? 'on' : '', onclick: () => { state.settings.textSize = v; save(); document.documentElement.dataset.text = v; main.innerHTML = ''; renderProfile(main); } }, t)))),
    h('div', { class: 'prof-set' },
      h('div', { class: 'set-label' }, 'Sound'),
      h('div', { class: 'seg' }, [[true, '🔊 On'], [false, '🔇 Off']].map(([v, t]) => h('button', { class: state.settings.sound === v ? 'on' : '', onclick: () => { state.settings.sound = v; save(); refreshMusic(); main.innerHTML = ''; renderProfile(main); play('tap'); } }, t)))),
    h('div', { class: 'prof-set' },
      h('div', { class: 'set-label' }, 'Music'),
      h('div', { class: 'seg' }, [[true, '🎵 On'], [false, '🔇 Off']].map(([v, t]) => h('button', { class: state.settings.music === v ? 'on' : '', onclick: () => { setMusic(v); main.innerHTML = ''; renderProfile(main); play('tap'); } }, t)))),
    h('div', { class: 'prof-set' },
      h('div', { class: 'set-label' }, 'Visits from the pups 🐶'),
      h('div', { class: 'seg' }, [[true, '🐾 On'], [false, 'Off']].map(([v, t]) => h('button', { class: state.settings.baci === v ? 'on' : '', onclick: () => { state.settings.baci = v; save(); main.innerHTML = ''; renderProfile(main); play(v ? 'woof' : 'tap'); } }, t)))),
    state.settings.music ? h('div', { class: 'now-playing' },
      h('span', {}, '🎶 Now playing: ', nowName),
      h('button', { class: 'btn btn-plain', onclick: () => { play('tap'); nextSong(); } }, 'Next song ⏭')) : null,
    h('div', { class: 'footer-note' }, 'Lucky Palace is just for fun. There is nothing to buy with real money — ever. 💛'),
    h('button', { class: 'family-link', onclick: () => go('#/family') }, '🔒 Family Corner'));
  main.append(wrap);
  void toast;
}
