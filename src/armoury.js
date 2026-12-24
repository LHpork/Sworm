// What you carry and what it does: holsters, triggers, recoil, swings. The shapes are in arms.js, what everything costs
// and how hard it hits in arsenal.js, and whatever leaves your hand to do its work alone in gadgets.js.
import * as THREE from 'three';
import { label, FONT } from './textures.js';
import { WEAPONS, PAGES, stat } from './arsenal.js';
import { level, golden, carried, save, onPurse } from './shop.js';
import { settings } from './settings.js';
import { armsMaterial, model, shape, shapeAt } from './arms.js';
import { Gadgets, HOLD } from './gadgets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V(), w = V(), u = V(), q = new THREE.Quaternion(), o = new THREE.Object3D(), Y = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);
// Aim frame: -Z is forward, +Y up, the origin sits in the palm. Metres.
export const MUZZLE = { pistol: [0, 0.052, -0.185], uzi: [0, 0.057, -0.27], shotgun: [0, 0.072, -0.57], smg: [0, 0.062, -0.405], flamer: [0, 0.064, -0.515], ak47: [0, 0.064, -0.615], rpg: [0, 0.066, -0.52], hook: [0, 0.06, -0.385] };
const PORT = { pistol: [0.012, 0.07, -0.04], uzi: [0.022, 0.067, -0.026], smg: [0.02, 0.074, -0.04], ak47: [0.017, 0.081, -0.066], shotgun: [0.018, 0.063, -0.076] };      // where empty cases come out
/** Where the other hand goes. */
export const FORE = { shotgun: [0, 0.02, -0.32], smg: [0, 0.02, -0.24], ak47: [0, 0.02, -0.29], flamer: [0, -0.02, -0.26], rpg: [0, 0, 0.21] };
const AUTO = new Set(['uzi', 'smg', 'ak47']), PLAIN = new Set(['bat', 'banana', 'bait']), SIGNS = { bombs: [0, 0.1, -0.05], mines: [0, 0.065, -0.076], frost: [0, 0.1, -0.05], bait: [0, 0.18, -0.04], coil: [0, 0.29, 0], turret: [0, 0.56, 0.02], dome: [0, 0.06, -0.075] };
/** Where everything you carry waits, seen from your head: guns on your right, melees on your left, short ones at the hip and long ones over the shoulder. Gadgets hang on your chest. */
export function holsters(carry = save.carry) {
  const out = {}; for (const [page, s] of [['guns', 1], ['melees', -1]]) { const l = carry[page], back = l.length > 1 ? l.find((id) => PAGES[page][id].long) || l[1] : PAGES[page][l[0]]?.long ? l[0] : null; for (const id of l) out[id] = id === back ? { at: [s * 0.21, -0.06, 0.14], turn: s > 0 ? -2.1 : 3.14 } : { at: [s * 0.25, -0.45, 0], turn: s > 0 ? -1.45 : 2.6 }; }
  carry.gadgets.forEach((id, i, l) => { out[id] = { at: [l.length > 1 ? (i ? 0.13 : -0.13) : 0, -0.38, -0.17], turn: id === 'hook' ? -1.5 : 0 }; }); return out;
}

/** Streaks of light: bullets on their way, and lightning, which is a lot of short ones. However many there are, they are drawn in one go. */
class Beams {
  constructor(root, max = 240) { this.list = []; this.max = max; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), max); this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 4; root.add(this.mesh); }
  /** run: how much of the way it is long. A bullet is a short streak that has gone by the time you see it. */
  add(from, to, colour, wide = 0.006, life = 0.07, run = 0) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ a: from.clone(), b: to.clone(), c: colour, wide, life, t: life, run }); }
  update(dt) {
    this.list = this.list.filter((b) => b.t > 0); this.mesh.visible = this.list.length > 0; this.list.forEach((b, i) => { const k = b.t / b.life, long = b.a.distanceTo(b.b), head = b.run ? Math.min(1, b.run + (1 - k) * 1.3) : 1, tail = b.run ? Math.max(0, head - b.run) : 0; b.t -= dt; o.position.lerpVectors(b.a, b.b, tail); o.lookAt(b.b); o.scale.set(b.wide, b.wide, Math.max(0.01, long * (head - tail))); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); this.mesh.setColorAt(i, tint.copy(b.c).multiplyScalar(k)); });
    this.mesh.count = this.list.length; if (this.list.length) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
