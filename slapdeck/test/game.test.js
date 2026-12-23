import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, waiting, advance, legal } from '../js/sim.js';
import { CARDS, PRESET_DECKS, CLASSES, DECK_SIZE, GEAR, cardOf } from '../js/cards.js';
import { CLUBS, cleanTeam, cleanDeck, defaultTeam, STAT_BUDGET, LOGOS } from '../js/teams.js';
import * as dm from '../js/dmath.js';
import { playOut } from '../tools/helpers.js';

const opts = (seed) => ({ seed, shifts: 6, teams: [defaultTeam(), CLUBS[seed % CLUBS.length]], decks: [Object.values(PRESET_DECKS)[seed % 5], Object.values(PRESET_DECKS)[(seed + 2) % 5]] });

test('the same seed and picks replay to the identical match (online play depends on this)', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const log = [], a = playOut(opts(seed), [0.7, 0.4], log);
    const b = createMatch(opts(seed)); let i = 0;
    while (b.phase !== 'over') { if (waiting(b)) advance(b, JSON.parse(JSON.stringify(log[i++]))); step(b); }
    delete a.ticks; assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(a)));
  }
});
test('skipping the card reveal does not change the match', () => {
  const run = (skip) => { const log = [], S = createMatch(opts(6)); let n = 0; while (S.phase !== 'over') { if (waiting(S)) advance(S, waiting(S) === 'pick' ? [{ p: n++ % 3, c: [[0, 1], [1, 2]] }, { p: 1, c: [[2, 0]] }] : [{ f: 0 }, { f: 1 }]); if (skip && S.phase === 'reveal') S.pt = 1; step(S); } log.push(S.score, S.tick, S.seed); return log; };
  assert.deepEqual(run(true), run(false));
});
test('the simulation never calls trig that differs between browsers', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['sim.js', 'ai.js', 'cards.js']) assert.doesNotMatch(await readFile(new URL('../js/' + f, import.meta.url), 'utf8'), /Math\.(sin|cos|tan|atan|atan2|hypot|pow|exp|log|random)\b|\*\*|Date\./, f);
});
test('dmath matches the built-ins closely', () => {
  for (let i = 0; i < 2000; i++) { const x = Math.random() * 40 - 20, y = Math.random() * 40 - 20;
    assert.ok(Math.abs(dm.sin(x) - Math.sin(x)) < 1e-5); assert.ok(Math.abs(dm.cos(x) - Math.cos(x)) < 1e-5); assert.ok(Math.abs(dm.atan2(y, x) - Math.atan2(y, x)) < 1e-5); }
  for (const [y, x] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]]) assert.ok(Math.abs(dm.atan2(y, x) - Math.atan2(y, x)) < 1e-6);
});
test('matches end with a winner and everyone stays on the ice', () => {
  for (let seed = 10; seed < 40; seed++) playOut(opts(seed), [0.5, 0.5], null, (S) => {
    for (const s of S.sk) assert.ok(Number.isFinite(s.x + s.y) && s.x >= 0 && s.x <= 640 && s.y >= 0 && s.y <= 220, `skater ${s.id} at ${s.x},${s.y}`);
    for (const p of S.pucks) assert.ok(Number.isFinite(p.x + p.y) && p.x >= 0 && p.x <= 640, `puck at ${p.x},${p.y}`);
    if (S.phase === 'over') assert.notEqual(S.score[0], S.score[1]);
  });
});
test('every card plays, plain and upgraded', () => {
  for (const id in CARDS) for (const e of [id, id + '+']) {
    const S = createMatch({ ...opts(3), seed: 77 }); S.T[0].hand = [e]; S.T[0].energy = 9;
    advance(S, [{ p: 0, c: [[0, 1]] }, { p: 1, c: [] }]); assert.equal(S.T[0].played.length, 1, e);
    for (let i = 0; i < 1200 && !waiting(S); i++) step(S);
    assert.ok(cardOf(e).text.length <= 72, `${e} text fits a phone card (${cardOf(e).text.length})`);
    assert.notDeepEqual([cardOf(id).text, cardOf(id).cost], [cardOf(id + '+').text, cardOf(id + '+').cost], `${id} upgrade changes something`);
  }
});
test('picks cannot overspend, repeat a card or name one you do not hold', () => {
  const S = createMatch(opts(3)); S.T[0].hand = ['trap', 'trap', 'chirp']; S.T[0].energy = 3;
  assert.deepEqual(legal(S, 0, [[0, 0], [1, 0], [2, 7], [2, 0], [9, 0], ['x', 0], null]).plays, [[0, 0], [2, 0]]);
  assert.deepEqual(legal(S, 0, 'junk').plays, []);
  advance(S, [undefined, { p: 'x', c: 4 }]); assert.equal(S.phase, 'reveal');
});
test('decks, clubs and logos are well formed', () => {
  for (const d of Object.values(PRESET_DECKS)) { assert.equal(d.length, DECK_SIZE); assert.deepEqual(cleanDeck(d), d); }
  for (const c of Object.values(CLASSES)) { for (const e of c.deck) assert.ok(CARDS[e], e); assert.ok(GEAR[c.gear]); }
  for (const c of CLUBS) for (const p of c.sk) if (!c.boss) assert.ok(p.st.reduce((a, b) => a + b) <= STAT_BUDGET, `${p.name} within budget`);
  for (const [n, l] of Object.entries(LOGOS)) assert.ok(l.split(' ').length === 7 && l.split(' ').every((r) => r.length === 7), n);
});
test('teams from strangers are sanitised', () => {
  const t = cleanTeam({ name: 'x'.repeat(99), c: ['red;}', 5], pat: 99, sk: [{ st: [99, 99, 99, 99], trait: 'constructor', num: 'NaN' }], g: { style: '__proto__' } });
  assert.equal(t.name.length, 24); assert.match(t.c[0], /^#[0-9a-f]{6}$/i); assert.ok(t.sk[0].st.reduce((a, b) => a + b) <= STAT_BUDGET); assert.equal(t.sk[0].trait, 'sniper'); assert.equal(t.g.style, 'butterfly'); assert.equal(t.sk.length, 3);
  assert.deepEqual(cleanTeam(null), defaultTeam());
});
