// The moments of the game that shots.mjs photographs. Runs inside the page, in a pretend Quest 3.
import * as S from '/src/shop.js';
import { heightAt } from '/src/terrain.js';
import { FORE } from '/src/armoury.js';
import * as THREE from 'three';
const K = sworm, G = K.game, L = K.loco, V = (x, y, z) => new THREE.Vector3(x, y, z), CL = quest.controllers.left, CR = quest.controllers.right, UP = V(0, 1, 0);
const frames = (n = 1) => new Promise((r) => { const f = () => (n-- <= 0 ? r() : requestAnimationFrame(f)); f(); }), until = async (f, ms = 15000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await frames(1); } return true; };
const local = (w) => w.clone().sub(L.rig).applyAxisAngle(UP, -L.yaw), turn = (o, x, y, z) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); o.quaternion.set(q.x, q.y, q.z, q.w); };
const press = (c, b, v) => c.updateButtonValue(b, v), hand = (c, x, y, z, a = 0, b = 0, d = 0) => { c.position.set(x, 1.6 + y, z); turn(c, a, b, d); };
/** Moves the hand itself, which sits a little ahead of the controller, to a place in the forest. */
const reach = async (c, w) => { const h = L.hands[c === CL ? 0 : 1]; for (let i = 0; i < 5; i++) { const e = local(w).sub(local(h.pos)); c.position.set(c.position.x + e.x, c.position.y + e.y, c.position.z + e.z); await frames(2); } };
/** The picture one eye sees, without the dark rim that the lenses of a headset hide. */
const lens = new THREE.PerspectiveCamera(65, 1, 0.03, 900), seen = () => new Promise((r) => { K.renderer.render = function (scene, eye) { for (const o of eye.children) if (o.material?.uniforms?.pain) o.visible = false; const c = K.renderer.domElement, x = K.renderer.xr; lens.aspect = c.width / c.height; lens.updateProjectionMatrix(); const q = quest.quaternion; lens.position.copy(L.head); lens.quaternion.setFromAxisAngle(UP, L.yaw).multiply(new THREE.Quaternion(q.x, q.y, q.z, q.w)); lens.updateMatrixWorld(true); x.enabled = false; draw.call(this, scene, lens); x.enabled = true; K.renderer.render = () => {}; const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); r(o.toDataURL('image/png')); }; });
/** Into the forest, with every weapon in the bag, at a spot, looking along an angle. Nothing comes by itself and nothing hurts. */
async function begin(x, z, yaw, tall = 1.55) {
  for (const id of ['uzi', 'ak47', 'rpg', 'katana', 'axe', 'hammer', 'hook', 'smg', 'shotgun']) S.save.levels[id] = Math.max(1, S.level(id));
  for (const o of [...K.scene.children]) if (o.name === 'Monkey') o.removeFromParent(); for (const c of [CL, CR]) for (const b of ['squeeze', 'trigger']) press(c, b, 0); if (K.state === 'pause') K.menu.actions.resume(); if (K.state !== 'play') { K.menu.actions.play(); await until(() => K.state === 'play'); } K.menu.hide(); G.swarm.clear(); G.gore.clear(); G.burrows.clear(); G.fight.timer = 1e6; G.fight.hurt = () => {}; G.arms.refill(true); quest.position.set(0, 1.6, 0); turn(quest, 0, 0, 0); hand(CL, -0.25, -0.5, -0.35); hand(CR, 0.25, -0.5, -0.35); L.teleport(V(x, heightAt(x, z) + tall, z), yaw); await until(() => L.vel.length() < 0.05, 3000); await frames(4);
}
const draws = async (id, c = CR) => { if (!S.carried(id)) S.carry(id); const i = c === CR ? 1 : 0; for (let n = 0; n < 4 && G.arms.held(i)?.id !== id; n++) { press(c, 'squeeze', 0); for (let k = 0; k < 3; k++) await reach(c, G.arms.holster(id, L.head, K.me.yaw)); press(c, 'squeeze', 1); await frames(4); } if (G.arms.held(i)?.id !== id) throw new Error(`${id} is not in the hand`); };      // the body turns a little with the arm, so the place is looked for again
/** Both hands on a long gun. */
const brace = async (id) => { const it = G.arms.items[id]; await frames(3); await reach(CL, G.arms.point(it, FORE[id], V(0, 0, 0)).clone()); press(CL, 'squeeze', 1); await frames(4); };
/** No hints on the picture. */
const quiet = () => { G.waiting.length = 0; G.message = ['', 0]; G.toastMesh.visible = false; };
/** A place d metres ahead and s to the right. */
const ahead = (d, s = 0, y = 0) => { const f = V(-Math.sin(L.yaw), 0, -Math.cos(L.yaw)), p = L.head.clone().addScaledVector(f, d).addScaledVector(V(-f.z, 0, f.x), s); p.y = heightAt(p.x, p.z) + y; return p; };
const send = (type, d, s) => { const w = G.swarm.spawn(type, ahead(d, s)); if (type !== 'flyer') { w.set('chase'); w.free.fill(1); const b = V(-Math.sin(L.yaw), 0, -Math.cos(L.yaw)); w.seg.forEach((q, i) => { q.copy(w.seg[0]).addScaledVector(b, i * w.spacing); if (!i) q.copy(ahead(d, s)); q.y = heightAt(q.x, q.z) + w.r; w.prev[i].copy(q); }); w.track = null; } return w; };

