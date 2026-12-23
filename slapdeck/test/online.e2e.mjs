// Two phones play a full online game while a third watches; one player reloads midway.
// The server is restarted in period 1, as a free host might. Needs Playwright: node test/online.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), PORT = 8099, URL_ = `http://localhost:${PORT}`;
let srv; const serve = () => new Promise((ok) => { srv = spawn(process.execPath, [fileURLToPath(new URL('../server.js', import.meta.url))], { env: { ...process.env, PORT } }); srv.stdout.once('data', ok); });
(async () => {
  await serve(); const b = await chromium.launch(), errs = [], open = async (hash = '') => { const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.stack)); await c.addInitScript(() => { if (!localStorage['slapdeck.v1']) localStorage['slapdeck.v1'] = JSON.stringify({ speed: 4, seen: true }); }); await p.goto(URL_ + '/' + hash); return p; };
  const a = await open(), act = (p, n) => p.click(`[data-act="${n}"]`);
  await act(a, 'friend'); await act(a, 'make'); const code = await a.textContent('.code'), link = await a.inputValue('#invite');
  assert.equal(link, `${URL_}/#room-${code.toLowerCase()}`); const c = await open(new URL(link).hash); await c.waitForSelector('.code'); const w = await open();
  for (const p of [w]) { await act(p, 'friend'); await p.fill('#code', code); await act(p, 'join'); await p.waitForSelector('.code'); }
  await a.click('[data-act="begin"]:not([disabled])'); let reloaded = false, bounced = false; const t0 = Date.now(), done = (p) => p.locator('.res').count();
  while (!(await done(a) && await done(c) && await done(w))) {
    if (Date.now() - t0 > (+process.argv[2] || 100) * 1000) { for (const p of [a, c, w]) console.log((await p.textContent('#app')).replace(/\s+/g, ' ').slice(0, 260)); assert.fail('game did not finish in time'); } assert.deepEqual(errs, []);
    for (const p of [a, c]) await p.evaluate(() => { const q = (s) => document.querySelector(s); q('.reveal')?.click(); const k = q('.aim [data-act^=aim]:not([disabled])'); if (k) return k.click(); if (q('.hand')) { const n = q('.hand .card:not(.no):not(.on)'); if (n) n.click(); else q('[data-act=go]').click(); } q('[data-act^=style]')?.click(); });
    await w.evaluate(() => document.querySelector('.reveal')?.click());
    if (!bounced && /Period 1, 2/.test(await a.textContent('.score'))) { bounced = true; srv.kill(); await new Promise((r) => srv.once('exit', r)); await new Promise((r) => setTimeout(r, 2500)); await serve(); }
    if (!reloaded && /Period 2/.test(await c.textContent('.score'))) { reloaded = true; await c.reload(); await act(c, 'friend'); await c.fill('#code', code); await act(c, 'join'); await c.waitForSelector('.score'); }
    await a.waitForTimeout(60);
  }
  const score = async (p) => (await p.textContent('.res')) , num = async (p) => (await p.textContent('.win .num')).split('–').map(Number);
  const [x, y, z] = [await num(a), await num(c), await num(w)]; assert.ok(reloaded && bounced); assert.deepEqual(x, z, 'spectator saw the same score'); assert.deepEqual(x, [...y].reverse(), 'both coaches saw the same score'); assert.ok(await score(a)); assert.deepEqual(errs, []);
  console.log(`ok: room ${code} finished ${x.join('–')} on all three devices, after a server restart and a reload`); await b.close(); srv.kill();
})().catch((e) => { console.error(e); srv?.kill(); process.exit(1); });
