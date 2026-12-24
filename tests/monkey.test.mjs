// The monkey itself: its shape, its bones, and how its hands close round things. No browser needed.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import * as THREE from 'three';
import { unpack, geometry } from '../src/ape.js'; import { ARM, LEFT, BONES, REST } from '../src/limbs.js'; import { Monkey } from '../src/avatar.js'; import { gripOf } from '../src/grips.js';
import { WEAPONS } from '../src/arsenal.js'; import { FORE } from '../src/armoury.js'; import { HOLD } from '../src/gadgets.js'; import { CATALOGUE } from '../src/cosmetics.js'; import { hatGeometry, faceGeometry } from '../src/wardrobe.js'; import { World } from '../src/colliders.js'; import { heightAt } from '../src/terrain.js';
const bin = new Uint8Array(fs.readFileSync(new URL('../assets/monkey.bin', import.meta.url))).buffer, head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, new DataView(bin).getUint32(0, true))));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), OPEN = [[0.1, 0.1, 0.1], [0.1, 0.1, 0.1]], HEAD = V(0, 1.5, 0), HANDS = () => [V(-0.25, 1.15, -0.35), V(0.25, 1.15, -0.35)];
/** Holds a pose for a second, so that every move has come to rest. */
const settle = (m, hands = HANDS(), quats = [Q(), Q()], fingers = OPEN, more = {}) => { for (let i = 0; i < 90; i++) m.update(HEAD, Q(), hands, quats, fingers, 1 / 72, more); return m; };
const bone = (m, i, b) => new THREE.Matrix4().fromArray(m.bones.boneMatrices, (i ? ARM + b : ARM + LEFT + b) * 16), place = (M) => V().setFromMatrixPosition(M);

