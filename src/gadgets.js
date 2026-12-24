// What leaves your hand and does its work alone: bombs, mines, bait, coils, turrets and domes. And the grappling hook.
// In a lobby your own things run on your own machine. Everyone else sees a copy that only looks like it is working.
import * as THREE from 'three';
import { shape, shapeAt } from './arms.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V(), w = V(), u = V(), q = new THREE.Quaternion(), UP = V(0, 1, 0), X = V(1, 0, 0), AHEAD = V(0, 0, -1), G = 9.8, rnd = (a, b) => a + Math.random() * (b - a), list = (p) => [p.x, p.y, p.z].map((n) => Math.round(n * 100) / 100);
/** How each sits in your hand: moved by, how big, and how big while it hangs on your chest. */
export const HOLD = { bombs: [-0.017, 0.001, 0.038, 1, 1], mines: [-0.031, 0.02, 0.047, 1, 0.75], frost: [-0.013, 0.016, 0.04, 1, 1], bait: [0, 0.041, 0.006, 1, 0.8], hook: [0, 0, 0, 1, 0.72], coil: [0, -0.091, 0, 0.72, 0.5], banana: [-0.018, -0.02, 0.028, 1, 0.95], turret: [0, -0.106, 0, 0.5, 0.34], dome: [-0.005, 0.015, 0.007, 1, 0.8] };
/** What each turns round once it is out of your hand: its middle, or the middle of its foot. */
const MID = { bombs: [0, 0, -0.045], mines: [0, -0.02, -0.065], frost: [0, 0, -0.045], bait: [0, 0.04, -0.035], coil: [0, 0, 0], turret: [0, 0, 0], dome: [0, -0.016, -0.06] };
const FAT = { bombs: 0.036, mines: 0.05, frost: 0.03, bait: 0.05, coil: 0.07, turret: 0.12, dome: 0.05 }, STANDS = new Set(['mines', 'bait', 'coil', 'turret', 'dome']), DEEP = new Set(['under', 'warn']);
const BLUE = new THREE.Color(0.7, 1.5, 3.2), TRACE = new THREE.Color(2.2, 1.6, 0.8), GUN = 0.34, MOST = 12;
const touches = (S, p, fat) => S.live.some((o) => !DEEP.has(o.state) && Math.abs(o.seg[0].x - p.x) < 9 && o.seg.some((s, k) => s.distanceTo(p) < o.radii[k] + fat));

