// The ground is solid, and so is wood. A worm that has come up stays up while it hunts you; only diggers go back in,
// and wherever a body does go through the ground, the earth is broken open there for everyone to see.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 } from 'three';
import { buildLayout } from '../src/layout.js'; import { Swarm, Fight } from '../src/swarm.js'; import { BOSSES } from '../src/phases.js'; import { heightAt } from '../src/terrain.js'; import { mulberry } from '../src/rng.js'; import { earth, broken, judge, tally, up } from './earth.mjs';
const L = buildLayout(), V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), DT = 1 / 60, HIDDEN = new Set(['under', 'warn', 'emerge', 'dive', 'dig', 'rise']), GROUNDED = new Set(['chase', 'windup', 'strike', 'recoil', 'limp', 'ice', 'charge']);
const body = (x, z, high = 0.85) => ({ head: V(x, heightAt(x, z) + high, z), vel: V(), yaw: 0, alive: true, down: false, strength: 1, hands: [{ pos: V(0, 99, 0) }, { pos: V(0, 99, 0) }] });
/** Part of a fight with somebody who runs about the forest at this speed, stops now and then, and kills what gets close. */
function fight(mode, phase, speed, secs, each, seed = 3) {
  const rand = Math.random = mulberry(seed * 31 + phase), walk = mulberry(seed * 77 + phase), P = body(0, 30), goal = V(0, 0, 30), S = new Swarm(L.world, L.trees, () => {}, rand), F = new Fight(S, () => {}); F.begin(phase, 1e9, { mode }); F.timer = 0.01; let kill = 1, still = 0;
  for (let t = 0; t < secs; t += DT) {
    P.vel.set(0, 0, 0); if (speed && (still -= DT) <= 0) { const d = Math.hypot(goal.x - P.head.x, goal.z - P.head.z); if (d < 0.5) { still = walk() < 0.4 ? walk() * 3 : 0; for (let i = 0; i < 20; i++) { const x = (walk() - 0.5) * 80, z = (walk() - 0.5) * 80; if (Math.hypot(x, z) < 48 && Math.hypot(x - P.head.x, z - P.head.z) > 12 && L.world.dist(x, heightAt(x, z) + 0.6, z) > 0.4) { goal.set(x, 0, z); break; } } } else { P.vel.set((goal.x - P.head.x) / d * speed, 0, (goal.z - P.head.z) / d * speed); P.head.addScaledVector(P.vel, DT); P.head.y = heightAt(P.head.x, P.head.z) + 0.85; P.yaw = Math.atan2(-P.vel.x, -P.vel.z); } }
    F.update(DT, P); S.update(DT, P); F.hp = 1e9; each(S, P, t);
    if ((kill -= DT) < 0) { kill = 0.7; const near = S.live.filter((w) => !w.boss && !HIDDEN.has(w.state)).sort((a, b) => a.head.distanceTo(P.head) - b.head.distanceTo(P.head))[0]; if (near && near.head.distanceTo(P.head) < 5) S.kill(near, 'shot', 4); }
  }
}
for (const [mode, phase, speed] of [['easy', 3, 0], ['easy', 8, 3.2], ['medium', 4, 3.2], ['medium', 6, 5], ['hard', 3, 5], ['hard', 8, 0], ['easy', 5, 3.2], ['easy', 10, 3.2], ['easy', 15, 3.2]]) test(`${mode}, phase ${phase}${phase % 5 ? '' : ' (a boss)'}, ${speed ? `running at ${speed} m/s` : 'standing still'}: nothing sinks into the ground, or into wood`, () => {
  const out = new Map(), was = new Map(); let parts = 0, sunk = 0, wood = 0, dives = 0, wrong = 0, worst = 0; fight(mode, phase, speed, 20, (S) => {
    for (const w of S.live) {
      if (w.def.fly) continue; if (w.state === 'dive' && was.get(w) !== 'dive') { dives++; if (!w.def.burrow) wrong++; } was.set(w, w.state); let U = out.get(w); if (!U) out.set(w, U = []); if (!GROUNDED.has(w.state)) { U.length = 0; continue; }
      w.seg.forEach((s, i) => { const h = up(s); if (h > w.radii[i] * 0.75) U[i] = true; else if (U[i] && h < 0) { sunk++; worst = Math.min(worst, h); } if (h > 0) { parts++; if (L.world.solid(s.x, s.y, s.z) < 0) wood++; } });
    }
  });
  console.log('    looked at', parts, 'parts of worms, sunk', sunk, '| in wood', (wood / parts * 100).toFixed(2) + '% | diggers went under', dives, 'times'); assert.equal(sunk, 0, 'what is up stays up: ' + worst); assert.equal(wrong, 0, 'only diggers dig'); assert.ok(parts > 2000); assert.ok(phase % 5 === 0 || wood / parts < 0.004);
});
test('they move like flesh: no part of them jerks, no head snaps round, nothing trembles', () => {
  const T = { frames: 0, jerk: 0, snap: 0, shake: 0, fast: 0, still: 0 }; for (const [mode, phase, speed, secs, seed] of [['medium', 3, 3.2, 22, 3], ['medium', 6, 0, 22, 4], ['hard', 8, 4.5, 14, 5], ['medium', 4, 4, 22, 11]]) {
    const was = new Map(); fight(mode, phase, speed, secs, (S, P) => {
      for (const w of S.live) {
        if (w.boss || w.def.fly) continue; const old = was.get(w); if (!['chase', 'windup', 'strike', 'recoil'].includes(w.state)) { was.delete(w); continue; } const p = w.seg.map((s) => s.clone()), nose = V().subVectors(p[0], p[1]).normalize(), now = { p, nose, v: null, shake: old?.shake || w.seg.map(() => 0), trail: old?.trail || [] }; was.set(w, now); if (!old) continue; T.frames++;
        now.v = p.map((s, i) => V().subVectors(s, old.p[i]).divideScalar(DT)); if (w.free[1] && nose.dot(old.nose) < 0.82) T.snap++;
        if (old.v) now.v.forEach((v, i) => { if (up(p[i]) < -0.02) return; const l = v.length(), o = old.v[i].length(); if (l > 10.5) T.fast++; if (v.distanceTo(old.v[i]) > 7) T.jerk++; now.shake[i] = now.shake[i] * 0.9 + (l > 0.9 && o > 0.9 && v.dot(old.v[i]) < 0 ? 1 : 0); if (now.shake[i] > 3) T.shake++; });
        now.trail.push(p[0]); if (now.trail.length > 150) { now.trail.shift(); if (w.state === 'chase' && p[0].distanceTo(P.head) > 2.2 && now.trail.every((q) => q.distanceTo(p[0]) < 0.4)) T.still++; }
      }
    }, seed);
  }
  const m = T.frames / 3600, per = (n) => +(n / m).toFixed(2); console.log(`    ${m.toFixed(1)} minutes of worm, for every minute: jerks ${per(T.jerk)}, heads that snap round ${per(T.snap)}, trembling frames ${per(T.shake)}, parts that dart ${per(T.fast)}, frames going nowhere ${per(T.still)}`);
  assert.ok(m > 4); assert.ok(per(T.jerk) < 14, 'jerks'); assert.ok(per(T.snap) < 6, 'snapping heads'); assert.ok(per(T.shake) < 2.5, 'trembling'); assert.ok(per(T.fast) < 1, 'darting'); assert.ok(per(T.still) < 8, 'going nowhere');
});
test('left far behind, a worm comes up again near you, but never while anyone could see it go', () => {
  for (const [where, z, moves] of [['in front of you', 9, false], ['behind your back', 51, true]]) {
    const seen = [], S = new Swarm(L.world, L.trees, (n, d) => { if (n === 'emerge') seen.push(d.pos.clone()); }, mulberry(4)), P = body(0, 30), w = S.spawn('crawler', V(0, heightAt(0, z), z)); let far = 0, at = null; const old = V(); seen.length = 0;
    for (let t = 0; t < 4; t += DT) { old.copy(w.head); S.update(DT, P); const d = old.distanceTo(w.head); if (d > 0.5) { far = d; at = w.head.clone(); } } assert.equal(far > 0, moves, where); if (!moves) continue;
    const d = Math.hypot(at.x - P.head.x, at.z - P.head.z); assert.ok(d > 6 && d < 14 && at.z < P.head.z, 'ahead of you, a little way off'); assert.ok(up(at) < -0.3, 'deep enough for the earth to swell first'); assert.equal(seen.length, 1);
  }
});
test('half out of the ground and pulled, shot, stunned or thrown: the rest comes out through its own hole', () => {
  let quick = 0, off = 0; for (const type of ['grub', 'crawler', 'burrower', 'brute']) for (const how of ['pull', 'shoot', 'daze', 'throw']) {
    const x = 0.5, z = 28, P = body(x, z + 0.8), S = new Swarm(L.world, L.trees, () => {}, mulberry(3)), w = S.spawn(type, V(x, heightAt(x, z), z)); P.alive = false; if (type === 'burrower') w.set('emerge'); let t = 0; while (!(w.state === 'chase' && up(w.seg[3]) > 0) && t < 6) { S.update(DT, P); t += DT; } assert.ok(w.seg.some((s) => up(s) < 0), 'still half in');
    const held = how === 'pull' || how === 'throw', hand = P.hands[0].pos, hole = w.seg.find((s) => up(s) < 0).clone(); let all = [w]; if (held) { if (type === 'brute') w.hp = 1; hand.copy(w.seg[1]); assert.equal(S.grab(0, hand.clone(), 1), 'worm'); } else if (how === 'shoot') { S.kill(w, 'shot', 2); all = S.corpses.slice(); } else S.daze(w, 1.5); let old = all.flatMap((c) => c.seg.map((s) => s.clone()));
    for (let k = 0; k < 100; k++) { if (held) { hand.y += 0.9 * DT; hand.z += 0.4 * DT; if (how === 'throw' && k === 18) S.release(0, V(0, 2, 3), 1); } S.carry(P.hands); S.update(DT, P); const now = all.flatMap((c) => c.seg); now.forEach((s, i) => { quick = Math.max(quick, s.distanceTo(old[i]) / DT); if (up(old[i]) < -0.02 && up(s) > 0) off = Math.max(off, Math.hypot(s.x - hole.x, s.z - hole.z)); }); old = now.map((s) => s.clone()); }
  }
  console.log('    fastest part', quick.toFixed(1), 'm/s | came up at most', off.toFixed(2), 'm from where it lay'); assert.ok(quick < 12, 'nothing pops out'); assert.ok(off < 0.5);
});

