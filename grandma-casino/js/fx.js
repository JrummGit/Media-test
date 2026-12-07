// Visual effects: coin showers, confetti, sparkles, counting numbers, coins flying to the balance.

const canvas = document.createElement('canvas');
canvas.id = 'fx';
document.body.appendChild(canvas);
const g = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
}
resize();
addEventListener('resize', resize);

const parts = [];
let running = false;

function loop() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= 1;
    if (p.life <= 0 || p.y > H + 60) {
      parts.splice(i, 1);
      continue;
    }
    p.vy += p.grav;
    p.vx *= p.drag;
    p.vy *= p.drag;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.spin += p.vs;
    const fade = Math.min(1, p.life / 20);
    g.save();
    g.globalAlpha = fade;
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    if (p.kind === 'coin') {
      const sx = Math.abs(Math.cos(p.spin)) + 0.08;
      g.scale(sx, 1);
      const r = p.size;
      const grd = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      grd.addColorStop(0, '#fff6b0');
      grd.addColorStop(0.5, '#ffcc2e');
      grd.addColorStop(1, '#b8780a');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8a5a00';
      g.lineWidth = r * 0.12;
      g.stroke();
      g.fillStyle = '#9a6400';
      g.font = `900 ${r * 1.1}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('$', 0, r * 0.05);
    } else if (p.kind === 'confetti') {
      g.scale(1, Math.cos(p.spin));
      g.fillStyle = p.color;
      g.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
    } else if (p.kind === 'spark') {
      g.fillStyle = p.color;
      g.beginPath();
      const s = p.size;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rr = k % 2 ? s * 0.3 : s;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    } else if (p.kind === 'emoji') {
      g.font = `${p.size}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.text, 0, 0);
    }
    g.restore();
  }
  if (parts.length) requestAnimationFrame(loop);
  else {
    running = false;
    g.clearRect(0, 0, W, H);
  }
}
function kick() {
  if (!running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

function add(p) {
  if (parts.length > 600) return;
  parts.push({ vr: 0, vs: 0, rot: 0, spin: 0, grav: 0.35, drag: 0.995, life: 240, ...p });
  kick();
}

const rand = (a, b) => a + Math.random() * (b - a);
const COLORS = ['#ff4d6d', '#ffd34d', '#4dd2ff', '#7cff6b', '#c77dff', '#ff9f43', '#ffffff'];

/** Coins fountain up from the bottom and rain down. amount: 1..5 intensity */
export function coinShower(intensity = 2, duration = 1500) {
  const per = 6 * intensity;
  const start = performance.now();
  const tick = () => {
    for (let i = 0; i < per; i++) {
      add({ kind: 'coin', x: rand(W * 0.1, W * 0.9), y: H + 20, vx: rand(-3, 3), vy: rand(-22, -14) * (H / 800), size: rand(10, 18), vs: rand(0.1, 0.3), life: 200 });
    }
    if (performance.now() - start < duration) setTimeout(tick, 90);
  };
  tick();
}

export function coinRain(n = 60) {
  for (let i = 0; i < n; i++)
    add({ kind: 'coin', x: rand(0, W), y: rand(-H * 0.6, -20), vx: rand(-1, 1), vy: rand(2, 6), size: rand(10, 18), vs: rand(0.1, 0.3), grav: 0.25, life: 260 });
}

export function confetti(n = 120, x = W / 2, y = H / 3) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(4, 16);
    add({ kind: 'confetti', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, size: rand(5, 9), color: COLORS[i % COLORS.length], vr: rand(-0.2, 0.2), vs: rand(0.1, 0.3), grav: 0.25, drag: 0.98, life: 220 });
  }
}

export function sparkles(x, y, n = 14, color = '#fff3a0') {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(2, 7);
    add({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: rand(4, 9), color, grav: 0.05, drag: 0.93, vr: 0.1, life: 45 });
  }
}

export function emojiBurst(text, x, y, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI, 0);
    const sp = rand(3, 9);
    add({ kind: 'emoji', text, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: rand(22, 36), grav: 0.25, vr: rand(-0.1, 0.1), life: 90 });
  }
}

export function sparkleEl(el, n = 14) {
  const r = el.getBoundingClientRect();
  sparkles(r.left + r.width / 2, r.top + r.height / 2, n);
}

/** Coins fly from an element to the coin balance in the header. */
export function flyCoins(fromEl, n = 12) {
  const to = document.querySelector('#hdr-coins .coin-ico');
  if (!to) return;
  const a = fromEl ? fromEl.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 };
  const b = to.getBoundingClientRect();
  const tx = b.left + b.width / 2, ty = b.top + b.height / 2;
  for (let i = 0; i < n; i++) {
    const sx = a.left + a.width / 2 + rand(-40, 40);
    const sy = a.top + a.height / 2 + rand(-20, 20);
    const frames = 40 + i * 2;
    // pre-compute a velocity that lands on target with no gravity and slight curve
    add({ kind: 'coin', x: sx, y: sy, vx: (tx - sx) / frames, vy: (ty - sy) / frames, grav: 0, drag: 1, size: 13, vs: 0.25, life: frames });
  }
  setTimeout(() => {
    const pill = document.getElementById('hdr-coins');
    pill?.classList.remove('bump');
    void pill?.offsetWidth;
    pill?.classList.add('bump');
  }, 700);
}

export function countUp(el, from, to, ms = 1200, fmt = (n) => Math.round(n).toLocaleString('en-US'), onTick) {
  return new Promise((resolve) => {
    const start = performance.now();
    let lastShown = -1;
    const step = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      const v = from + (to - from) * e;
      el.textContent = fmt(v);
      const bucket = Math.floor(t * 20);
      if (onTick && bucket !== lastShown) {
        lastShown = bucket;
        onTick();
      }
      if (t < 1 && !el._skip) requestAnimationFrame(step);
      else {
        el.textContent = fmt(to);
        el._skip = false;
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}
