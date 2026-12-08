// The Beauty Counter (a department-store cosmetics counter) and My Vanity, where her collection lives.
import { state, save, spend, today, addCoins } from './state.js';
import { h, fmt, short, go, modal, toast, coinIcon, backBar, avatarEl } from './ui.js';
import { play } from './audio.js';
import { confetti, sparkleEl, emojiBurst, coinShower, flyCoins } from './fx.js';
import { gold, bulbs } from './glitz.js';
import { productArt } from './beauty-art.js';

const P = (id, cat, kind, name, brand, c, price, level, desc, extra = {}) => ({ id: 'bt_' + id, cat, kind, name, brand, c, price, level, desc, ...extra });

export const BEAUTY = [
  // Lipsticks
  P('lip_red', 'lips', 'lipstick', 'Red Carpet Red', 'Palace Beauté', '#c8102e', 400_000, 1, 'The classic red every lady deserves. Never goes out of style.'),
  P('lip_pink', 'lips', 'lipstick', 'Pink Champagne', 'Palace Beauté', '#f08aa8', 450_000, 1, 'A sparkling, soft pink for any occasion.'),
  P('lip_rose', 'lips', 'lipstick', 'Rose Petal', 'Rosalind & Co.', '#d8657a', 550_000, 2, 'Just like fresh garden roses. Creamy and kind to the lips.'),
  P('lip_coral', 'lips', 'lipstick', 'Coral Sunset', 'Rosalind & Co.', '#ff6f59', 650_000, 3, 'A warm, happy coral, like a summer evening on the porch.'),
  P('lip_mauve', 'lips', 'lipstick', 'Mauve Moment', 'Velvet Bloom', '#a8577e', 800_000, 4, 'An elegant mauve with a satin finish.'),
  P('lip_berry', 'lips', 'lipstick', 'Berry Sorbet', 'Velvet Bloom', '#8e1f4f', 1_000_000, 6, 'Rich and juicy. Turns heads at the bridge table!'),
  P('lip_gold', 'lips', 'lipstick', 'Jackpot Gold Gloss', 'Maison Lumière', '#e8b34a', 1_600_000, 9, 'A shimmering golden gloss. Limited edition!', { tag: 'LIMITED' }),
  // Perfumes
  P('pf_gardenia', 'scent', 'perfume', 'Gardenia Dream', 'Rosalind & Co.', '#ffb6d0', 1_000_000, 1, 'Soft, sweet gardenia. Like a spring wedding.', { shape: 'fluted', cap: 'pearl' }),
  P('pf_lily', 'scent', 'perfume', 'Lily of the Valley', 'Velvet Bloom', '#b8f0c8', 1_400_000, 2, 'Fresh and delicate, with a hint of morning dew.', { shape: 'tall', cap: 'gold' }),
  P('pf_ocean', 'scent', 'perfume', 'Ocean Breeze', 'Maison Lumière', '#7fd0ff', 1_800_000, 4, 'Crisp sea air and sunshine in a bottle.', { shape: 'square', cap: '#e8f6ff' }),
  P('pf_rose', 'scent', 'perfume', 'Velvet Rose', 'Velvet Bloom', '#e0284f', 2_500_000, 6, 'Deep red roses and a touch of vanilla. Simply romantic.', { shape: 'heart', cap: 'gold' }),
  P('pf_monaco', 'scent', 'perfume', 'Midnight in Monaco', 'Maison Lumière', '#3a4fc0', 4_000_000, 9, 'Glamorous evenings, sparkling lights and a little mystery.', { shape: 'round', cap: 'gold', tag: 'BESTSELLER' }),
  P('pf_seven', 'scent', 'perfume', 'Lucky No. 7', 'Palace Beauté', '#ffcc33', 8_000_000, 13, 'The signature scent of Lucky Palace. Bold, golden and lucky!', { shape: 'faceted', cap: 'gold', tag: 'LIMITED' }),
  // Nail lacquers
  P('nl_ballet', 'nails', 'polish', 'Ballet Slipper', 'Palace Beauté', '#f7c6cf', 300_000, 1, 'The prettiest pale pink, ladylike and timeless.'),
  P('nl_red', 'nails', 'polish', 'Fire Engine', 'Palace Beauté', '#d0021b', 350_000, 1, 'A bold, glossy red that means business.'),
  P('nl_clover', 'nails', 'polish', 'Lucky Clover', 'Rosalind & Co.', '#2fae5a', 450_000, 3, 'A cheerful green for a lucky manicure.'),
  P('nl_champagne', 'nails', 'polish', 'Champagne Toast', 'Maison Lumière', '#e9cf9e', 550_000, 4, 'A shimmering toast to you!'),
  P('nl_plum', 'nails', 'polish', 'Plum Royale', 'Velvet Bloom', '#5b1f5e', 700_000, 6, 'Deep, regal plum, fit for a queen.'),
  P('nl_pearl', 'nails', 'polish', 'Pearl Essence', 'Maison Lumière', '#f4eee4', 900_000, 8, 'A soft pearly glow, elegant on every hand.'),
  // Face
  P('fc_powder', 'face', 'compact', 'Golden Pressed Powder', 'Palace Beauté', '#f1d2b8', 700_000, 1, 'A silky powder in a gold compact. Click!', { shape: 'star' }),
  P('fc_blush', 'face', 'compact', 'Rosy Cheeks Blush', 'Rosalind & Co.', '#f28a9b', 900_000, 2, 'A healthy, happy glow.', { shape: 'rose' }),
  P('fc_bronze', 'face', 'compact', 'Sun-Kissed Bronzer', 'Velvet Bloom', '#c98c5a', 1_200_000, 5, 'A little sunshine, any time of year.'),
  P('fc_glow', 'face', 'compact', 'Pearl Highlighter', 'Maison Lumière', '#fff1e0', 2_000_000, 10, 'Catches the light like real pearls.', { shape: 'star', tag: 'BESTSELLER' }),
  // Eyes
  P('ey_sunset', 'eyes', 'palette', 'Sunset Eye Palette', 'Velvet Bloom', ['#f6c28b', '#e98a5f', '#c4545a', '#7a3b55', '#f5e0c3', '#a8734a'], 1_200_000, 3, 'Six warm shades, from peach to plum.'),
  P('ey_garden', 'eyes', 'palette', 'Pastel Garden Palette', 'Rosalind & Co.', ['#cfe9c8', '#f7d1e0', '#d9d0f5', '#fff0b8', '#bfe3f2', '#f3c9b5'], 1_500_000, 5, 'Soft spring colors, as pretty as a flower bed.'),
  P('ey_smoky', 'eyes', 'palette', 'Evening Smoky Palette', 'Maison Lumière', ['#2b2b33', '#5a5a6e', '#8a7f99', '#c7b8d6', '#3d2b45', '#e6dff0'], 2_200_000, 8, 'For a glamorous night out.'),
  P('ey_lash', 'eyes', 'mascara', 'Flutter Lash Mascara', 'Palace Beauté', '#1a1a1a', 600_000, 2, 'Long, fluttery lashes in one sweep.'),
  // Skincare
  P('sk_cold', 'skin', 'jar', 'Classic Cold Cream', 'Rosalind & Co.', '#ffffff', 500_000, 1, 'Grandma-approved for generations. Soft as silk.', { shape: '#7fb7e6' }),
  P('sk_night', 'skin', 'jar', 'Rose Night Cream', 'Velvet Bloom', '#ffc2d4', 1_000_000, 3, 'Wake up looking refreshed and rosy.', { shape: 'gold' }),
  P('sk_serum', 'skin', 'serum', 'Golden Glow Serum', 'Maison Lumière', '#f2b23a', 1_800_000, 6, 'A few drops of liquid gold.'),
  P('sk_eye', 'skin', 'jar', 'Cucumber Eye Gel', 'Palace Beauté', '#bdf0c0', 800_000, 4, 'Cool and soothing, like a day at the spa.', { shape: '#5fbf7a' }),
  // Vanity treasures
  P('tr_brush', 'treasure', 'brushes', 'Pink Brush Set', 'Palace Beauté', '', 1_500_000, 2, 'Three soft brushes in a pretty pink cup.'),
  P('tr_puff', 'treasure', 'puff', 'Swansdown Powder Puff', 'Rosalind & Co.', '#ffd6e0', 1_200_000, 3, 'A big, fluffy puff, just like the movie stars use.'),
  P('tr_mirror', 'treasure', 'handmirror', 'Gilded Hand Mirror', 'Maison Lumière', '', 3_000_000, 7, 'Who\'s the fairest of them all? You are!'),
  P('tr_pearls', 'treasure', 'pearls', 'Triple-A Pearl Strand', 'Maison Lumière', '', 15_000_000, 12, 'A strand of perfect pearls for your vanity tray.', { tag: 'LIMITED' }),
];

