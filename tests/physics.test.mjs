// Drives the real locomotion code with scripted hands. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { buildLayout } from '../src/layout.js';
import { Locomotion, TUNING } from '../src/locomotion.js';
import { heightAt, WALL_RADIUS } from '../src/terrain.js';
import { mulberry } from '../src/rng.js';
import { readFileSync } from 'node:fs';
import { DEFAULTS } from '../src/settings.js';

const V = (x, y, z) => new Vector3(x, y, z);
const L = buildLayout(), world = L.world;
const HEAD = V(0, 1.5, 0);
const rest = () => ({ head: HEAD.clone(), hands: [{ pos: V(-0.3, 1.2, -0.3), grip: false }, { pos: V(0.3, 1.2, -0.3), grip: false }] });
function start(x, z, yaw = 0, up = 1) { const l = new Locomotion(world), i = rest(); l.headLocal.copy(HEAD); l.hands.forEach((h, k) => h.local.copy(i.hands[k].pos)); l.teleport(V(x, heightAt(x, z) + up, z), yaw); return [l, i]; }
const run = (l, i, secs, fps = 72, f) => { for (let k = 0, n = Math.round(secs * fps); k < n; k++) { f?.(k / fps, l); l.update(1 / fps, i); check(l); } };
function check(l) {
  assert.ok(Number.isFinite(l.head.x + l.head.y + l.head.z), 'finite');
  assert.ok(Math.hypot(l.head.x, l.head.z) < WALL_RADIUS, 'inside wall');
  assert.ok(world.dist(l.head.x, l.head.y, l.head.z) > 0.1, 'head outside solids');
  for (const h of l.hands) assert.ok(world.dist(h.pos.x, h.pos.y, h.pos.z) > 0.03, 'hand outside solids');
}
// One arm stroke: reach forward, plant, sweep back, lift. phase 0..1
const stroke = (hand, side, t) => {
  if (t < 0.5) { const k = t / 0.5; hand.pos.set(side * 0.28, 1.5 - 0.95, -0.55 + 1.0 * k); }
  else { const k = (t - 0.5) / 0.5; hand.pos.set(side * 0.28, 1.5 - 0.95 + 0.5 * Math.sin(k * Math.PI), 0.45 - 1.0 * k); }
};
function runForward(fps, secs = 3) {
  const [l, i] = start(0, 33); run(l, i, 0.8, fps);
  const from = l.head.clone(); let peak = 0;
  run(l, i, secs, fps, (t) => { stroke(i.hands[0], -1, (t * 1.8) % 1); stroke(i.hands[1], 1, (t * 1.8 + 0.5) % 1); peak = Math.max(peak, Math.hypot(l.vel.x, l.vel.z)); });
  return { dist: from.z - l.head.z, peak, side: Math.abs(l.head.x) };
}