const tint = new THREE.Color(), BULLET = new THREE.Color(2.2, 1.6, 0.8);
/** Empty cases that jump out of a gun, bounce and lie about for a while. */
class Shells {
  constructor(root, mat, world, audio) { this.world = world; this.audio = audio; this.sets = Object.fromEntries([['casing', 36], ['hull', 10]].map(([id, max]) => { const mesh = new THREE.InstancedMesh(shape(id), mat, max); mesh.frustumCulled = false; mesh.visible = false; root.add(mesh); return [id, { mesh, max, list: [] }]; })); }
  add(id, p, vel) { const s = this.sets[id]; if (s.list.length >= s.max) s.list.shift(); s.list.push({ p: p.clone(), v: vel.clone(), q: new THREE.Quaternion().random(), spin: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w: rnd(15, 35), t: 0 }); }
  update(dt) {
    for (const id in this.sets) {
      const s = this.sets[id], r = id === 'hull' ? 0.011 : 0.006; s.list = s.list.filter((c) => (c.t += dt) < 7); s.mesh.visible = s.list.length > 0;
      s.list.forEach((c, i) => { if (!c.still) { c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(q.setFromAxisAngle(c.spin, c.w * dt)); if (this.world.dist(c.p.x, c.p.y, c.p.z) < r) this.world.pushOut(c.p, r, (N) => { const k = c.v.dot(N); if (k < 0) { if (k < -1.2 && !c.rang) { c.rang = true; this.audio.tink(c.p, id === 'hull'); } c.v.addScaledVector(N, -k * 1.4); } c.v.multiplyScalar(0.72); c.w *= 0.6; if (N.y > 0.6 && c.v.length() < 0.35) c.still = true; }); } o.position.copy(c.p); o.quaternion.copy(c.q); o.scale.setScalar(Math.min(1, (7 - c.t) * 2)); o.updateMatrix(); s.mesh.setMatrixAt(i, o.matrix); });
      s.mesh.count = s.list.length; s.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  clear() { for (const id in this.sets) { this.sets[id].list = []; this.sets[id].mesh.visible = false; } }
}
/** The fire at the mouth of a gun, seen from any side. */
const flashPicture = () => label(128, 128, (g, W) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 60); c.addColorStop(0, 'rgba(255,250,225,1)'); c.addColorStop(0.18, 'rgba(255,214,130,.95)'); c.addColorStop(0.45, 'rgba(255,140,40,.35)'); c.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = c; g.fillRect(0, 0, W, W); g.translate(64, 64); for (let i = 0; i < 7; i++) { g.rotate(0.9 + (i % 3) * 0.13); const l = 36 + (i * 17) % 26, s = g.createLinearGradient(0, 0, l, 0); s.addColorStop(0, 'rgba(255,240,190,.95)'); s.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(0, -7); g.lineTo(l, 0); g.lineTo(0, 7); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); });