export const BEAUTY_TABS = [
  { key: 'lips', name: 'Lipstick', e: '💄', set: 'Lipstick Wardrobe' },
  { key: 'scent', name: 'Perfume', e: '🌸', set: 'Perfume Collection' },
  { key: 'nails', name: 'Nails', e: '💅', set: 'Nail Lacquer Rainbow' },
  { key: 'face', name: 'Face', e: '✨', set: 'Compact Collection' },
  { key: 'eyes', name: 'Eyes', e: '👁️', set: 'Eye Artist Set' },
  { key: 'skin', name: 'Skincare', e: '🧴', set: 'Spa Day Set' },
  { key: 'treasure', name: 'Treasures', e: '💎', set: 'Vanity Treasures' },
  { key: 'vanity', name: 'Vanities', e: '🪞' },
];

export const VANITIES = [
  { id: 'cozy', name: 'Cozy Vanity', price: 0, level: 1, desc: 'A sweet wooden vanity with an oval mirror.' },
  { id: 'french', name: 'French Provincial', price: 5_000_000, level: 3, desc: 'White and gold, with curly carved legs. Très chic!' },
  { id: 'hollywood', name: 'Hollywood Star Vanity', price: 12_000_000, level: 7, desc: 'A mirror ringed with light bulbs, like a real dressing room.' },
  { id: 'royal', name: 'Royal Velvet Vanity', price: 30_000_000, level: 14, desc: 'Gold leaf, velvet stool and a crown on top. Fit for a queen!' },
];

