// All skating is decided here, for both teams. `lvl` (0.5 is even) controls how quickly
// and how well skaters decide; the bottom half is how computer coaches choose cards.
import { W, H, CY, GL, GR, B, on, carried, legal } from './sim.js';
import { cardOf } from './cards.js';
import { styleOf } from './sim.js';
import { cleanPlay } from './style.js';
import { hyp, clamp, sin } from './dmath.js';

export function think(S, s, lvl, rnd) {
  const A = s.ai, p = carried(S, s), dir = s.team ? -1 : 1, gx = s.team ? GL : GR, own = s.team ? GR : GL;
  const foes = on(S, 1 - s.team).filter((v) => !v.down && !v.ice), mates = on(S, s.team), T = S.T[s.team], F = T.fl, role = s.role;
  const [PASS, SHOT, PRESS, BODY, ATK] = T.d; // playstyle dials, -2..2
  let b = 0;
  const go = (tx, ty, slow = 6) => { const dx = tx - s.x, dy = ty - s.y, d = hyp(dx, dy); return d < slow ? { x: 0, y: 0, b } : { x: dx / d, y: dy / d, b }; };
  if (A.t > 0) A.t--;

  if (p) {
    A.wait = (A.wait ?? 0);
    if (A.shoot > 0) { A.shoot--; if (A.shoot > 0) b |= B.SHOOT; const r = go(gx, CY); r.b = b; return r; }
    const near = foes.map((v) => [hyp(v.x - s.x, v.y - s.y), v]).sort((m, n) => m[0] - n[0])[0], dg = hyp(gx - s.x, CY - s.y), ahead = (gx - s.x) * dir;
    if (!A.t) {
      A.t = Math.round(16 - lvl * 9);
      const keen = (1 + SHOT * 0.3) * (s.fed > 0 ? 1 + Math.max(0, PASS) * 0.4 : 1) * (role === 'finisher' ? 1.5 : 1) * (F.clip ? 2.6 : 1) * (s.fl.snap ? 3 : 1) * (s.fl.cannon ? 2.4 : 1);
      if (dg < (F.clip ? 290 : 175 + SHOT * 28) && ahead > 18 && rnd(S) < (dg < 105 ? 0.5 : 0.16) * (0.45 + lvl * 0.6) * keen) {
        const gk = S.sk.find((g) => g.g && g.team !== s.team); // look for the open side
        A.aim = lvl > rnd(S) ? (gk.y > CY + 1 ? -1 : gk.y < CY - 1 ? 1 : rnd(S) < 0.5 ? 1 : -1) : rnd(S) * 2 - 1;
        A.shoot = s.fl.snap || (near && near[0] < 40) ? 6 : 10 + Math.floor(rnd(S) * 26); return go(gx, CY);
      }
      if (near && near[0] < 32) {
        if (!s.dekeCd && rnd(S) < (0.12 + lvl * 0.45) * (1 - PASS * 0.15)) { b |= B.DEKE; const side = Math.sign(s.y - near[1].y) || 1; return { x: dir * 0.7, y: side * 0.7, b }; }
      }
      const open = mates.filter((m) => m !== s && !m.down).map((m) => { const gap = foes.reduce((g, v) => Math.min(g, hyp(v.x - m.x, v.y - m.y)), 200); return [gap + (m.role === 'finisher' ? 30 : 0) + (m.star ? 12 : 0) + (m.x - s.x) * dir * 0.35 - Math.max(0, hyp(m.x - s.x, m.y - s.y) - 200), m]; }).sort((m, n) => n[0] - m[0])[0];
      if (open && open[0] > 42 - PASS * 8 && rnd(S) < (near && near[0] < 38 ? 0.35 : 0.07 + Math.max(0, PASS) * 0.05) * (0.5 + lvl) * (1 + PASS * 0.28) * (role === 'finisher' ? 0.5 : 1)) { b |= B.PASS; return { x: open[1].x - s.x, y: open[1].y - s.y, b }; }
      if (rnd(S) < 0.15) A.lane = (rnd(S) - 0.5) * 130;
    }
    let ty = ahead < 130 ? CY + (A.lane ?? 0) * 0.35 : CY + (A.lane ?? 0), tx = ahead < 26 ? gx - dir * 60 : gx - dir * 22;
    let r = go(tx, ty);
    for (const v of foes) { const d = hyp(v.x - s.x, v.y - s.y); if (d < 48 && (v.x - s.x) * dir > -8) { r.y += (Math.sign(s.y - v.y) || 1) * (1 - d / 48) * (0.5 + lvl); } }
    const m = hyp(r.x, r.y) || 1; r.x /= m; r.y /= m;
    if (s.stam > 35 && lvl > 0.25 && ahead > 60) r.b |= B.HUSTLE;
    return r;
  }
  A.shoot = 0;

  const puck = [...S.pucks].sort((m, n) => hyp(m.x - s.x, m.y - s.y) - hyp(n.x - s.x, n.y - s.y))[0], holder = S.sk[puck.by];
  const deep = Math.abs(puck.x - own) > 260; // an anchor leaves far pucks to the others
  const reach = (m) => (m.down ? 200 : 0) + (m.role === 'anchor' && deep ? 160 : m.role === 'hunter' ? -30 : 0) + hyp(puck.x + puck.vx * 14 - m.x, puck.y + puck.vy * 14 - m.y);
  const order = [...mates].sort((m, n) => reach(m) - reach(n)).indexOf(s);

  if (!holder) {
    if (puck.passTo === s.id || order === 0 || (order === 1 && hyp(puck.vx, puck.vy) < 1.2 && S.pucks.length > 1)) {
      const t = clamp(hyp(puck.x - s.x, puck.y - s.y) / 3, 0, 26), r = go(clamp(puck.x + puck.vx * t, 6, W - 6), clamp(puck.y + puck.vy * t, 6, H - 6), 1);
      if (s.stam > 25) r.b |= B.HUSTLE;
      if (puck.passTo === s.id && Math.abs(gx - s.x) < 130 && !A.t && rnd(S) < 0.05 + lvl * 0.12) r.b |= B.SHOOT;
      return r;
    }
    return go(own + dir * (order === 1 ? 190 : 100), CY + (order === 1 ? clamp(puck.y - CY, -40, 40) : 0), 12);
  }
  if (holder.team === s.team) { // get open: one ahead, one trailing on the other side
    const two = mates.filter((m) => m !== holder), rank = (m) => (m.role === 'net' ? 3 : m.role === 'finisher' ? 2 : m.role === 'anchor' ? -2 : 0) - m.slot * 0.1;
    const lead = !two.some((m) => m !== s && rank(m) > rank(s)), side = holder.y > CY ? -1 : 1;
    if (role === 'net' && (holder.x - own) * dir > 200) return go(gx - dir * 30, CY + side * 13, 5);
    const tx = clamp(holder.x + dir * (role === 'anchor' ? -120 : lead ? 85 + ATK * 14 : ATK > 0 ? -30 + ATK * 45 : -30 + ATK * 40), 90, W - 90), ty = CY + side * (lead ? 52 : 18) + sin(S.tick / 50 + s.id) * 16;
    const r = go(tx, ty, 10); if (lead && s.stam > 60) r.b |= B.HUSTLE; return r;
  }
  // defending
  const hd = hyp(holder.x - s.x, holder.y - s.y);
  const away = Math.abs(holder.x - own), hold = PRESS < 0 && order === 0 && away > 330 + PRESS * -10 && !s.fl.hunt && !s.fl.brawl && role !== 'hunter' && hd > 40; // wait for them
  if (hold) return go(clamp(holder.x - dir * (45 - PRESS * 15), 90, W - 90), holder.y + (CY - holder.y) * 0.4, 6);
  if (order === 0 || hd < 26 || s.fl.hunt || s.fl.brawl || role === 'hunter' || (order === 1 && PRESS > 0 && role !== 'anchor' && hd < 60 + PRESS * 45)) {
    const k = 6 + lvl * 9, r = go(holder.x + holder.vx * k + dir * -7, holder.y + holder.vy * k, 2);
    if (!A.t && !holder.g) {
      A.t = Math.round(30 - lvl * 18);
      const roll = rnd(S), brute = s.st[2] / 10 + BODY * 0.14 + (F.rough ? 0.4 : 0) + (s.fl.hunt || s.fl.brawl ? 1.2 : 0);
      if (hd < (s.fl.hunt ? 70 : 34) && !s.chkCd && roll < (0.12 + lvl * 0.4) * (0.55 + brute)) r.b |= B.SHOOT;
      else if (hd < 28 && !s.pokeCd && roll < (0.35 + lvl * 0.5) * (1 - BODY * 0.15)) r.b |= B.DEKE;
    }
    if (s.stam > 40 && hd > 40) r.b |= B.HUSTLE;
    return r;
  }
  const lane = role === 'anchor' ? 2.8 : 1.6 - PRESS * 0.3 - ATK * 0.15;
  if (order === 1 || role === 'anchor') return go((holder.x + own * lane) / (1 + lane), (holder.y + CY * lane) / (1 + lane), 6); // sit in the lane
  const mark = foes.filter((v) => v !== holder).sort((m, n) => Math.abs(m.x - own) - Math.abs(n.x - own))[0];
  return mark ? go(mark.x - dir * 12, mark.y + (CY - mark.y) * 0.25, 6) : go(own + dir * 80, CY);
}