/** Both hands on a long gun: it points from one to the other. False if they are not where they should be for that. q is how the first hand points. */
export function both(id, q, here, there) { v.set(...FORE[id]).applyQuaternion(q); w.copy(there).sub(here); const far = w.length(); if (far > 0.62 || far < 0.08 || v.angleTo(w) > 1.1) return false; q.premultiply(turn.setFromUnitVectors(v.normalize(), w.normalize())); return true; }
export class Armoury {
  constructor(scene, T, swarm, gore, audio, haptic) {
    Object.assign(this, { swarm, gore, audio, haptic }); this.tell = () => {}; this.light = () => {}; this.say = () => {}; this.items = {}; this.root = new THREE.Group(); scene.add(this.root); this.mat = armsMaterial(); this.time = 0; this.shots = 0; const spark = this.spark = flashPicture(); spark.redraw();
    for (const id in WEAPONS) {
      const def = WEAPONS[id], mat = armsMaterial(PLAIN.has(id)), mesh = model(id, mat), it = this.items[id] = { id, def, mesh, mat, hand: null, fore: null, ammo: 0, cool: 0, kick: 0, heat: 0, reload: 0, fresh: true, q: new THREE.Quaternion(), tip: V(), base: V(), hits: new Map(), told: 0, log: [] }; mesh.visible = false; this.root.add(mesh);
      if (def.stats.mag) { it.tex = label(128, 64, (g, W, H) => { g.fillStyle = 'rgba(10,8,8,.75)'; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill(); g.font = FONT(46); g.fillStyle = it.ammo < 1 ? '#ff4a36' : '#ffe2b0'; g.fillText(it.reload > 0 ? '...' : String(Math.ceil(it.ammo)), W / 2, H / 2 + 2); }); const s = it.sign = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.027), new THREE.MeshBasicMaterial({ map: it.tex, transparent: true, toneMapped: false })); s.position.set(...(SIGNS[id] || [def.long ? -0.066 : -0.052, 0.045, 0.01])); s.visible = false; mesh.add(s); }
      if (def.page === 'guns' && id !== 'flamer') { it.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); it.flash.position.set(...MUZZLE[id]); it.flash.position.z -= 0.05; it.size = { shotgun: 0.5, ak47: 0.42, rpg: 0.7, pistol: 0.3 }[id] || 0.26; it.flash.visible = false; mesh.add(it.flash); }
    }
    this.beams = new Beams(this.root); this.shells = new Shells(this.root, this.mat, swarm.world, audio); this.rockets = []; this.rocketMeshes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(shapeAt('rocket', [0, 0.066, -0.517]), this.mat); m.visible = false; this.root.add(m); return m; });
    this.gadgets = new Gadgets(this); this.punch = [0, 0]; this.homes = holsters(); this.refill(true); onPurse(() => { this.homes = holsters(); for (const id in this.items) if (this.items[id].hand !== null && !carried(id)) this.stow(this.items[id], null); });
  }
  lvl(id) { return level(id); }
  stat(id, s) { return stat(id, s, this.lvl(id)); }
  cap(id) { return WEAPONS[id].stats.mag ? this.stat(id, 'mag') : 1; }
  /** Between phases everything is full again, except the banana: there is one a night. */
  refill(night = false) { for (const id in this.items) if (id !== 'banana' || night) this.fill(id); }
  fill(id) { const it = this.items[id]; it.ammo = this.cap(id); it.reload = 0; it.tex?.redraw(); }
  /** A new night: nothing left lying about, and everything wiped clean. */
  begin() { this.stowAll(); this.gadgets.clear(); this.shells.clear(); this.rockets.length = 0; this.refill(true); for (const id in this.items) this.items[id].mat.look.uBlood.value = 0; }
  held(i) { for (const id in this.items) if (this.items[id].hand === i) return this.items[id]; return null; }
  /** The weapon whose far end hand i is holding on to. */
  braced(i) { for (const id in this.items) if (this.items[id].fore === i) return this.items[id]; return null; }
  /** What each hand is round: where it really is, and whether that is the far end of it. near: on a screen, where the hands are, because there the left one simply goes to the far end. */
  holds(near) { return [0, 1].map((i) => { const own = this.held(i), o = this.held(1 - i), it = own || this.braced(i) || near && o && o.id !== 'rpg' && FORE[o.id] && this.point(o, FORE[o.id], v).distanceTo(near[i].pos) < 0.12 && o; return it && { id: it.id, p: it.mesh.position, q: it.mesh.quaternion, fore: !own, slide: !own && it.id === 'shotgun' ? it.mesh.part.position.z : 0 }; }); }
  /** Out of sight until the next update(). */
  tuck() { for (const { mesh, sign } of Object.values(this.items)) { mesh.visible = false; if (sign) sign.visible = false; } }
  holster(id, head, yaw, out = V()) { return out.set(...(this.homes[id]?.at || [0, -0.4, 0])).applyAxisAngle(Y, yaw).add(head); }
  has(id) { return carried(id) && this.lvl(id) > 0 && !(this.items[id].ammo < 1 && (this.items[id].def.toss || id === 'banana')); }
  /** A hand closing near a holster draws that weapon; near the far end of a long gun it holds that. */
  draw(i, pos, head, yaw) {
    const other = this.held(1 - i); if (other && FORE[other.id] && other.fore === null && this.point(other, FORE[other.id], v).distanceTo(pos) < 0.17) { other.fore = i; this.audio.grab(pos); this.haptic(i, 0.35, 35); return other; }
    let best = null, bd = 0.17; for (const id in this.homes) { const it = this.items[id]; if (it.hand !== null || !this.has(id)) continue; const d = this.holster(id, head, yaw, v).distanceTo(pos); if (d < bd) { bd = d; best = it; } } if (best) this.take(best, i); return best;
  }
  take(it, i) { it.hand = i; it.fore = null; it.fresh = true; it.down = true; this.audio.draw(it.mesh.position); this.haptic(i, 0.4, 40); }
  /** Lets go. vel: how the hand was moving, and then a gadget is thrown, unless you are putting it back where you got it. */
  stow(it, vel) {
    const i = it.hand; if (i === null) return; it.hand = it.fore = null; if (it.id === 'hook') this.gadgets.slack(it);
    if (it.def.toss) { const back = this.at && vel && vel.length() < 1.1 && this.holster(it.id, this.at.head, this.at.yaw, v).distanceTo(it.mesh.position) < 0.2; if (vel && !back && it.ammo >= 1) { it.ammo--; it.tex.redraw(); this.gadgets.toss(it, vel); } } else if (it.def.page === 'guns' && it.id !== 'flamer' && it.ammo < this.cap(it.id)) it.reload = Math.max(0.6, it.def.wait * 0.5);
  }
  stowAll() { for (const id in this.items) { const it = this.items[id]; if (it.hand !== null && id === 'hook') this.gadgets.slack(it); it.hand = it.fore = null; } }
  reload(i) { const it = this.held(i); if (it?.def.page === 'guns' && it.id !== 'flamer' && it.ammo < this.cap(it.id) && it.reload <= 0) { it.reload = it.def.wait; it.tex.redraw(); this.audio.reload(it.mesh.position); return true; } return false; }
  /** A place on a weapon, given in its own frame, in the world. */
  point(it, at, out = V()) { return out.set(...at).applyMatrix4(it.mesh.matrixWorld); }

  /** ctx: head, yaw, bodyVel, hands:[{ pos, aim(quat), trigger, vel }], eye: { pos, dir, fat } | null, push(dir, speed), tow(to, speed) */
  update(dt, time, ctx) {
    this.time = time; this.at = ctx; if (this.items.flamer.hand === null && this.burning) { this.burning = false; this.audio.flame(false); }
    for (const id in this.items) {
      const it = this.items[id], m = it.mesh, D = it.def; it.cool -= dt; it.kick = Math.max(0, it.kick - dt * (AUTO.has(id) ? 9 : 5)); it.heat = Math.max(0, it.heat - dt * 1.6); if (it.flash) it.flash.visible = it.hand !== null && (it.lit = (it.lit || 0) - dt) > 0; const L = it.mat.look; if (L.uBlood.value > 0) L.uBlood.value = settings.gore ? 0 : Math.max(0, L.uBlood.value - dt * 0.012);
      if (it.reload > 0) { it.reload -= dt; if (it.reload <= 0) { it.ammo = this.cap(id); it.tex.redraw(); if (it.hand !== null) { this.audio.cock(m.position); this.haptic(it.hand, 0.3, 30); } } }
      if (id === 'flamer' && it.hand === null && it.ammo < this.cap(id)) it.ammo = Math.min(this.cap(id), it.ammo + dt * 0.8);
      m.visible = it.hand !== null || this.has(id); if (it.sign) it.sign.visible = it.hand !== null; if (!m.visible) continue; L.uGold.value = golden(id) ? 1 : 0; const [hx, hy, hz, big, small] = HOLD[id] || [0, 0, 0, 1, 0.9];
      if (it.hand === null) { const home = this.homes[id]; this.holster(id, ctx.head, ctx.yaw, m.position); m.quaternion.setFromAxisAngle(Y, ctx.yaw); if (home.turn) m.rotateX(home.turn); m.scale.setScalar(small); it.fresh = true; if (m.part) this.#part(it, dt); continue; }
      const i = it.hand, h = ctx.hands[i], two = it.fore === null ? null : ctx.hands[it.fore]; q.copy(h.aim);
      if (two && !both(id, q, h.pos, two.pos)) it.fore = null;
      if (D.heavy && !it.fresh) it.q.slerp(q, 1 - Math.exp(-dt * (40 * (1 - D.heavy) ** 2 + 4))); else it.q.copy(q);        // a heavy head comes round later than your hand does
      m.scale.setScalar(big); m.quaternion.copy(it.q); m.position.copy(h.pos).add(v.set(i ? hx : -hx, hy, hz).applyQuaternion(it.q)); const calm = two || h.auto ? 0.55 : 1;
      if (it.kick) { m.rotateX(it.kick * (D.kick || 0) * calm * (AUTO.has(id) ? 0.55 : 1)); m.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(it.q), it.kick * 0.045 * (AUTO.has(id) ? 0.5 : 1)); } if (it.reload > 0) m.rotateX(-0.6 * Math.sin(Math.min(1, it.reload / D.wait) * Math.PI));
      m.updateMatrixWorld(); const pull = h.trigger && !it.down; it.down = h.trigger; this.swarm.using = id;
      if (D.page === 'melees') this.#swing(it, h, dt, ctx); else if (id === 'flamer') this.#burn(it, h, dt, ctx); else if (id === 'hook') this.gadgets.hook(it, h, pull, dt, ctx); else if (id === 'banana') { if (pull || h.pos.distanceTo(ctx.head) < 0.24) this.#eat(it); }
      else if (D.page === 'guns' && (pull || (h.auto || AUTO.has(id)) && h.trigger) && it.cool <= 0 && it.reload <= 0) { if (it.ammo < 1) { if (pull || h.auto || it.cool < -0.4) { it.cool = 0; if (!this.reload(i)) this.audio.dry(m.position); } } else this.#shoot(it, h, dt, ctx, !!calm && calm < 1); }
      if (m.part) this.#part(it, dt); this.swarm.using = null;
    }
    this.gadgets.update(dt, time, ctx); this.#rockets(dt, ctx); this.beams.update(dt); this.shells.update(dt); this.#fists(dt, ctx);
  }
  /** The pump slides back and forth, the rocket is gone until the next is loaded, the hook is out on its rope. */
  #part(it, dt) { const p = it.mesh.part; if (it.id === 'shotgun') { it.slide = Math.max(0, (it.slide || 0) - dt / 0.34); p.position.z = 0.09 * Math.sin(Math.min(1, it.slide * 1.25) * Math.PI); } else if (it.id === 'rpg') p.visible = it.ammo >= 1 && it.reload <= 0; else if (it.id === 'hook') p.visible = !it.rope; }
  /** A line from here to there that is gone at once: a bullet. */
  trace(from, to) { this.beams.add(from, to, BULLET, 0.005, 0.055, 0.4); }
  #ray(it, h, ctx, spread) { const from = this.point(it, MUZZLE[it.id]), dir = ctx.eye ? ctx.eye.dir.clone() : v.set(0, 0, -1).applyQuaternion(it.q).clone(); if (spread) dir.add(v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread)).normalize(); return { from, dir, o: ctx.eye ? ctx.eye.pos : from }; }
  #shoot(it, h, dt, ctx, steady) {
    const { id, def: D } = it, auto = AUTO.has(id), n = D.pellets || 1; it.ammo--; it.cool = Math.max(it.cool, -dt) + 1 / (D.stats.rate ? this.stat(id, 'rate') : 2); it.kick = 1; it.tex.redraw(); this.shots++; this.haptic(it.hand, Math.min(1, 0.45 + D.kick * 0.7), auto ? 25 : 45 + D.kick * 60); if (it.fore !== null) this.haptic(it.fore, 0.4, 25);
    if (it.flash) { it.lit = 0.04; it.flash.visible = true; it.flash.scale.setScalar(it.size * rnd(0.75, 1.2)); it.flash.material.rotation = rnd(0, 6.28); } const muzzle = this.point(it, MUZZLE[id]), back = u.set(0, 0, 1).applyQuaternion(it.q).clone(); this.light(muzzle, 9 + D.kick * 6);
    if (id === 'rpg') { const { from, dir, o: eye } = this.#ray(it, h, ctx, 0); if (ctx.eye) dir.copy(this.swarm.ray(eye, dir, 60, 0.06).pos).sub(from).normalize(); this.audio.launch(from); this.rockets.push({ p: from, v: dir.clone().multiplyScalar(34), t: 0, mine: true, radius: this.stat(id, 'radius'), damage: this.stat(id, 'damage') }); this.tell('rocket', { p: list(from), v: list(dir.multiplyScalar(34)) }); const rear = this.point(it, [0, 0.066, 0.42]); for (let i = 0; i < 4; i++) this.gore.puff(rear, v.copy(back).multiplyScalar(rnd(2, 5)), rnd(0.4, 0.8), 0.5); if (!h.planted) ctx.push?.(back, 1.2); return; }
    this.audio.shot(id, muzzle); const seen = [], spread = D.spread * (steady ? 0.6 : 1) * (1 + it.heat * 1.4); if (auto) it.heat = Math.min(1, it.heat + 0.17);
    for (let k = 0; k < n; k++) {
      const { from, dir, o: eye } = this.#ray(it, h, ctx, spread), been = []; for (let left = D.through || 1; left > 0; left--) {                          // some go through more than one
        const hit = this.swarm.ray(eye, dir, 45, ctx.eye ? ctx.eye.fat : 0.035, been.length ? been : null); if (!been.length || !hit.w || left === 1) { if (k < 4) { this.trace(from, hit.pos); seen.push(hit.pos); } }
        if (hit.w && !hit.w.dead) { been.push(hit.w); const d = this.stat(id, 'damage') * (been.length > 1 ? 0.75 : 1); if (hit.sac) this.swarm.hurtSac(hit.w, hit.sac, d * 1.6, 'shot'); else this.swarm.hurt(hit.w, d, hit.pos, hit.k, D.how || 'shot', dir); if (hit.w.boss) break; } else { if (hit.t < 44) this.gore.spark(hit.pos, dir.clone().negate()); break; }
      }
    }
    if (PORT[id]) { v.set(1, 0.55, rnd(-0.1, 0.35)).applyQuaternion(it.q).multiplyScalar(rnd(1.5, 2.3)).add(ctx.bodyVel); this.shells.add(id === 'shotgun' ? 'hull' : 'casing', this.point(it, PORT[id], w), v); } if (id === 'shotgun') { it.slide = 1; this.audio.pump(muzzle); this.gore.puff(muzzle, v.copy(back).multiplyScalar(-1.2), 0.28, 0.25); if (!h.planted) ctx.push?.(back, 1.6); }
    it.log.push(...seen.map(list)); if (this.time - it.told > (auto ? 0.13 : 0)) { it.told = this.time; this.tell('shot', { id, from: list(muzzle), to: it.log.slice(-6) }); it.log.length = 0; }
  }
  #burn(it, h, dt, ctx) {
    const on = h.trigger && it.ammo > 0 && !(it.empty && it.ammo < 0.8); if (on) it.empty = false; else if (it.ammo <= 0) it.empty = true; this.burning = on; this.audio.flame(on); const shown = Math.ceil(it.ammo); if (!on) { it.ammo = Math.min(this.cap('flamer'), it.ammo + dt * 0.55); if (Math.ceil(it.ammo) !== shown) it.tex.redraw(); return; }
    it.ammo -= dt; if (Math.ceil(it.ammo) !== shown) it.tex.redraw(); const { from, dir } = this.#ray(it, h, ctx, 0); this.gore.flame(from, dir); this.haptic(it.hand, 0.25, 20); const reach = Math.min(6, this.swarm.wallAt(from, dir, 6) + 0.6), dps = this.stat('flamer', 'damage');
    for (const e of [...this.swarm.live]) { if (e.state === 'under') continue; const k = e.seg.findIndex((s) => { v.copy(s).sub(from); const l = v.length(); return l < reach + e.r && v.dot(dir) / (l || 1) > 0.94 - e.r * 0.25; }); if (k >= 0) { for (const s of e.sacs) if (s.alive && s.pos.distanceTo(from) < reach) { this.swarm.hurtSac(e, s, dps * dt, 'burn'); break; } if (!e.dead) this.swarm.hurt(e, dps * dt, e.seg[k], k, 'burn'); } }
  }
  #rockets(dt, ctx) {
    this.rockets = this.rockets.filter((r) => {
      r.t += dt; r.v.y -= 1.5 * dt; const n = Math.max(1, Math.ceil(r.v.length() * dt / 0.12)); let hit = r.t > 2.6; for (let i = 0; i < n && !hit; i++) { r.p.addScaledVector(r.v, dt / n); hit = this.swarm.world.dist(r.p.x, r.p.y, r.p.z) < 0.05 || r.t > 0.03 && this.swarm.live.some((e) => e.state !== 'under' && e.seg.some((s, k) => s.distanceTo(r.p) < e.radii[k] + 0.1)); } v.copy(r.v).normalize(); this.gore.exhaust(w.copy(r.p).addScaledVector(v, -0.2), v);
      if (!hit) return true; if (!r.mine) return false; this.audio.explode(r.p); this.swarm.using = 'rpg'; this.swarm.blast(r.p.clone(), r.radius, r.damage); this.swarm.using = null; v.copy(ctx.head).sub(r.p); const d = v.length(); if (d < r.radius) ctx.push?.(v.setY(Math.abs(v.y) + 0.5).normalize(), 6.5 * (1 - d / r.radius)); return false;      // close to your feet it throws you, too
    });
    this.rocketMeshes.forEach((m, i) => { const r = this.rockets[i]; m.visible = !!r; if (r) { m.position.copy(r.p); m.quaternion.setFromUnitVectors(v.set(0, 0, -1), w.copy(r.v).normalize()); m.rotateZ(r.t * 9); } });
  }
  #swing(it, h, dt, ctx) {
    const D = it.def, S = this.swarm, id = it.id, p = this.point(it, D.from), t = this.point(it, D.to); if (it.fresh) { it.base.copy(p); it.tip.copy(t); it.fresh = false; }
    const go = t.clone().sub(it.tip), speed = v.copy(go).divideScalar(dt).sub(ctx.bodyVel).length(); if (speed > D.fast * 1.2 && (it.whoosh = (it.whoosh || 0) - dt) < 0) { it.whoosh = 0.35; this.audio.whoosh(t); } const steps = Math.min(9, Math.max(3, Math.ceil(go.length() / 0.14))); go.normalize();
    if (speed > D.fast) {
      const hard = Math.min(1.5, Math.max(0.7, speed / (D.fast * 2.4))), was = it.tip.clone().sub(it.base), is = t.clone().sub(p), long = is.length();      // follows the curve of the swing, so that a quick blade cannot skip over a worm between two pictures
      for (let n = steps; n > 0; n--) { const near = it.base.clone().lerp(p, n / steps); for (const e of S.slice(near, was.clone().lerp(is, n / steps).setLength(long).add(near), D.fat)) {
        if (it.hits.has(e.w) || e.w.dead) continue; it.hits.set(e.w, D.again); const d = this.stat(id, 'damage') * hard, heavy = D.heavy || 0; this.haptic(it.hand, 0.8, 50 + heavy * 90); if (!settings.gore && e.w.state !== 'ice') it.mat.look.uBlood.value = Math.min(1, it.mat.look.uBlood.value + 0.1); if (D.how === 'cut') this.audio.slash(e.pos); else this.audio.smash(e.pos, 0.25 + heavy);
        if (e.sac) S.hurtSac(e.w, e.sac, d * 1.8, D.how); else S.hurt(e.w, d, e.pos, e.k, D.how, go.clone(), D.how === 'cut' ? null : { v: go.clone().multiplyScalar(D.stats.fling ? this.stat(id, 'fling') * hard : 2.4).add(v.set(0, D.stats.fling ? this.stat(id, 'fling') * 0.3 : 0.8, 0)), daze: D.daze });
      } }
      // A hammer brought down on the ground is felt all round.
      if (D.stats.quake && (it.slam || 0) <= 0 && go.y < -0.2 && speed > 3) for (const c of [t, v.copy(p).lerp(t, 0.5), p]) if (S.world.dist(c.x, c.y, c.z) < 0.14) { it.slam = 1.1; const at = c.clone(), r = this.stat(id, 'quake'); this.quake(at, r); this.tell('quake', { pos: list(at), radius: r }); this.haptic(it.hand, 1, 160); S.quake(at, r, this.stat(id, 'damage') * 0.5, D.daze); break; }
    }
    it.slam = Math.max(0, (it.slam || 0) - dt); it.base.copy(p); it.tip.copy(t); for (const [k, left] of it.hits) left - dt <= 0 ? it.hits.delete(k) : it.hits.set(k, left - dt);
  }
  quake(pos, radius) { this.audio.quake(pos); this.gore.ring(pos, radius); this.shook?.(0.35); }
  /** Yours, and the only thing in the forest that heals. */
  #eat(it) { const got = this.heal?.(this.stat('banana', 'heal')); if (!got) { if ((it.told || 0) < this.time) { it.told = this.time + 2; this.say('You are not hurt. Save it'); } return; } it.ammo = 0; this.audio.munch(it.mesh.position); this.haptic(it.hand, 0.5, 90); it.hand = null; this.say(`Healed ${got}. That was tonight’s banana`); }
  #fists(dt, ctx) { ctx.hands.forEach((h, i) => { this.punch[i] -= dt; if (h.busy || this.punch[i] > 0 || h.vel.length() < 3.2) return; const e = this.swarm.slice(h.pos, h.pos, 0.09)[0]; if (e) { this.punch[i] = 0.3; this.audio.thud(h.pos); this.haptic(i, 0.7, 45); const d = 7 * stat('rip', 'strength', this.lvl('rip')); if (!e.w.boss) this.swarm.hurt(e.w, e.w.state === 'ice' ? d * 4 : d, e.pos, e.k, 'punch', h.vel.clone().normalize()); } }); }
}
const turn = new THREE.Quaternion(), list = (p) => [p.x, p.y, p.z].map((n) => Math.round(n * 100) / 100);
