// Pictures for the store page out of the real game, played by a script in a pretend Quest 3 (one eye, as the headset's own screenshots are).
// node tools/store/shots.mjs <address of the running game> <folder> [names] [--size 2560x1440]
// Pictures from a real headset show exactly what players get. These show what to aim for, and stand in until you have your own.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), { chromium } = createRequire(import.meta.url)('playwright'), args = process.argv.slice(2), at = args.indexOf('--size'), [W, H] = at < 0 ? [2560, 1440] : args.splice(at, 2)[1].split('x').map(Number), [address, out, ...names] = args;
fs.mkdirSync(out, { recursive: true });
export async function open(browser) {
  const p = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.setDefaultTimeout(90000);
  await p.route('**/made/*', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(here, new URL(r.request().url()).pathname.split('/').pop())) }));
  await p.addInitScript({ path: path.join(here, '../../node_modules/iwer/build/iwer.min.js') }); await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.fovy = 1.13; window.quest = d; d.position.set(0, 1.6, 0); d.controllers.left.position.set(-0.25, 1.1, -0.35); d.controllers.right.position.set(0.25, 1.1, -0.35); localStorage.setItem('sworm.settings', JSON.stringify({ graphics: 2, mode: 2, vignette: 0 })); });
  await p.goto(address); await p.waitForFunction(() => window.sworm); await p.evaluate(() => { window.draw = sworm.renderer.render; sworm.renderer.render = () => {}; }); await p.click('#vr'); await p.waitForFunction(() => sworm.inXR && sworm.menu.page === 'main'); return p;
}
export async function take(p, name) { const url = await p.evaluate(async ([name, v]) => (await import(`/made/moments.js?${v}`)).take(name), [name, Date.now()]); fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64')); }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await open(browser);
  for (const n of names.length ? names : ['swarm', 'boss', 'friends', 'climb', 'shop']) { const t = Date.now(); await take(p, n); console.log(n, ((Date.now() - t) / 1000).toFixed(1) + ' s'); } await browser.close();
}