test('a monkey can be made before its files are here', () => { const m = settle(new Monkey(null, { local: true })); assert.equal(m.skin.geometry.attributes.position.count, 0); m.dispose(); });
test('its shape is whole, hangs on its bones, and gets cheaper with distance', () => {
  unpack(bin);      // the tests below need it too
  const tri = {}; for (const d of [0, 1, 2, 'own']) { tri[d] = 0; for (const [what, g] of Object.entries(geometry(d))) {
    const A = g.attributes, n = A.position.count, T = g.index; assert.ok(n > 100 && n < 65536, `${what} ${d}: ${n} points`); assert.ok(A.position.array.every((x) => Math.abs(x) < 1.3), 'nothing flies off'); let top = 0; for (let i = 0; i < T.count; i++) top = Math.max(top, T.array[i]); assert.ok(top < n, 'no corner without a point');
    for (let i = 0; i < n; i++) { let sum = 0; for (let k = 0; k < 4; k++) { assert.ok(A.skinIndex.array[i * 4 + k] < BONES); sum += A.skinWeight.array[i * 4 + k]; } assert.ok(Math.abs(sum - 255) < 4, `${what} ${d} point ${i} hangs on its bones by ${sum}`); } tri[d] += T.count / 3; } }
  console.log('    triangles', JSON.stringify(tri)); assert.ok(tri[0] < 36000 && tri[1] < tri[0] * 0.5 && tri[2] < tri[1] * 0.5 && tri.own < tri[0]);
});
test('the wrists are where the hands are, the elbows stay in one piece, and left mirrors right', () => {
  const m = new Monkey(null), elbow = place(new THREE.Matrix4().fromArray(head.rest[head.arm[2]])), gap = []; for (const [x, y, z] of [[0.25, 1.15, -0.35], [0.4, 1.7, -0.2], [0.05, 1.0, -0.45], [0.5, 0.75, 0.1], [0.15, 0.6, -0.2]]) {
    settle(m, [V(-x, y, z), V(x, y, z)]); for (const i of [0, 1]) assert.ok(place(bone(m, i, 5)).distanceTo(m.arms[i].wrist) < 0.002, 'wrist'); const [l, r] = [0, 1].map((i) => place(bone(m, i, 5))); assert.ok(Math.abs(l.x + r.x) + Math.abs(l.y - r.y) + Math.abs(l.z - r.z) < 0.02, `${l.toArray()} and ${r.toArray()}`);
    for (const i of [0, 1]) for (let b = 0; b < LEFT; b++) assert.ok(bone(m, i, b).elements.every(Number.isFinite)); for (const i of [0, 1]) { const at = (b) => elbow.clone().setX(elbow.x * (i ? 1 : -1)).applyMatrix4(bone(m, i, b)); gap.push(at(0).distanceTo(at(2))); }
  } assert.ok(Math.max(...gap) < 0.004, `upper arm and forearm meet within ${(Math.max(...gap) * 1000).toFixed(1)} mm`); assert.ok(REST.reach > 0.5 && REST.reach < 0.8, `an arm is ${REST.reach.toFixed(2)} m long`); m.dispose();
});
test('empty hands have the thumb on top, the palm inwards and the fingers forward', () => {
  const m = settle(new Monkey(null)); for (const i of [0, 1]) { const s = i ? 1 : -1, q = m.arms[i].hand.quaternion, back = V(0, 1, 0).applyQuaternion(q), thumb = V(-s, 0, 0).applyQuaternion(q), ahead = V(0, 0, -1).applyQuaternion(q); assert.ok(back.x * s > 0.9, `back of hand ${i} looks ${back.toArray().map((v) => v.toFixed(2))}`); assert.ok(thumb.y > 0.9, 'thumb'); assert.ok(ahead.z < -0.9, 'fingers'); } m.dispose();
});
test('there is a proper hold for everything you can carry, in either hand', () => {
  for (const id of Object.keys(WEAPONS)) for (const i of [0, 1]) for (const fore of FORE[id] ? [false, true] : [false]) {
    const g = gripOf(id, i, fore), what = `${id} ${i ? 'right' : 'left'}${fore ? ' far end' : ''}`; assert.ok(g, what); assert.equal(g.pose.length, 21); assert.ok(g.pose.every((a) => Math.abs(a) < 125), what);
    const H = HOLD[id], want = fore ? V(...FORE[id]) : H ? V(i ? -H[0] : H[0], -H[1], -H[2]) : V(), fist = V(0, -0.027, -0.06).applyQuaternion(g.q).add(g.p); assert.ok(fist.distanceTo(want) < 0.075, `${what}: the fist is ${(fist.distanceTo(want) * 100).toFixed(1)} cm from where the thing is held`);
    const m = new Monkey(null), holds = [null, null]; holds[i] = { id, p: HANDS()[i], q: Q(), fore }; settle(m, HANDS(), [Q(), Q()], OPEN, { holds }); const root = g.p.clone().add(HANDS()[i]); assert.ok(place(bone(m, i, 5)).distanceTo(root) < 0.002, `${what}: the hand goes to the thing`); m.dispose();
  } assert.equal(gripOf('nothing', 0), null);
});
test('a hand goes round a worm by how thick it is', () => {
  const m = new Monkey(null), bent = [], tip = V(), P = HANDS(), axis = V(1, 0, 0.2).normalize(), off = (p) => { const d = p.clone().sub(P[1]); return d.addScaledVector(axis, -d.dot(axis)).length(); };
  for (const r of [0.02, 0.035, 0.06, 0.1]) {
    settle(m, P, [Q(), Q()], [[0, 0, 0], [1, 1, 1]], { holds: [null, { id: 'worm', p: P[1], r, axis }] }); const A = m.arms[1], palm = V(-0.002, -0.017, -0.052).applyQuaternion(A.hand.quaternion).add(A.wrist); assert.ok(Math.abs(off(palm) - r) < 0.006, `the palm lies on it: ${off(palm).toFixed(3)} for ${r}`); bent.push(A.bends.now[14] + A.bends.now[15]);
    m.tip(1, tip); assert.ok(off(tip) > r - 0.012 && off(tip) < r + 0.04, `the finger is ${off(tip).toFixed(3)} from the middle of a worm of ${r}`);
  } assert.ok(bent.every((b, i) => !i || b < bent[i - 1]), `thin worms are held tighter: ${bent.map(Math.round)}`); m.dispose();
});
test('a hand that holds on to a tree lies on the bark or goes round the branch, stays as it is, and comes away again', () => {
  const W = new World(), y = heightAt(0, 30); W.cone(V(0, y - 1, 29), V(0, y + 6, 29), 0.4, 0.4); W.cone(V(-2, y + 2.4, 34), V(2, y + 2.4, 34), 0.05, 0.05);
  const hang = (m, head, hands, shut, turn = 0) => { for (let i = 0; i < 90; i++) m.update(head, Q(), hands, [0, 1].map(() => Q().setFromAxisAngle(V(0, 1, 0), turn)), [0, 1].map(() => [shut, shut, shut]), 1 / 72, { world: W }); return m.arms.map((A, i) => ({ q: A.hand.quaternion.clone(), palm: V(i ? -0.002 : 0.002, -0.017, -0.052).applyQuaternion(A.hand.quaternion).add(A.wrist), back: V(0, 1, 0).applyQuaternion(A.hand.quaternion), ahead: V(0, 0, -1).applyQuaternion(A.hand.quaternion), tip: m.tip(i) })); };
  const off = (p) => W.dist(p.x, p.y, p.z), side = (p) => { off(p); return W.normal(p, V()); }, m = new Monkey(null), head = V(0, y + 1.6, 30), P = [-0.12, 0.12].map((x) => V(x, y + 1.6, 29 + Math.sqrt(0.5 ** 2 - x * x))), held = hang(m, head, P, 1);      // hands 10 cm from the bark, as far as they were when they closed
  for (const [i, h] of held.entries()) { assert.ok(off(h.palm) > -0.005 && off(h.palm) < 0.025, `the palm is ${off(h.palm).toFixed(3)} from the bark`); assert.ok(h.back.dot(side(P[i])) > 0.9, 'palm to the tree'); assert.ok(h.ahead.y > 0.8, 'fingers up the trunk'); assert.ok(off(h.tip) > -0.012 && off(h.tip) < 0.03, `the fingertip is ${off(h.tip).toFixed(3)} from the bark`); }
  const turned = hang(m, head, P, 1, 0.7); for (const i of [0, 1]) assert.ok(turned[i].q.angleTo(held[i].q) < 0.05, 'it does not slide about when the wrist turns'); const free = hang(m, head, P, 0); for (const i of [0, 1]) assert.ok(free[i].ahead.z < -0.9 && free[i].palm.distanceTo(P[i]) < 0.03, 'let go');
  const R = [-0.2, 0.2].map((x) => V(x, y + 2.4, 34.12)), round = hang(new Monkey(null), V(0, y + 2.1, 34.5), R, 1), axis = V(0, y + 2.4, 34), from = (p) => p.clone().sub(axis).setX(0); for (const h of round) { assert.ok(Math.abs(off(h.palm)) < 0.01, `the palm is ${off(h.palm).toFixed(3)} from the branch`); assert.ok(from(h.palm).angleTo(from(h.tip)) > 1.7, `the finger reaches ${(from(h.palm).angleTo(from(h.tip)) * 57.3).toFixed(0)} degrees round`); assert.ok(off(h.tip) > -0.012 && off(h.tip) < 0.03, `the fingertip is ${off(h.tip).toFixed(3)} from it`); }
});
test('everything to wear has a shape, and a simpler one for far away', () => {
  for (const [list, make] of [[CATALOGUE.hat, hatGeometry], [CATALOGUE.face, faceGeometry]]) for (const { id } of list) { const g = make(id), l = make(id, true); if (id === 'none' || id === 'warpaint') { assert.equal(g, null, 'painted on, or nothing'); continue; } assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.ok(l.index.count < g.index.count, `${id}: ${g.index.count / 3} and ${l.index.count / 3} triangles`); assert.ok(g.index.count / 3 < 16000, `${id} ${g.index.count / 3}`); }
});