const ADVISOR = [
  'Hello, darling! Our new lipsticks just arrived. Shall I show you?',
  'Welcome back! You look radiant today. ✨',
  'Would you like to try a spritz of our perfume? It\'s divine!',
  'Every third purchase comes with a free gift, sweetheart. 🎁',
  'Take your time, dear. Everything here is made for you.',
  'That shade would look lovely on you!',
];

const bt = () => state.beauty;
export const ownsB = (id) => bt().owned.includes(id);
export const beautyCount = () => bt().owned.filter((id) => BEAUTY.some((p) => p.id === id)).length;

function todaySpecial() {
  const pool = BEAUTY.filter((p) => !ownsB(p.id) && p.level <= state.level);
  if (!pool.length) return null;
  let x = 0;
  for (const ch of today()) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[x % pool.length];
}
const priceOf = (p) => (todaySpecial() === p ? Math.round((p.price * 0.7) / 10_000) * 10_000 : p.price);

function artEl(p, cls = 'b-art') {
  const el = h('div', { class: cls + ' kind-' + p.kind });
  el.innerHTML = productArt(p);
  return el;
}

// ---------- trying, buying ----------
async function showProduct(p, onDone) {
  play('tap');
  const own = ownsB(p.id);
  const locked = !own && p.level > state.level;
  const price = priceOf(p);
  const big = artEl(p, 'b-art big');
  const tester = h('div', { class: 'b-tester' });
  const tryBtn = h('button', { class: 'btn btn-plain b-try', onclick: () => tryIt(p, big, tester) },
    { lips: '💋 Try the tester', scent: '🌸 Try a spritz', nails: '💅 Try a swatch', face: '✨ Try a swatch', eyes: '👁️ Try a swatch', skin: '🧴 Try a sample', treasure: '✨ Take a closer look' }[p.cat]);
  const box = h('div', { class: 'b-detail' },
    p.tag ? h('div', { class: 'b-tag' }, p.tag) : null,
    big,
    h('div', { class: 'b-brand' }, p.brand),
    h('div', { class: 'b-name' }, p.name),
    h('div', { class: 'b-desc' }, p.desc),
    tester,
    tryBtn,
    own ? h('div', { class: 'b-own' }, '✓ In your vanity') : locked ? h('div', { class: 'b-own lock' }, `🔒 Arrives at Level ${p.level}`) : h('div', { class: 'b-price' }, price < p.price ? h('s', {}, short(p.price)) : null, coinIcon(), ' ', fmt(price)));
  const buttons = own || locked ? [{ label: 'Close', value: false, class: 'btn-plain' }] : [{ label: 'Not today', value: false, class: 'btn-plain' }, { label: '🛍️ I\'ll take it!', value: true }];
  const yes = await modal(box, { buttons, className: 'modal-beauty', dismissable: true });
  if (!yes) return;
  if (state.coins < price) {
    play('bad');
    await modal(`${p.name} is ${fmt(price)} coins. You need ${fmt(price - state.coins)} more. Win them in the games and come back, darling!`);
    return;
  }
  if (!spend(price)) return;
  await purchase(p);
  onDone?.();
}