// Fights play themselves: teams that like contact swing for the fences.
export function thinkFight(S, F, i, rnd) {
  const f = F[i], e = F[1 - i], A = (f.ai ??= { t: 14, b: 0 });
  if (--A.t > 0) return A.b === B.DEKE ? A.b : 0;
  const r = rnd(S); A.t = Math.round(20 + rnd(S) * 14);
  const big = 0.3 + S.T[S.sk[f.id].team].d[3] * 0.06, want = r < big ? 1 : r < 0.76 ? 0 : 2;
  A.b = e.mv === 'stag' ? B.PASS : [B.SHOOT, B.PASS, B.DEKE][want];
  if (A.b === B.DEKE) A.t += 14;
  return A.b;
}

// --- computer coaches -------------------------------------------------------
// Runs outside the match's own random stream, so pass any () => 0..1.
// Measured by tools/cardpower.js: goals per game from playing the card every shift.
const WORTH = { freeze: 2.9, trap: 1.9, ghost: 2, blink: 2, clip: 2, quake: 2, train: 1.8, hustle: 1.4, counter: 1.4, refs: 1.1, payback: 1, charge: 1, sticks: 0.9, slick: 0.9, screen: 1.3, wall: 0.8, ankles: 0.7, tape: 0.7, eye: 0.9, coin: 0.6, gloves: 0.6, onetimer: 0.7, chirp: 0.2, banana: 0.8, snap: 0.8, cannon: 0.9, garbage: 0.6, party: 0.8, magnet: 0.3, slash: 0.1, message: 0.6, legs: 0.6, rally: 0.7, encore: 0.8, pump: 3, called: 1.6, burn: 1.4, judge: 1.6, reel: 1.4, nolook: 1.4, heads: 1.3 };
const LASTING = { code: 0.8, howitzer: 0.7, pads: 0.7, mitts: 0.5, roar: 0.4 }; // whole-game value, best early
export function coachPick(S, t, skill, r) {
  const T = S.T[t], me = S.sk.filter((s) => s.team === t && !s.g), d = S.score[t] - S.score[1 - t], left = S.shifts - S.shift;
  const cand = T.hand.map((e, i) => {
    const c = cardOf(e); let v = c.kind === 'power' && LASTING[c.id] ? LASTING[c.id] * left * 0.5 : WORTH[c.id];
    if (c.u) v *= 1.3;
    if (c.kind === 'def') v += d > 0 ? 0.25 : -0.1; if (c.kind === 'shot') v += d < 0 ? 0.25 : 0;
    v += Math.min(6, T.sty[styleOf(e)]) * 0.06; // stick to what is already levelling up
    if (['legs', 'rally'].includes(c.id) && left < 2) v = -1;
    v = v * skill + r() * 2 * (1 - skill);
    const stat = { charge: 2, gloves: 2, snap: 1, cannon: 1, ghost: 3, magnet: 0 }[c.id] ?? 0;
    const best = me.filter((s) => !s.box).sort((a, b) => b.st[stat] - a.st[stat])[0] ?? me[0];
    return { i, v: v / Math.max(0.6, c.cost), sk: r() < skill ? best.slot : Math.floor(r() * 3) };
  }).sort((a, b) => b.v - a.v);
  // keep to the club's own style, but push when chasing the game late and sit on a lead
  const d0 = cleanPlay(S.teams[t].play, 9).d, late = left <= 2 && skill > 0.4, dial = (i, n) => { d0[i] = Math.max(-2, Math.min(2, d0[i] + n)); };
  if (late && d < 0) { dial(1, 1); dial(2, 1); dial(4, 2); } else if (late && d > 0) { dial(2, -1); dial(4, -1); }
  return { c: legal(S, t, cand.map((k) => [k.i, k.sk])).plays, d: d0 };
}
