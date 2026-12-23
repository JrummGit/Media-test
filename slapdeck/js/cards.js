// Every card in the game. You play cards between shifts, then watch.
//   play(c)  runs as the shift starts
//   on/fire  waits for a moment in the shift, then fires once:
//            gain (you take the puck off them), threat (they carry it into your end),
//            press (a defender closes on your puck carrier), near (you close on theirs)
//   aim      you choose which of your skaters gets it; `{s}` in the text is that skater
// c = { S match, t your team, o other team, sk chosen skater, u upgraded, A sim helpers }
export const CARDS = {
  // Hits
  charge: { name: 'Shoulder Charge', icon: 'fist', cost: 1, kind: 'hit', rare: 0, aim: 1, text: 'One skater charges down the puck and floors the first person they hit.', up: 'One skater charges down the puck all shift, flooring everyone they hit.',
    play: ({ sk, u }) => { sk.fl.hunt = u ? 99 : 1; sk.fl.slam = u ? 99 : 1; } },
  train: { name: 'Freight Train', icon: 'train', cost: 2, kind: 'hit', rare: 0, text: 'Your team hits more, and every check floors someone.', up: 'Your team hits more, and every check floors someone.', upCost: 1,
    play: ({ S, t, A }) => { A.buff(S, t, 'slam', 1); A.buff(S, t, 'check', 1.25); S.T[t].fl.rough = 1; } },
  chirp: { name: 'Chirp', icon: 'talk', cost: 0, kind: 'hit', rare: 0, text: 'Opponents gain 20 Grudge. You gain 1 Hype.', up: 'Opponents gain 35 Grudge. You gain 2 Hype.',
    play: ({ S, t, o, sk, u, A }) => { A.grudge(S, o, u ? 35 : 20); A.hype(S, t, u ? 2 : 1); A.chirp(S, sk); } },
  gloves: { name: 'Drop the Gloves', icon: 'glove', cost: 1, kind: 'hit', rare: 1, aim: 1, text: 'Pick a fight. Win it to fire up your whole team.', up: 'Pick a fight and land the first punch. Win to fire up.',
    play: ({ sk, u }) => { sk.fl.brawl = u ? 2 : 1; } },
  code: { name: 'Enforcer’s Code', icon: 'skull', cost: 2, kind: 'power', sty: 'hit', rare: 1, text: 'All game: checks hit 35% harder, +25 fight health.', up: 'All game: checks hit 50% harder, +40 fight health.',
    play: ({ S, t, u, A }) => { A.keep(S, t, 'check', u ? 1.5 : 1.35); A.keep(S, t, 'fight', u ? 40 : 25); } },
  slash: { name: 'Slash', icon: 'stick', cost: 0, kind: 'hit', rare: 0, text: 'Chop down their puck carrier. 25% chance of a penalty.', up: 'Chop down their puck carrier. 10% chance of a penalty.',
    on: 'near', fire: ({ S, sk, u, A }) => { const v = A.carrier(S); if (v) A.floor(S, v, 170); if (A.rnd(S) < (u ? 0.1 : 0.25)) A.box(S, sk, 10, 'Slashing!'); } },
  quake: { name: 'Ground Pound', icon: 'burst', cost: 2, kind: 'hit', rare: 2, text: 'When they carry it into your end, floor all of them.', up: 'When they carry it into your end, floor all of them.', upCost: 1,
    on: 'threat', fire: ({ S, o, sk, A }) => { A.ring(S, sk.x, sk.y, 120); for (const v of A.on(S, o)) A.floor(S, v, 100); } },
  payback: { name: 'Payback', icon: 'flame', cost: 1, kind: 'hit', rare: 1, text: 'The more Grudge you have, the harder you hit.', up: 'As before, and you gain 20 Grudge first.',
    play: ({ S, t, u, A }) => { if (u) A.grudge(S, t, 20); S.T[t].fl.rough = 1; A.buff(S, t, 'check', 1.15 + S.T[t].grudge / 55); } },
  message: { name: 'Send a Message', icon: 'horn', cost: 1, kind: 'hit', rare: 0, text: 'Your team hits more, and checks earn 1 more Hype.', up: 'Your team hits more, and checks earn 2 more Hype.',
    play: ({ S, t, u, A }) => { S.T[t].fl.hitHype = u ? 2 : 1; S.T[t].fl.rough = 1; A.buff(S, t, 'check', 1.2); } },

  // Shots
  snap: { name: 'Quick Release', icon: 'bolt', cost: 1, kind: 'shot', rare: 0, aim: 1, text: 'One skater shoots fast and often this shift.', up: 'As before, and their shots are harder to save.',
    play: ({ sk, u }) => { sk.fl.snap = 1; sk.fl.acc = u ? 0.22 : 0.13; } },
  cannon: { name: 'Cannon', icon: 'puck', cost: 1, kind: 'shot', rare: 1, aim: 1, text: 'One skater’s next shot blasts through everyone.', up: 'One skater’s next 2 shots blast through everyone.',
    play: ({ sk, u }) => { sk.fl.cannon = u ? 2 : 1; } },
  eye: { name: 'Pick a Corner', icon: 'eye', cost: 1, kind: 'shot', rare: 0, text: 'Your next shot is much harder to save.', up: 'Your next 2 shots are much harder to save.',
    play: ({ S, t, u }) => { S.T[t].fl.eye = (S.T[t].fl.eye ?? 0) + (u ? 2 : 1); } },
  banana: { name: 'Banana Blade', icon: 'curve', cost: 1, kind: 'shot', rare: 1, text: 'Your next shot curves around the goalie.', up: 'Your next 2 shots curve around the goalie.',
    play: ({ S, t, u }) => { S.T[t].fl.curve = (S.T[t].fl.curve ?? 0) + (u ? 2 : 1); } },
  screen: { name: 'Screen the Goalie', icon: 'mask', cost: 2, kind: 'shot', rare: 0, text: 'Their goalie is 35% worse this shift.', up: 'Their goalie is 48% worse this shift.',
    play: ({ S, o, u, A }) => A.buff(S, o, 'goalie', u ? 0.52 : 0.65) },
  garbage: { name: 'Garbage Goals', icon: 'puck', cost: 1, kind: 'shot', rare: 0, text: 'Their goalie fumbles: worse saves, always a rebound.', up: 'As before, and you gain 2 Hype.',
    play: ({ S, t, o, u, A }) => { S.T[o].fl.leaky = 1; A.buff(S, o, 'goalie', 0.78); if (u) A.hype(S, t, 2); } },
  clip: { name: 'Empty the Clip', icon: 'burst', cost: 2, kind: 'shot', rare: 1, text: 'Everyone shoots on sight, and 20% harder.', up: 'Everyone shoots on sight, and 35% harder.',
    play: ({ S, t, u, A }) => { S.T[t].fl.clip = 1; A.buff(S, t, 'shot', u ? 1.35 : 1.2); } },
  onetimer: { name: 'One-Timer', icon: 'bolt', cost: 1, kind: 'shot', rare: 1, text: 'Passes in their end are fired straight at the net.', up: 'As before, and those shots are harder to save.',
    play: ({ S, t, u }) => { S.T[t].fl.one = u ? 2 : 1; } },
  howitzer: { name: 'Howitzer Season', icon: 'flame', cost: 2, kind: 'power', sty: 'shot', rare: 1, text: 'All game: shots are 22% harder.', up: 'All game: shots are 35% harder.',
    play: ({ S, t, u, A }) => A.keep(S, t, 'shot', u ? 1.35 : 1.22) },

  // Finesse
  hustle: { name: 'Hustle', icon: 'skate', cost: 1, kind: 'skill', rare: 0, text: 'Your team skates 10% faster this shift.', up: 'Your team skates 17% faster this shift.',
    play: ({ S, t, u, A }) => A.buff(S, t, 'speed', u ? 1.17 : 1.1) },
  tape: { name: 'Tape to Tape', icon: 'stick', cost: 1, kind: 'skill', rare: 0, text: 'Passes can’t be picked off and earn Hype.', up: 'Passes can’t be picked off and earn double Hype.',
    play: ({ S, t, u, A }) => { A.buff(S, t, 'tape', 1); S.T[t].fl.tape = u ? 2 : 1; } },
  ankles: { name: 'Ankle Breaker', icon: 'skate', cost: 1, kind: 'skill', rare: 0, text: 'The first defender to close in falls over.', up: 'The first defender falls over. Gain 2 Hype.',
    on: 'press', fire: ({ S, t, sk, u, A }) => { const v = A.nearest(S, sk, 60); if (v) { A.floor(S, v, 140); sk.stam = 100; A.ev(S, 'whiff', v.x, v.y, 'Ankles!'); } if (u) A.hype(S, t, 2); } },
  ghost: { name: 'Ghost Skates', icon: 'ghost', cost: 2, kind: 'skill', rare: 1, aim: 1, text: 'One skater can’t be hit or poked this shift.', up: 'One skater can’t be hit or poked this shift.', upCost: 1,
    play: ({ sk }) => { sk.ghost = 1e9; } },
  blink: { name: 'Breakaway', icon: 'wing', cost: 2, kind: 'skill', rare: 2, text: 'Win the puck back and that skater is gone, all alone.', up: 'Win the puck back and that skater is gone, all alone.', upCost: 1,
    on: 'gain', fire: ({ S, sk, A }) => A.blink(S, sk, 150) },
  mitts: { name: 'Silky Mitts', icon: 'glove', cost: 2, kind: 'power', sty: 'skill', rare: 1, text: 'All game: 5% faster, and dekes come twice as often and earn Hype.', up: 'All game: 5% faster, and dekes come twice as often and earn Hype.', upCost: 1,
    play: ({ S, t, A }) => { A.keep(S, t, 'mitts', 1); A.keep(S, t, 'speed', 1.05); } },
  legs: { name: 'Fresh Legs', icon: 'swap', cost: 1, kind: 'skill', rare: 0, text: 'Draw 2 more cards next shift.', up: 'Draw 3 more cards next shift.',
    play: ({ S, t, u }) => { S.T[t].nextDraw += u ? 3 : 2; } },

  // Defence
  wall: { name: 'Brick Wall', icon: 'wall', cost: 1, kind: 'def', rare: 0, text: 'Your goalie is 40% better this shift.', up: 'Your goalie is 65% better this shift.',
    play: ({ S, t, u, A }) => A.buff(S, t, 'goalie', u ? 1.65 : 1.4) },
  pads: { name: 'Bigger Pads', icon: 'shield', cost: 2, kind: 'power', sty: 'def', rare: 1, text: 'All game: your goalie is 30% better.', up: 'All game: your goalie is 45% better.',
    play: ({ S, t, u, A }) => A.keep(S, t, 'goalie', u ? 1.45 : 1.3) },
  sticks: { name: 'Active Sticks', icon: 'stick', cost: 1, kind: 'def', rare: 0, text: 'Pokes reach further and never miss.', up: 'As before, and your team gains 2 Hype.',
    play: ({ S, t, u, A }) => { A.buff(S, t, 'poke', 1.5); if (u) A.hype(S, t, 2); } },
  trap: { name: 'Neutral Zone Trap', icon: 'net', cost: 2, kind: 'def', rare: 0, text: 'Opponents skate 15% slower this shift.', up: 'Opponents skate 23% slower this shift.',
    play: ({ S, o, u, A }) => A.buff(S, o, 'speed', u ? 0.77 : 0.85) },
  magnet: { name: 'Magnet Stick', icon: 'magnet', cost: 0, kind: 'def', rare: 1, aim: 1, text: 'Loose pucks fly to one skater.', up: 'Loose pucks fly to one skater. Gain 2 Hype.',
    play: ({ S, t, sk, u, A }) => { sk.magnet = 1e9; if (u) A.hype(S, t, 2); } },
  freeze: { name: 'Flash Freeze', icon: 'ice', cost: 3, kind: 'def', rare: 2, text: 'When they carry it into your end, freeze them for 3s.', up: 'When they carry it into your end, freeze them for 5s.',
    on: 'threat', fire: ({ S, o, u, A }) => { for (const v of A.on(S, o)) A.freeze(S, v, u ? 300 : 180); } },
  counter: { name: 'Counterattack', icon: 'wing', cost: 1, kind: 'def', rare: 0, text: 'Win the puck back and your team bursts forward for 4s.', up: 'Win the puck back and your team bursts forward for 7s.',
    on: 'gain', fire: ({ S, t, u, A }) => A.buff(S, t, 'speed', 1.4, u ? 420 : 240) },
  refs: { name: 'Ref, C’mon!', icon: 'whistle', cost: 2, kind: 'def', rare: 2, text: 'One of their skaters sits out this shift.', up: 'One of their skaters sits out this shift.', upCost: 1,
    play: ({ S, o, A }) => A.box(S, A.pick(S, A.on(S, o)), 14, 'Two minutes for diving!') },

  // Superstar cards: never in a deck you build. A team's superstar brings the one for their trait.
  called: { name: 'Called Shot', icon: 'eye', cost: 1, kind: 'shot', rare: 3, star: 1, text: 'Your superstar shoots on sight, and it’s a cannon they can’t read.', up: 'As before, and it’s good for two cannons.',
    play: ({ sk, u }) => { sk.fl.snap = 1; sk.fl.acc = 0.2; sk.fl.cannon = u ? 2 : 1; } },
  burn: { name: 'Burn Them Wide', icon: 'wing', cost: 1, kind: 'skill', rare: 3, star: 1, text: 'Your superstar skates 30% faster this shift.', up: 'Your superstar skates 45% faster this shift.',
    play: ({ sk, u }) => { sk.fl.fast = u ? 1.45 : 1.3; } },
  judge: { name: 'Judge and Jury', icon: 'fist', cost: 1, kind: 'hit', rare: 3, star: 1, text: 'Your superstar floors everyone they hit and can’t be hit back.', up: 'As before, and they’re 15% faster.',
    play: ({ sk, u }) => { sk.fl.hunt = sk.fl.slam = 99; sk.ghost = 1e9; if (u) sk.fl.fast = 1.15; } },
  reel: { name: 'Highlight Reel', icon: 'star', cost: 1, kind: 'skill', rare: 3, star: 1, text: 'Your superstar can’t be hit or poked. Gain 1 Hype.', up: 'As before, 12% faster, and gain 2 Hype.',
    play: ({ S, t, sk, u, A }) => { sk.ghost = 1e9; if (u) sk.fl.fast = 1.12; A.hype(S, t, u ? 2 : 1); } },
  nolook: { name: 'No-Look', icon: 'stick', cost: 1, kind: 'skill', rare: 3, star: 1, text: 'Passes can’t be picked off, and become deadly one-timers.', up: 'As before, and your superstar is 15% faster.',
    play: ({ S, t, sk, u, A }) => { A.buff(S, t, 'tape', 1); S.T[t].fl.one = 2; if (u) sk.fl.fast = 1.15; } },
  heads: { name: 'Inside Their Heads', icon: 'talk', cost: 1, kind: 'chaos', rare: 3, star: 1, text: 'They lose 3 Hype, gain 30 Grudge and skate 8% slower.', up: 'They lose 5 Hype, gain 40 Grudge and skate 12% slower.',
    play: ({ S, t, o, sk, u, A }) => { S.T[o].hype = Math.max(0, S.T[o].hype - (u ? 5 : 3)); A.grudge(S, o, u ? 40 : 30); A.buff(S, o, 'speed', u ? 0.88 : 0.92); A.chirp(S, sk); } },

  // Chaos and engine
  slick: { name: 'Zamboni Leak', icon: 'drop', cost: 1, kind: 'chaos', rare: 0, text: 'Slicks in your end trip opponents.', up: 'Bigger slicks in your end trip opponents.',
    play: ({ S, t, u, A }) => { for (let i = 0; i < 3; i++) S.haz.push({ x: t ? 640 - 130 - i * 60 : 130 + i * 60, y: 45 + A.rnd(S) * 130, r: u ? 26 : 19, team: t }); } },
  party: { name: 'Puck Party', icon: 'puck', cost: 1, kind: 'chaos', rare: 2, text: 'Two extra pucks drop in their end. They all count.', up: 'Three extra pucks drop in their end. They all count.',
    play: ({ S, t, u, A }) => A.extraPucks(S, u ? 3 : 2, t) },
  pump: { name: 'Smelling Salts', icon: 'bolt', cost: 0, gain: 2, upGain: 3, kind: 'power', sty: 'chaos', rare: 0, text: 'Gain 2 Energy right now. Once per game.', up: 'Gain 3 Energy right now. Once per game.', play: () => {} },
  roar: { name: 'Crowd Roar', icon: 'horn', cost: 1, kind: 'power', sty: 'chaos', rare: 1, text: 'All game: earn Hype 35% faster.', up: 'All game: earn Hype 55% faster.',
    play: ({ S, t, u, A }) => A.keep(S, t, 'hype', u ? 1.55 : 1.35) },
  rally: { name: 'Rally', icon: 'star', cost: 1, kind: 'chaos', rare: 0, text: 'Next shift: 1 more Energy, or 2 if you’re losing.', up: 'Next shift: 2 more Energy, or 3 if you’re losing.',
    play: ({ S, t, o, u }) => { S.T[t].nextEnergy += (u ? 2 : 1) + (S.score[t] < S.score[o] ? 1 : 0); } },
  encore: { name: 'Double Shift', icon: 'swap', cost: 1, kind: 'chaos', rare: 2, text: 'The next card you play this shift happens twice.', up: 'The next card you play this shift happens twice.', upCost: 0,
    play: ({ S, t }) => { S.T[t].fl.encore = 1; } },
  coin: { name: 'Coin Flip', icon: 'coin', cost: 0, kind: 'chaos', rare: 1, text: 'Heads: your team is 20% faster. Tails: theirs is 10%.', up: 'Heads: your team is 30% faster. Tails: theirs is 10%.',
    play: ({ S, t, o, u, A }) => { const h = A.rnd(S) < 0.5; A.buff(S, h ? t : o, 'speed', h ? (u ? 1.3 : 1.2) : 1.1); A.ev(S, 'say', 320, 110, h ? 'Heads!' : 'Tails!'); } },
};
export const KINDS = { hit: 'Hit', shot: 'Shot', skill: 'Finesse', def: 'Defence', chaos: 'Chaos', power: 'All game' };
export const RARITY = ['Common', 'Uncommon', 'Rare', 'Superstar'];
export const STAR_CARD = { sniper: 'called', speedster: 'burn', enforcer: 'judge', dangler: 'reel', playmaker: 'nolook', pest: 'heads' };