test('settles on the ground without hands and stays still', () => {
  const [l, i] = start(0, 32); run(l, i, 1.5); const p = l.head.clone(); run(l, i, 1);
  assert.ok(l.grounded); assert.ok(p.distanceTo(l.head) < 0.02);
  const h = l.head.y - heightAt(l.head.x, l.head.z); assert.ok(h > 0.55 && h < 0.85, `head height ${h}`);
});
test('alternating arms run forward, at any frame rate', () => {
  const r = [60, 72, 90, 120].map((f) => runForward(f)); console.log('   run', r.map((x) => `${x.dist.toFixed(1)}m peak ${x.peak.toFixed(1)}`).join(' | '));
  for (const x of r) { assert.ok(x.dist > 5, `ran ${x.dist}`); assert.ok(x.peak <= TUNING.maxSpeed + 0.5); }
  assert.ok(Math.max(...r.map((x) => x.dist)) / Math.min(...r.map((x) => x.dist)) < 1.4);
});
test('everybody runs at the same speed: no setting touches it, not even one saved long ago', () => {
  for (const f of ['settings', 'menu', 'main', 'locomotion']) assert.ok(!/settings\??\.(speed|reach)|Speed multiplier|Movement sensitivity/.test(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')), f);
  assert.ok(!('speed' in DEFAULTS) && !('reach' in DEFAULTS)); assert.ok(TUNING.launch <= 1 && TUNING.maxSpeed <= 6.2, 'a little slower than it used to be');
});
test('repeated pushes cannot exceed the speed cap', () => {
  const [l, i] = start(0, 33); run(l, i, 0.5); let peak = 0;
  run(l, i, 4, 90, (t) => { stroke(i.hands[0], -1, (t * 6) % 1); stroke(i.hands[1], 1, (t * 6 + 0.5) % 1); peak = Math.max(peak, Math.hypot(l.vel.x, l.vel.z)); });
  console.log('   spam peak', peak.toFixed(2)); assert.ok(peak <= TUNING.maxSpeed + 0.5);
});
function jump(speed) {
  const [l, i] = start(0, 32); run(l, i, 0.8); const y = l.head.y; let top = y;
  run(l, i, 1.6, 72, (t) => { const d = 0.5 + Math.min(0.55, t * speed); for (const [k, s] of [[0, -1], [1, 1]]) i.hands[k].pos.set(s * 0.3, 1.5 - (t < 0.55 / speed + 0.05 ? d : 0.4), -0.15); top = Math.max(top, l.head.y); });
  return top - y;
}
test('pushing down with both hands jumps, harder pushes jump higher', () => {
  const a = jump(2), b = jump(5); console.log('   jump', a.toFixed(2), b.toFixed(2)); assert.ok(b > 0.8); assert.ok(b > a + 0.3);
});
test('grips a trunk and climbs hand over hand', () => {
  // The script climbs blind, always reaching for the same spots, so a crooked trunk can throw it off. Most pines must still carry it up.
  const pines = L.trees.filter((t) => t.kind === 'pine' && Math.hypot(t.x, t.z) < 50 && Math.abs(heightAt(t.x, t.z + 1) - heightAt(t.x, t.z)) < 0.15), up = []; let fell = 0;
  for (const t of pines) {
    let gap = 0.3; while (world.dist(t.x, heightAt(t.x, t.z + gap) + 1.1, t.z + gap) < 0.5) gap += 0.02; const [l, i] = start(t.x, t.z + gap, 0, 1.1); run(l, i, 0.6); const y = l.head.y;
    run(l, i, 6, 72, (time) => { for (const [k, s] of [[0, -1], [1, 1]]) { const p = (time * 0.9 + k * 0.5) % 1, h = i.hands[k];
      if (p < 0.55) { h.grip = true; h.pos.set(s * 0.12, 1.5 + 0.45 - 1.1 * (p / 0.55) + 0.1, -0.6); } else { h.grip = false; const q = (p - 0.55) / 0.45; h.pos.set(s * 0.12, 0.95 + 1.1 * q, -0.6 + 0.35 * Math.sin(q * 3.14)); } } });
    up.push(l.head.y - y); if (l.head.y - y < 2) continue; const p = l.head.clone(); i.hands[0].grip = i.hands[1].grip = false; i.hands[0].pos.set(-0.3, 1.1, 0.2); i.hands[1].pos.set(0.3, 1.1, 0.2); run(l, i, 2); if (l.head.y < p.y - 1) fell++;
  }
  const high = up.filter((h) => h > 2).length; console.log('   climbed', up.map((h) => h.toFixed(1)).join(' ')); assert.ok(high >= up.length / 2, 'climbs most pines'); assert.ok(fell >= high * 0.7, 'falls after letting go');
});
test('hangs from a branch by one hand', () => {
  const b = L.trees[0].segs.filter((s) => s.ra > 0.3 && s.a.y > 8)[2] ?? L.trees[0].segs[24], m = b.a.clone().lerp(b.b, 0.7), [l, i] = start(0, 32);
  i.hands[0].pos.set(0, 1.95, 0); i.hands[0].grip = true; l.hands[0].local.copy(i.hands[0].pos);
  l.teleport(m.clone().add(V(0, -b.ra - 0.42, 0))); l.hands[0].blockGrip = false; run(l, i, 0.3); const y = l.head.y;
  assert.ok(l.hands[0].holding); run(l, i, 2); assert.ok(Math.abs(l.head.y - y) < 0.05);
});
test('mushroom caps bounce', () => {
  const c = L.caps[0], [l, i] = start(0, 32); l.teleport(V(c.center.x, c.center.y + 3, c.center.z)); let seen = 0; l.onEvent = (e) => { if (e === 'bounce') seen++; };
  run(l, i, 2); assert.ok(seen > 0);
});
test('nothing gets out: every bearing, ground and air', () => {
  let far = 0;
  for (let a = 0; a < 360; a += 3) for (const [r, h, s] of [[60, 1.2, 7], [66, 12, 20], [66, 30, 20]]) {
    const x = Math.cos(a * Math.PI / 180), z = Math.sin(a * Math.PI / 180), [l, i] = start(x * r, z * r, 0, h);
    world.pushOut(l.head, 0.6); l.teleport(l.head.clone());
    run(l, i, 0.7, 72, () => { l.vel.x = x * s; l.vel.z = z * s; i.hands[0].pos.set(x * 0.9, 1.4, z * 0.9); i.hands[1].grip = true; i.hands[1].pos.set(x * 0.8, 1.7, z * 0.8); });
    far = Math.max(far, Math.hypot(l.head.x, l.head.z));
  }
  console.log('   furthest', far.toFixed(2), 'wall', WALL_RADIUS); assert.ok(far < WALL_RADIUS);
});
test('the cliff cannot be climbed', () => {
  let best = 0;
  for (let a = 0; a < 6.28; a += 0.4) { const x = Math.cos(a), z = Math.sin(a), [l, i] = start(x * 60, z * 60, Math.atan2(-x, -z)); run(l, i, 0.5); const y = heightAt(x * 60, z * 60);
    run(l, i, 8, 72, (time) => { for (const [k, s] of [[0, -1], [1, 1]]) { const p = (time * 1.6 + k * 0.5) % 1, h = i.hands[k]; h.grip = p < 0.5; h.pos.set(s * 0.2, p < 0.5 ? 1.9 - p * 2 : 0.9 + (p - 0.5) * 2, -0.75); } }); best = Math.max(best, l.head.y - y); }
  console.log('   highest on cliff', best.toFixed(2)); assert.ok(best < 7);
});
test('survives 5 minutes of violent random flailing everywhere', () => {
  const rng = mulberry(3); let rescues = 0;
  for (let n = 0; n < 30; n++) { const a = rng() * 6.28, r = rng() * 60, [l, i] = start(Math.cos(a) * r, Math.sin(a) * r, rng() * 6, 1.2); world.pushOut(l.head, 0.6); l.teleport(l.head.clone()); l.onEvent = (e) => { if (e === 'rescue') rescues++; };
    const goal = [V(0, 1, 0), V(0, 1, 0)];
    run(l, i, 10, 72, (t) => { for (const k of [0, 1]) { if (rng() < 0.08) { goal[k].set(rng.range(-0.8, 0.8), rng.range(0.5, 2.1), rng.range(-0.8, 0.8)); i.hands[k].grip = rng() < 0.5; } i.hands[k].pos.lerp(goal[k], 0.25); } if (rng() < 0.01) l.turn(0.7); }); }
  console.log('   rescues', rescues); assert.ok(rescues === 0);
});
test('physics is cheap enough for a headset', () => {
  const t = performance.now(); runForward(72, 10); const ms = (performance.now() - t) / (10.8 * 72); console.log('   ms per frame', ms.toFixed(3)); assert.ok(ms < 1);
});
