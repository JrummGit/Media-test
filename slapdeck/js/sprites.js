// Pixel sprites made the way 32-bit handhelds did it: a small 3D figure of balls and
// capsules is lit, z-buffered and squashed into a few flat tones, then outlined.
// Because it is a model, every player look works from all 16 directions and in every pose.
import { SKINS, HAIRC, LOGOS, LOGO_NAMES } from './teams.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ramps = new Map();
export function ramp(h) { // shadows drift to violet, lights to cream
  let r = ramps.get(h);
  if (!r) { const c = rgb(h); r = [mix(c, [34, 18, 62], 0.62), mix(c, [44, 28, 80], 0.34), c, mix(c, [255, 246, 214], 0.28), mix(c, [255, 252, 236], 0.6)]; ramps.set(h, r); }
  return r;
}
const OUT = [26, 18, 44], K = Math.cos(0.62), Q = Math.sin(0.62), L = [-0.5, -0.62, 0.6];
const flat = (c) => [c, c, c, c, c];
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

// part: { a, b, r, r2, m } with a/b as [right, forward, up]; m(nx, ny, nz, px, py, pz) -> ramp
function raster(parts, ang, S, w, h, cx, cy) {
  const z = new Float32Array(w * h).fill(-1e9), px = new Uint8ClampedArray(w * h * 4), fx = Math.cos(ang), fy = Math.sin(ang);
  for (const p of parts) {
    const b = p.b ?? p.a, len = Math.hypot(b[0] - p.a[0], b[1] - p.a[1], b[2] - p.a[2]), n = Math.max(1, Math.ceil(len / (Math.min(p.r, p.r2 ?? p.r) * 0.4))), mat = typeof p.m === 'function' ? p.m : () => p.m;
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = [0, 1, 2].map((k) => p.a[k] + (b[k] - p.a[k]) * t), r = p.r + ((p.r2 ?? p.r) - p.r) * t;
      const X = fx * c[1] - fy * c[0], Y = fy * c[1] + fx * c[0], sx = cx + X * S, sy = cy + (Y * Q - c[2] * K) * S, d = Y * K + c[2] * Q, R = r * S;
      for (let y = Math.max(0, Math.floor(sy - R)); y <= Math.min(h - 1, sy + R); y++) for (let x = Math.max(0, Math.floor(sx - R)); x <= Math.min(w - 1, sx + R); x++) {
        const nx = (x + 0.5 - sx) / R, ny = (y + 0.5 - sy) / R, q = nx * nx + ny * ny; if (q > 1) continue;
        const nz = Math.sqrt(1 - q), D = d + nz * r, o = y * w + x; if (D <= z[o]) continue;
        z[o] = D;
        const wy = ny * Q + nz * K, wz = -ny * K + nz * Q, lf = nx * fx + wy * fy, lr = -nx * fy + wy * fx; // back to body space
        const rp = mat(lr, lf, wz, c[0] + lr * r, c[1] + lf * r, c[2] + wz * r), li = nx * L[0] + ny * L[1] + nz * L[2];
        const col = rp[li < -0.12 ? 0 : li < 0.26 ? 1 : li < 0.72 ? 2 : li < 0.93 ? 3 : 4];
        px[o * 4] = col[0]; px[o * 4 + 1] = col[1]; px[o * 4 + 2] = col[2]; px[o * 4 + 3] = 255;
      }
    }
  }
  const src = px.slice(), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x, i = o * 4;
    if (!src[i + 3]) { if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) { px[i] = OUT[0]; px[i + 1] = OUT[1]; px[i + 2] = OUT[2]; px[i + 3] = 255; } } else if ((x && at(x - 1, y) && z[o - 1] - z[o] > 3.2) || (y && at(x, y - 1) && z[o - w] - z[o] > 3.2) || (x < w - 1 && at(x + 1, y) && z[o + 1] - z[o] > 3.2)) for (let k = 0; k < 3; k++) px[i + k] = px[i + k] * 0.5 + OUT[k] * 0.3;
  }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); return cv;
}

