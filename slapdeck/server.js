// Serves the game and relays rooms. It never runs the hockey: players' browsers do.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), PORT = process.env.PORT ?? 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const PUBLIC = /^(index\.html|style\.css|js\/[\w-]+\.js)$/;
const MAX_ROOM = 12, MAX_MSG = 8 * 1024;

export const server = createServer(async (req, res) => {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { path = '/404'; }
  const file = normalize(path === '/' ? 'index.html' : path.slice(1));
  if (!PUBLIC.test(file)) { res.writeHead(404).end('Not found'); return; }
  try { const body = await readFile(join(ROOT, file)); res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache' }).end(body); } catch { res.writeHead(404).end('Not found'); }
});

const rooms = new Map(), wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG });
wss.on('connection', (ws, req) => {
  const code = new URL(req.url, 'http://x').searchParams.get('room') ?? '';
  if (!/^[a-z]{4}$/.test(code)) return ws.close();
  const room = rooms.get(code) ?? rooms.set(code, new Map()).get(code);
  if (room.size >= MAX_ROOM) return ws.close();
  const id = randomUUID().slice(0, 8), tell = (o) => { const m = JSON.stringify(o); for (const [k, r] of room) if (k !== id && r.ws.readyState === 1) r.ws.send(m); };
  ws.send(JSON.stringify({ me: id, peers: [...room].map(([k, r]) => [k, r.p]) }));
  room.set(id, { ws, p: {} }); ws.alive = true; let budget = 60;
  const refill = setInterval(() => { budget = 60; }, 5000);
  ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', (m) => { if (--budget < 0) return; let p; try { p = JSON.parse(m); } catch { return; } if (!p || typeof p !== 'object' || Array.isArray(p)) return; room.get(id).p = p; tell({ id, p }); });
  ws.on('close', () => { clearInterval(refill); room.delete(id); tell({ id, p: null }); if (!room.size) rooms.delete(code); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000).unref();
server.listen(PORT, () => console.log(`Slapdeck is on http://localhost:${PORT}`));
