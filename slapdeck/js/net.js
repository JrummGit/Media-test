// Rooms for playing a friend. Each player publishes one small object (their team, deck
// and picks so far); everyone sees everyone's latest. Two ways to carry it:
//   - inside a Claude artifact: the page's live room
//   - served by server.js: a WebSocket to the same address
export const newCode = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
export const inClaude = () => typeof window.claude?.use === 'function';

export async function openRoom(code, onChange) {
  code = code.toLowerCase();
  if (inClaude()) {
    const room = await Promise.race([window.claude.use('room'), new Promise((r) => setTimeout(r, 12000, null))]);
    if (!room) throw new Error('Live rooms aren’t available here. Open the shared page while signed in to Claude.');
    let r; try { r = await room.join('slap-' + code); } catch { throw new Error('Couldn’t join that room. Try again in a moment.'); }
    let mine = {}, dead = false; const list = () => r.peers().map((p) => ({ id: p.peer, me: p.sameTab, p: p.sameTab ? mine : p.presence }));
    r.onPeers(() => !dead && onChange(list()), () => { if (!dead) onChange(null); });
    return { set(patch) { mine = { ...mine, ...patch }; r.presence(patch).catch(() => {}); if (!dead) onChange(list()); }, leave() { dead = true; r.leave().catch(() => {}); } };
  }
  if (!location.protocol.startsWith('http')) throw new Error('Online play needs the game server. See the README.');
  let ws, mine = {}, me = null, dead = false, tries = 0; const peers = new Map();
  const list = () => [...peers].map(([id, p]) => ({ id, me: false, p })).concat({ id: me, me: true, p: mine }), send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  const connect = () => new Promise((ok, no) => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(code)}`);
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.me) { me = d.me; tries = 0; peers.clear(); for (const [i, p] of d.peers) peers.set(i, p); if (Object.keys(mine).length) send(mine); ok(); } else if (d.p) peers.set(d.id, d.p); else peers.delete(d.id); onChange(list()); };
    ws.onclose = () => { no(new Error('Couldn’t reach the game server.')); if (dead) return; if (me && tries++ < 30) setTimeout(() => !dead && connect().catch(() => {}), Math.min(4000, 500 * tries)); // a sleeping free host takes about a minute to wake
      else if (me) onChange(null); };
  });
  await connect();
  const beat = setInterval(() => send(mine), 240000); // free hosts sleep when they hear nothing for 15 minutes
  return { set(patch) { mine = { ...mine, ...patch }; send(mine); onChange(list()); }, leave() { dead = true; clearInterval(beat); ws.close(); } };
}