function jersey(T, p, big) {
  const [a, b, c] = T.c.map(ramp), logo = LOGOS[LOGO_NAMES[T.logo]].split(' '), num = String(p.num ?? 0);
  return (nx, ny, nz, x, y, z) => {
    if (big && ny > 0.25) { const u = Math.floor((x + 2.1) / 0.6), v = Math.floor((16.9 - z) / 0.62); if (logo[v]?.[u] === '#') return T.pat === 0 || T.pat === 2 ? c : ramp('#ffffff'); }
    if (big && ny < -0.2) { const wd = num.length * 4 - 1, u = Math.floor((-x) / 0.62 + wd / 2), v = Math.floor((16.6 - z) / 0.72), g = Math.floor(u / 4); if (u >= 0 && v >= 0 && v < 5 && u % 4 < 3 && num[g] && DIGITS[num[g]][v * 3 + (u % 4)] === '1') return c; }
    switch (T.pat) {
      case 1: return z < 12.6 && z > 11.4 ? c : z < 13.6 && z > 10.4 ? b : a;
      case 2: return z > 15.6 ? b : z > 14.9 ? c : a;
      case 3: return x > 0 ? b : a;
      case 4: return Math.abs(x + (z - 14) * 0.8) < 1.5 ? b : a;
      case 5: return Math.floor(z / 2.1) & 1 ? b : a;
      default: return z < 11.4 ? c : a;
    }
  };
}
function head(p, T, at, goalie) {
  const sk = ramp(SKINS[p.skin]), hr = ramp(HAIRC[p.hairc ?? 0]), helm = ramp(T.c[0]), trim = ramp(T.c[2]), white = ramp('#eceaf4'), eye = flat([30, 20, 40]), out = [], [x, y, z] = at, H = p.head;
  const face = (nx, ny, nz) => {
    if (goalie) { if (ny > 0.35 && nz < 0.42 && nz > -0.75) return (nz > 0.02 && nz < 0.3 && Math.abs(nx) > 0.12 && Math.abs(nx) < 0.62) ? eye : Math.abs(nx) < 0.1 || (nz < -0.1 && Math.floor(nz * 9) & 1) ? ramp('#b9bccb') : white; return nz > 0.55 ? trim : helm; }
    const top = nz > 0.5 || (ny < 0.12 && nz > -0.35);
    if ((H === 0 || H === 1) && top) return Math.abs(nx) < 0.16 && nz > 0.5 ? trim : helm;
    if (H === 1 && ny > 0.4 && nz > 0.1) return nx < -0.1 ? ramp('#bfe8f4') : ramp('#7fb7d8');
    if (H === 3 && nz > 0.44) return nz < 0.62 ? trim : helm;
    if (H === 4 && nz > 0.42 && nz < 0.66) return trim;
    if (H === 5 && nz > 0.46) return nz < 0.6 ? trim : ramp('#9aa0b4');
    if (H === 6 && nz > 0.56) return ramp('#f2c037');
    if (p.hair !== 5 && (nz > 0.62 || (ny < 0.05 && nz > -0.45)) && !(p.hair === 4 && Math.abs(nx) > 0.3)) return hr;
    if (ny > 0.4 && Math.abs(Math.abs(nx) - 0.36) < 0.13 && nz > 0.04 && nz < 0.4) return eye;
    if (p.beard === 2 && ny > -0.1 && nz < -0.16) return hr; if (p.beard === 3 && ny > 0.5 && nz < -0.02 && nz > -0.3) return hr; if (p.beard === 1 && ny > 0.1 && nz < -0.2) return [sk[0], sk[0], sk[1], sk[1], sk[1]];
    return sk;
  };
  out.push({ a: [x, y, z], r: goalie ? 4.7 : 5, m: face });
  if (goalie) return out;
  const back = (r, l) => out.push({ a: [x, y - 3, z - 0.5], b: [x, y - 3.8, z - l], r, r2: r * 0.7, m: hr });
  if (p.hair === 1) back(3, 6); if (p.hair === 2) back(2.4, 4.4); if (p.hair === 3) out.push({ a: [x, y - 4.4, z + 1], b: [x, y - 6.6, z - 4], r: 1.5, r2: 0.9, m: hr });
  if (p.hair === 4 && H !== 3) for (let i = -2; i <= 2; i++) out.push({ a: [x, y + i * 1.5 - 0.6, z + 4.6 - Math.abs(i) * 0.6], r: 1.3, m: hr });
  if (H === 3) out.push({ a: [x, y, z + 5], r: 1.5, m: trim });
  if (H === 5) for (const s of [-1, 1]) out.push({ a: [x + s * 4, y, z + 2], b: [x + s * 6.3, y, z + 6], r: 1.4, r2: 0.7, m: ramp('#efe3c2') });
  if (H === 6) for (const s of [-1, 0, 1]) out.push({ a: [x + s * 3, y + (s ? 0 : 2.6), z + 3.4], b: [x + s * 3.3, y + (s ? 0 : 2.8), z + 5.6], r: 1, r2: 0.6, m: ramp('#ffd95a') });
  if (p.beard === 2) out.push({ a: [x, y + 2.4, z - 3.4], r: 2.1, m: hr });
  return out;
}

