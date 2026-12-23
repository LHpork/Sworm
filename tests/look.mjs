import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 600)); }); p.on('pageerror', (e) => console.log('PAGEERROR', e.stack));
await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.sworm, null, { timeout: 90000 }); await p.waitForTimeout(4000); await p.screenshot({ path: 'tests/shots/menu.png' });
console.log(JSON.stringify(await p.evaluate(() => sworm.renderer.info.render)));
const views = { glade: [0, 1.2, 33, 0, 0, 10], elder: [3, 1.4, 14, 0, 9, -4], stones: [-22, 3, -16, -34, 3, -26], mush: [24, 4, -18, 35, 1, -27], pond: [20, 3, 30, 33, -1, 24], knuckle: [-3, 3, -32, 4, 3, -44], walk: [-22, 9, 28, -34, 6, 15], cliff: [48, 2, 0, 66, 5, 6], top: [0, 60, 60, 0, 0, 0] };
await p.evaluate(() => { sworm.menu.root.visible = false; });
for (const [n, a] of Object.entries(views)) { const i = await p.evaluate(async (a) => { const k = sworm, { heightAt } = await import('/src/terrain.js'); k.renderer.setAnimationLoop(null); const c = k.camera; k.me.group.visible = false; c.parent.position.set(0, 0, 0); c.parent.rotation.y = 0; c.position.set(a[0], a[1] + heightAt(a[0], a[2]), a[2]); c.lookAt(a[3], a[4] + heightAt(a[3], a[5]), a[5]); c.updateMatrixWorld(true); k.forest.update(3, c.position); k.renderer.render(k.scene, c); return k.renderer.info.render; }, a); await p.screenshot({ path: `tests/shots/${n}.png` }); console.log(n, i.calls, i.triangles); }
await b.close();
