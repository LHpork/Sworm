// What you hear, in an emulated Quest 3: nothing buzzes on a menu, every moment has its own music, and without the recordings the game still works.
import { setup, ok } from './util.mjs';
const { open, done } = await setup(8116);
const enter = async (more = {}) => { const p = await open({ xr: true, ...more }); await p.click('#vr'); await p.waitForFunction(() => sworm.inXR && sworm.menu.page === 'main', null, { timeout: 20000 }); await p.evaluate(() => { sworm.forest.root.visible = false; return frames(4); }); return p; };
const [p, bare] = await Promise.all([enter(), enter({ before: ["{ const real = fetch; globalThis.fetch = (u, o) => String(u).includes('music.mp3') ? (globalThis.asked = (globalThis.asked || 0) + 1, Promise.reject(new Error('gone'))) : real(u, o); }"] })]);

const a = await p.evaluate(async () => {
  const K = sworm, A = K.game.audio, q = quest, V = K.camera.position.constructor, Q = K.camera.quaternion.constructor, R = q.controllers.right, out = {};
  out.loaded = await until(() => A.score?.tape); out.long = A.tape?.duration; out.click = A.score.shift; const { CUTS } = await import('/src/score.js'); out.end = Math.max(...Object.values(CUTS).map(([at, long]) => at + long)); await frames(3); out.menu = A.score.scene;
  // a hand that trembles while its pointer rests on the edge of a button
  const toLocal = (w) => w.clone().sub(K.loco.rig).applyAxisAngle(new V(0, 1, 0), -K.loco.yaw), b = K.menu.buttons.find((x) => x.text === 'PLAY'); let ticks = 0, pulses = 0; const rumble = K.menu.audio.hover; A.hover = function () { ticks++; rumble.call(this); };
  const rest = async (x, y, much = 0.0015) => { ticks = 0; for (let i = 0; i < 80; i++) { const s = (i % 2 ? 1 : -1) * much, w = K.menu.root.localToWorld(new V(b.x + x + (x ? s : 0), b.y + y + (y ? s : 0), 0.055)), from = new V(R.position.x, R.position.y, R.position.z), qq = new Q().setFromUnitVectors(new V(0, 0, -1), toLocal(w).sub(from).normalize()); R.quaternion.set(qq.x, qq.y, qq.z, qq.w); await frames(1); } return ticks; };
  out.side = await rest(b.w / 2, 0); out.top = await rest(0, b.h / 2); out.below = await rest(0, -b.h / 2); const under = K.menu.buttons.filter((x) => x.y < b.y && Math.abs(x.x) < 0.01).sort((x, y) => y.y - x.y)[0]; out.between = await rest(0, (b.y - b.h / 2 + under.y + under.h / 2) / 2 - b.y); out.wild = await rest(0, (b.y - b.h / 2 + under.y + under.h / 2) / 2 - b.y, 0.03); delete A.hover; R.quaternion.set(0, 0, 0, 1); await frames(3);
  // wings and flames in a fight, then the pause menu, then back
  K.menu.actions.play(); await until(() => K.state === 'play'); K.game.fight.timer = 1e6; await frames(3); out.calm = A.score.scene; const F = K.game.fight, S = K.game.swarm;
  F.state = 'fight'; F.phase = 2; F.plan = { list: [], atOnce: 0, gap: 9, pack: 1 }; F.queue = ['flyer']; const at = K.loco.head.clone().add(new V(0.4, 0.3, -1)); S.spawn('flyer', at); const w = S.live[0]; const near = () => { w.state = 'fly'; w.head.copy(K.loco.head).add(new V(0.3, 0.3, -0.8)); };
  out.wings = await until(() => { near(); return A.wings; }, 6000); near(); await frames(3); out.fight = A.score.scene; A.flame(true); out.burning = A.burning; const b1 = async (v) => { R.updateButtonValue('b-button', v); await frames(4); };
  await b1(1); await b1(0); out.state = K.state; out.wingsOff = !A.wings; out.flameOff = !A.burning; out.rest = A.score.scene; A.buzz(1, 1); A.flame(true); await frames(3); out.stays = !A.wings && !A.burning;      // as in a lobby, where the fight goes on behind the menu
  await b1(1); await b1(0); out.back = K.state; out.wingsBack = await until(() => { near(); return A.wings; }, 4000); out.again = A.score.scene;
  S.boss = w; await frames(3); out.boss = A.boss; S.boss = null; S.clear(); F.state = 'break'; F.timer = 5; await frames(4); out.rising = A.score.rising && A.score.scene === 'calm'; await until(() => !A.wings, 2000); out.landed = !A.wings;
  return out;
});
ok(a.loaded && a.long > a.end && Math.abs(a.click) < 0.12, 'the recordings are here, and long enough', `${a.long?.toFixed(1)} s, last one ends at ${a.end.toFixed(1)} s, ${(a.click * 1000).toFixed(0)} ms late`);
ok(a.menu === 'menu' && a.calm === 'calm' && a.fight === 'fight' && a.rest === 'rest' && a.again === 'fight' && a.boss && a.rising, 'every moment has its own music', [a.menu, a.calm, a.fight, a.rest, a.again, a.boss, a.rising].join());
ok(Math.max(a.side, a.top, a.below, a.between, a.wild) <= 2, 'a trembling hand on the edge of a button, or between two, does not make it tick', `${a.side}, ${a.top}, ${a.below}, ${a.between} and ${a.wild} ticks in 80 pictures`);
ok(a.wings && a.burning && a.state === 'pause' && a.wingsOff && a.flameOff && a.stays, 'no wings and no flames on the pause menu', [a.wings !== false, a.burning, a.state, a.wingsOff, a.flameOff, a.stays].join()); ok(a.back === 'play' && a.wingsBack && a.landed, 'the wings come back with the fight, and go when they are gone', [a.back, a.wingsBack !== false, a.landed].join());
const c = await bare.evaluate(async () => {
  const K = sworm, A = K.game.audio, out = { tape: !!A.tape }; await frames(3); const n = globalThis.asked; A.start(); await frames(2); out.again = globalThis.asked > n; K.menu.actions.play(); await until(() => K.state === 'play'); K.game.fight.timer = 1e6; A.horn(); A.sting(); A.heat = 0.5; await frames(10); A.death(); await frames(10); out.state = K.state; out.score = A.score.scene; return out;
});
ok(!c.tape && c.again && c.state === 'play' && c.score === '', 'without the recordings: the game goes on, and asks for them again', JSON.stringify(c)); for (const q of [p, bare]) ok(!q.errors.length, 'no console errors', q.errors.join('\n').slice(0, 900)); await done();
