// Draws the home-screen icons. Run: node grandma-casino/tools/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { fileURLToPath } from 'node:url';
const out = fileURLToPath(new URL('../icons/', import.meta.url));
const html = (s) => `<html><body style="margin:0"><div style="width:${s}px;height:${s}px;display:grid;place-items:center;
background:radial-gradient(circle at 50% 35%,#8e2bd1,#3a0a5e 60%,#1a0430);font-family:Georgia,serif;position:relative;overflow:hidden">
<div style="position:absolute;inset:${s * 0.05}px;border-radius:${s * 0.18}px;border:${s * 0.03}px dotted #ffe066"></div>
<div style="text-align:center;line-height:.9">
<div style="font-size:${s * 0.22}px">👑</div>
<div style="font:italic 900 ${s * 0.5}px/0.9 Georgia,serif;background:linear-gradient(#fff3a0,#ffc21a 50%,#c97a00);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 ${s * 0.015}px 0 #5a2a00)">7</div>
<div style="font:900 ${s * 0.1}px sans-serif;color:#ffe066;letter-spacing:.04em">LUCKY</div>
</div></div></body></html>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, s] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(html(s));
  await p.screenshot({ path: out + name });
}
await b.close();
