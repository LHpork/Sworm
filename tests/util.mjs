import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); fs.mkdirSync('tests/shots', { recursive: true });
let bad = 0; export const ok = (c, m, extra = '') => { console.log(c ? 'ok  ' : 'FAIL', m, extra); if (!c) bad++; };
/** more: other switches for the browser. */
export async function setup(port, more = []) {
  const srv = spawn('node', ['server.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns', ...more] });
  const open = async ({ xr = false, size = { width: 640, height: 360 }, settings = { graphics: 0 }, meet, path = '', before = [], ...ctx } = {}) => {
    const c = await browser.newContext({ viewport: size, ...ctx }), p = await c.newPage(); p.errors = [];
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text())) p.errors.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => p.errors.push(e.stack));
    await p.addInitScript((s) => { if (!localStorage.getItem('sworm.settings')) localStorage.setItem('sworm.settings', JSON.stringify(s)); }, { mic: 0, ...settings });      // mic 0: do not ask about the microphone
    if (meet) await p.addInitScript((m) => { globalThis.SWORM_MEET = m; }, meet);
    if (xr) { await p.addInitScript({ path: 'node_modules/iwer/build/iwer.min.js' }); await p.addInitScript(() => { const X = IWER, d = new X.XRDevice(X.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; window.quest = d; d.position.set(0, 1.6, 0); d.controllers.left.position.set(-0.25, 1.1, -0.35); d.controllers.right.position.set(0.25, 1.1, -0.35);
      window.frames = (n = 1) => new Promise((r) => { const f = () => (n-- <= 0 ? r() : requestAnimationFrame(f)); f(); }); window.until = async (f, ms = 15000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await window.frames(1); } return true; }; }); }
    for (const s of before) await p.addInitScript(s);
    await p.goto(`http://localhost:${port}/${path}`); await p.waitForFunction(() => window.sworm, null, { timeout: 60000 }); return p;
  };
  return { open, done: async () => { await browser.close(); srv.kill(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0); } };
}

/** Several players on this computer, with their own copy of the meeting service. Pictures are only drawn while one is taken, so that many browsers fit. */
export async function lobby(port, count, { more, ...ctx } = {}) {
  const { PeerServer } = await import('peer'), meet = { host: '127.0.0.1', port: port + 1000, path: '/', secure: false }; await new Promise((r) => PeerServer({ port: port + 1000, host: '127.0.0.1', path: '/' }, r)); const { open, done } = await setup(port, more);
  const seat = async () => { const p = await open({ meet, ...ctx }); await p.evaluate(() => { const R = sworm.renderer, real = R.render; R.render = () => {}; window.draw = (on) => { R.render = on ? real : () => {}; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); }; }); return p; };
  const press = (p, text) => p.evaluate((t) => { const f = sworm.menu.buttons.find((q) => (typeof q.text === 'function' ? q.text() : q.text).startsWith(t)); if (!f) throw new Error('no button ' + t + ' on ' + sworm.menu.page); f.act(0.5); }, text);
  return { pages: await Promise.all(Array.from({ length: count }, seat)), seat, done, press, playing: (p) => p.waitForFunction(() => sworm.state === 'play', null, { timeout: 25000 }), sees: (p, n) => p.waitForFunction((k) => sworm.net.size === k, n, { timeout: 20000 }).then(() => true, () => false), calm: (p) => p.evaluate(() => { sworm.game.fight.hurt = () => {}; }),
    enter: (p, code) => p.evaluate((k) => { for (const l of k) sworm.menu.actions.type(l); sworm.menu.actions.online('enter')(); }, code), shot: async (p, name) => { await p.evaluate(() => draw(true)); await p.screenshot({ path: `tests/shots/${name}.png` }); await p.evaluate(() => draw(false)); },
    clean: (all) => { for (const p of all) ok(!p.errors.filter((e) => !/WebSocket|ERR_CONNECTION|WebRTC/.test(e)).length, 'no console errors', p.errors.join('\n').slice(0, 600)); } };
}
