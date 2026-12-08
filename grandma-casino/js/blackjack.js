// Blackjack: get closer to 21 than the dealer without going over.
// 6-deck shoe, dealer stands on all 17s, blackjack pays 3 to 2, double on any two cards, split once.
import { state, save, spend, addCoins, track, BETS, maxBetIndex, spinXP } from './state.js';
import { h, fmt, short, modal, backBar, coinIcon } from './ui.js';
import { play } from './audio.js';
import { confetti, flyCoins, sparkleEl, coinShower } from './fx.js';
import { awardXP, refillIfNeeded } from './rewards.js';
import { gold } from './glitz.js';
import { item } from './catalog.js';

// ---------- rules (pure) ----------
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
export function newShoe(decks = 6, rnd = Math.random) {
  const s = [];
  let id = 0;
  for (let d = 0; d < decks; d++) for (let su = 0; su < 4; su++) for (let r = 1; r <= 13; r++) s.push({ r, s: su, id: id++ });
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [s[i], s[j]] = [s[j], s[i]];
  }
  return s;
}
const val = (c) => (c.r === 1 ? 11 : Math.min(10, c.r));
/** {total, soft} for a hand: aces count 11 when that doesn't bust. */
export function score(cards) {
  let t = 0;
  let aces = 0;
  for (const c of cards) {
    t += val(c);
    if (c.r === 1) aces++;
  }
  while (t > 21 && aces) {
    t -= 10;
    aces--;
  }
  return { total: t, soft: aces > 0 };
}
export const isBlackjack = (cards) => cards.length === 2 && score(cards).total === 21;
const pairRank = (cards) => (cards.length === 2 && Math.min(10, cards[0].r) === Math.min(10, cards[1].r) ? Math.min(10, cards[0].r) : 0);

/** Basic strategy advice: 'hit' | 'stand' | 'double' | 'split'. */
export function advice(cards, up, { canDouble, canSplit }) {
  const d = up.r === 1 ? 11 : Math.min(10, up.r);
  const { total, soft } = score(cards);
  const p = canSplit ? pairRank(cards) : 0;
  if (p) {
    if (p === 1 || p === 8) return 'split';
    if (p === 9 && ![7, 10, 11].includes(d)) return 'split';
    if ((p === 2 || p === 3 || p === 7) && d <= 7) return 'split';
    if (p === 6 && d <= 6) return 'split';
    if (p === 4 && (d === 5 || d === 6)) return 'split';
  }
  if (soft) {
    if (total >= 19) return 'stand';
    if (total === 18) return d <= 6 && canDouble && d >= 3 ? 'double' : d <= 8 ? 'stand' : 'hit';
    if (canDouble && ((total >= 15 && d >= 4 && d <= 6) || (total >= 13 && d >= 5 && d <= 6))) return 'double';
    return 'hit';
  }
  if (total >= 17) return 'stand';
  if (total >= 13) return d <= 6 ? 'stand' : 'hit';
  if (total === 12) return d >= 4 && d <= 6 ? 'stand' : 'hit';
  if (total === 11) return canDouble ? 'double' : 'hit';
  if (total === 10) return canDouble && d <= 9 ? 'double' : 'hit';
  if (total === 9) return canDouble && d >= 3 && d <= 6 ? 'double' : 'hit';
  return 'hit';
}

const WHY = {
  hit: 'Take another card. Your total is low enough that a new card can\'t hurt much.',
  stand: 'Keep what you have. Let the dealer take the risk of going over 21!',
  double: 'Double your bet and take exactly one more card. A great spot for it!',
  split: 'Split your pair into two hands. Two chances to win!',
};