/** The numbers on the wrist, as in the middle of a phase. */
const fighting = (phase, hp, money, more = 12, boss = null) => { Object.assign(G.fight, { phase, state: 'fight', plan: { list: [], boss }, queue: Array(more).fill('grub'), next: 1e9 }); G.fight.hp = hp; S.save.money = money; G.key = ''; };
const nearest = () => Math.min(...G.swarm.live.filter((w) => w.type !== 'flyer').map((w) => w.head.distanceTo(L.head)));
/** The same crowd every time. list: [type, how many, nearest, furthest]. wide: how far to the sides. */
const crowd = (list, wide = 1.3, seed = 5) => { let n = seed; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; for (const [type, many, a, b] of list) for (let i = 0; i < many; i++) { const d = a + (b - a) * rnd(); send(type, d, (rnd() - 0.5) * d * wide); } };

const MOMENTS = {
  /** A gun, and all of them coming. */
  async swarm() {
    await begin(0.21, 32.37, 0); await draws('ak47'); hand(CR, 0.17, -0.19, -0.33, 0.03, 0.12); await brace('ak47'); fighting(9, 74, 1240, 17);
    crowd([['crawler', 18, 3.2, 9], ['grub', 10, 2.8, 7], ['brute', 4, 6, 10], ['flyer', 6, 4, 9]]); await until(() => nearest() < 1.7, 9000); quiet(); press(CR, 'trigger', 1); await frames(7); quiet();
  },
  /** THE WRITHER comes up under the moon, and a rocket is on its way. */
  async boss() {
    const { BOSSES } = await import('/src/phases.js'); await begin(0.23, 41.37, -0.70); await draws('rpg'); hand(CR, 0.21, -0.02, -0.26, 0.42, 0.12); turn(quest, 0.33, 0, 0); await frames(4); const b = G.swarm.spawnBoss(BOSSES[0], ahead(9.5, -1.6), { hp: 9, speed: 1 }); fighting(5, 61, 420, 0, BOSSES[0]);
    await until(() => b.state === 'rise' && b.t > 2.2, 25000); b.hp = b.maxHp * 0.64; const to = b.spot.clone().sub(L.head); L.turn(Math.atan2(-to.x, -to.z) - 0.16 - L.yaw); await frames(6); crowd([['crawler', 7, 2.6, 7], ['grub', 6, 2.4, 6]], 1.5, 11); await frames(30); quiet(); press(CR, 'trigger', 1); await frames(5); quiet();
  },
  /** Not alone: three others in the same clearing. */
  async friends() {
    await begin(-7.8, 20.4, -0.95); const { monkey } = await import('/made/stage.js'); await draws('axe'); hand(CR, 0.24, -0.17, -0.42, 0.95, 0.1, 0.25); fighting(12, 88, 2310, 21);
    const f = V(-Math.sin(L.yaw), 0, -Math.cos(L.yaw)), at = (d, s, y) => [L.head.x + f.x * d - f.z * s, y, L.head.z + f.z * d + f.x * s];
    monkey({ at: at(2.2, -1.25, 1.05), yaw: L.yaw - 2.0, nod: -0.12, look: { fur: 'golden', hat: 'crown' }, hands: [[-0.2, -0.2, 0.45], [0.16, -0.17, 0.26]], turn: [[0, 0, 0], [-0.12, -0.1, 0]], fingers: [[0.6, 0.6, 0.6], [1, 0.8, 1]], hold: [null, 'smg'], name: 'Monkey 2' });
    monkey({ at: at(2.9, 0.75, 1.05), yaw: L.yaw + 2.2, nod: -0.2, look: { hat: 'bandana' }, hands: [[-0.42, -0.1, 0.2], [0.34, 0.16, 0.18]], turn: [[0.4, 0, 0.4], [1.0, -0.2, -0.35]], fingers: [[0.5, 0.5, 0.5], [1, 1, 1]], hold: [null, 'katana'], name: 'Monkey 3' });
    monkey({ at: at(5.0, -0.35, 1.05), yaw: L.yaw + 2.7, nod: -0.1, look: { fur: 'bone', hat: 'horns', face: 'skull', hands: 'bones' }, hands: [[-0.2, -0.2, 0.42], [0.18, -0.16, 0.24]], turn: [[0, 0, 0], [0, 0.1, 0]], fingers: [[0.6, 0.6, 0.6], [1, 0.8, 1]], hold: [null, 'shotgun'], name: 'Monkey 4' });
    crowd([['crawler', 17, 3.0, 10], ['grub', 9, 2.4, 8], ['brute', 3, 5, 9], ['flyer', 7, 3, 7]], 1.5, 3); await frames(50); quiet(); await frames(2);
  },
  /** Up a tree, hanging by one hand and shooting with the other. */
  async climb() {
    const t = K.L.trees.filter((q) => q.kind === 'birch').sort((p, q) => Math.hypot(p.x + 7.5, p.z - 28.5) - Math.hypot(q.x + 7.5, q.z - 28.5))[0], y = t.base.y + 3.7, dist = (x, z, h = y) => K.L.world.dist(x, h, z), c = V(t.x, y, t.z); for (let k = 0; k < 40; k++) for (const [dx, dz] of [[0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]]) if (dist(c.x + dx, c.z + dz) < dist(c.x, c.z)) { c.x += dx; c.z += dz; }
    const yaw = -1.0, f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), r = V(-f.z, 0, f.x), eye = c.clone().addScaledVector(f, -0.50).addScaledVector(r, 0.42); await begin(eye.x, eye.z, yaw); await draws('uzi'); fighting(7, 52, 860, 9);
    const hold = c.clone().addScaledVector(r, 0.16).addScaledVector(f, -0.16); hold.y += 0.06; for (let k = 0; k < 30 && dist(hold.x, hold.z, hold.y) > 0.015; k++) hold.lerp(V(c.x, hold.y, c.z), 0.05); const e = hold.clone().sub(eye).applyAxisAngle(UP, -yaw); hand(CL, e.x, e.y, e.z, 0.9, 0.5, 0); hand(CR, 0.20, -0.17, -0.40, -0.02, 0.10); L.teleport(eye, yaw); await frames(1); press(CL, 'squeeze', 1); await frames(5); if (!L.hands[0].holding) console.error('the hand has no hold');
    turn(quest, -0.03, 0.05, 0); crowd([['crawler', 16, 2, 9], ['grub', 9, 2, 8], ['brute', 3, 5, 9]], 1.4, 9); await frames(80); quiet(); press(CR, 'trigger', 1); await frames(4); press(CR, 'trigger', 0);
    for (const [d, s, h, way] of [[2.5, 0.05, 0.85, 1], [3.1, 1.25, 1.15, -1], [4.0, 0.35, 0.42, 1], [5.2, 2.3, 1.2, -1], [6.4, -0.5, 1.9, 1], [7.5, 1.4, 1.1, -1], [4.6, -0.6, 1.35, 1]]) { const w = send('flyer', d, s), at = ahead(d, s); at.y = L.head.y + h; w.seg.forEach((q, i) => { q.copy(at).addScaledVector(f, i * w.spacing * 0.75).addScaledVector(r, way * i * w.spacing * 0.6); q.y += Math.sin(i * 0.8 + d) * 0.05 + i * 0.012; w.prev[i].copy(q); }); }      // the flying ones circle too fast to be caught where they look best
    await frames(2); quiet();
  },
  /** What worm money buys. */
  async shop() {
    K.till.app = true;      // the shop of the app, not of the website: without PACKS, as long as the store sells none
    await begin(0.23, 40.37, -0.62); S.save.money = 3480; fighting(7, 52, 3480, 9); turn(quest, 0.02, 0, 0); press(CR, 'b-button', 1); await frames(4); press(CR, 'b-button', 0); await until(() => K.state === 'pause', 3000); K.menu.show('shop', 'pause'); quest.position.set(0, 1.58, 0.30); hand(CR, 0.30, -0.27, -0.10, 0.16, 0.30); hand(CL, -0.34, -0.42, -0.10, 0.1, -0.2); await frames(60); quiet();
  },
};
export async function take(name) { await MOMENTS[name](); return seen(); }