// ---- what you see of it: src/burrows.js -----------------------------------
test('wherever a body goes through the ground, the earth is broken open there', () => {
  for (const [mode, phase] of [['medium', 4], ['medium', 5], ['hard', 6]]) { const B = earth(), T = tally(); let ms = 0, n = 0, most = 0; fight(mode, phase, 3.2, 14, (S, P) => { const t = performance.now(); B.update(DT, S, P.head); ms += performance.now() - t; n++; most = Math.max(most, B.holes.length); broken(B, S, T); }); judge(T, `${mode} ${phase}`); assert.ok(most <= 48 && B.heaps.n <= 48 && B.ridge.n <= 160); assert.ok(ms / n < 1, 'cheap: ' + ms / n); }
});
test('the earth swells first, tears open, caves in behind the worm and settles again', () => {
  const B = earth(), S = new Swarm(L.world, L.trees, () => {}, mulberry(8)), P = body(0, 30), w = S.spawn('crawler', V(0.4, heightAt(0.4, 27), 27)); let swollen = 0, t = 0, out = 0; const step = (eye = P.head) => { S.update(DT, P); B.update(DT, S, eye); t += DT; };
  while (up(w.head) < 0) { step(); const b = B.holes[0]; assert.ok(!b?.broken || up(w.head) > -0.05); if (b && b.up > 0.3 && !b.broken) swollen += DT; } assert.ok(swollen > 0.12, 'you see it coming: ' + swollen); step(); const b = B.holes[0]; assert.equal(B.holes.length, 1); assert.ok(b.broken && Math.hypot(b.x - 0.4, b.z - 27) < 0.15); assert.ok(B.thrown > 0, 'dirt flies');
  while (w.seg.some((s) => up(s) < 0) && t < 8) { step(); if (b.open === 1) out++; } assert.ok(out > 10, 'open while it comes through'); S.live = []; for (let i = 0; i < 90; i++) step(); assert.ok(b.open < 0.35, 'caved in'); assert.equal(B.heaps.mesh.visible, true); step(V(60, 0, -60)); assert.equal(B.heaps.mesh.visible, false, 'too far off to be drawn'); step(); assert.equal(B.heaps.mesh.visible, true);
  for (let i = 0; i < 60 * 24; i++) step(); assert.equal(B.holes.length, 0); assert.equal(B.heaps.mesh.visible, false);
});
test('a digger heaves up a ridge on its way, and it sinks again behind it', () => {
  const B = earth(), S = new Swarm(L.world, L.trees, () => {}, mulberry(8)), P = body(0, 32), w = S.spawn('burrower', V(1, heightAt(1, 14), 14)); let most = 0; while (w.state === 'under') { S.update(DT, P); B.update(DT, S, P.head); most = Math.max(most, B.ridge.n); } const R = B.runs[0]; assert.equal(B.runs.length, 1); assert.ok(most > 20 && B.ridge.mesh.visible); R.slice(1).forEach((q, i) => assert.ok(Math.hypot(q.x - R[i].x, q.z - R[i].z) < 0.6, 'no gaps'));
  S.live = []; for (let i = 0; i < 60 * 13; i++) B.update(DT, S, P.head); assert.equal(B.runs.length, 0); assert.equal(B.ridge.mesh.visible, false); B.clear(); const boss = S.spawnBoss(BOSSES[0], V(0, heightAt(0, 20), 20), { hp: 1, speed: 1 }); for (let i = 0; i < 60; i++) { S.update(DT, P); B.update(DT, S, P.head); } assert.ok(boss.state === 'under' && B.holes.length === 1 && B.holes[0].up > 0.4 && B.holes[0].r > 0.6, 'a boss lifts a big one before it breaks out'); B.clear(); assert.equal(B.holes.length + B.runs.length, 0); assert.equal(B.heaps.mesh.visible, false);
});