// ---------- the table ----------
export function renderBlackjack(main) {
  document.body.classList.add('in-game');
  const st = state.stats;
  st.bjHands ??= 0;
  st.bjWins ??= 0;
  st.bjBlackjacks ??= 0;
  let shoe = newShoe();
  let betIdx = Math.min(maxBetIndex(), Math.max(0, BETS.indexOf(state.lastBet.bj ?? BETS[1])));
  if (betIdx < 0) betIdx = 1;
  let hands = []; // [{cards, bet, done, doubled, result}]
  let active = 0;
  let dealer = [];
  let holeUp = false;
  let phase = 'bet';
  let busy = false;
  let alive = true;
  const back = item(state.cardBack)?.css || '';

  const dealerRow = h('div', { class: 'bj-cards' });
  const dealerTot = h('div', { class: 'bj-total' });
  const playerArea = h('div', { class: 'bj-player' });
  const banner = h('div', { class: 'bj-banner' });
  const betNum = h('div', { class: 'bet-num' });
  const controls = h('div', { class: 'bj-controls' });
  const table = h('div', { class: 'bj-table', style: `background:${item(state.felt)?.css || ''}` },
    h('div', { class: 'bj-dealer' }, h('div', { class: 'bj-label' }, 'DEALER'), dealerRow, dealerTot),
    h('div', { class: 'bj-arc' }, 'BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17'),
    banner,
    playerArea);
  const helpBtn = h('button', { class: 'btn-round bj-help', 'aria-label': 'Help', onclick: () => help() }, '💡');
  const screen = h('div', { class: 'bj' }, backBar('Blackjack', helpBtn), table, controls);
  main.append(screen);

  function cardEl(c, faceUp = true) {
    const red = c.s === 1 || c.s === 2 ? ' red' : '';
    return h('div', { class: 'bj-card' + red + (faceUp ? ' up' : '') + (c.r > 10 ? ' court' : '') },
      h('div', { class: 'face' },
        h('div', { class: 'corner' }, h('span', { class: 'rk' }, RANKS[c.r]), h('span', { class: 'st' }, SUITS[c.s])),
        h('div', { class: 'pip' }, c.r > 10 ? '👑' : SUITS[c.s]),
        h('div', { class: 'corner br' }, h('span', { class: 'rk' }, RANKS[c.r]), h('span', { class: 'st' }, SUITS[c.s]))),
      h('div', { class: 'back', style: back }));
  }

  function draw() {
    // dealer
    dealerRow.innerHTML = '';
    dealer.forEach((c, i) => dealerRow.append(cardEl(c, i === 0 || holeUp)));
    if (dealer.length) {
      const sc = holeUp ? score(dealer) : score([dealer[0]]);
      dealerTot.textContent = holeUp ? totalTxt(dealer) : `${sc.total} + ?`;
      dealerTot.style.visibility = 'visible';
    } else dealerTot.style.visibility = 'hidden';
    // player
    playerArea.innerHTML = '';
    playerArea.classList.toggle('split', hands.length > 1);
    if (!hands.length) playerArea.append(h('div', { class: 'bj-empty' }, 'Place your bet and tap DEAL'));
    hands.forEach((hd, i) => {
      const row = h('div', { class: 'bj-cards' });
      hd.cards.forEach((c) => row.append(cardEl(c)));
      playerArea.append(h('div', { class: 'bj-hand' + (phase === 'play' && i === active && hands.length > 1 ? ' active' : '') + (hd.result ? ' r-' + hd.result : '') },
        row,
        h('div', { class: 'bj-total you' }, totalTxt(hd.cards)),
        h('div', { class: 'bj-chip' }, coinIcon(), ' ', short(hd.bet)),
        hd.result ? h('div', { class: 'bj-result' }, { win: 'WIN!', bj: 'BLACKJACK!', push: 'PUSH', lose: 'LOSE', bust: 'BUST' }[hd.result]) : null));
    });
    drawControls();
  }
  const totalTxt = (cards) => {
    const s = score(cards);
    if (isBlackjack(cards)) return 'Blackjack!';
    if (s.total > 21) return `${s.total} · Bust`;
    return s.soft && s.total < 21 ? `${s.total - 10} or ${s.total}` : String(s.total);
  };

  function drawControls() {
    controls.innerHTML = '';
    if (phase === 'bet' || phase === 'done') {
      betNum.textContent = short(BETS[betIdx]);
      controls.append(
        h('div', { class: 'bet-box' }, h('div', { class: 'bet-label' }, 'BET'),
          h('div', { class: 'bet-row' }, h('button', { class: 'btn-bet', 'aria-label': 'Lower bet', onclick: () => changeBet(-1) }, '−'), betNum, h('button', { class: 'btn-bet', 'aria-label': 'Raise bet', onclick: () => changeBet(1) }, '+'))),
        h('button', { class: 'btn btn-gold bj-deal', onclick: () => deal() }, phase === 'done' ? 'DEAL AGAIN' : 'DEAL'));
      return;
    }
    const hd = hands[active];
    const can = canActs(hd);
    const btn = (k, label, cls, fn, ok = true) => h('button', { class: `bj-act ${cls}`, disabled: !ok || busy, onclick: fn }, label);
    controls.append(h('div', { class: 'bj-acts' },
      btn('hit', 'HIT', 'hit', () => hit()),
      btn('stand', 'STAND', 'stand', () => stand()),
      btn('double', 'DOUBLE', 'dbl', () => double(), can.canDouble),
      btn('split', 'SPLIT', 'spl', () => split(), can.canSplit)));
  }
  const canActs = (hd) => ({
    canDouble: hd && hd.cards.length === 2 && !hd.splitAces && state.coins >= hd.bet,
    canSplit: hd && hands.length === 1 && pairRank(hd.cards) > 0 && state.coins >= hd.bet,
  });

  function changeBet(d) {
    if (busy) return;
    const n = betIdx + d;
    if (n < 0) return play('bad');
    if (n > maxBetIndex()) {
      play('bad');
      banner.textContent = `Bigger bets unlock as you level up!`;
      banner.className = 'bj-banner show info';
      return;
    }
    betIdx = n;
    state.lastBet.bj = BETS[betIdx];
    play('tick');
    drawControls();
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const take = () => {
    if (shoe.length < 60) shoe = newShoe();
    return shoe.pop();
  };
  async function give(cards, c) {
    cards.push(c);
    play('card');
    draw();
    await wait(380);
  }
  function say(text, cls = '') {
    banner.textContent = text;
    banner.className = 'bj-banner show ' + cls;
  }

  async function deal() {
    if (busy) return;
    const bet = BETS[betIdx];
    if (state.coins < bet) {
      if (await refillIfNeeded(bet)) return drawControls();
      play('bad');
      return say('Try a smaller bet!', 'info');
    }
    busy = true;
    spend(bet);
    st.bjHands++;
    hands = [{ cards: [], bet }];
    active = 0;
    dealer = [];
    holeUp = false;
    phase = 'play';
    banner.className = 'bj-banner';
    draw();
    await give(hands[0].cards, take());
    await give(dealer, take());
    await give(hands[0].cards, take());
    await give(dealer, take());
    busy = false;
    const pBJ = isBlackjack(hands[0].cards);
    const dBJ = isBlackjack(dealer);
    if (pBJ || dBJ) {
      hands[0].done = true;
      return finish();
    }
    draw();
  }

  async function hit() {
    if (busy) return;
    busy = true;
    const hd = hands[active];
    await give(hd.cards, take());
    busy = false;
    const t = score(hd.cards).total;
    if (t > 21) {
      play('bad');
      hd.done = true;
      return next();
    }
    if (t === 21) {
      hd.done = true;
      return next();
    }
    draw();
  }
  function stand() {
    if (busy) return;
    play('tap');
    hands[active].done = true;
    next();
  }
  async function double() {
    const hd = hands[active];
    if (busy || !canActs(hd).canDouble) return;
    busy = true;
    spend(hd.bet);
    hd.bet *= 2;
    hd.doubled = true;
    play('lock');
    await give(hd.cards, take());
    hd.done = true;
    busy = false;
    next();
  }
  async function split() {
    const hd = hands[active];
    if (busy || !canActs(hd).canSplit) return;
    busy = true;
    spend(hd.bet);
    play('lock');
    const aces = hd.cards[0].r === 1;
    hands = [{ cards: [hd.cards[0]], bet: hd.bet, splitAces: aces }, { cards: [hd.cards[1]], bet: hd.bet, splitAces: aces }];
    draw();
    await wait(250);
    await give(hands[0].cards, take());
    await give(hands[1].cards, take());
    busy = false;
    if (aces) {
      // split aces get one card each
      hands.forEach((x) => (x.done = true));
      return next();
    }
    if (score(hands[0].cards).total === 21) hands[0].done = true;
    next();
  }

  function next() {
    const i = hands.findIndex((x) => !x.done);
    if (i >= 0) {
      active = i;
      draw();
      return;
    }
    finish();
  }

  async function finish() {
    busy = true;
    phase = 'dealer';
    draw();
    await wait(300);
    holeUp = true;
    play('flip');
    draw();
    await wait(600);
    const live = hands.some((x) => score(x.cards).total <= 21) && !(hands.length === 1 && isBlackjack(hands[0].cards));
    if (live && !isBlackjack(dealer)) {
      while (score(dealer).total < 17) await give(dealer, take());
    }
    // settle
    const d = score(dealer).total;
    const dBJ = isBlackjack(dealer);
    let paid = 0;
    let wager = 0;
    for (const hd of hands) {
      const p = score(hd.cards).total;
      const pBJ = isBlackjack(hd.cards) && hands.length === 1;
      wager += hd.bet;
      if (pBJ && !dBJ) {
        hd.result = 'bj';
        paid += Math.round(hd.bet * 2.5);
      } else if (p > 21) hd.result = 'bust';
      else if (dBJ && !pBJ) hd.result = 'lose';
      else if (pBJ && dBJ) {
        hd.result = 'push';
        paid += hd.bet;
      } else if (d > 21 || p > d) {
        hd.result = 'win';
        paid += hd.bet * 2;
      } else if (p === d) {
        hd.result = 'push';
        paid += hd.bet;
      } else hd.result = 'lose';
    }
    phase = 'done';
    busy = false;
    const net = paid - wager;
    if (paid) addCoins(paid);
    if (net > 0) st.bjWins++;
    if (hands.some((x) => x.result === 'bj')) st.bjBlackjacks++;
    st.won += paid;
    st.wagered += wager;
    st.biggestWin = Math.max(st.biggestWin, net);
    track('bjHand', { bet: wager, win: paid, net });
    awardXP(spinXP(wager) * 2);
    save();
    draw();
    if (hands.some((x) => x.result === 'bj')) {
      say(`BLACKJACK! +${short(net)} 🎉`, 'win big');
      play('bigWin');
      confetti(150);
      coinShower(2, 1200);
      flyCoins(null, 14);
    } else if (net > 0) {
      say(`${d > 21 ? 'Dealer busts! ' : ''}You win ${short(net)}! 🎉`, 'win');
      play('win');
      confetti(70);
      flyCoins(null, 10);
      sparkleEl(playerArea, 18);
    } else if (net === 0) {
      say('Push. Your bet comes back. 🤝', 'info');
      play('pop');
    } else {
      say(dBJ ? 'Dealer has Blackjack. Next hand! 🍀' : hands.every((x) => x.result === 'bust') ? 'Over 21. Next hand will be luckier! 🍀' : 'Dealer wins this one. 🍀', 'lose');
      play('bad');
    }
  }

  function help() {
    play('tap');
    if (phase !== 'play') {
      modal(h('div', { class: 'ws-help' },
        h('div', { class: 'reward-title' }, 'How to play Blackjack'),
        h('p', {}, '🎯 Get closer to 21 than the dealer, without going over.'),
        h('p', {}, '🃏 Number cards count as their number. J, Q and K count 10. An Ace counts 1 or 11, whichever helps you.'),
        h('p', {}, '👆 HIT takes another card. STAND keeps what you have.'),
        h('p', {}, '💰 DOUBLE doubles your bet for exactly one more card. SPLIT turns a pair into two hands.'),
        h('p', {}, '🎉 Win pays 1 to 1. Blackjack (an Ace and a 10-card) pays 3 to 2!'),
        h('p', {}, '💡 During a hand, tap the light bulb and I\'ll suggest the best move.')));
      return;
    }
    const hd = hands[active];
    const a = advice(hd.cards, dealer[0], canActs(hd));
    const name = { hit: 'HIT', stand: 'STAND', double: 'DOUBLE', split: 'SPLIT' }[a];
    say(`💡 I'd ${name}. ${WHY[a]}`, 'info tip');
    controls.querySelector('.bj-act.' + { hit: 'hit', stand: 'stand', double: 'dbl', split: 'spl' }[a])?.classList.add('suggest');
  }

  draw();
  if (!st.bjHands) setTimeout(() => alive && help(), 500);
  return () => {
    alive = false;
    document.body.classList.remove('in-game');
    save();
  };
}
