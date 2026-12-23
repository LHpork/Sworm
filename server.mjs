// Serves the game and relays poses between players in the same room.
//   node server.mjs            http://localhost:8080
//   CERT=cert.pem KEY=key.pem  https, which headsets need for any non-localhost address
import http from 'node:http'; import https from 'node:https'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws'; import { cleanLook } from './src/cosmetics.js';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.PORT || 8080), MAX = 10;
const PUBLIC = /^\/(index\.html|sw\.js|(src|assets|vendor)\/[\w./-]+)$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webp': 'image/webp' };
const rooms = new Map(); let nextId = 1;

function serve(req, res) {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/api/info') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ game: 'sworm', players: [...rooms.values()].reduce((n, r) => n + r.size, 0) })); return; }
  if (p === '/') p = '/index.html'; if (!PUBLIC.test(p) || p.includes('..')) { res.writeHead(404).end('Not found'); return; }
  fs.readFile(path.join(ROOT, p), (e, b) => e ? res.writeHead(404).end('Not found') : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b));
}
const { CERT, KEY } = process.env, server = CERT && KEY ? https.createServer({ cert: fs.readFileSync(CERT), key: fs.readFileSync(KEY) }, serve) : http.createServer(serve);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });
wss.on('connection', (ws, req) => {
  const name = (new URL(req.url, 'http://x').searchParams.get('room') || 'forest').slice(0, 32); let room = rooms.get(name); if (!room) rooms.set(name, room = new Map());
  if (room.size >= MAX) { ws.close(1013, 'Room full'); return; }
  const used = new Set([...room.values()].map((p) => p.slot)); let slot = 0; while (used.has(slot)) slot++;
  const id = nextId++, me = { ws, slot, tokens: 40, at: Date.now() }; room.set(id, me); ws.alive = true; ws.on('pong', () => { ws.alive = true; });
  ws.send(JSON.stringify({ t: 'hi', id, slot }));
  const tell = (m) => { const s = JSON.stringify(m); for (const [k, p] of room) if (k !== id && p.ws.readyState === 1 && p.ws.bufferedAmount < 65536) p.ws.send(s); };
  for (const [k, p] of room) if (k !== id && p.look) ws.send(JSON.stringify({ t: 'l', id: k, look: p.look }));
  ws.on('message', (raw) => {
    const now = Date.now(); me.tokens = Math.min(40, me.tokens + (now - me.at) * 0.03); me.at = now; if (me.tokens < 1) return; me.tokens--;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m?.t === 'p' && Array.isArray(m.d) && m.d.length === 27 && m.d.every((n) => Number.isFinite(n) && Math.abs(n) < 200)) tell({ t: 'p', id, slot, d: m.d });
    else if (m?.t === 'l') { me.look = cleanLook(m.look); tell({ t: 'l', id, look: me.look }); }
  });
  ws.on('error', () => {}); ws.on('close', () => { room.delete(id); tell({ t: 'bye', id }); if (!room.size) rooms.delete(name); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 15000).unref();
server.listen(PORT, () => console.log(`Sworm on ${CERT ? 'https' : 'http'}://localhost:${PORT}`));