function tryIt(p, big, tester) {
  if (p.cat === 'scent') {
    play('spritz');
    const r = big.getBoundingClientRect();
    for (const e of ['✨', '🌸', '💫']) emojiBurst(e, r.left + r.width / 2, r.top + r.height * 0.2, 5);
    tester.textContent = 'Mmm… simply heavenly! 🌸';
    return;
  }
  play('pop');
  sparkleEl(big, 14);
  if (p.cat === 'treasure' || p.cat === 'skin') {
    tester.textContent = p.cat === 'skin' ? 'Ooh, so smooth and soft! 🧴' : 'Absolutely stunning up close! 💎';
    return;
  }
  const colors = Array.isArray(p.c) ? p.c : [p.c];
  tester.innerHTML = '';
  const hand = h('div', { class: 'swatch-hand' });
  colors.slice(0, 3).forEach((col, i) => {
    const s = h('span', { class: 'swatch', style: `--sc:${col};animation-delay:${i * 0.15}s` });
    hand.append(s);
  });
  tester.append(hand, h('div', { class: 'swatch-note' }, p.cat === 'lips' ? 'What a beautiful color on you!' : 'Gorgeous!'));
}

async function purchase(p) {
  bt().owned.push(p.id);
  bt().buys = (bt().buys || 0) + 1;
  save();
  await bagReveal(p, 'Added to your vanity!');
  // department-store gift with purchase, every third purchase
  if (bt().buys % 3 === 0) {
    const gifts = BEAUTY.filter((x) => !ownsB(x.id) && x.price <= 1_000_000);
    const g = gifts[Math.floor(Math.random() * gifts.length)];
    if (g) {
      bt().owned.push(g.id);
      save();
      await bagReveal(g, '🎁 FREE gift with purchase!', true);
    }
  }
  await checkSets();
}

