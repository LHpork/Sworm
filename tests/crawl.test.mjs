// Do the worms really get to you, wherever you are, without stopping, spinning or passing through each other?
import test from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 } from 'three';
import { buildLayout } from '../src/layout.js'; import { Swarm, Fight } from '../src/swarm.js'; import { phasePlan } from '../src/phases.js'; import { heightAt } from '../src/terrain.js';
const L = buildLayout(), V = (x, y, z) => new Vector3(x, y, z), DT = 1 / 60; let seed = 1; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const body = (head) => ({ head, vel: V(0, 0, 0), yaw: 0, alive: true, down: false, strength: 1, hands: [{ pos: V(0, 99, 0) }, { pos: V(0, 99, 0) }] });
/** One worm and somebody standing still. Returns how long it took to bite, and for how long it was going nowhere. */
export function chase(type, from, head, seconds = 25) {
  let bitten = null, idle = 0, dived = 0; const S = new Swarm(L.world, L.trees, (n) => { if (n === 'bite') bitten ??= t; }, rand), P = body(head), w = S.spawn(type, from); let t = 0; const trail = [];
  while (t < seconds && bitten === null) { S.update(DT, P); t += DT; if (w.state === 'dive') dived++; trail.push(w.head.clone()); if (trail.length > 120) { const o = trail.shift(); if (w.state === 'chase' && w.t > 2 && o.distanceTo(w.head) < 0.35 && w.head.distanceTo(P.head) > 1.6) idle += DT; } }
  return { bitten, idle, dived, end: w.head.clone(), state: w.state };
}
const trees = L.trees.filter((t) => Math.hypot(t.segs[0].a.x, t.segs[0].a.z) < 50 && t.segs[0].ra > 0.12);
const row = (name, list) => { const hit = list.filter((r) => r.bitten !== null), out = { name, all: list.length, hit: hit.length, typical: hit.map((r) => r.bitten).sort((a, b) => a - b)[hit.length >> 1], idle: Math.max(...list.map((r) => r.idle)) }; console.log('   ', name.padEnd(34), `${out.hit}/${out.all} got there, typically in ${out.typical?.toFixed(1)}s, longest standstill ${out.idle.toFixed(1)}s`); return out; };
test('a worm on the far side of a tree comes round it and never stops or spins', () => {
  const list = []; for (let i = 0; i < 40; i++) { const s = trees[(i * 7) % trees.length].segs[0], q = i * 2.4, x = s.a.x, z = s.a.z, a = V(x + Math.sin(q) * (s.ra + 2.2), 0, z + Math.cos(q) * (s.ra + 2.2)), b = V(x - Math.sin(q) * (s.ra + 3), 0, z - Math.cos(q) * (s.ra + 3)); if (L.world.dist(a.x, heightAt(a.x, a.z) + 0.7, a.z) < 0.3 || L.world.dist(b.x, heightAt(b.x, b.z) + 0.5, b.z) < 0.3) continue; a.y = heightAt(a.x, a.z) + 0.8; b.y = heightAt(b.x, b.z); list.push(chase(i % 2 ? 'crawler' : 'grub', b, a)); }
  const r = row('you stand behind a tree', list); assert.ok(r.all > 25); assert.equal(r.hit, r.all); assert.ok(r.idle < 2.5);
});
test('hanging on a trunk does not save you', () => {
  const list = []; for (let i = 0; i < 24; i++) { const tr = trees[(i * 5) % trees.length], q = i * 1.7, y = heightAt(tr.segs[0].a.x, tr.segs[0].a.z) + 2.4 + (i % 3), s = tr.segs.find((g) => g.a.y <= y && g.b.y >= y); if (!s) continue; const k = Math.min(1, (y - s.a.y) / (s.b.y - s.a.y)), c = s.a.clone().lerp(s.b, k), r = s.ra + (s.rb - s.ra) * k + 0.4; const h = V(c.x + Math.sin(q) * r, y, c.z + Math.cos(q) * r); if (L.world.dist(h.x, h.y, h.z) < 0.2) continue; const g = V(s.a.x - Math.sin(q) * 5, 0, s.a.z - Math.cos(q) * 5); g.y = heightAt(g.x, g.z); list.push(chase('crawler', g, h, 25)); }
  const r = row('you hang on a trunk, 2.4 to 4.4 m up', list); assert.ok(r.all > 15); assert.ok(r.hit >= r.all - 1); assert.ok(r.idle < 2.5);
});
test('from anywhere in the forest they set off for you at once and keep coming', () => {
  const list = []; for (let i = 0; i < 24; i++) { const q = i * 2.4, d = 18 + i % 5 * 5, h = V(Math.sin(i * 1.1) * 14, 0, 14 + Math.cos(i * 1.7) * 14), g = V(h.x + Math.sin(q) * d, 0, h.z + Math.cos(q) * d); if (Math.hypot(g.x, g.z) > 55) continue; h.y = heightAt(h.x, h.z) + 0.9; g.y = heightAt(g.x, g.z); if (L.world.dist(h.x, h.y, h.z) < 0.3 || L.world.dist(g.x, g.y + 0.4, g.z) < 0.3) continue; list.push(chase('crawler', g, h, 45)); }
  const r = row('18 to 38 m away', list); assert.ok(r.all > 12); assert.equal(r.hit, r.all); assert.ok(r.idle < 2.5);
});
function heap(count, solid, seconds = 12) {
  const kinds = ['grub', 'crawler', 'burrower', 'spitter', 'crawler', 'brute'], h = V(0, heightAt(0, 30) + 0.85, 30), P = body(h), S = new Swarm(L.world, L.trees, () => {}, rand); if (!solid) S.crowd.settle = () => {}; for (let i = 0; i < count; i++) S.spawn(kinds[i % 6], S.spot(P, 5, 9)); let touch = 0, deep = 0, tall = 0; const ms = [];
  for (let f = 0; f < seconds * 60; f++) { const t0 = performance.now(); S.update(DT, P); ms.push(performance.now() - t0); if (f < 360 || f % 10) continue; const A = S.live.filter((w) => w.state === 'chase'); A.forEach((a, i) => { for (const s of a.seg) tall = Math.max(tall, s.y - heightAt(s.x, s.z)); for (const b of A.slice(i + 1)) if (a.head.distanceTo(b.head) < 3) a.seg.forEach((p, k) => b.seg.forEach((q, j) => { const m = a.radii[k] + b.radii[j], d = p.distanceTo(q); if (d < m) { touch++; if (m - d > 0.8 * Math.min(a.radii[k], b.radii[j])) deep++; } })); }); }
  ms.sort((a, b) => a - b); return { touch, deep, tall, ms: ms[ms.length >> 1] };
}
test('worms are solid: they shove, cross and pile up on each other instead of passing through', () => {
  const G = heap(36, false), S = heap(36, true); console.log('    sunk into each other:', G.deep, 'times as ghosts,', S.deep, 'times as solid worms | heap', S.tall.toFixed(2), 'm high, ghosts', G.tall.toFixed(2), 'm |', S.ms.toFixed(2), 'ms a frame'); assert.ok(S.deep < G.deep * 0.1, 'they hardly ever sink into each other'); assert.ok(S.tall > 0.45, 'they climb on top of each other'); assert.ok(S.ms < 6);
});
test('skyworms stay in the air, circle, dive at you and never come to rest', () => {
  const bites = []; const S = new Swarm(L.world, L.trees, (n) => { if (n === 'bite') bites.push(1); }, rand), P = body(V(0, heightAt(0, 30) + 0.85, 30)); for (let i = 0; i < 6; i++) S.spawn('flyer', S.spot(P, 8, 14)); let slow = 0, low = 9, n = 0, inside = 0, far = 0; const last = new Map();
  for (let f = 0; f < 60 * 40; f++) { P.head.x = Math.sin(f / 200) * 4; P.head.y = heightAt(P.head.x, 30) + 0.85; S.update(DT, P); for (const w of S.live) { const H = w.head, q = last.get(w); if (q && w.t > 0.5) { n++; if (q.distanceTo(H) / DT < 0.4 && w.state === 'fly') slow++; } last.set(w, H.clone()); assert.ok(w.state === 'fly' || w.state === 'swoop'); if (w.state === 'fly') low = Math.min(low, H.y - heightAt(H.x, H.z)); if (L.world.dist(H.x, H.y, H.z) < 0) inside++; if (f > 600) far = Math.max(far, H.distanceTo(P.head)); } }
  console.log('    bites', bites.length, '| lowest between dives', low.toFixed(2), 'm | hanging still', (slow / n * 100).toFixed(1) + '% | furthest away', far.toFixed(1), 'm'); assert.ok(bites.length > 10); assert.ok(low > 0.1); assert.ok(slow / n < 0.03); assert.equal(inside, 0); assert.ok(far < 13);
});
test('easy, medium and hard: more and more worms, many at once', () => {
  for (const n of [1, 3, 6, 9, 14]) { const [e, m, h] = ['easy', 'medium', 'hard'].map((k) => phasePlan(n, 1, k)); console.log('    phase', String(n).padStart(2), '| worms', e.list.length, m.list.length, h.list.length, '| at once', e.atOnce, m.atOnce, h.atOnce); assert.ok(m.list.length > e.list.length * 1.5 && h.list.length > m.list.length * 1.8); assert.ok(m.atOnce > e.atOnce && h.atOnce > m.atOnce); assert.ok(h.atOnce <= 60); }
  assert.equal(phasePlan(5, 1, 'easy').list.length, 0, 'an easy boss comes alone'); assert.ok(phasePlan(5, 1, 'hard').list.length > 15, 'a hard boss brings a swarm'); assert.ok(phasePlan(14, 20, 'hard').list.length <= 600);
});
test('health only ever goes down: not with time, not between phases', () => {
  const S = new Swarm(L.world, L.trees), F = new Fight(S, () => {}), P = body(V(0, heightAt(0, 30) + 0.85, 30)); F.begin(1, 100, { mode: 'easy' }); F.hurt(40); assert.equal(F.hp, 60); let cleared = 0; for (let f = 0; f < 60 * 90 && cleared < 2; f++) { const was = F.state; F.update(DT, P); for (const w of [...S.live]) S.hurt(w, 9999, w.head, 0); if (was === 'fight' && F.state === 'break') cleared++; assert.equal(F.hp, 60); } assert.equal(cleared, 2, 'two phases went by');
});