// frame: 0-7 through the pose
function figure(p, T, g, ps, f, big) {
  const J = jersey(T, p, big), pants = ramp(T.c[1] === T.c[0] ? T.c[2] : g ? T.c[0] : mixHex(T.c[0], '#241a38', 0.55)), sock = ramp(T.c[1]), glove = ramp(T.c[2]), blade = ramp('#c9d2e6'), boot = ramp('#2b2636'), wood = ramp('#d9a861'), tapeM = ramp('#3a3448'), white = ramp('#f2f0ea');
  const bulk = g ? 1.15 : 0.88 + (p.st?.[2] ?? 4) * 0.045, ph = (f / 8) * Math.PI * 2, P = [];
  const cap = (a, b, r, m, r2) => P.push({ a, b, r, r2, m });
  if (ps === 'down') { // flat on the ice
    cap([-1.8, -5, 2.2], [-3.4, -12, 1.6], 2, pants, 1.6); cap([1.8, -5, 2.2], [4.4, -11.5, 1.6], 2, pants, 1.6);
    cap([-3.4, -12, 1.6], [-3.8, -14, 1.6], 1.5, boot); cap([4.4, -11.5, 1.6], [5, -13.5, 1.6], 1.5, boot);
    cap([0, -4, 3.2], [0, 2.5, 3.4], 3.7 * bulk, (a, b, c, x, y) => J(a, -c, b, x, 0, 14 + y * 0.7)); cap([-3.4, 2, 3], [-8, 5, 1.8], 1.7, ramp(T.c[0])); cap([3.4, 2, 3], [8, 0, 1.8], 1.7, ramp(T.c[0])); cap([-8, 5, 1.8], null, 1.9, glove); cap([8, 0, 1.8], null, 1.9, glove);
    return P.concat(head(p, T, [0, 7.4, 4.2], g));
  }
  let lean = 1.4, hipZ = 9.6, a = [0, 0], step = 0, LH = [-2.6, 6.2, 9.6], RH = [3.4, 5.4, 12.2], tip = [2, 11.8, 0.8], bob = 0, stick = true;
  if (ps === 'skate') { step = Math.sin(ph); lean = 2.2; bob = Math.abs(Math.cos(ph)) * 0.6; }
  if (ps === 'glide' || ps === 'pass') { step = 0.25; }
  if (ps === 'pass') { tip = [-2 - f, 11 - f * 0.3, 1 + f * 0.3]; }
  if (ps === 'wind') { lean = 0.6; RH = [5.4, -0.6, 15]; LH = [2.6, 3.4, 12]; tip = [9.5, -7, 17]; step = 0.5; }
  if (ps === 'shoot') { const k = Math.min(1, f / 3); lean = 3.4; RH = [3 - 4 * k, 5, 12]; LH = [-2 - 2 * k, 6, 9.5]; tip = [3 - 12 * k, 11 - k, 1 + 8 * k]; step = 0.7; }
  if (ps === 'check') { lean = 4.6; hipZ = 8.6; RH = [3.4, 7, 13]; LH = [-3.4, 7, 13]; tip = [8, 7.6, 13]; step = 0.9; }
  if (ps === 'poke') { lean = 4.2; RH = [2.6, 8, 10]; LH = [1, 3, 11]; tip = [1, 19, 0.8]; step = 0.8; }
  if (ps === 'deke') { a = [Math.sin(ph) * 2.4, 0]; lean = 2.8; hipZ = 8.6; tip = [Math.sin(ph) * 6, 11, 0.8]; step = Math.cos(ph) * 0.7; }
  if (ps === 'hurt') { lean = -3; RH = [6.5, 1, 14]; LH = [-6.5, 1, 15]; tip = [9, 7, 6]; step = -0.5; }
  if (ps === 'cheer') { const b = Math.abs(Math.sin(ph)); bob = b * 2; lean = 0; RH = [4.8, 1.4, 23 + b * 2]; LH = [-4.8, 1.4, 23 + b * 2]; tip = [8, 0, 33]; }
  if (ps === 'guard') { stick = false; bob = Math.sin(ph) * 0.5; lean = 1; LH = [-2.8, 5.4, 16.2 + bob]; RH = [2.8, 4.4, 15.4 - bob]; step = 0.5; }
  if (ps === 'jab') { stick = false; const k = Math.sin(Math.min(1, f / 7) * Math.PI); lean = 2 + k; LH = [-2 + k * 1.4, 5.4 + k * 7, 17]; RH = [2.8, 4, 15.4]; step = 0.6; }
  if (ps === 'hay') { stick = false; const k = f / 7; lean = k < 0.6 ? -1 - k : 4; RH = k < 0.6 ? [6 + k * 3, -3 - k * 5, 14 - k * 2] : [0, 13, 18]; LH = [-3, 4.6, 15]; step = k < 0.6 ? -0.3 : 0.9; }
  if (ps === 'cover') { stick = false; lean = 0.2; LH = [-1.6, 5.4, 19]; RH = [1.8, 5.2, 18]; hipZ = 8.8; step = 0.3; }
  if (ps === 'stand') { stick = big !== 2; bob = Math.sin(ph) * 0.35; lean = 0.5; RH = [4.4, 3.4, 11.4]; LH = [-4.6, 1.4, 10.4]; tip = [7, 10, 0.8]; }
  if (g && ps !== 'cheer' && ps !== 'down') { const save = ps === 'save'; hipZ = save ? 5.4 : 8.2; lean = 2.4; bob = 0;
    for (const s of [-1, 1]) { const X = s * (save ? 5.6 : 3.7); cap([X, 2.6, save ? 2.2 : 1.6], [X * (save ? 0.72 : 0.9), 3, save ? 5 : 8.6], save ? 3 : 2.7, (nx, ny, nz, x, y, z) => (Math.abs(z - 5) < 0.8 ? glove : white)); cap([X * 0.9, 0, 1.4], null, 1.5, boot); }
    cap([-2, 0, hipZ], [2, 0, hipZ], 3.2, pants); cap([0, 0.4, hipZ + 1], [0, lean, hipZ + 6.6], 4.4, J, 4.8);
    cap([-4.6, lean, hipZ + 7], [-7.2, 4.6, hipZ + 3 + (save ? 5 : 0)], 2, ramp(T.c[0])); cap([4.6, lean, hipZ + 7], [6.8, 4.6, hipZ + 2], 2, ramp(T.c[0]));
    cap([-7.8, 5.4, hipZ + 3 + (save ? 6 : 0)], null, 2.8, glove); cap([7, 5.4, hipZ + 1.6], [7, 5.8, hipZ + 4], 2.2, white);
    cap([6.6, 6, hipZ + 1], [3, 8.4, 1], 0.8, wood); cap([3.4, 8.4, 1], [-1.8, 9, 1], 1, white);
    return P.concat(head({ ...p, hairc: 0, hair: 5 }, T, [0, lean + 1.2, hipZ + 12.6], true));
  }
  const hx = a[0] * 0.4; hipZ += bob;
  for (const s of [-1, 1]) {
    const k = step * s, foot = [s * 2.7 + (Math.abs(k) * s) * 0.9, k * 4.6, 1.7 + Math.max(0, -k) * 1.3], knee = [s * 2.5 + hx, k * 2 + 1.5, 5.4 + bob];
    cap([s * 1.9 + hx, 0, hipZ - 1], knee, 2.25 * bulk, pants, 1.9); cap(knee, foot, 1.75, sock, 1.6); cap([foot[0], foot[1] - 0.6, foot[2]], [foot[0], foot[1] + 1.7, foot[2] - 0.2], 1.45, boot); cap([foot[0], foot[1] - 1.8, foot[2] - 1.5], [foot[0], foot[1] + 2.6, foot[2] - 1.5], 0.5, blade);
  }
  const sh = [a[0], lean, hipZ + 7.2];
  cap([hx - 1.1, 0.2, hipZ], [hx + 1.1, 0.2, hipZ], 2.9 * bulk, pants);
  cap([hx, 0.3, hipZ + 1.4], [sh[0], lean * 0.8, hipZ + 5], 3.5 * bulk, J, 3.9 * bulk); cap([sh[0] - 2.3 * bulk, lean, sh[2] - 0.8], [sh[0] + 2.3 * bulk, lean, sh[2] - 0.8], 3.1 * bulk, J);
  for (const [s, H] of [[-1, LH], [1, RH]]) { const S0 = [sh[0] + s * 4.3 * bulk, lean, sh[2] - 0.4], el = [(S0[0] + H[0] + a[0]) / 2 + s * 1.6, (S0[1] + H[1]) / 2 - 0.8, (S0[2] + H[2]) / 2 - 0.8], h2 = [H[0] + a[0] * 0.5, H[1], H[2] + (ps === 'cheer' ? 0 : bob)];
    const am = T.pat === 3 && s > 0 ? ramp(T.c[1]) : ramp(T.c[0]); cap(S0, el, 1.9 * bulk, am, 1.7 * bulk); cap(el, h2, 1.7 * bulk, T.pat === 1 || T.pat === 5 ? ramp(T.c[1]) : am, 1.5); cap(h2, null, big ? 1.95 : 1.9, stick || ps === 'hay' || ps === 'cover' ? glove : ramp(SKINS[p.skin])); }
  if (stick) { const T0 = tip, but = [RH[0] * 1.2 + (RH[0] - T0[0]) * 0.12, RH[1] - 1.4, RH[2] + 1.6]; cap(but, T0, 0.55, wood); const d = Math.sign(T0[0] - RH[0]) || -1; cap(T0, [T0[0] + (ps === 'cheer' ? 2.4 : d * -2.8), T0[1] + 1, T0[2]], 0.75, tapeM); }
  return P.concat(head(p, T, [sh[0] * 1.1, lean + 1, hipZ + 13.2], false));
}
const mixHex = (a, b, t) => '#' + mix(rgb(a), rgb(b), t).map((v) => v.toString(16).padStart(2, '0')).join('');