async function bagReveal(p, title, isGift = false) {
  play(isGift ? 'mail' : 'levelUp');
  const bag = h('div', { class: 'b-bag' + (isGift ? ' gift' : '') },
    h('div', { class: 'b-bag-body' }, h('span', {}, isGift ? '🎀' : 'LP')),
    h('div', { class: 'b-tissue' }),
    artEl(p, 'b-art rise'));
  confetti(90);
  setTimeout(() => sparkleEl(bag, 26), 700);
  await modal(h('div', { class: 'b-reveal' }, h('div', { class: 'b-reveal-title' }, gold(title)), bag, h('div', { class: 'b-brand' }, p.brand), h('div', { class: 'b-name' }, p.name)), {
    buttons: [{ label: isGift ? 'Thank you! 💖' : 'Lovely! 💄', value: true }],
    className: 'modal-beauty',
  });
}

async function checkSets() {
  for (const t of BEAUTY_TABS) {
    if (!t.set || bt().sets.includes(t.key)) continue;
    const items = BEAUTY.filter((p) => p.cat === t.key);
    if (!items.every((p) => ownsB(p.id))) continue;
    bt().sets.push(t.key);
    const reward = Math.round((items.reduce((a, p) => a + p.price, 0) * 0.3) / 50_000) * 50_000;
    save();
    play('bigWin');
    coinShower(3, 1600);
    confetti(150);
    await modal(h('div', { class: 'reward-box' }, h('div', { class: 'reward-title' }, `${t.e} Collection complete!`), h('div', { class: 'reward-line' }, `You collected the whole ${t.set}!`), h('div', { class: 'reward-total' }, coinIcon(), ' ', fmt(reward))), {
      buttons: [{ label: 'Collect!', value: true }],
      className: 'modal-celebrate',
    });
    addCoins(reward);
    flyCoins(null, 14);
  }
}

async function showVanity(v, onDone) {
  play('tap');
  const own = bt().vanities.includes(v.id);
  const locked = !own && v.level > state.level;
  const using = bt().vanity === v.id;
  const pic = vanityScene(v.id, true);
  const box = h('div', { class: 'b-detail' }, pic, h('div', { class: 'b-name' }, v.name), h('div', { class: 'b-desc' }, v.desc),
    using ? h('div', { class: 'b-own' }, '✓ In your home') : own ? null : locked ? h('div', { class: 'b-own lock' }, `🔒 Arrives at Level ${v.level}`) : h('div', { class: 'b-price' }, coinIcon(), ' ', fmt(v.price)));
  const buttons = using || locked ? [{ label: 'Close', value: false, class: 'btn-plain' }] : own ? [{ label: 'Close', value: false, class: 'btn-plain' }, { label: 'Use this vanity', value: true }] : [{ label: 'Not today', value: false, class: 'btn-plain' }, { label: '🛍️ I\'ll take it!', value: true }];
  const yes = await modal(box, { buttons, className: 'modal-beauty', dismissable: true });
  if (!yes) return;
  if (!own) {
    if (state.coins < v.price) {
      play('bad');
      await modal(`The ${v.name} is ${fmt(v.price)} coins. You need ${fmt(v.price - state.coins)} more.`);
      return;
    }
    if (!spend(v.price)) return;
    bt().vanities.push(v.id);
    confetti(120);
    play('levelUp');
    toast(`🪞 The ${v.name} is in your home!`);
  }
  bt().vanity = v.id;
  save();
  onDone?.();
}

