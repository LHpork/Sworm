// Weapon models, holsters and everything that happens when you pull a trigger.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, ball } from './shapes.js';
import { label, FONT } from './textures.js';
import { WEAPONS, stat } from './arsenal.js';
import { level } from './shop.js';
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (r, l, r2 = r, n = 12) => new THREE.CylinderGeometry(r2, r, l, n).rotateX(-Math.PI / 2), join = (l) => mergeGeometries(l.map((g) => g.index ? g.toNonIndexed() : g));
const IRON = '#7d7f86', DARK = '#3d3f45', RUST = '#8a4f2e', WOOD = '#8a5730';
const blade = () => { const s = new THREE.Shape(); s.moveTo(-0.018, 0); s.lineTo(-0.026, 0.3); s.quadraticCurveTo(-0.028, 0.43, 0.03, 0.47); s.quadraticCurveTo(0.046, 0.3, 0.02, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.0015, bevelSegments: 1 }).translate(0, 0, -0.002).rotateY(Math.PI / 2); };
// Aim frame: -Z is forward, +Y up, the origin sits in the palm.
export const MODELS = {
  pistol: () => join([part(box(0.03, 0.036, 0.19), DARK, { at: [0, 0.056, -0.075] }), part(box(0.026, 0.02, 0.15), RUST, { at: [0, 0.034, -0.065] }), part(box(0.026, 0.11, 0.045), WOOD, { at: [0, -0.02, 0.004], rot: [0.22, 0, 0] }), part(tube(0.0095, 0.03), IRON, { at: [0, 0.058, -0.183] }), part(new THREE.TorusGeometry(0.02, 0.0035, 5, 12), DARK, { at: [0, 0.014, -0.042], rot: [0, Math.PI / 2, 0] }), part(box(0.005, 0.01, 0.008), '#ff5a3c', { at: [0, 0.079, -0.16], shade: 0 }), ...[0, 1, 2, 3].map((i) => part(box(0.032, 0.024, 0.004), IRON, { at: [0, 0.058, 0.012 - i * 0.009] }))]),
  shotgun: () => join([...[-1, 1].map((s) => part(tube(0.0135, 0.5), DARK, { at: [s * 0.0135, 0.06, -0.33] })), ...[-1, 1].map((s) => part(tube(0.0155, 0.02), IRON, { at: [s * 0.0135, 0.06, -0.575] })), part(box(0.048, 0.06, 0.13), IRON, { at: [0, 0.048, -0.045] }), part(box(0.05, 0.034, 0.2), WOOD, { at: [0, 0.03, -0.25] }), part(box(0.03, 0.1, 0.045), WOOD, { at: [0, -0.02, 0.01], rot: [0.35, 0, 0] }), part(box(0.034, 0.07, 0.2), WOOD, { at: [0, 0.012, 0.13], rot: [0.16, 0, 0] }), part(box(0.052, 0.012, 0.03), RUST, { at: [0, 0.03, -0.17] }), part(box(0.052, 0.012, 0.03), RUST, { at: [0, 0.03, -0.33] })]),
  flamer: () => join([part(tube(0.014, 0.4), IRON, { at: [0, 0.06, -0.24] }), part(tube(0.03, 0.05, 0.02), RUST, { at: [0, 0.06, -0.45] }), part(tube(0.045, 0.17), '#a83a22', { at: [0, 0.01, -0.21] }), part(ball(0.045), '#a83a22', { at: [0, 0.01, -0.125], scale: [1, 1, 0.6] }), part(ball(0.045), '#a83a22', { at: [0, 0.01, -0.295], scale: [1, 1, 0.6] }), part(box(0.04, 0.05, 0.12), DARK, { at: [0, 0.05, -0.03] }), part(box(0.028, 0.105, 0.045), WOOD, { at: [0, -0.02, 0.006], rot: [0.25, 0, 0] }), part(new THREE.TorusGeometry(0.05, 0.006, 6, 14, 3.1), '#c9a13c', { at: [0, 0.035, -0.32], rot: [0, Math.PI / 2, 0] }), part(ball(0.011, 8), '#ffb13a', { at: [0, 0.035, -0.47], shade: 0 })]),
  machete: () => join([part(blade(), '#a9abb0', { at: [0, 0.055, -0.03], rot: [-0.42, 0, 0], shade: 0.15 }), part(box(0.026, 0.13, 0.034), WOOD, { at: [0, 0, -0.006], rot: [-0.42, 0, 0] }), part(box(0.034, 0.012, 0.055), RUST, { at: [0, 0.062, -0.034], rot: [-0.42, 0, 0] }), ...[-1, 1].map((s) => part(ball(0.005, 6), IRON, { at: [0.013, s * 0.03, -0.006 - s * 0.013], shade: 0 }))]),
  bombs: () => join([part(ball(0.056, 16), '#33363b', { at: [0, 0, -0.05] }), part(tube(0.017, 0.022), RUST, { rot: [Math.PI / 2, 0, 0], at: [0, 0.056, -0.05] }), part(new THREE.TorusGeometry(0.03, 0.0045, 5, 10, 2), '#d8c79a', { at: [-0.02, 0.066, -0.05] }), ...[0, 1, 2].map((i) => part(new THREE.TorusGeometry(0.0565, 0.004, 5, 18), '#b3261c', { at: [0, 0, -0.05], rot: [i * 0.5 + 0.8, i * 1.05, 0], shade: 0 }))]),
};
export const MUZZLE = { pistol: [0, 0.058, -0.2], shotgun: [0, 0.06, -0.59], flamer: [0, 0.06, -0.48] };
// Where each weapon waits, relative to the head and the way the body faces.
export const HOLSTERS = { machete: [-0.25, -0.45, 0.0], pistol: [0.25, -0.45, 0.0], shotgun: [0.21, -0.06, 0.14], flamer: [-0.21, -0.06, 0.14], bombs: [0, -0.36, -0.17] };
const v = new THREE.Vector3(), w = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), KICK = { pistol: 0.35, shotgun: 0.75 };

