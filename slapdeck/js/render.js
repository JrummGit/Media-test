// Draws the rink. The match runs left to right; on screen it is turned upright so a
// phone sees a tall sheet of ice, with your team attacking the top.
import { W, H, CY, GL, GR, MOUTH, DEPTH, CORNER, MOVES } from './sim.js';
import { sprite } from './sprites.js';
import { cardOf } from './cards.js';

export const VW = 264, PAD = 22, TOP = 46; // view width, side margin, space above the ice
const THEME = {
  arena: { ice: ['#e4f2fb', '#c3def2'], line: '#d2455a', blue: '#3d6fc4', crowd: ['#2a2148', '#3a2d62'], fans: ['#c2546a', '#e0a24a', '#5b8bd0', '#d8d3e8', '#7a5fb0'], board: '#f3efe2', kick: '#e9b93c' },
  pond: { ice: ['#cfeaf0', '#98c8dc'], line: '#a8545a', blue: '#3a7a9c', crowd: ['#1d3a3f', '#2b5553'], fans: ['#dfeef0', '#2f6e58', '#24584a', '#3b8a68', '#dfeef0'], board: '#8a6242', kick: '#5f4230' },
  neon: { ice: ['#b9c2f2', '#8f86dc'], line: '#e8358f', blue: '#13b8c4', crowd: ['#170f33', '#2a1650'], fans: ['#e8358f', '#1fd1c8', '#7a4fe0', '#f4e04d', '#3b2a78'], board: '#2b2058', kick: '#1fd1c8' },
  temple: { ice: ['#f1ead8', '#d2c9cf'], line: '#b0453a', blue: '#6b4fa0', crowd: ['#3d2436', '#5a3546'], fans: ['#e8b45a', '#c05a3a', '#8a4a6a', '#f0dcae', '#6b3a52'], board: '#c79a55', kick: '#8a4a2c' },
};
const rinks = new Map();
function rink(name, ta, tb) { // the still picture, ice pointing up
  const key = name + ta.c + ta.logo + tb.c; if (rinks.has(key)) return rinks.get(key);
  const t = THEME[name] ?? THEME.arena, c = document.createElement('canvas'), w = VW, h = W + TOP + 34; c.width = w; c.height = h;
  const g = c.getContext('2d'); let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = t.crowd[0]; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 0 : 4; x < w; x += 8) { // seats, seen only round the edges
    if (r() < 0.2) continue; const f = t.fans[Math.floor(r() * t.fans.length)];
    if (name === 'pond') { g.fillStyle = f; g.fillRect(x + 3, y, 2, 2); g.fillRect(x + 1, y + 2, 6, 3); g.fillRect(x, y + 5, 8, 3); } else { g.fillStyle = f; g.fillRect(x, y + 4, 7, 4); g.fillStyle = ['#f0c8a0', '#b07a52', '#6e452f'][Math.floor(r() * 3)]; g.fillRect(x + 2, y, 4, 4); g.fillStyle = t.crowd[1]; g.fillRect(x + 2, y, 4, 1); }
  }
  const rr = (x, y, a, b, q) => { g.beginPath(); g.roundRect(x, y, a, b, q); };
  g.fillStyle = 'rgba(16,8,36,.45)'; rr(PAD - 9, TOP - 18, H + 18, W + 32, CORNER + 8); g.fill();
  g.fillStyle = t.kick; rr(PAD - 5, TOP - 13, H + 10, W + 24, CORNER + 5); g.fill();
  g.fillStyle = t.board; rr(PAD - 5, TOP - 13, H + 10, W + 19, CORNER + 5); g.fill();
  g.fillStyle = 'rgba(40,30,80,.28)'; rr(PAD - 1, TOP - 4, H + 2, W + 6, CORNER + 1); g.fill();
  g.save(); rr(PAD, TOP, H, W, CORNER); g.clip();
  const gr = g.createLinearGradient(0, TOP, 0, TOP + W); gr.addColorStop(0, t.ice[0]); gr.addColorStop(0.5, t.ice[1]); gr.addColorStop(1, t.ice[0]); g.fillStyle = gr; g.fillRect(PAD, TOP, H, W);
  g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 26; i++) { const x = PAD + r() * H, y = TOP + r() * W, l = 10 + r() * 34; for (let k = 0; k < l; k++) g.fillRect(Math.round(x + k), Math.round(y - k * 0.5), 1, 1); }
  g.fillStyle = 'rgba(110,150,200,.22)'; for (let i = 0; i < 90; i++) { const x = PAD + r() * H, y = TOP + r() * W, l = 6 + r() * 20, s = r() < 0.5 ? 1 : -1; for (let k = 0; k < l; k++) g.fillRect(Math.round(x + k * s), Math.round(y + k * k * 0.02), 1, 1); }
  const Y = (x) => TOP + W - x, bar = (x, th, col) => { g.fillStyle = col; g.fillRect(PAD, Y(x) - th / 2, H, th); };
  const ring = (x, y, q, col, th = 2) => { g.strokeStyle = col; g.lineWidth = th; g.beginPath(); g.ellipse(PAD + y, Y(x), q, q * 0.86, 0, 0, 7); g.stroke(); }, dot = (x, y, q, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(PAD + y, Y(x), q, q * 0.86, 0, 0, 7); g.fill(); };
  bar(W / 2 + 62, 5, t.blue); bar(W / 2 - 62, 5, t.blue); bar(W / 2, 5, t.line); bar(GL, 2, t.line); bar(GR, 2, t.line);
  ring(W / 2, CY, 36, t.blue); 
  for (const x of [GL + 82, GR - 82]) for (const y of [56, H - 56]) { ring(x, y, 27, t.line, 1.5); dot(x, y, 3.5, t.line); }
  for (const [x, s] of [[GL, 1], [GR, -1]]) { g.fillStyle = 'rgba(80,150,230,.38)'; g.beginPath(); g.ellipse(PAD + CY, Y(x), 34, 27, 0, s > 0 ? Math.PI : 0, s > 0 ? 7 - 0.717 : Math.PI); g.fill(); g.strokeStyle = t.line; g.lineWidth = 1.5; g.stroke(); }
  g.restore();
  rinks.set(key, c); return c;
}