// ---------- the counter ----------
export function renderBeauty(main, tab = 'lips') {
  const wrap = h('div', { class: 'beauty' }, backBar('', h('button', { class: 'btn-back b-vanity-link', onclick: () => { play('tap'); go('#/vanity'); } }, '🪞 My Vanity')));
  wrap.querySelector('.back-title').remove();
  const sign = h('div', { class: 'b-sign' },
    h('div', { class: 'b-awning' }),
    h('div', { class: 'b-sign-plate' }, h('div', { class: 'b-sign-small' }, 'LUCKY PALACE · FIRST FLOOR'), gold('THE BEAUTY COUNTER', 'big'), h('div', { class: 'b-sign-small' }, 'Cosmetics · Fragrance · Treasures')));
  bulbs(sign, { x: 12, y: 4, inset: 4 });
  const advisor = h('div', { class: 'b-advisor' }, h('div', { class: 'b-advisor-face' }, '💁‍♀️'), h('div', { class: 'b-advisor-say' }, h('b', {}, 'Colette, your beauty advisor'), h('span', {}, ADVISOR[Math.floor(Math.random() * ADVISOR.length)])));
  const gwp = h('div', { class: 'b-gwp' });
  const left = 3 - ((bt().buys || 0) % 3);
  gwp.append(h('span', {}, '🎁 Free gift with purchase: '), ...[0, 1, 2].map((i) => h('span', { class: 'gwp-dot' + (i < 3 - left ? ' on' : '') })), h('small', {}, left === 1 ? ' Your next purchase comes with a gift!' : ` ${left} more purchases`));
  wrap.append(sign, advisor, gwp);

  const sp = todaySpecial();
  if (sp) {
    wrap.append(h('button', { class: 'b-special', onclick: () => showProduct(sp, redraw) }, artEl(sp, 'b-art small'),
      h('div', {}, h('div', { class: 'b-special-t' }, '⭐ TODAY\'S SPECIAL · 30% OFF'), h('div', { class: 'b-name' }, sp.name), h('div', { class: 'b-price' }, h('s', {}, short(sp.price)), coinIcon(), ' ', short(priceOf(sp))))));
  }

  wrap.append(h('div', { class: 'tabs b-tabs' }, BEAUTY_TABS.map((t) => h('button', { class: 'tab' + (t.key === tab ? ' on' : ''), onclick: () => { play('tap'); go('#/beauty/' + t.key); } }, h('span', { class: 'tab-e' }, t.e), t.name))));
  const counter = h('div', { class: 'b-counter' });
  wrap.append(counter);
  function redraw() {
    main.innerHTML = '';
    renderBeauty(main, tab);
  }
  if (tab === 'vanity') {
    for (const v of VANITIES) {
      const own = bt().vanities.includes(v.id);
      counter.append(h('button', { class: 'b-item vanity-item' + (!own && v.level > state.level ? ' locked' : ''), onclick: () => showVanity(v, redraw) },
        vanityScene(v.id, true), h('div', { class: 'b-name' }, v.name),
        bt().vanity === v.id ? h('div', { class: 'b-act own' }, '✓ In use') : own ? h('div', { class: 'b-act own' }, 'Owned') : v.level > state.level ? h('div', { class: 'b-act lock' }, `🔒 Level ${v.level}`) : h('div', { class: 'b-act' }, coinIcon(), ' ', short(v.price))));
    }
  } else {
    const t = BEAUTY_TABS.find((x) => x.key === tab);
    const items = BEAUTY.filter((p) => p.cat === tab);
    const have = items.filter((p) => ownsB(p.id)).length;
    counter.append(h('div', { class: 'b-setline' }, `${t.set}: ${have} of ${items.length} collected`, bt().sets.includes(tab) ? ' ✅' : ` · Collect them all for a bonus!`));
    for (const p of items) {
      const own = ownsB(p.id);
      const locked = !own && p.level > state.level;
      counter.append(h('button', { class: 'b-item' + (locked ? ' locked' : '') + (own ? ' owned' : ''), onclick: () => showProduct(p, redraw) },
        p.tag ? h('div', { class: 'b-ribbon' }, p.tag) : null,
        artEl(p), h('div', { class: 'b-glass' }),
        h('div', { class: 'b-brand' }, p.brand), h('div', { class: 'b-name' }, p.name),
        own ? h('div', { class: 'b-act own' }, '✓ In my vanity') : locked ? h('div', { class: 'b-act lock' }, `🔒 Level ${p.level}`) : h('div', { class: 'b-act' + (state.coins >= priceOf(p) ? '' : ' dim') }, coinIcon(), ' ', short(priceOf(p)))));
    }
  }
  wrap.append(h('button', { class: 'btn btn-gold wide', onclick: () => go('#/vanity') }, '🪞 See My Vanity'));
  main.append(wrap);
}

