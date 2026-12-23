import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); fs.mkdirSync('tests/shots', { recursive: true });
let bad = 0; export const ok = (c, m, extra = '') => { console.log(c ? 'ok  ' : 'FAIL', m, extra); if (!c) bad++; };
export async function setup(port) {
  const srv = spawn('node', ['server.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async ({ xr = false, size = { width: 640, height: 360 }, settings = { graphics: 0 }, ...ctx } = {}) => {
    const c = await browser.newContext({ viewport: size, ...ctx }), p = await c.newPage(); p.errors = [];
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text())) p.errors.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => p.errors.push(e.stack));
    await p.addInitScript((s) => { if (!localStorage.getItem('sworm.settings')) localStorage.setItem('sworm.settings', JSON.stringify(s)); }, settings);
    if (xr) { await p.addInitScript({ path: 'node_modules/iwer/build/iwer.min.js' }); await p.addInitScript(() => { const X = IWER, d = new X.XRDevice(X.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; window.quest = d; d.position.set(0, 1.6, 0); d.controllers.left.position.set(-0.25, 1.1, -0.35); d.controllers.right.position.set(0.25, 1.1, -0.35);
      window.frames = (n = 1) => new Promise((r) => { const f = () => (n-- <= 0 ? r() : requestAnimationFrame(f)); f(); }); window.until = async (f, ms = 15000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await window.frames(1); } return true; }; }); }
    await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.sworm, null, { timeout: 60000 }); return p;
  };
  return { open, done: async () => { await browser.close(); srv.kill(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0); } };
}
