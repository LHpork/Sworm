// Plays the real page in an emulated Quest 3: menu, PLAY, arm running, climbing, pause, settings, quit.
import { setup, ok } from './util.mjs';
const { open, done } = await setup(8101), p = await open({ xr: true });
ok(await p.locator('#vr').isVisible(), 'Enter VR button offered'); await p.click('#vr');
await p.waitForFunction(() => sworm.inXR && sworm.menu.page === 'main', null, { timeout: 20000 }); await p.evaluate(() => frames(6)); await p.screenshot({ path: 'tests/shots/vr-menu.png' });
const r = await p.evaluate(async () => {
  const K = sworm, q = quest, V = K.camera.position.constructor, Q = K.camera.quaternion.constructor, out = {}, C = { left: q.controllers.left, right: q.controllers.right };
  const btn = (t) => K.menu.buttons.find((b) => (typeof b.text === 'function' ? b.id : b.text) === t);
  const world = (b, dx = 0) => K.menu.root.localToWorld(new V(b.x + dx, b.y, 0.05));
  const toLocal = (w) => w.clone().sub(K.loco.rig).applyAxisAngle(new V(0, 1, 0), -K.loco.yaw);
  const aim = (b, c = C.right, dx = 0) => { const from = new V(c.position.x, c.position.y, c.position.z), to = toLocal(world(b, dx)), qq = new Q().setFromUnitVectors(new V(0, 0, -1), to.sub(from).normalize()); c.quaternion.set(qq.x, qq.y, qq.z, qq.w); };
  const pull = async (t, dx = 0) => { const b = btn(t); aim(b, C.right, dx); await frames(2); aim(b, C.right, dx); await frames(3); const over = b.over; C.right.updateButtonValue('trigger', 1); await frames(3); C.right.updateButtonValue('trigger', 0); await frames(3); return over; };
  out.buttons = K.menu.buttons.map((b) => typeof b.text === 'function' ? b.id : b.text);
  out.hover = await pull('SETTINGS'); out.page = K.menu.page;
  const before = { ...K.settings }; for (const k of ['vignette', 'turn', 'graphics', 'gore', 'volume', 'music']) await pull(k, k === 'music' ? 0.1 : 0); out.changed = Object.keys(before).filter((k) => K.settings[k] !== before[k]); out.speedy = [...Object.keys(K.settings), ...K.menu.buttons.map((b) => b.id || '')].filter((k) => /speed|reach|sensitiv/i.test(k));
  await pull('RE-CENTRE HEADSET'); await pull('credits'); out.credits = K.menu.page; await pull('BACK'); out.home = K.menu.page; await pull('BACK'); out.back = K.menu.page;
  // Press PLAY with a fingertip rather than the pointer.
  const b = btn('PLAY'), c = C.right; c.quaternion.set(0, 0, 0, 1); const tip = toLocal(world(b)); const go = async (z) => { c.position.set(tip.x, tip.y, tip.z + z); await frames(3); }; await go(0.3); await go(0.2); await go(0.13); await go(0.08); await go(0.02); await go(0.3);
  out.played = await until(() => K.state === 'play'); out.menuGone = !K.menu.root.visible; K.game.fight.timer = 1e6; await frames(4); return out;
});
ok(['PLAY', 'PLAY ONLINE', 'SHOP', 'SETTINGS', 'QUIT'].every((x) => r.buttons.includes(x)) && !r.buttons.some((x) => /credits/i.test(x)), 'menu has all buttons', r.buttons.join()); ok(r.hover && r.page === 'settings', 'pointer hover and trigger open Settings');
ok(r.changed.length === 6, 'every setting changes', r.changed.join()); ok(!r.speedy.length, 'nothing in Settings changes how fast you move', r.speedy.join()); ok(r.credits === 'credits' && r.home === 'settings' && r.back === 'main', 'credits, hidden at the bottom of Settings, and back'); ok(r.played && r.menuGone, 'PLAY pressed with a fingertip enters the forest');
await p.waitForTimeout(1200); await p.screenshot({ path: 'tests/shots/vr-play.png' });
const m = await p.evaluate(async () => {
  const K = sworm, q = quest, L = q.controllers.left, R = q.controllers.right, out = {}, V = K.camera.position.constructor; K.forest.root.visible = false; K.settings.vignette = 0;
  L.quaternion.set(0, 0, 0, 1); R.quaternion.set(0, 0, 0, 1);
  // tracking: the drawn head and hands follow the devices
  q.position.set(0.1, 1.55, 0.05); L.position.set(-0.4, 1.3, -0.3); R.position.set(0.35, 1.45, -0.2); await frames(12); const local = (w) => w.clone().sub(K.loco.rig).applyAxisAngle(new V(0, 1, 0), -K.loco.yaw);
  const eh = local(K.loco.head), el = local(K.me.arms[0].hand.position), er = local(K.me.arms[1].hand.position); out.track = [eh.distanceTo(new V(0.1, 1.55, 0.05)), el.distanceTo(new V(-0.4, 1.3, -0.3)), er.distanceTo(new V(0.35, 1.45, -0.2))];
  q.position.set(0, 1.6, 0); const s0 = K.loco.head.clone(), yaw = K.loco.yaw; let n = 0; const t0 = performance.now();
  while (performance.now() - t0 < 4000) { const t = (performance.now() - t0) / 1000; [[L, -1, 0], [R, 1, 0.5]].forEach(([c, s, o]) => { const k = (t * 1.6 + o) % 1; if (k < 0.5) c.position.set(s * 0.28, 0.66, -0.55 + 2 * k); else c.position.set(s * 0.28, 0.66 + 0.5 * Math.sin((k - 0.5) * 6.283), 0.45 - 2 * (k - 0.5)); }); await frames(1); n++; }
  const d = K.loco.head.clone().sub(s0).applyAxisAngle(new V(0, 1, 0), -yaw); out.ran = -d.z; out.fps = n / 4;
  // thumbstick must never walk
  L.position.set(-0.3, 1.3, -0.2); R.position.set(0.3, 1.3, -0.2); await until(() => K.loco.vel.length() < 0.2, 4000); const s1 = K.loco.head.clone(); L.updateAxes('thumbstick', 0, -1); await frames(40); L.updateAxes('thumbstick', 0, 0); out.stick = K.loco.head.distanceTo(s1);
  // climb a pine hand over hand
  const T = (() => { for (const t of K.L.trees.filter((t) => t.kind === 'pine' && Math.hypot(t.x, t.z) < 50)) { let g = 0.3; while (K.L.world.dist(t.x, t.base.y + 1.5, t.z + g) < 0.5) g += 0.02; let even = true; for (let y = 1; y < 5.5; y += 0.25) if (Math.abs(K.L.world.dist(t.x, t.base.y + y, t.z + g) - 0.5) > 0.11) even = false; if (even) return { x: t.x, z: t.z + g, base: t.base }; } })(), base = T.base;     // a straight trunk, an arm's length ahead
  L.position.set(-0.12, 2.1, -0.15); R.position.set(0.12, 1.39, -0.25); await frames(3); K.loco.teleport(new V(T.x, base.y + 1.5, T.z), 0); await frames(10); const y0 = K.loco.head.y, t1 = performance.now(); let held = false, top = y0; const bark = (s) => { let z = 0.3; while (z < 0.8 && K.L.world.dist(K.loco.head.x + s * 0.12, K.loco.head.y + 0.5, K.loco.head.z - z) > 0.02) z += 0.02; return -z; }, z = [bark(-1), bark(1)];      // one hand up, the other on its way; reaches until it touches the trunk, as anybody would
  while (performance.now() - t1 < 7000) { const t = (performance.now() - t1) / 1000; [[L, -1, 0], [R, 1, 0.5]].forEach(([c, s, o], i) => { const k = i && t < 0.625 ? 0.7 + 0.48 * t : (t * 0.8 + o) % 1; if (k < 0.56) { c.updateButtonValue('squeeze', 1); c.position.set(s * 0.12, 2.1 - 1.05 * k / 0.56, z[i]); } else { c.updateButtonValue('squeeze', 0); const j = (k - 0.56) / 0.44; z[i] = bark(s); c.position.set(s * 0.12, 1.05 + 1.05 * j, z[i] + 0.35 * Math.sin(j * 3.14)); } }); await frames(1); held ||= K.loco.hands.some((h) => h.holding); top = Math.max(top, K.loco.head.y); }
  out.climb = top - y0; out.held = held; L.updateButtonValue('squeeze', 0); R.updateButtonValue('squeeze', 0);
  // everything drawn for the player stays above the waist
  const { geometry } = await import('/src/ape.js'), { BODY } = await import('/src/limbs.js'), A = geometry(0).skin.attributes; out.low = 0; for (let i = 0; i < A.position.count; i++) { let tail = 0; for (let k = 0; k < 4; k++) if (/^tail/.test(BODY[A.skinIndex.array[i * 4 + k]])) tail += A.skinWeight.array[i * 4 + k]; if (tail < 60 && A.skinIndex.array[i * 4] < BODY.length) out.low = Math.min(out.low, A.position.getY(i)); }
  R.updateButtonValue('b-button', 1); await frames(4); R.updateButtonValue('b-button', 0); await frames(4); out.paused = K.state; out.loose = Object.keys(K.game.arms.items).filter((id) => K.game.arms.items[id].mesh.visible); out.size = K.menu.root.scale.x; out.near = K.menu.root.position.distanceTo(K.loco.head); out.front = K.menu.holes[0].visible && K.me.skin.renderOrder > K.menu.holes[0].renderOrder; out.pauseButtons = K.menu.buttons.map((b) => b.text); K.forest.root.visible = true; await frames(3); return out;
});
ok(m.track.every((d) => d < 0.06), 'head and hands track the devices', m.track.map((x) => x.toFixed(3)).join()); ok(m.ran > 3, 'arm running', `${m.ran.toFixed(1)}m at ${m.fps.toFixed(0)}fps`); ok(m.stick < 0.05, 'thumbstick does not walk', m.stick.toFixed(3));
ok(m.held && m.climb > 1.5, 'climbing', `${m.climb.toFixed(1)}m`); ok(m.low > -0.68, 'no legs: body ends at', m.low.toFixed(2)); ok(m.paused === 'pause', 'B opens the pause menu', m.pauseButtons.join()); ok(!m.loose.length, 'no weapon hangs in the air meanwhile', m.loose.join()); ok(m.front && m.near < 0.8 && Math.abs(m.size / m.near - 1.38) < 0.06, 'in front of the tree, with your hands in front of it', `${m.near.toFixed(2)}m away, ${m.size.toFixed(2)} as big`);
await p.screenshot({ path: 'tests/shots/vr-pause.png' });
const e = await p.evaluate(async () => { const K = sworm; K.forest.root.visible = false; const f = (t) => K.menu.buttons.find((b) => b.text === t).act(); f('RESUME'); const a = K.state; await frames(2); quest.controllers.right.updateButtonValue('b-button', 1); await frames(4); quest.controllers.right.updateButtonValue('b-button', 0); await frames(3); f('MAIN MENU'); const b = await until(() => K.state === 'menu' && K.menu.page === 'main'); await frames(30); f('QUIT'); const c = await until(() => !K.inXR); return [a, b, c]; });
ok(e[0] === 'play' && e[1] && e[2], 'resume, main menu and quit', e.join()); ok(!p.errors.length, 'no console errors', p.errors.join('\n')); await done();
