import { setup } from './util.mjs'; const PORT = +process.argv[2], what = process.argv[3]; const { open, done } = await setup(PORT);
const p = await open({ size: { width: 960, height: 600 }, settings: { graphics: 1 } });
await p.evaluate(async () => {
  const K = sworm, G = K.game, T = await import('/vendor/three.module.js'), { heightAt } = await import('/src/terrain.js'); K.renderer.setAnimationLoop(null); K.menu.root.visible = false; K.me.group.visible = false; G.setVisible(false); G.fight.state = 'off'; K.scene.traverse((o) => { if (o.renderOrder === 100) o.visible = false; });
  const V = (x, y, z) => new T.Vector3(x, y, z); window.T3 = T; window.V = V; window.hAt = heightAt; const cam = K.camera; cam.parent.position.set(0, 0, 0); cam.parent.rotation.set(0, 0, 0); window.time = 5; document.getElementById('note')?.remove();
  window.P = { head: V(0, heightAt(0, 24) + 1.2, 24), vel: V(0, 0, 0), yaw: 0, alive: true, strength: 1, hands: [{ pos: V(0, 40, 0) }, { pos: V(0, 40, 0) }] };
  G.player.vel = V(0, 0, 0); G.player.head = window.P.head;
  window.view = (e, l) => { cam.position.copy(e); cam.lookAt(l); cam.updateMatrixWorld(true); G.light(e, cam.quaternion); G.lamp.target.updateMatrixWorld(); G.lamp.intensity = 4.6; };
  window.step = (n, dt = 1 / 72, f) => { for (let i = 0; i < n; i++) { window.time += dt; f?.(i); G.swarm.update(dt, window.P); for (const g of G.swarm.globs) if (Math.random() < dt * 28) G.gore.drip(g.p, g.v); G.view.update(G.swarm, window.time); G.flash.intensity *= Math.exp(-dt * G.flashFade); G.gore.update(dt, { eye: cam.position, lamp: G.lamp, flash: G.flash }); } };
  window.draw = () => { K.forest.update(window.time, cam.position); K.renderer.render(K.scene, cam); };
});
const shot = async (n) => { await p.evaluate(() => draw()); await p.screenshot({ path: `tests/shots/${n}.png` }); };
if (what === 'crawl') {
  await p.evaluate(() => { const S = sworm.game.swarm; window.P.head = V(0, hAt(0, 28) + 0.9, 28); window.W = [S.spawn('crawler', V(0.5, hAt(0.5, 21), 21)), S.spawn('grub', V(-1.6, hAt(-1.6, 22.5), 22.5)), S.spawn('brute', V(3, hAt(3, 19), 19))]; step(120); window.follow = (w, k, d, h) => { const s = w.seg[k], e = V(s.x + d, 0, s.z + d * 0.75); e.y = hAt(e.x, e.z) + h; view(e, s); }; });
  for (let i = 0; i < 6; i++) { await p.evaluate(() => { step(8); if (!window.cam0) { window.cam0 = W[0].seg[3].clone(); } const e = cam0.clone().add(V(1.15, 0, 0.5)); e.y = hAt(e.x, e.z) + 0.75; view(e, W[0].seg[4]); }); await shot('crawl' + i); }
  await p.evaluate(() => { follow(W[2], 3, 1.1, 0.8); }); await shot('brute'); await p.evaluate(() => { follow(W[1], 3, 0.5, 0.4); }); await shot('grub');
}
if (what === 'rip') {
  await p.evaluate(() => { const S = sworm.game.swarm; window.P.head = V(0, hAt(0, 26) + 1.3, 26); const w = window.w = S.spawn('crawler', V(0, hAt(0, 24.4), 24.4)); step(40); const A = window.P.hands[0].pos, B = window.P.hands[1].pos; A.copy(w.seg[3]); B.copy(w.seg[7]); S.grab(0, A); S.grab(1, B); const c = window.P.head.clone().add(V(0, -0.25, -0.75)); view(window.P.head, c); step(60, 1 / 72, (i) => { const k = Math.min(1, i / 50); A.lerp(c.clone().add(V(-0.17, 0, 0)), k * 0.3); B.lerp(c.clone().add(V(0.17, 0, 0)), k * 0.3); }); }); await shot('rip0');
  for (const [i, n] of [[1, 16], [2, 5], [3, 10], [4, 40], [5, 160]]) { await p.evaluate((n) => { const [A, B] = window.P.hands; step(n, 1 / 72, () => { if (!w.dead || A.pos.x > -0.42) { A.pos.x -= 0.012; B.pos.x += 0.012; } sworm.game.swarm.carry(window.P.hands); }); if (n === 160) { const c = window.P.head.clone(); view(c, V(c.x, hAt(0, 25), 25.1)); } }, n); await shot('rip' + i); }
}
if (what === 'boom') {
  await p.evaluate(() => { const S = sworm.game.swarm; window.P.head = V(0, hAt(0, 28) + 1.2, 28); window.W = [0, 1, 2, 3].map((i) => S.spawn(['crawler', 'grub', 'spitter', 'crawler'][i], V(i * 0.7 - 1.2, hAt(i, 20), 20.5 + (i % 2)))); step(70); view(window.P.head, V(0, hAt(0, 22) + 0.9, 22)); }); await shot('boom0');
  for (const [i, n] of [[1, 4], [2, 6], [3, 12], [4, 22], [5, 40], [6, 70], [7, 160]]) { await p.evaluate(([i, n]) => { if (i === 1) { const at = V(0, hAt(0, 22.4) + 0.2, 22.4); sworm.game.swarm.blast(at, 3, 95); } step(n); }, [i, n]); await shot('boom' + i); }
}
if (what === 'hit') {
  await p.evaluate(() => { const S = sworm.game.swarm; window.P.head = V(0, hAt(0, 28) + 1.2, 28); window.w = S.spawn('crawler', V(0.4, hAt(0.4, 24), 24)); w.hp = w.maxHp = 400; step(90); const c = w.seg[4].clone(); view(c.clone().add(V(0.9, 0.7, 1.1)), c); });
  for (const [i, n] of [[0, 0], [1, 5], [2, 7], [3, 12], [4, 30]]) { await p.evaluate(([i, n]) => { if (i === 1) { const q = w.seg[4].clone().add(V(0.05, 0.05, 0.05)); sworm.game.swarm.hurt(w, 26, q, 4, 'shot', V(-0.75, 0.1, -0.6).normalize()); } step(n, 1 / 72, () => { const c = w.seg[4]; view(c.clone().add(V(0.7, 0.55, 0.85)), c); }); }, [i, n]); await shot('hit' + i); }
  await p.evaluate(() => { sworm.game.swarm.hurt(w, 1000, w.seg[5].clone(), 5, 'cut'); step(70); const c = sworm.game.swarm.corpses[0].seg.at(-1); view(c.clone().add(V(0.25, 0.3, 0.45)), c); }); await shot('cut0'); await p.evaluate(() => { const c = sworm.game.swarm.corpses[0].seg.at(-1); step(100); view(c.clone().add(V(0.5, 0.9, 0.9)), c); }); await shot('cut1');
}
if (what === 'boss') {
  await p.evaluate(async () => { const S = sworm.game.swarm, { BOSSES } = await import('/src/phases.js'); window.P.head = V(0, hAt(0, 30) + 1.3, 30); window.w = S.spawnBoss(BOSSES[0], V(0, hAt(0, 22), 22), { hp: 1, speed: 1 }); for (let i = 0; i < 4000 && !(w.state === 'rise' && w.t > 2.2); i++) step(1); view(window.P.head, w.seg[3]); }); await shot('boss0');
  await p.evaluate(() => { const s = w.sacs.find((s) => s.pos.y > hAt(s.pos.x, s.pos.z)); sworm.game.swarm.hurtSac(w, s, 1e4, 'rip'); sworm.game.swarm.hurt(w, 60, w.seg[2].clone().add(V(0, 0, 0.5)), 2, 'shot', V(0, 0.1, -1)); step(14); view(window.P.head, w.seg[3]); }); await shot('boss1');
  await p.evaluate(() => { for (let i = 0; i < 4000 && !(w.state === 'leap' && w.t > 0.6); i++) step(1); view(window.P.head, w.seg[4]); }); await shot('boss2');
}
if (what === 'flame') {
  const live = () => p.evaluate(() => sworm.game.gore.jet.live.length);
  await p.evaluate(() => { const S = sworm.game.swarm; window.P.head = V(0, hAt(0, 28) + 1.3, 28); window.w = S.spawn('crawler', V(0.3, hAt(0.3, 23.5), 23.5)); step(50); view(window.P.head, w.seg[2].clone().add(V(0, 0.4, 0))); const from = window.P.head.clone().add(V(0.25, -0.3, -0.5)), dir = w.seg[1].clone().sub(from).normalize(); step(70, 1 / 72, () => { sworm.game.gore.flame(from, dir); sworm.game.flash.intensity = 16; sworm.game.flash.color.set('#ff7a2a'); sworm.game.flash.position.copy(from).addScaledVector(dir, 1.4); }); }); await shot('flame0');
  await p.evaluate(() => { sworm.game.swarm.kill(w, 'burn', 3); step(120); const c = sworm.game.swarm.corpses[0].seg[4]; view(c.clone().add(V(0.5, 0.8, 1)), c); }); await shot('flame1');
  await p.evaluate(() => { const S = sworm.game.swarm, w = S.spawn('spitter', V(-0.5, hAt(-0.5, 24.6), 24.6)); w.cool = 9; for (let i = 0; i < 2000 && !(w.state === 'windup' && w.t > 0.42); i++) { w.cool = Math.min(w.cool, 0.1); w.def = { ...w.def, spit: 0 }; step(1); } const c = w.seg[2]; view(c.clone().add(V(1, 0.5, 0.9)), c); }); await shot('coil');
}
console.log(what, [...new Set(p.errors)].slice(0, 6).join('\n')); await done();
