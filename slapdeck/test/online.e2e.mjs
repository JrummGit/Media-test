// Two phones play a full online game while a third watches; one player reloads midway.
// Needs Playwright and a running server: node server.js & node test/online.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), URL = process.argv[2] ?? 'http://localhost:8080';
(async () => {
  const b = await chromium.launch(), errs = [], open = async () => { const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.stack)); await c.addInitScript(() => { if (!localStorage['slapdeck.v1']) localStorage['slapdeck.v1'] = JSON.stringify({ speed: 4, seen: true }); }); await p.goto(URL); return p; };
  const [a, c, w] = await Promise.all([open(), open(), open()]), act = (p, n) => p.click(`[data-act="${n}"]`);
  await act(a, 'friend'); await act(a, 'make'); const code = await a.textContent('.code');
  for (const p of [c, w]) { await act(p, 'friend'); await p.fill('#code', code); await act(p, 'join'); await p.waitForSelector('.code'); }
  await a.click('[data-act="begin"]:not([disabled])'); let reloaded = false; const t0 = Date.now(), done = (p) => p.locator('.res').count();
  while (!(await done(a) && await done(c) && await done(w))) {
    if (Date.now() - t0 > (+process.argv[3] || 100) * 1000) { for (const p of [a, c, w]) console.log((await p.textContent('#app')).replace(/\s+/g, ' ').slice(0, 260)); assert.fail('game did not finish in time'); } assert.deepEqual(errs, []);
    for (const p of [a, c]) await p.evaluate(() => { const q = (s) => document.querySelector(s); q('.reveal')?.click(); const k = q('.aim [data-act^=aim]:not([disabled])'); if (k) return k.click(); if (q('.hand')) { const n = q('.hand .card:not(.no):not(.on)'); if (n) n.click(); else q('[data-act=go]').click(); } q('[data-act^=style]')?.click(); });
    await w.evaluate(() => document.querySelector('.reveal')?.click());
    if (!reloaded && /Period 2/.test(await c.textContent('.score'))) { reloaded = true; await c.reload(); await act(c, 'friend'); await c.fill('#code', code); await act(c, 'join'); await c.waitForSelector('.score'); }
    await a.waitForTimeout(60);
  }
  const score = async (p) => (await p.textContent('.res')) , num = async (p) => (await p.textContent('.win .num')).split('–').map(Number);
  const [x, y, z] = [await num(a), await num(c), await num(w)]; assert.ok(reloaded); assert.deepEqual(x, z, 'spectator saw the same score'); assert.deepEqual(x, [...y].reverse(), 'both coaches saw the same score'); assert.ok(await score(a)); assert.deepEqual(errs, []);
  console.log(`ok: room ${code} finished ${x.join('–')} on all three devices, with a reload in period 2`); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