export class Armoury {
  constructor(scene, T, swarm, gore, audio, haptic) {
    Object.assign(this, { swarm, gore, audio, haptic }); this.tell = () => {}; this.mat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#6a6a70', shininess: 40 }); this.items = {}; this.root = new THREE.Group(); scene.add(this.root);
    for (const id in WEAPONS) {
      const mesh = new THREE.Mesh(MODELS[id](), this.mat), it = this.items[id] = { id, mesh, hand: null, ammo: 0, cool: 0, kick: 0, reload: 0, tip: new THREE.Vector3(), base: new THREE.Vector3(), hits: new Map() }; mesh.frustumCulled = false; this.root.add(mesh);
      if (id !== 'machete') { it.tex = label(128, 64, (g, W, H) => { g.fillStyle = 'rgba(10,8,8,.75)'; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill(); g.font = FONT(46); g.fillStyle = it.ammo < 1 ? '#ff4a36' : '#ffe2b0'; g.fillText(it.reload > 0 ? '...' : String(Math.ceil(it.ammo)), W / 2, H / 2 + 2); }); const s = it.sign = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshBasicMaterial({ map: it.tex, transparent: true, toneMapped: false })); s.position.set(0, id === 'bombs' ? 0.1 : 0.098, id === 'bombs' ? -0.05 : 0.0); mesh.add(s); }
      if (MUZZLE[id] && id !== 'flamer') { it.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#ffc36a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); it.flash.position.set(...MUZZLE[id]); it.flash.scale.setScalar(id === 'shotgun' ? 0.55 : 0.32); it.flash.visible = false; mesh.add(it.flash); }
    }
    this.tracers = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.t = 0; this.root.add(m); return m; }); this.tracerAt = 0;
    this.thrown = []; this.bombMeshes = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(this.items.bombs.mesh.geometry, this.mat); m.visible = false; this.root.add(m); return m; }); this.punch = [0, 0]; this.refill();
  }
  lvl(id) { return level(id); }
  stat(id, s) { return stat(id, s, this.lvl(id)); }
  cap(id) { return id === 'machete' ? 1 : this.stat(id, 'mag'); }
  refill() { for (const id in this.items) { const it = this.items[id]; it.ammo = this.cap(id); it.reload = 0; it.tex?.redraw(); } }
  held(i) { return Object.values(this.items).find((it) => it.hand === i) || null; }
  holster(id, head, yaw, out = new THREE.Vector3()) { return out.set(...HOLSTERS[id]).applyAxisAngle(Y, yaw).add(head); }
  /** A hand closing near a holster draws that weapon. */
  draw(i, pos, head, yaw) { let best = null, bd = 0.17; for (const id in this.items) { const it = this.items[id]; if (it.hand !== null || !this.lvl(id) || id === 'bombs' && it.ammo < 1) continue; const d = this.holster(id, head, yaw, v).distanceTo(pos); if (d < bd) { bd = d; best = it; } } if (best) this.take(best, i); return best; }
  take(it, i) { it.hand = i; it.fresh = true; this.audio.draw(it.mesh.position); this.haptic(i, 0.4, 40); }
  stow(it, vel) {
    const i = it.hand; if (i === null) return; it.hand = null;
    if (it.id === 'bombs') { if (vel && it.ammo >= 1) { it.ammo--; it.tex.redraw(); const b = { p: it.mesh.position.clone(), v: vel.clone().clampLength(0, 16), t: 0 }; this.thrown.push(b); this.tell('bomb', { p: list(b.p), v: list(b.v) }); this.audio.fuse(it.mesh.position); } } else if (it.id !== 'machete' && it.id !== 'flamer' && it.ammo < this.cap(it.id)) { it.reload = 0.6; }
  }
  stowAll() { for (const id in this.items) { this.items[id].hand = null; } }
  reload(i) { const it = this.held(i); if (it && (it.id === 'pistol' || it.id === 'shotgun') && it.ammo < this.cap(it.id) && it.reload <= 0) { it.reload = 1.25; it.tex.redraw(); this.audio.reload(it.mesh.position); return true; } return false; }

  /** ctx: head, yaw, bodyVel, hands:[{ pos, aim(quat), trigger, vel }], eye: { pos, dir, fat } | null */
  update(dt, time, ctx) {
    if (this.items.flamer.hand === null && this.burning) { this.burning = false; this.audio.flame(false); }
    for (const id in this.items) {
      const it = this.items[id], m = it.mesh; it.cool -= dt; it.kick = Math.max(0, it.kick - dt * 5); m.visible = this.lvl(id) > 0 && !(id === 'bombs' && it.ammo < 1); if (it.flash) it.flash.visible = it.cool > 0 && it.kick > 0.72 * 1;
      if (it.reload > 0) { it.reload -= dt; if (it.reload <= 0) { it.ammo = this.cap(id); it.tex.redraw(); if (it.hand !== null) { this.audio.cock(m.position); this.haptic(it.hand, 0.3, 30); } } }
      if (it.sign) it.sign.visible = it.hand !== null;
      if (it.hand === null) { this.holster(id, ctx.head, ctx.yaw, m.position); m.quaternion.setFromAxisAngle(Y, ctx.yaw); if (id !== 'bombs') m.rotateX(id === 'machete' ? 2.6 : id === 'pistol' ? -1.45 : -2.1); m.scale.setScalar(id === 'bombs' ? 0.75 : 0.9); it.fresh = true; if (id === 'flamer' && it.ammo < this.cap(id)) { it.ammo = Math.min(this.cap(id), it.ammo + dt * 0.8); } continue; }
      const i = it.hand, h = ctx.hands[i]; m.scale.setScalar(1); m.position.copy(h.pos); m.quaternion.copy(h.aim); if (it.kick) { m.rotateX(it.kick * (KICK[id] || 0)); m.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(h.aim), it.kick * 0.045); } if (it.reload > 0) m.rotateX(-0.7 * Math.sin(Math.min(1, it.reload) * Math.PI));
      m.updateMatrixWorld(); const pull = h.trigger && !it.down; it.down = h.trigger;
      if (id === 'machete') this.#cut(it, h, dt, ctx); else if (id === 'flamer') this.#burn(it, h, dt, ctx);
      else if (id !== 'bombs' && (pull || h.auto && h.trigger) && it.cool <= 0 && it.reload <= 0) { if (it.ammo < 1) { if (!this.reload(i)) this.audio.dry(m.position); } else this.#shoot(it, h, ctx); }
    }
    for (const t of this.tracers) if (t.visible && (t.t -= dt) <= 0) t.visible = false; else t.material.opacity = Math.max(0, t.t / 0.07);
    this.#bombs(dt); this.#fists(dt, ctx);
  }
  trace(from, to) { const t = this.tracers[this.tracerAt = (this.tracerAt + 1) % this.tracers.length]; t.visible = true; t.t = 0.07; t.position.copy(from); t.lookAt(to); t.scale.set(1, 1, Math.max(0.1, from.distanceTo(to))); }
  #ray(it, h, ctx, spread) { const from = v.set(...MUZZLE[it.id]).applyMatrix4(it.mesh.matrixWorld).clone(), dir = (ctx.eye ? ctx.eye.dir.clone() : w.set(0, 0, -1).applyQuaternion(h.aim).clone()); if (spread) dir.add(v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(spread * 2)).normalize(); return { from, dir, o: ctx.eye ? ctx.eye.pos : from }; }
  #shoot(it, h, ctx) {
    const id = it.id, n = id === 'shotgun' ? 8 : 1; it.ammo--; it.cool = 1 / this.stat(id, 'rate'); it.kick = 1; it.tex.redraw(); this.audio.shot(id, it.mesh.position); this.haptic(it.hand, id === 'shotgun' ? 1 : 0.7, id === 'shotgun' ? 90 : 45); this.shots = (this.shots || 0) + 1; const seen = [];
    for (let k = 0; k < n; k++) {
      const { from, dir, o } = this.#ray(it, h, ctx, n > 1 ? 0.055 : 0), hit = this.swarm.ray(o, dir, 45, ctx.eye ? ctx.eye.fat : 0.035); if (k < 4) { this.trace(from, hit.pos); seen.push(hit.pos); }
      if (hit.w && !hit.w.dead) { const d = this.stat(id, 'damage'); if (hit.sac) this.swarm.hurtSac(hit.w, hit.sac, d * 1.6, 'shot'); else this.swarm.hurt(hit.w, d, hit.pos, hit.k, id === 'shotgun' ? 'blast' : 'shot', dir); } else if (hit.t < 44) this.gore.spark(hit.pos, dir.negate());
    }
    this.tell('shot', { id, from: list(v.set(...MUZZLE[id]).applyMatrix4(it.mesh.matrixWorld)), to: seen.map(list) }); if (id === 'shotgun' && !h.planted) ctx.push?.(v.set(0, 0, 1).applyQuaternion(h.aim), 1.6);
  }
  #burn(it, h, dt, ctx) {
    const on = h.trigger && it.ammo > 0 && !(it.empty && it.ammo < 0.8); if (on) it.empty = false; else if (it.ammo <= 0) it.empty = true; this.burning = on; this.audio.flame(on); const shown = Math.ceil(it.ammo); if (!on) { it.ammo = Math.min(this.cap('flamer'), it.ammo + dt * 0.55); if (Math.ceil(it.ammo) !== shown) it.tex.redraw(); return; }
    it.ammo -= dt; if (Math.ceil(it.ammo) !== shown) it.tex.redraw(); const { from, dir } = this.#ray(it, h, ctx, 0); this.gore.flame(from, dir); this.haptic(it.hand, 0.25, 20); const reach = Math.min(6, this.swarm.wallAt(from, dir, 6) + 0.6), dps = this.stat('flamer', 'damage');
    for (const o of [...this.swarm.live]) { if (o.state === 'under') continue; const k = o.seg.findIndex((s) => { v.copy(s).sub(from); const l = v.length(); return l < reach + o.r && v.dot(dir) / (l || 1) > 0.94 - o.r * 0.25; }); if (k >= 0) { for (const s of o.sacs) if (s.alive && s.pos.distanceTo(from) < reach) { this.swarm.hurtSac(o, s, dps * dt, 'burn'); break; } if (!o.dead) this.swarm.hurt(o, dps * dt, o.seg[k], k, 'burn'); } }
  }
  #cut(it, h, dt, ctx) {
    const p = v.set(0, 0.06, -0.03).applyMatrix4(it.mesh.matrixWorld).clone(), q = w.set(0, 0.5, -0.24).applyMatrix4(it.mesh.matrixWorld).clone(); if (it.fresh) { it.tip.copy(q); it.fresh = false; }
    const speed = q.clone().sub(it.tip).divideScalar(dt).sub(ctx.bodyVel).length(), mid = it.tip.clone().lerp(q, 0.5); if (speed > 2.4 && (it.whoosh = (it.whoosh || 0) - dt) < 0) { it.whoosh = 0.35; this.audio.whoosh(q); }
    if (speed > 2) for (const tip of [q, mid]) for (const o of this.swarm.slice(p, tip, 0.05)) { if (time_(it, o.w) || o.w.dead) continue; it.hits.set(o.w, 0.3); const d = this.stat('machete', 'damage') * Math.min(1.5, Math.max(0.7, speed / 5)); this.audio.slash(o.pos); this.haptic(it.hand, 0.8, 50); o.sac ? this.swarm.hurtSac(o.w, o.sac, d * 1.8, 'cut') : this.swarm.hurt(o.w, d, o.pos, o.k, 'cut', q.clone().sub(it.tip).normalize()); }
    it.tip.copy(q); for (const [k, t] of it.hits) t - dt <= 0 ? it.hits.delete(k) : it.hits.set(k, t - dt);
  }
  #fists(dt, ctx) { ctx.hands.forEach((h, i) => { this.punch[i] -= dt; if (h.busy || this.punch[i] > 0 || h.vel.length() < 3.2) return; const o = this.swarm.slice(h.pos, h.pos, 0.09)[0]; if (o) { this.punch[i] = 0.3; this.audio.thud(h.pos); this.haptic(i, 0.7, 45); const d = 7 * stat('rip', 'strength', this.lvl('rip')); if (!o.w.boss) this.swarm.hurt(o.w, d, o.pos, o.k, 'punch', h.vel.clone().normalize()); } }); }
  #bombs(dt) {
    this.thrown = this.thrown.filter((b) => { b.t += dt; b.v.y -= 9.8 * dt; const n = Math.max(1, Math.ceil(b.v.length() * dt / 0.05)); for (let i = 0; i < n; i++) { b.p.addScaledVector(b.v, dt / n); this.swarm.world.pushOut(b.p, 0.055, (N) => { const k = b.v.dot(N); if (k < 0) b.v.addScaledVector(N, -k * 1.35); b.v.multiplyScalar(0.93); }); } const touch = b.t > 0.12 && this.swarm.live.some((o) => o.state !== 'under' && o.seg.some((s, k) => s.distanceTo(b.p) < o.radii[k] + 0.08)); if (b.ghost !== undefined) return b.t < 2.4;      // another player’s bomb: their machine says when it goes off
      if (b.t > 1.9 || touch) { this.audio.explode(b.p); this.swarm.blast(b.p.clone(), this.stat('bombs', 'radius'), this.stat('bombs', 'damage')); return false; } return true; });
    this.bombMeshes.forEach((m, i) => { const b = this.thrown[i]; m.visible = !!b; if (b) { m.position.copy(b.p); m.rotation.set(b.t * 9, b.t * 6, 0); } });
  }
}
const list = (p) => [p.x, p.y, p.z].map((n) => Math.round(n * 100) / 100), time_ = (it, worm) => it.hits.has(worm);