// Deck entries are strings: "hustle", or "hustle+" once upgraded.
export const cardOf = (e) => {
  const u = e.endsWith('+'), id = u ? e.slice(0, -1) : e, c = CARDS[id];
  return { ...c, id, u, cost: u && c.upCost !== undefined ? c.upCost : c.cost, gain: (u ? c.upGain : c.gain) ?? 0, text: u ? c.up : c.text, name: c.name + (u ? '+' : '') };
};
export const validCard = (e) => typeof e === 'string' && Object.hasOwn(CARDS, e.replace(/\+$/, '')) && !CARDS[e.replace(/\+$/, '')].star;

// Power-ups: permanent for a season run.
export const GEAR = {
  espresso: { name: 'Bench Espresso', icon: 'drop', text: 'First shift of every game: 2 more Energy.' },
  blades: { name: 'Fresh Blades', icon: 'skate', text: 'Your team skates 4% faster.', mod: { speed: 1.04 } },
  elbows: { name: 'Lead Elbow Pads', icon: 'fist', text: 'Checks hit 15% harder.', mod: { check: 1.15 } },
  horseshoe: { name: 'Lucky Horseshoe', icon: 'magnet', text: 'Your goalie is 5% better.', mod: { goalie: 1.05 } },
  oldpuck: { name: 'Hall of Fame Puck', icon: 'puck', text: 'Shots are 8% harder.', mod: { shot: 1.08 } },
  playbook: { name: 'Dog-eared Playbook', icon: 'star', text: 'Draw 6 cards a shift instead of 5.' },
  cowbell: { name: 'Cowbell', icon: 'horn', text: 'Score a goal: 1 more Energy next shift.' },
  tooth: { name: 'Lucky Tooth', icon: 'skull', text: '+30 health in fights.' },
  gum: { name: 'Bubblegum', icon: 'talk', text: 'Every deke earns Hype.' },
  rat: { name: 'Plastic Rat', icon: 'mask', text: 'Your checks steal Hype.' },
  tickets: { name: 'Season Tickets', icon: 'coin', text: '20 more cash after every win.' },
  medkit: { name: 'Orange Slices', icon: 'star', text: 'Resting heals one more heart.' },
  whistle: { name: 'Stolen Whistle', icon: 'whistle', text: 'Your penalties last half as long.' },
  armband: { name: 'Black Armband', icon: 'heart', earned: 1, text: 'For the one you lost. First shift of every game: 1 more Energy.' },
  drum: { name: 'Bass Drum', icon: 'horn', text: 'Earn Hype 15% faster.', mod: { hype: 1.15 } },
};