// ---------- My Vanity ----------
export function vanityScene(style, mini = false) {
  const el = h('div', { class: `vanity v-${style}` + (mini ? ' mini' : '') },
    h('div', { class: 'v-mirror' }, h('div', { class: 'v-glass' }, h('div', { class: 'v-shine' }))),
    h('div', { class: 'v-top' }),
    h('div', { class: 'v-body' }, h('span', { class: 'v-drawer' }), h('span', { class: 'v-drawer' })),
    h('div', { class: 'v-legs' }));
  if (style === 'hollywood') bulbs(el.querySelector('.v-mirror'), { x: 6, y: 5 });
  if (style === 'royal') el.querySelector('.v-mirror').append(h('div', { class: 'v-crown' }, '👑'));
  return el;
}

export function renderVanity(main) {
  const own = BEAUTY.filter((p) => ownsB(p.id));
  const who = state.name ? `${state.name}'s` : 'My';
  const wrap = h('div', { class: 'vanity-page' }, h('h1', { class: 'greet' }, `🪞 ${who} Vanity`),
    h('div', { class: 'home-stats' }, h('span', {}, `${own.length} of ${BEAUTY.length} beauty treasures`), h('span', {}, `${bt().sets.length} collections complete`)));
  const scene = vanityScene(bt().vanity || 'cozy');
  // her own reflection smiles back from the mirror
  scene.querySelector('.v-glass').append(h('div', { class: 'v-reflect' }, avatarEl(90)));
  // the newest favorites sit right on the vanity top
  const top = h('div', { class: 'v-tray' });
  for (const p of own.slice(-7)) top.append(productBtn(p));
  if (!own.length) top.append(h('div', { class: 'v-empty' }, 'Your vanity is waiting for its first treasure! 💄'));
  scene.querySelector('.v-top').append(top);
  wrap.append(scene, h('p', { class: 'home-tip' }, 'Tap your treasures to enjoy them!'));
  for (const t of BEAUTY_TABS.filter((x) => x.set)) {
    const items = BEAUTY.filter((p) => p.cat === t.key);
    const shelf = h('div', { class: 'v-shelf' });
    for (const p of items) shelf.append(ownsB(p.id) ? productBtn(p) : h('button', { class: 'v-ghost', 'aria-label': 'Not collected yet', onclick: () => go('#/beauty/' + t.key) }, artEl(p, 'b-art'), h('span', {}, '?')));
    wrap.append(h('div', { class: 'v-shelf-wrap' }, h('div', { class: 'v-shelf-title' }, `${t.e} ${t.set}`, h('small', {}, ` ${items.filter((p) => ownsB(p.id)).length}/${items.length}`, bt().sets.includes(t.key) ? ' ✅' : '')), shelf));
  }
  wrap.append(h('button', { class: 'btn btn-gold wide', onclick: () => go('#/beauty') }, '💄 Visit the Beauty Counter'));
  main.append(wrap);
}

function productBtn(p) {
  const el = h('button', { class: 'v-prod', 'aria-label': p.name, onclick: () => {
    el.classList.remove('wiggle');
    void el.offsetWidth;
    el.classList.add('wiggle');
    const r = el.getBoundingClientRect();
    if (p.cat === 'scent') {
      play('spritz');
      emojiBurst('🌸', r.left + r.width / 2, r.top, 5);
    } else {
      play('pop');
      emojiBurst(p.cat === 'lips' ? '💋' : '✨', r.left + r.width / 2, r.top, 4);
    }
    toast(`${p.name} · ${p.brand}`, 1800);
  } }, artEl(p));
  return el;
}