export class View {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.cam = null; this.fx = []; this.pop = []; this.seen = 0; this.shake = 0; this.flash = 0; this.flip = false; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }
  size() { // whole-pixel canvas, scaled up by CSS
    const b = this.cv.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return;
    const w = VW, h = Math.max(150, Math.min(W + TOP + 30, Math.round((b.height / b.width) * VW)));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
  }
  reset() { this.fx = []; this.pop = []; this.seen = 0; this.cam = null; }
  // rink -> screen
  X(y) { return PAD + (this.flip ? H - y : y); }
  Y(x) { return TOP + (this.flip ? x : W - x) - this.cam; }
  A(a) { return this.flip ? Math.atan2(Math.cos(a), -Math.sin(a)) : Math.atan2(-Math.cos(a), Math.sin(a)); }

  events(S, sound) {
    for (const e of S.ev) if (e.n > this.seen) {
      this.seen = e.n; sound?.(e, S);
      const add = (n, col, sp, up = 1) => { for (let i = 0; i < (this.calm ? n / 3 : n); i++) { const a = Math.random() * 7, v = Math.random() * sp; this.fx.push({ x: e.x, y: e.y, z: 3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * up, t: 20 + Math.random() * 18, c: col[i % col.length] }); } };
      const pop = (s, c, big) => this.pop.push({ x: e.x, y: e.y, s, c, big, t: 0 });
      if (e.k === 'bighit') { add(22, ['#fff', '#ffe27a', '#ff9a4d'], 2.6, 2.4); this.shake = 7; pop('BAM!', '#ffe27a', 1); } else if (e.k === 'hit') { add(9, ['#fff', '#cfe8ff'], 1.6, 1.4); this.shake = 2; }
      else if (e.k === 'save') { add(8, ['#fff', '#9fe0ff'], 1.4, 1.2); pop('Save!', '#9fe0ff'); } else if (e.k === 'post') { add(10, ['#ffd95a', '#ff6a5a'], 2, 1.6); pop('Post!', '#ff9a8a'); this.shake = 3; }
      else if (e.k === 'cannon') { add(26, ['#ff9a4d', '#ffe27a', '#ff5a3c'], 2.6, 1.6); this.shake = 6; pop('CANNON!', '#ff9a4d', 1); } else if (e.k === 'onetimer') pop('One-timer!', '#ffe27a'); else if (e.k === 'steal') pop('Steal', '#c8f0c0');
      else if (e.k === 'deke' || e.k === 'whiff') pop(e.d, e.k === 'deke' ? '#d9c8ff' : '#ff9ad0'); else if (e.k === 'block') { add(7, ['#fff'], 1.6); pop('Blocked', '#fff'); } else if (e.k === 'box') pop(e.d, '#ff9a8a', 1);
      else if (e.k === 'ice') add(16, ['#c8f4ff', '#fff', '#7fd4ff'], 1.4, 2); else if (e.k === 'blink') add(18, ['#d9c8ff', '#fff', '#9a7cf0'], 1.8, 1.6); else if (e.k === 'slip') pop('Whoops', '#9fe0ff'); else if (e.k === 'say') pop(e.d, '#fff');
      else if (e.k === 'ring') this.fx.push({ ring: e.d, x: e.x, y: e.y, t: 26, T: 26 }); else if (e.k === 'card') { const c = cardOf(e.d[1]); pop(c.name + '!', '#ffe27a', 1); add(16, ['#ffe27a', '#fff'], 2, 2); }
      else if (e.k === 'goal') { this.flash = 24; this.shake = 9; for (let i = 0; i < 80; i++) this.fx.push({ x: e.x, y: e.y, z: 10, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vz: 1 + Math.random() * 4, t: 60 + Math.random() * 60, c: [...S.teams[e.d[0]].c, '#fff'][i % 4] }); }
      else if (e.k === 'fall') add(8, ['#fff', '#d8ecfa'], 1.4, 1); else if (e.k === 'shot') add(5, ['#fff', '#d8ecfa'], 1.4, 0.8);
    }
  }

  draw(S, dt = 1) {
    const g = this.g, vh = this.cv.height, full = W + TOP + 30, a = S.teams[0], b = S.teams[1];
    g.imageSmoothingEnabled = false;
    const p = S.pucks[0]; let focus = (this.flip ? p.x : W - p.x) + TOP - vh / 2 + clampN(p.vx * -(this.flip ? -1 : 1) * 10, -50, 50);
    if (S.phase === 'pick') focus = (this.flip ? p.x : W - p.x) + TOP - vh / 2;
    focus = Math.max(0, Math.min(full - vh, focus)); this.cam = this.cam === null ? focus : this.cam + (focus - this.cam) * Math.min(1, 0.09 * dt);
    const cam = this.cam; this.cam = Math.round(cam);
    if (this.shake > 0) { this.shake -= dt * 0.6; if (!this.calm) { g.setTransform(1, 0, 0, 1, Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake)); } } else g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(rink(S.theme, a, b), 0, -this.cam);
    g.globalAlpha = 0.5; for (const h of S.haz) { g.fillStyle = '#5aa8d8'; g.beginPath(); g.ellipse(this.X(h.y), this.Y(h.x), h.r, h.r * 0.7, 0, 0, 7); g.fill(); g.fillStyle = '#d6f2ff'; g.beginPath(); g.ellipse(this.X(h.y) - h.r * 0.25, this.Y(h.x) - h.r * 0.2, h.r * 0.4, h.r * 0.16, 0, 0, 7); g.fill(); } g.globalAlpha = 1;

    const list = [];
    for (const s of S.sk) if (!s.box) list.push({ y: this.Y(s.x), d: () => this.skater(S, s) });
    for (const q of S.pucks) list.push({ y: this.Y(q.x) - 1, d: () => this.puck(S, q) });
    for (const side of [0, 1]) this.net(side, list);
    list.sort((m, n) => m.y - n.y).forEach((o) => o.d());

    for (const f of this.fx) {
      f.t -= dt; const x = this.X(f.y);
      if (f.ring) { g.strokeStyle = '#ffe27a'; g.lineWidth = 3; g.globalAlpha = Math.max(0, f.t / f.T); g.beginPath(); g.ellipse(x, this.Y(f.x), f.ring * (1 - f.t / f.T), f.ring * 0.8 * (1 - f.t / f.T), 0, 0, 7); g.stroke(); g.globalAlpha = 1; continue; }
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 0.13 * dt; if (f.z < 0) { f.z = 0; f.vx *= 0.6; f.vy *= 0.6; } g.fillStyle = f.c; g.fillRect(Math.round(x), Math.round(this.Y(f.x) - f.z), 2, 2);
    }
    this.fx = this.fx.filter((f) => f.t > 0);
    if (this.flash > 0) { this.flash -= dt; if (!this.calm) { g.globalAlpha = Math.max(0, this.flash / 60); g.fillStyle = '#fff'; g.fillRect(-9, -9, VW + 18, vh + 18); g.globalAlpha = 1; } }
    let row = 0;
    for (const q of this.pop) { q.t += dt; const x = clampN(this.X(q.y), 40, VW - 40), y = clampN(this.Y(q.x) - 36 - Math.min(14, q.t * 0.8), 14 + row++ * 0, vh - 8); g.globalAlpha = q.t > 48 ? Math.max(0, 1 - (q.t - 48) / 14) : 1; this.text(q.s, x, y, q.c, q.big ? 14 : 10); }
    g.globalAlpha = 1; this.pop = this.pop.filter((q) => q.t < 62).slice(-7);
    this.cam = cam; g.setTransform(1, 0, 0, 1, 0, 0);
  }
  text(s, x, y, c, size = 10) { const g = this.g; g.font = `${Math.round(size * 1.35)}px "Jersey 15", monospace`; g.textAlign = 'center'; const half = g.measureText(s).width / 2; x = clampN(x, half + 3, VW - half - 3); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = '#1a1230'; g.strokeText(s, Math.round(x), Math.round(y)); g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); }

  net(side, list) {
    const g = this.g, x0 = side ? GR : GL, up = (side === 1) !== this.flip, L = this.X(CY) - MOUTH - 2, w = MOUTH * 2 + 4, line = Math.round(this.Y(x0)), hgt = 17;
    const mesh = (y, h) => { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(L, y, w, h); g.fillStyle = 'rgba(120,130,170,.75)'; for (let i = 0; i <= w; i += 4) g.fillRect(L + i, y, 1, h); for (let i = 0; i <= h; i += 4) g.fillRect(L, y + i, w, 1); };
    const pipe = (x, y, a, b) => { g.fillStyle = '#7a1730'; g.fillRect(x - 1, y - 1, a + 2, b + 2); g.fillStyle = '#e23b4e'; g.fillRect(x, y, a, b); g.fillStyle = '#ff9a94'; g.fillRect(x, y, a > b ? a : 1, a > b ? 1 : b); };
    if (up) { // opening faces us
      list.push({ y: line - DEPTH, d: () => { g.fillStyle = 'rgba(30,30,80,.2)'; g.fillRect(L, line - DEPTH, w, DEPTH); mesh(line - DEPTH - hgt + 4, DEPTH + hgt - 6); } });
      list.push({ y: line + 0.5, d: () => { pipe(L - 1, line - hgt, 3, hgt + 1); pipe(L + w - 2, line - hgt, 3, hgt + 1); pipe(L - 1, line - hgt, w + 2, 3); } });
    } else { // we see the back of it
      list.push({ y: line, d: () => { g.fillStyle = 'rgba(30,30,80,.2)'; g.fillRect(L, line, w, DEPTH); pipe(L - 1, line - hgt, 3, hgt + 1); pipe(L + w - 2, line - hgt, 3, hgt + 1); pipe(L - 1, line - hgt, w + 2, 3); } });
      list.push({ y: line + DEPTH, d: () => { mesh(line - hgt + 3, DEPTH + hgt - 4); g.fillStyle = '#c8cbe0'; g.fillRect(L - 1, line + DEPTH - 2, w + 2, 2); } });
    }
  }
  skater(S, s) {
    const g = this.g, x = this.X(s.y), y = this.Y(s.x), mv = Math.hypot(s.vx, s.vy); let ps = s.pose, f = 0;
    if (ps === 'skate') { if (s.charge > 0) ps = 'wind'; else if (mv < 0.5) ps = 'glide'; else f = Math.floor((s.id * 13 + S.tick * (0.1 + mv * 0.05)) % 8); } else if (ps === 'deke' || ps === 'cheer') f = Math.floor(s.pt / 3) % 8; else if (ps === 'save' || ps === 'down') f = 0; else f = Math.min(7, s.pt >> 1);
    if (s.g && ps !== 'save' && ps !== 'cheer') { ps = 'glide'; f = 0; }
    const sp = sprite(S.teams[s.team], s.slot, ps, this.A(s.face), f, 1.2), X = Math.round(x - sp.x), Y = Math.round(y - sp.y);
    g.fillStyle = 'rgba(24,24,70,.26)'; g.beginPath(); g.ellipse(x, y + 1, s.g ? 12 : 9, 4, 0, 0, 7); g.fill();
    if (S.pucks.some((p) => p.by === s.id)) { g.strokeStyle = S.teams[s.team].c[2]; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 1, 12, 6, 0, 0, 7); g.stroke(); }
    if (s.ghost > 60) g.globalAlpha = 0.55;
    if ((s.hustling || s.chk) && !this.calm && mv > 1.6) { g.save(); g.globalAlpha = 0.18; const dx = this.flip ? s.vy : -s.vy, dy = this.flip ? -s.vx : s.vx; g.drawImage(sp.c, Math.round(X + dx * 3), Math.round(Y + dy * 3)); g.restore(); if (s.ghost > 60) g.globalAlpha = 0.55; }
    g.drawImage(sp.c, X, Y); g.globalAlpha = 1;
    if (s.ice > 0) { g.fillStyle = 'rgba(140,220,255,.55)'; g.fillRect(X + 14, Y + 4, 27, 38); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(X + 17, Y + 7, 3, 16); g.strokeStyle = '#4fa8d8'; g.lineWidth = 1; g.strokeRect(X + 14.5, Y + 4.5, 26, 37); }
    if (s.down > 0) for (let i = 0; i < 3; i++) { const a = S.tick * 0.12 + i * 2.1; g.fillStyle = '#ffe27a'; g.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - 12 + Math.sin(a) * 3), 2, 2); }
    const mark = s.fl.brawl ? '#ff5a4a' : s.fl.cannon || s.fl.snap ? '#ffb03a' : s.fl.hunt ? '#ff8a5a' : s.magnet > 0 ? '#e86ad0' : null; // a card is riding on this skater
    if (mark) { const yy = Y - 5 + Math.round(Math.sin(S.tick / 9) * 1.5); g.fillStyle = '#1a1230'; g.fillRect(Math.round(x) - 4, yy - 1, 8, 5); g.fillStyle = mark; g.fillRect(Math.round(x) - 3, yy, 6, 2); g.fillRect(Math.round(x) - 1, yy + 2, 2, 2); }
  }
  puck(S, p) {
    const g = this.g, x = Math.round(this.X(p.y)), y = Math.round(this.Y(p.x)), v = Math.hypot(p.vx, p.vy);
    if (p.by < 0 && v > 3) { for (let i = 1; i < 7; i++) { g.globalAlpha = 0.45 - i * 0.06; g.fillStyle = p.cannon ? '#ff8a3a' : p.shot ? '#ff9ab0' : '#fff'; g.fillRect(Math.round(this.X(p.y - p.vy * i * 0.7)) - 2, Math.round(this.Y(p.x - p.vx * i * 0.7)) - 2, 4, 3); } g.globalAlpha = 1; }
    g.fillStyle = '#efeaf8'; g.fillRect(x - 4, y - 4, 8, 6); g.fillStyle = '#120c22'; g.fillRect(x - 3, y - 3, 6, 4); g.fillStyle = '#54486e'; g.fillRect(x - 3, y - 3, 6, 1);
  }

  // The fight fills the view with big sprites on a spinning battle floor.
  fight(S, dt) {
    const g = this.g, vh = this.cv.height, X = S.fight, t = X.t, F = X.F; g.imageSmoothingEnabled = false;
    const mid = vh * 0.6, grd = g.createLinearGradient(0, 0, 0, mid); grd.addColorStop(0, '#2b1a4e'); grd.addColorStop(1, '#a0486a'); g.fillStyle = grd; g.fillRect(0, 0, VW, vh);
    for (let r = 0; r < 9; r++) for (let k = 0; k < 24; k++) { // rows of fans, darker towards the back
      const n = (r * 31 + k * 17) % 23, x = k * 12 - (r & 1 ? 6 : 0), y = mid - 104 + r * 11 + (this.calm ? 0 : Math.round(Math.sin(performance.now() / 160 + n) * 1.5));
      g.globalAlpha = 0.3 + r * 0.08; g.fillStyle = ['#c2546a', '#5b8bd0', '#e0a24a', '#7a5fb0', '#d8d3e8'][n % 5]; g.fillRect(x, y + 6, 10, 9); g.fillStyle = ['#f0c8a0', '#b07a52', '#6e452f'][n % 3]; g.fillRect(x + 2, y, 6, 6); g.fillStyle = ['#2a1d1a', '#6b3f22', '#e8c35a'][(n >> 1) % 3]; g.fillRect(x + 2, y, 6, 2);
    } g.globalAlpha = 1;
    g.fillStyle = '#f3efe2'; g.fillRect(0, mid - 8, VW, 10); g.fillStyle = '#e9b93c'; g.fillRect(0, mid + 1, VW, 3); const ic = g.createLinearGradient(0, mid, 0, vh); ic.addColorStop(0, '#a9cdea'); ic.addColorStop(1, '#eef8ff'); g.fillStyle = ic; g.fillRect(0, mid + 4, VW, vh - mid);
    g.fillStyle = 'rgba(210,69,90,.75)'; g.fillRect(VW / 2 - 4, mid + 4, 8, vh);
    const S2 = Math.min(3.8, vh / 72), left = F.findIndex((f) => S.sk[f.id].team === (this.flip ? 1 : 0));
    F.forEach((f, i) => {
      const L = i === left, team = S.teams[S.sk[f.id].team], sgn = L ? 1 : -1, mv = f.mv, near = 24 + (t < 60 ? (60 - t) * 0.8 : 0), won = X.end && X.win === i, lost = X.end && X.win !== i;
      const ps = lost ? 'down' : won ? 'cheer' : mv === 'jab' ? 'jab' : mv === 'hay' ? 'hay' : mv === 'block' ? 'cover' : mv === 'hurt' || mv === 'stag' ? 'hurt' : 'guard';
      const fr = mv === 'jab' ? Math.min(7, Math.floor((f.t / 16) * 8)) : mv === 'hay' ? Math.min(7, Math.floor((f.t / (MOVES.hay.at + 14)) * 8)) : Math.floor(performance.now() / 110) % 8;
      const sp = sprite(team, S.sk[f.id].slot, ps, L ? 0 : Math.PI, lost ? 0 : fr, S2), x = VW / 2 - sgn * near * S2 * 0.36 * 1.2 + (mv === 'hurt' ? -sgn * 5 : mv === 'jab' || mv === 'hay' ? sgn * 5 : 0) - (lost ? sgn * 12 : 0), y = mid + (vh - mid) * 0.62;
      g.fillStyle = 'rgba(24,24,70,.28)'; g.beginPath(); g.ellipse(x, y + 2, 12 * S2, 4 * S2, 0, 0, 7); g.fill(); g.drawImage(sp.c, Math.round(x - sp.x), Math.round(y - sp.y));
      const bw = VW / 2 - 18, bx = L ? 8 : VW / 2 + 10, k = Math.max(0, f.hp / f.max); g.fillStyle = '#1a1230'; g.fillRect(bx - 2, 20, bw + 4, 12); g.fillStyle = '#4a3a6a'; g.fillRect(bx, 22, bw, 8); g.fillStyle = k > 0.5 ? '#6fd06a' : k > 0.25 ? '#ffc94a' : '#ff5a4a'; g.fillRect(L ? bx : bx + bw * (1 - k), 22, bw * k, 8);
      this.text(team.sk[S.sk[f.id].slot].name, bx + bw / 2, 15, '#fff', 12);
    });
    for (const q of this.hits ??= []) { q.t -= dt; this.text(q.s, q.x, q.y - (20 - q.t), q.c, q.b ? 22 : 15); } this.hits = this.hits.filter((q) => q.t > 0);
    if (X.end) this.text(`${S.teams[S.sk[F[X.win].id].team].sk[S.sk[F[X.win].id].slot].name} wins!`, VW / 2, 54, '#ffe27a', 20); else if (t > 0 && t < 60) this.text('Gloves are off!', VW / 2, 54, '#ffe27a', 18);
  }
  fightEvent(S, e) { const f = S.fight; if (!f || !['jab', 'hay', 'block'].includes(e.k)) return; const right = (S.sk[f.F[e.d].id].team === 1) !== this.flip; (this.hits ??= []).push({ s: e.k === 'hay' ? 'KAPOW!' : e.k === 'jab' ? 'Pop' : 'Blocked', x: VW / 2 + (right ? 46 : -46), y: this.cv.height * 0.45, c: e.k === 'block' ? '#9fe0ff' : e.k === 'hay' ? '#ff7a4a' : '#ffe27a', b: e.k === 'hay', t: 20 }); if (e.k === 'hay') this.shake = 6; }
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