const cache = new Map(), ids = new WeakMap(); let nid = 0;
const idOf = (o) => ids.get(o) ?? (ids.set(o, ++nid), nid);
// Returns { c: canvas, x, y } where x, y is the point between the skates.
export function sprite(team, slot, ps, ang, f, S = 1) {
  const g = slot === 3, p = g ? team.g : team.sk[slot], dir = ((Math.round(ang / (Math.PI / 8)) % 16) + 16) % 16, key = `${idOf(team)}/${slot}/${ps}/${dir}/${f}/${S}`;
  let c = cache.get(key);
  if (!c) {
    const w = Math.round(46 * S), h = Math.round((ps === 'cheer' ? 52 : 44) * S), cx = w / 2, cy = h - 13 * S; if (cache.size > 6000) cache.clear();
    c = { c: raster(figure(p, team, g, ps, f, S >= 2 ? 1 : 0), dir * Math.PI / 8, S, w, h, cx, cy), x: cx, y: cy }; cache.set(key, c);
  }
  return c;
}

// --- 9x9 card and menu icons --------------------------------------------------
const I = {
  fist: '.##.##... #########  #o#o#o#o# ######### #o####### ######### .#######. ..#####.. ..#####..', train: '...####.. ..##..##. .######## .#o##o### .######## ######### .#######. .#o#o#o#. #.......#',
  talk: '.#######. ######### ##o#o#o## ######### .#######. ...##.... ..##..... .##...... .........', glove: '..####... .######.. ##o#o##.. ########. ######### ########o .######o. .#####... .#####...',
  skull: '.#######. ######### ##oo#oo## ##oo#oo## ####o#### .#######. .#.#.#.#. .#######. ..#####..', stick: '.......## ......##. .....##.. ....##... ...##.... ..##..... .##...... ##oooo... #ooooo...',
  burst: '....#.... .#..#..#. ..#.#.#.. ...###... ####o#### ...###... ..#.#.#.. .#..#..#. ....#....', flame: '....#.... ...##.... ..###..#. .####.##. .######## ###o##### ##ooo#### .#ooo###. ..####...',
  horn: '.......## .....#### #######o# #######o# #######o# #######o# .....#### ..##...## ..##.....', bolt: '....####. ...####.. ..####... .#######. ...####.. ..####... ..###.... .###..... .#.......',
  puck: '......... ..#####.. .##ooo##. #ooooooo# ##ooooo## ######### #o#####o# .#######. ..#####..', eye: '......... ..#####.. .##ooo##. ##oo#oo## #oo###oo# ##oo#oo## .##ooo##. ..#####.. .........',
  curve: '...####.. ..##..##. .##....## .#......# .#....... .#...#... .##.##... ..#######  .....##..', mask: '.#######. ######### #oo###oo# #oo###oo# ######### #o#o#o#o# .#######. .#o#o#o#. ..#####..',
  skate: '.####.... .#####... .####.... .#####... .#######. .######## ......... .#.....#. #########', ghost: '..#####.. .#######. ##oo#oo## ##oo#oo## ######### ######### ######### ##.###.## #...#...#',
  wing: '#.......  ####....  #######.. .######## ..####### .#######. ..#####.. .####.... ##.......', swap: '...#..... ..##..... .#######. ..##....# ...#....# #....#... #....##.. .#######. .....##..',
  wall: '####.#### oooooooo. ##.####.# ooooooooo ####.#### ooooooooo ##.####.# ooooooooo ####.####', shield: '#########  #ooo#ooo# #ooo#ooo# ######### #ooo#ooo# .#oo#oo#. .##o#o##. ..##.##.. ...###...',
  net: '######### #.#.#.#.# ##.#.#.## #.#.#.#.# ##.#.#.## #.#.#.#.# ##.#.#.## #.......# #.......#', magnet: '.##...##. .oo...oo. .##...##. .##...##. .##...##. .##...##. .###.###. ..#####.. ...###...',
  ice: '....#.... .#..#..#. ..#.#.#.. ...#o#... ####o#### ...#o#... ..#.#.#.. .#..#..#. ....#....', whistle: '......... ##....... ######### ######### #oo####.. #oo####.. ######... .####.... .........',
  drop: '....#.... ...##.... ...###... ..####... ..#####.. .###o###. .##oo###. .######.. ..####...', star: '....#.... ....#.... ...###... ######### .###o###. ..#####.. ..##.##.. .##...##. .#.....#.',
  coin: '..#####.. .##ooo##. ##oo#oo## #oo##ooo# #ooo#ooo# #ooo#ooo# ##o###o## .##ooo##. ..#####..', heart: '.##...##. ####.#### ######### #o####### #o####### .#######. ..#####.. ...###... ....#....',
  cup: '######### #.#####.# #.#o###.# .##o###.. ..#####.. ...###... ....#.... ...###... ..#####..', quest: '..#####.. .##...##. .##...##. .....##.. ....##... ....##... ......... ....##... ....##...', bag: '...###... ..#...#.. .#######. ######### ###ooo### ####o#### ###ooo### ######### .#######.',
};
export function icon(n, a = '#fff', b = '#1a1436', px = 3) {
  const rows = (I[n] ?? I.star).split(/ +/); let s = '';
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.' && x < 9) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c === '#' ? a : b}"/>`; }));
  return `<svg class="ico" width="${9 * px}" height="${9 * px}" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
}
export function crest(team, px = 4) {
  const rows = LOGOS[LOGO_NAMES[team.logo]].split(' '), [a, b, c] = team.c, sh = ['11111111111', '11111111111', '11111111111', '11111111111', '11111111111', '11111111111', '11111111111', '11111111111', '.111111111.', '..1111111..', '...11111...', '.....1.....'];
  let s = ''; sh.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; const e = !y || !x || x === 10 || sh[y + 1]?.[x] !== '1' || sh[y][x - 1] === '.' || sh[y][x + 1] === '.'; s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${e ? c : rows[y - 2]?.[x - 2] === '#' ? b : a}"/>`; }));
  return `<svg class="ico" width="${11 * px}" height="${12 * px}" viewBox="0 0 11 12" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
}