export const CLASSES = {
  enforcer: { name: 'The Enforcer', icon: 'fist', blurb: 'Hit everything, win the fight, score while they’re short a skater.', deck: ['charge', 'charge', 'charge', 'chirp', 'chirp', 'message', 'slash', 'hustle', 'wall', 'gloves'], gear: 'elbows', kinds: ['hit'], play: 'Demolition' },
  sniper: { name: 'The Sniper', icon: 'eye', blurb: 'Set up one skater and let them fire.', deck: ['snap', 'snap', 'eye', 'eye', 'hustle', 'hustle', 'wall', 'garbage', 'banana', 'cannon'], gear: 'oldpuck', kinds: ['shot'], play: 'Run and gun' },
  dangler: { name: 'The Dangler', icon: 'skate', blurb: 'Dekes and quick passes build Hype for bigger turns.', deck: ['ankles', 'ankles', 'tape', 'tape', 'hustle', 'hustle', 'eye', 'legs', 'wall', 'mitts'], gear: 'gum', kinds: ['skill'], play: 'Tic-tac-toe' },
  wall: { name: 'The Wall', icon: 'wall', blurb: 'Clog the ice, trust your goalie, win 1–0.', deck: ['wall', 'wall', 'wall', 'sticks', 'sticks', 'counter', 'counter', 'slick', 'trap', 'eye'], gear: 'horseshoe', kinds: ['def', 'chaos'], play: 'Shutdown' },
};
export const DECK_SIZE = 12;
export const PRESET_DECKS = {
  'Bruisers': ['charge', 'charge', 'train', 'message', 'chirp', 'chirp', 'slash', 'gloves', 'code', 'payback', 'hustle', 'wall'],
  'Snipers': ['snap', 'snap', 'eye', 'eye', 'cannon', 'banana', 'screen', 'howitzer', 'hustle', 'garbage', 'legs', 'wall'],
  'Danglers': ['ankles', 'ankles', 'tape', 'tape', 'ghost', 'blink', 'mitts', 'hustle', 'hustle', 'eye', 'onetimer', 'legs'],
  'The Trap': ['wall', 'wall', 'trap', 'sticks', 'sticks', 'magnet', 'pads', 'freeze', 'slick', 'counter', 'counter', 'eye'],
  'Chaos': ['party', 'party', 'slick', 'slick', 'encore', 'roar', 'pump', 'rally', 'coin', 'coin', 'blink', 'wall'],
};