/** The dome: a net of triangles made of light. It is brightest at its edge, and lights up where worms press against it. */
function bubble() {
  const g = new THREE.IcosahedronGeometry(1, 4), n = g.attributes.position.count, bar = new Float32Array(n * 3); for (let i = 0; i < n; i++) bar[i * 3 + i % 3] = 1; g.setAttribute('aBar', new THREE.BufferAttribute(bar, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 1 }, uHits: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 9)) } },
    vertexShader: 'attribute vec3 aBar; varying vec3 vBar, vAt, vN, vEye; void main(){ vBar = aBar; vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * position; vEye = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uOn; uniform vec4 uHits[4]; varying vec3 vBar, vAt, vN, vEye; void main(){
      vec3 b = vBar / fwidth(vBar), n = normalize(vAt); float line = 1. - smoothstep(.4, 1.8, min(b.x, min(b.y, b.z))), rim = pow(1. - abs(dot(normalize(vN), normalize(vEye))), 2.4), hit = 0.;
      for (int i = 0; i < 4; i++) { float d = acos(clamp(dot(n, uHits[i].xyz), -1., 1.)), t = uHits[i].w; hit += (exp(-pow((d - t * 1.9) * 7., 2.)) + .8 * exp(-d * d * 40.)) * exp(-t * 4.); }
      float k = rim * .55 + line * (.1 + rim * .5 + hit * 1.6) + hit * .22 + .015; gl_FragColor = vec4(vec3(.22, .62, 1.) * k * uOn, 1.); }` })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

export class Gadgets {
  constructor(arms) { this.arms = arms; this.root = arms.root; this.things = []; this.free = {}; this.count = 0; this.bubbles = []; this.spare = []; this.lines = new Map(); this.ropes = new Map(); this.ropeMat = new THREE.MeshLambertMaterial({ color: '#b59a6a' }); this.lampMat = new THREE.SpriteMaterial({ map: arms.spark, color: '#ff2a18', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); }
  clear() { for (const g of this.things) this.#hide(g); this.things = []; for (const b of this.bubbles) { b.mesh.visible = false; this.spare.push(b.mesh); } this.bubbles = []; this.ropes.clear(); for (const l of this.lines.values()) l.visible = false; }

  // ---- out of your hand ----------------------------------------------------------
  #thing(id, n, slot, p, vel) { return { id, n, slot, mine: slot === null, p: p.clone(), v: vel.clone(), q: new THREE.Quaternion(), axis: V(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(), w: STANDS.has(id) ? rnd(3, 5) : rnd(7, 11), t: 0, set: null, up: V(0, 1, 0), yaw: 0, left: 1e9, big: HOLD[id][3], cool: 0.4, turn: 0, tilt: 0, think: 0, aim: null, mesh: null }; }
  /** Thrown, dropped or put down. */
  toss(it, vel) {
    const { id } = it, m = it.mesh, g = this.#thing(id, this.count = this.count % 65000 + 1, null, m.localToWorld(v.set(...MID[id])), w.copy(vel).clampLength(0, 16)); g.q.copy(m.quaternion); this.things.push(g); if (id === 'bombs' || id === 'frost') this.arms.audio.fuse(g.p); this.arms.tell('toss', { id, n: g.n, p: list(g.p), v: list(g.v) });
    if (id === 'mines') { const all = this.things.filter((o) => o.mine && o.id === id); if (all.length > MOST) this.#end(all[0]); }
  }
  /** What another player did with theirs. */
  ghost(slot, name, d) {
    let g = this.things.find((o) => o.slot === slot && o.n === d.n); if (name === 'gone') { if (g) { this.#hide(g); this.things = this.things.filter((o) => o !== g); } return; }
    if (!g) { if (!MID[d.id] || this.things.filter((o) => o.slot === slot).length > 24) return; g = this.#thing(d.id, d.n, slot, d.p, d.v || v.set(0, 0, 0)); this.things.push(g); } if (name === 'set') { g.p.copy(d.p); this.#stood(g, d.up.lengthSq() > 0.5 ? d.up.normalize() : UP, d.yaw, d.secs || 1e9); }
  }
  leave(slot) { this.things = this.things.filter((g) => g.slot !== slot || this.#hide(g)); this.ropes.delete(slot); }
  #hide(g) { if (g.mesh) { g.mesh.visible = false; (this.free[g.id] ??= []).push(g.mesh); g.mesh = null; } return false; }
  /** Yours is used up. */
  #end(g) { this.#hide(g); this.things = this.things.filter((o) => o !== g); if (g.mine) this.arms.tell('gone', { n: g.n }); return false; }
  #show(g, dt) {
    let m = g.mesh; if (!m) { m = g.mesh = this.free[g.id]?.pop() || this.#make(g.id); m.visible = true; m.material = g.mine ? this.arms.items[g.id].mat : this.arms.mat; if (m.head) m.head.material = m.material; }
    if (g.set !== null) g.big += (1 - g.big) * Math.min(1, dt * 10); m.position.copy(g.p); m.quaternion.copy(g.q); m.scale.setScalar(g.big * Math.min(1, g.left * 4)); if (m.head) m.head.rotation.set(g.tilt, g.turn, 0, 'YXZ'); if (m.lamp) m.lamp.visible = g.set > 1 && g.set % 0.9 < 0.12;
  }
  #make(id) {
    const m = new THREE.Mesh(shapeAt(id, MID[id]), this.arms.mat); if (id === 'turret') { m.head = new THREE.Mesh(shape('turret_head'), this.arms.mat); m.head.position.y = GUN; m.add(m.head); m.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.arms.spark, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.flash.visible = false; m.head.add(m.flash); }
    if (id === 'mines') { m.lamp = new THREE.Sprite(this.lampMat); m.lamp.scale.setScalar(0.14); m.lamp.position.y = 0.055; m.add(m.lamp); } this.root.add(m); return m;
  }

  update(dt, time, ctx) {
    for (const g of [...this.things]) if (g.mesh !== undefined && (g.set === null ? this.#fly(g, dt) : this.#stand(g, dt, time))) this.#show(g, dt); this.#domes(dt); for (const l of this.lines.values()) { l.visible = l.used; l.used = false; }
  }
  #fly(g, dt) {
    const S = this.arms.swarm, r = FAT[g.id], n = Math.max(1, Math.ceil(g.v.length() * dt / 0.05)); let floor = null, bump = false; g.t += dt; g.v.y -= G * dt; g.q.premultiply(q.setFromAxisAngle(g.axis, g.w * dt));
    for (let i = 0; i < n && !floor; i++) { g.p.addScaledVector(g.v, dt / n); S.world.pushOut(g.p, r, (N) => { bump = true; if (STANDS.has(g.id) && N.y > 0.55) { floor ??= N.clone(); return; } const k = g.v.dot(N); if (k < 0) { if (k < -1.4) this.arms.audio.tink(g.p, true); g.v.addScaledVector(N, -k * 1.35); } g.v.multiplyScalar(0.93); g.w *= 0.9; }); }
    if (!g.mine) { if (g.t < (STANDS.has(g.id) ? 7 : 2.6)) return true; return this.#end(g); }        // its owner's machine says what becomes of it
    if (STANDS.has(g.id)) { if (floor || g.t > 5) this.#land(g, floor || UP); return true; } const hit = g.t > 0.12 && touches(S, g.p, 0.08);
    if (g.id === 'frost') { if (!bump && !hit && g.t < 1.4) return true; this.#freeze(g); return this.#end(g); } if (!hit && g.t < 1.9) return true; this.#bang(g); return this.#end(g);
  }
  /** It has found somewhere to stand. */
  #land(g, N) {
    const { arms: A } = this, { id } = g, seconds = A.items[id].def.stats.seconds ? A.stat(id, 'seconds') : 0, r = id === 'bait' || id === 'dome' ? A.stat(id, 'radius') : 0, yaw = Math.atan2(-g.v.x, -g.v.z); g.p.addScaledVector(N, -FAT[id]); this.#stood(g, id === 'mines' || id === 'dome' ? N : UP, yaw, seconds || 1e9); A.audio.clank(g.p);
    A.tell('set', { id, n: g.n, p: list(g.p), up: list(g.up), yaw, r, secs: seconds }); if (id === 'dome') g.dome = A.swarm.dome(g.p, r, seconds); if (id === 'bait' && !A.swarm.puppet) A.swarm.lure(g.p, r, seconds);
  }
  #stood(g, up, yaw, secs) { g.set = 0; g.left = secs; g.up.copy(up); g.yaw = yaw; g.v.set(0, 0, 0); g.q.setFromUnitVectors(UP, up).multiply(q.setFromAxisAngle(UP, yaw)); if (g.id === 'bait') { g.q.multiply(q.setFromAxisAngle(X, 1.45)); g.p.y += 0.05; } this.arms.gore.puff(g.p, UP, 0.25, 0.25); }
  #stand(g, dt, time) {
    const A = this.arms, S = A.swarm; g.set += dt; g.left -= dt;
    if (g.left <= 0) { if (g.id === 'bait') A.audio.munch(g.p); else { A.gore.puff(g.p, UP, 0.4, 0.3); if (g.id !== 'dome') A.audio.tink(g.p, true); } return this.#end(g); }
    if (g.id === 'mines') { if (!g.mine) return true; if (g.set > 1 && !g.armed) { g.armed = true; A.audio.beep(g.p, 2); } if (g.armed && touches(S, v.copy(g.p).addScaledVector(g.up, 0.1), 0.45)) { this.#bang(g); return this.#end(g); } }
    else if (g.id === 'bait') { if ((g.cool -= dt) < 0) { g.cool = 0.28; A.gore.stink(v.copy(g.p).setY(g.p.y + 0.08)); } }
    else if (g.id === 'coil') this.#coil(g, dt); else if (g.id === 'turret') this.#turret(g, dt, time); else if (g.id === 'dome' && g.dome && g.dome.left <= 0) return this.#end(g);
    return true;
  }
  #bang(g) { const A = this.arms, S = A.swarm; A.audio.explode(g.p); S.using = g.id; S.blast(g.p.clone().addScaledVector(g.up, 0.08), A.stat(g.id, 'radius'), A.stat(g.id, 'damage')); S.using = null; }
  #freeze(g) { const A = this.arms, d = { pos: list(g.p), radius: A.stat('frost', 'radius'), secs: A.stat('frost', 'seconds') }; this.frost(g.p, d.radius); A.tell('chill', d); if (!A.swarm.puppet) A.swarm.chill(g.p, d.radius, d.secs); }
  frost(pos, radius) { this.arms.gore.frost(pos, radius); this.arms.audio.freeze(pos); }

  /** Lightning looks for the nearest worm, and from there for the next. */
  #coil(g, dt) {
    if (!g.mine || (g.cool -= dt) > 0) return; g.cool = 0.5; const A = this.arms, S = A.swarm, top = V(0, 0.25, 0).add(g.p), at = [top], seen = []; let damage = A.stat('coil', 'damage');
    for (let i = 0; i < 2 + (A.lvl('coil') >> 1); i++) { const hit = S.nearest(at[i], i ? 1.6 : A.stat('coil', 'radius'), seen, !i); if (!hit) break; const p = hit.pos.clone(); at.push(p); seen.push(hit.w); S.using = 'coil'; S.hurt(hit.w, damage, p, hit.k, 'zap', UP, { daze: 0.35 }); S.using = null; damage *= 0.8; }
    if (at.length > 1) { this.bolt(at); A.tell('zap', { at: at.map(list) }); }
  }
  bolt(at) {
    const { beams, audio, gore } = this.arms; audio.zap(at[0]); for (let i = 1; i < at.length; i++) {
      const long = at[i].distanceTo(at[i - 1]), n = Math.max(3, Math.min(9, Math.round(long / 0.16))), bend = Math.min(0.13, long * 0.07); let p = at[i - 1]; gore.glint(at[i], 4, 1.6);
      for (let k = 1; k <= n; k++) { const s = at[i - 1].clone().lerp(at[i], k / n); if (k < n) s.add(v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(bend)); beams.add(p, s, BLUE, 0.012, 0.14); if (Math.random() < 0.3) beams.add(s, w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.14).add(s), BLUE, 0.006, 0.09); p = s; }
    }
  }
  /** Looks about, turns to the nearest worm it can see, and shoots until it is dead. */
  #turret(g, dt, time) {
    const A = this.arms, S = A.swarm, eye = u.copy(g.p).setY(g.p.y + GUN + 0.05); if ((g.think -= dt) < 0) { g.think = 0.2; const t = S.nearest(eye, 12); if (t && !g.aim) A.audio.beep(eye, 1); g.aim = t; } const t = g.aim && !g.aim.w.dead ? g.aim : null; if (g.mesh?.flash) g.mesh.flash.visible = false; let yaw = Math.sin(time * 0.9 + g.n) * 1.3, tilt = 0;
    if (t) { S.top(t.w, t.k, v).sub(eye); yaw = Math.atan2(-v.x, -v.z) - g.yaw; tilt = Math.atan2(v.y, Math.hypot(v.x, v.z)); } const off = Math.atan2(Math.sin(yaw - g.turn), Math.cos(yaw - g.turn)), most = (t ? 7 : 1.5) * dt; g.turn += Math.max(-most, Math.min(most, off)); g.tilt += Math.max(-most, Math.min(most, tilt - g.tilt)); if ((g.cool -= dt) > 0 || !t || !g.mine || g.set < 0.5 || Math.abs(off) > 0.14) return;
    g.cool = 1 / 6; g.side = -(g.side || 1); const from = V(g.side * 0.021, 0.03, -0.29).applyEuler(new THREE.Euler(g.tilt, g.yaw + g.turn, 0, 'YXZ')).add(g.p).setY(0); from.y = g.p.y + GUN + 0.03 + Math.sin(g.tilt) * 0.29; const dir = S.top(t.w, t.k).sub(from).normalize().add(v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.02)).normalize(), hit = S.ray(from, dir, 15, 0.04);
    A.trace(from, hit.pos); A.audio.shot('turret', from); if (g.mesh?.flash) { const F = g.mesh.flash; F.visible = true; F.position.set(g.side * 0.021, 0.03, -0.32); F.scale.setScalar(rnd(0.14, 0.24)); F.material.rotation = rnd(0, 6); }
    S.using = 'turret'; const d = A.stat('turret', 'damage'); if (hit.sac) S.hurtSac(hit.w, hit.sac, d * 1.6, 'shot'); else if (hit.w && !hit.w.dead) S.hurt(hit.w, d, hit.pos, hit.k, 'shot', dir); else A.gore.spark(hit.pos, dir.clone().negate()); S.using = null;
    (g.log ??= []).push(list(hit.pos)); if (g.log.length > 1) { A.tell('shot', { id: 'turret', from: list(from), to: g.log }); g.log = []; }
  }

  // ---- domes ----------------------------------------------------------------------
  #domes(dt) {
    const S = this.arms.swarm; for (const d of S.domes) if (!this.bubbles.some((b) => b.d === d)) { const mesh = this.spare.pop() || bubble(); this.root.add(mesh); mesh.visible = true; mesh.position.copy(d.p); this.bubbles.push({ d, mesh, t: 0, out: 0, at: 0 }); this.arms.audio.dome(d.p, true); }
    this.bubbles = this.bubbles.filter((b) => {
      const U = b.mesh.material.uniforms, on = S.domes.includes(b.d); b.t += dt; if (!on) { if (!b.out && !b.broke) this.arms.audio.dome(b.d.p, false); b.out += dt * 3.5; } const k = 1 - Math.exp(-b.t * 9) * Math.cos(b.t * 14); for (const h of U.uHits.value) h.w += dt;
      b.mesh.scale.setScalar(b.d.r * (b.broke ? 1 + b.out * 0.5 : k)); U.uOn.value = Math.max(0, 1 - b.out) * (on && b.d.left < 1.2 && Math.sin(b.t * 40) > 0.2 ? 0.45 : 1) * (b.broke ? 2.5 : 1); if (b.out < 1) return true; b.mesh.visible = false; this.spare.push(b.mesh); return false;
    });
  }
  #bubble(at) { return this.bubbles.find((b) => b.d.p.distanceTo(at) < 0.5); }
  /** A worm leans on it. */
  press(pos, at) { const b = this.#bubble(at); if (!b) return; const H = b.mesh.material.uniforms.uHits.value; v.copy(pos).sub(b.d.p).normalize(); H[b.at = (b.at + 1) % 4].set(v.x, v.y, v.z, 0); }
  /** A boss went straight through it. */
  crack(pos, r) { const b = this.#bubble(pos), bits = Array.from({ length: 18 }, () => V(rnd(-1, 1), rnd(0.1, 1), rnd(-1, 1)).normalize().multiplyScalar(r).add(pos)); if (b) b.broke = true; this.arms.gore.shatter(bits, 0.12); this.arms.audio.shatter(pos); }

  // ---- the hook ---------------------------------------------------------------------
  /** Aim, pull the trigger, and hold it: wood and stone pull you over, worms come to you. */
  hook(it, h, pull, dt, ctx) {
    const A = this.arms, S = A.swarm, from = A.point(it, [0, 0.06, -0.385], V()); let R = it.rope;
    if (!R) {
      if (!pull || it.cool > 0) return; const dir = ctx.eye ? ctx.eye.dir.clone() : V(0, 0, -1).applyQuaternion(it.q), reach = A.stat('hook', 'reach'), hit = S.ray(ctx.eye ? ctx.eye.pos : from, dir, reach, ctx.eye ? 0.09 : 0.06); it.kick = 1;
      R = it.rope = { to: hit.pos, hit, miss: !hit.w && hit.t > reach - 0.02, far: Math.max(0.1, from.distanceTo(hit.pos)), t: 0, on: false, dir }; A.audio.hook(from); A.haptic(it.hand, 0.7, 50); A.tell('hook', { p: list(hit.pos) });
    }
    R.t += dt; const k = Math.min(1, R.t * 48 / R.far); this.line('me', from, k < 1 ? w.lerpVectors(from, R.to, k) : R.to); if (k < 1) return;
    if (!R.on) {
      if (R.miss) { this.slack(it); return; } if (R.hit.w) { const { w: o, sac, k: i } = R.hit; S.using = 'hook'; if (sac) S.hurtSac(o, sac, 30, 'cut'); else if (!o.dead) S.hurt(o, 8 + 6 * A.lvl('hook'), (o.seg[i] || R.to).clone(), i, 'shot', R.dir, { v: V().copy(ctx.head).sub(R.to).normalize().multiplyScalar(9).setY(2.8), daze: 0.7 }); S.using = null; this.slack(it); return; }
      R.on = true; A.audio.clank(R.to); A.gore.spark(R.to, R.dir.clone().negate()); A.haptic(it.hand, 0.9, 70);
    }
    if (!h.trigger) { this.slack(it); ctx.tow?.(null); return; } ctx.tow?.(R.to, A.stat('hook', 'pull')); if ((R.buzz = (R.buzz || 0) - dt) < 0) { R.buzz = 0.08; A.haptic(it.hand, 0.22, 40); }
  }
  slack(it) { if (!it.rope) return; it.rope = null; it.cool = 0.45; this.arms.tell('hook', { p: null }); }
  /** A rope from here to there, for one frame. key: whose. */
  line(key, from, to) {
    let l = this.lines.get(key); if (!l) { l = new THREE.Group(); l.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), this.ropeMat); l.end = new THREE.Mesh(shapeAt('hook_head', [0, 0.06, -0.365]), this.arms.mat); l.add(l.rope, l.end); this.root.add(l); this.lines.set(key, l); }
    v.copy(to).sub(from); const long = v.length(); l.used = l.visible = true; l.position.copy(from); if (long > 1e-4) l.quaternion.setFromUnitVectors(AHEAD, v.divideScalar(long)); l.rope.scale.z = Math.max(0.01, long - 0.15); l.end.position.z = -long;
  }
}
