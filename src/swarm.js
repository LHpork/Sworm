// The worms: how they move, attack, get grabbed and come apart. No rendering here;
// everything that should be seen or heard goes out through emit(name, data).
import { Vector3 } from 'three';
import { heightAt } from './terrain.js';
import { WORMS, phasePlan, BREAK } from './phases.js';

const UP = new Vector3(0, 1, 0), G = 9.8, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const a = V(), b = V(), c = V(), n = V(), want = V(), side = V();
const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), ease = (from, to, k) => from + (to - from) * Math.min(1, k);
// How an earthworm crawls. Each stretch of it in turn goes short and fat and grips, then long and thin and reaches
// forward, and that wave runs back along the body. SQUEEZE: how much shorter. GRIP: how still the gripping part stands.
const SQUEEZE = 0.4, GRIP = 0.85, SLIDE = new Set(['emerge', 'chase', 'dive']);

class Worm {
  constructor(type, def, at, mult) {
    Object.assign(this, { type, def, r: def.r, spacing: def.r * (def.leaps ? 1.25 : 1.9), maxHp: def.hp * mult.hp, speed: def.speed ? def.speed * mult.speed : 6, colour: def.colour, state: 'emerge', t: 0, cool: 1, open: 0.2, flash: 0, wob: Math.random() * 6.28, still: 0, burst: 6 + Math.random() * 3, phase: Math.random() * 6.28, reach: 1, wounds: [], young: !!def.latch });
    this.hp = this.maxHp; this.v = V(); this.dir = V(0, 1, 0); this.grabs = [null, null]; this.sacs = [];
    this.seg = Array.from({ length: def.segs }, (_, i) => V(at.x, at.y - def.r - i * this.spacing, at.z)); this.prev = this.seg.map((s) => s.clone());
    this.wave = 6.28 * (def.segs > 11 ? 1.25 : 1) / def.segs; this.len = this.seg.map(() => this.spacing); this.track = null; this.curl = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    this.radii = this.seg.map((_, i) => { const k = i / (def.segs - 1); return this.r * (0.9 + 0.2 * Math.sin(Math.min(1, k * 2.2) * Math.PI)) * (k > 0.6 ? 1 - ((k - 0.6) / 0.4) ** 1.6 * 0.72 : 1); });
  }
  get head() { return this.seg[0]; }
  set(state) { this.state = state; this.t = 0; }
  get held() { return this.grabs[0] !== null || this.grabs[1] !== null; }
}

export class Swarm {
  constructor(world, trees, emit = () => {}, rand = Math.random) { this.world = world; this.trees = trees.map((t) => ({ x: t.segs[0].a.x, z: t.segs[0].a.z, r: t.segs[0].ra, top: t.top.y })); this.emit = emit; this.rand = rand; this.clear(); }
  clear() { this.live = []; this.corpses = []; this.globs = []; this.boss = null; }
  near(lo, hi) { return lo + (hi - lo) * this.rand(); }

  // ---- arriving ----------------------------------------------------------
  /** A patch of open ground at a fair distance, mostly where the player can see it early on. */
  spot(player, lo, hi, spread = Math.PI) {
    let best = null;
    for (let i = 0; i < 24; i++) {
      const ang = player.yaw + Math.PI + this.near(-spread, spread), d = this.near(lo, hi), x = player.head.x + Math.sin(ang) * d, z = player.head.z + Math.cos(ang) * d; if (Math.hypot(x, z) > 58) continue;
      const y = heightAt(x, z), p = V(x, y, z); best ??= p; if (this.world.dist(x, y + 0.45, z) > 0.35) return p;
    }
    const k = 0.7; return best || V(player.head.x * k, heightAt(player.head.x * k, player.head.z * k), player.head.z * k);
  }
  spawn(type, at, mult = { hp: 1, speed: 1 }) { const w = new Worm(type, WORMS[type], at, mult); this.live.push(w); this.emit('dirt', { pos: at, size: w.r * 6 }); this.emit('emerge', { pos: at, w }); return w; }
  spawnBoss(def, at, mult) {
    const w = new Worm('boss', def, at, mult); w.boss = true; w.speed = 7.5; w.leaps = 0; for (const s of w.seg) s.y -= 3;
    const count = 6; for (let i = 0; i < count; i++) w.sacs.push({ seg: 2 + i * 2, ang: (i % 2 ? 1 : -1) * 0.9, hp: w.maxHp * 0.07, alive: true, pos: V() });
    w.set('under'); w.spot = at.clone(); this.live.push(w); this.boss = w; this.emit('boss', { w }); return w;
  }

  // ---- being alive ---------------------------------------------------------
  /** player: { head, vel, yaw, hands:[{pos, squeeze}], strength, alive } */
  update(dt, player) {
    this.time = (this.time || 0) + dt;
    for (const w of [...this.live]) { w.t += dt; w.cool -= dt; w.flash = Math.max(0, w.flash - dt * 6); w.boss ? this.#boss(w, dt, player) : this.#step(w, dt, player); }
    for (const c of this.corpses) { c.t += dt; c.fight = c.burnt ? 0.9 * Math.exp(-c.t * 0.9) : c.vigour * Math.exp(-c.t * 0.42) * (0.35 + 0.65 * Math.max(0, Math.sin(c.t * 3.1 + c.wob)) ** 0.5); this.#chain(c, dt, c.pins, c.fight); if (!c.pins.length) this.#face(c, player); }
    for (const w of this.live) if (!w.held && w.state !== 'latched') this.#face(w, player);
    this.corpses = this.corpses.filter((c) => c.t < c.life); while (this.corpses.length > 14) this.corpses.shift();
    this.#globs(dt, player);
  }

  /** Worms may press against your face but never swallow the camera. */
  #face(w, P) { for (let i = 0; i < w.seg.length; i++) { const s = w.seg[i], m = w.radii[i] + 0.24; a.copy(s).sub(P.head); const d = a.length(); if (d < m) s.addScaledVector(d > 1e-3 ? a : a.set(0, -1, 0), (m - d) / Math.max(d, 1e-3)); } }

  #step(w, dt, P) {
    const H = w.head, s = w.state; let open = 0.15 + 0.1 * Math.sin(this.time * 5 + w.wob);
    if (!Number.isFinite(H.x + H.y + H.z) || H.y < -60) { this.#remove(w); this.emit('kill', { w, how: 'lost', pay: 0, pos: P.head }); return; }
    if (w.held) { this.#held(w, dt, P); w.open += (0.9 - w.open) * dt * 8; return; }
    if (s === 'emerge') { const up = H.y - heightAt(H.x, H.z); H.y += 2.1 * dt; w.phase += dt * 9; w.dir.set(0, 1, 0); if (up > 0) { H.x += Math.sin(w.t * 9 + w.wob) * 0.5 * dt; H.z += Math.cos(w.t * 7 + w.wob) * 0.5 * dt; } if (up > w.r * 1.6 + 0.08) w.set(w.def.burrow ? 'under' : 'chase'); }
    else if (s === 'chase') {
      this.#crawl(w, dt, P); const d = H.distanceTo(P.head);
      if (w.def.spit && d < w.def.spit && d > 3 && w.cool < 0 && this.#sees(H, P.head)) w.set('rear');
      else if (d < 2.3 + w.r * 2 && w.cool < 0) { w.set('windup'); this.emit('screech', { pos: H, w }); }
      else if (w.def.burrow && w.t > w.burst && w.air !== true) { w.set('dive'); this.emit('dirt', { pos: H, size: 0.6 }); }
      // Lost, wedged or left behind: go under and come up closer.
      w.still = w.last && w.last.distanceTo(H) < 0.35 * dt ? w.still + dt : Math.max(0, w.still - dt); (w.last ??= V()).copy(H);
      if (w.still > 2.5 || w.t > 14 && d > 7) { const p = this.spot(P, 3.5, 6.5); this.emit('dirt', { pos: H, size: 0.5 }); w.seg.forEach((q, i) => q.set(p.x, p.y - w.r - i * w.spacing, p.z)); w.track = null; w.still = 0; w.set('emerge'); this.emit('dirt', { pos: p, size: 0.6 }); return; }
    } else if (s === 'windup' || s === 'rear') {          // the tell: rears back and swells
      open = 1; w.reach = ease(w.reach, 0.68, dt * 7); a.copy(P.head).sub(H).normalize(); const up = heightAt(H.x, H.z) + w.r + (s === 'rear' ? 0.55 : 0.32); if (this.world.dist(H.x, H.y, H.z) > w.r) H.addScaledVector(a, -0.25 * dt); H.y += (Math.max(up, H.y) - H.y) * Math.min(1, dt * 8);
      if (s === 'windup' && w.t > 0.5) { w.v.copy(P.head).addScaledVector(P.vel, 0.15).sub(H); const d = w.v.length(); w.v.setLength(6.4 + w.speed * 0.6); w.v.y += 0.55 + d * 0.55; w.spent = false; w.set('lunge'); }
      if (s === 'rear' && w.t > 0.65) { this.#spit(w, H, P); w.cool = this.near(2, 3.4); w.set('chase'); }
    } else if (s === 'lunge') {
      open = w.spent ? 0.3 : 1; w.reach = ease(w.reach, w.spent ? 1 : 1.3, dt * 12); w.v.y -= G * dt; H.addScaledVector(w.v, dt); a.copy(P.head); a.y -= 0.35; const d = Math.min(H.distanceTo(P.head), H.distanceTo(a));
      if (!w.spent && P.alive && d < 0.3 + w.r) { this.#bite(w, P); if (w.state === 'latched') return; }
      const hit = this.world.dist(H.x, H.y, H.z) < w.r;
      if (hit) { const speed = w.v.length(); this.world.pushOut(H, w.r); if (w.thrown && speed > 3) { const by = w.thrown; w.thrown = 0; this.emit('thud', { pos: H }); if (this.hurt(w, speed * 3.5 * by, H, 0, 'throw')) return; } }
      if (hit && w.t > 0.12 || w.t > 1.6) { w.thrown = 0; w.cool = this.near(0.9, 1.9); w.set('chase'); }
    } else if (s === 'latched') {                         // a grub boring into you
      open = 0.5 + 0.5 * Math.sin(this.time * 14); H.lerp(a.copy(w.offset).applyAxisAngle(UP, P.yaw).add(P.head), Math.min(1, dt * 16 + w.t * 0.8)); w.track = null; this.#chain(w, dt, [[0, H.clone()]], 0.8);
      if (!P.alive) w.set('chase'); else if (w.t > 1.2) { w.t = 0; this.emit('bite', { w, damage: w.def.bite, pos: H }); } w.open += (open - w.open) * Math.min(1, dt * 12); return;
    } else if (s === 'dive') {                            // nose down and pull the rest in after it
      w.dir.lerp(a.set(0, -1, 0), Math.min(1, dt * 9)).normalize(); H.addScaledVector(w.dir, 2.7 * dt); w.phase += dt * 14; const T = w.seg[w.seg.length - 1]; if (T.y < heightAt(T.x, T.z) - w.r || w.t > 1.1) w.set('under'); }
    else if (s === 'under') {
      a.set(P.head.x - H.x, 0, P.head.z - H.z); const d = a.length(); a.normalize(); if (d > 1.1) H.addScaledVector(a, Math.min(d, w.speed * dt)); H.y = heightAt(H.x, H.z) - w.r * 3;
      if ((w.dust = (w.dust || 0) - dt) < 0) { w.dust = 0.11; this.emit('trail', { pos: V(H.x, heightAt(H.x, H.z), H.z) }); }
      if (d < 1.4 || w.t > 9) { w.set('warn'); this.emit('rumble', { pos: V(H.x, heightAt(H.x, H.z), H.z), size: 1 }); }
    } else if (s === 'warn') { if ((w.dust -= dt) < 0) { w.dust = 0.07; this.emit('dirt', { pos: V(H.x, heightAt(H.x, H.z), H.z), size: 0.35 }); } if (w.t > 0.75) { a.set(P.head.x - H.x, 0, P.head.z - H.z).clampLength(0, 1.6); H.y = heightAt(H.x, H.z) + w.r; w.v.set(a.x * 2.2, 5.6 + Math.max(0, P.head.y - H.y - 1) * 0.8, a.z * 2.2); w.spent = false; w.set('lunge'); this.emit('dirt', { pos: H, size: 1.2 }); this.emit('screech', { pos: H, w }); } }
    w.open += (open - w.open) * Math.min(1, dt * 12); if (s === 'chase') w.reach = ease(w.reach, 1, dt * 4);
    if (SLIDE.has(w.state)) this.#slide(w, dt); else { w.track = null; this.#follow(w, w.state !== 'under' && w.state !== 'warn', dt); if (w.state === 'windup' || w.state === 'rear') this.#coil(w, dt, P); }
  }

  #crawl(w, dt, P) {
    const H = w.head, W = this.world, d0 = W.dist(H.x, H.y, H.z), stuck = d0 < w.r + 0.28; w.air = !stuck; w.grip = null;
    if (!stuck) { w.v.y -= G * dt; w.v.x *= 0.98; w.v.z *= 0.98; H.addScaledVector(w.v, dt); if (W.dist(H.x, H.y, H.z) < w.r) { W.pushOut(H, w.r); w.v.set(0, 0, 0); } return; }
    w.v.set(0, 0, 0); W.normal(H, n); const target = c.copy(P.head); target.y -= 0.3; const away = flat(H, P.head), high = P.head.y - H.y;
    if (high > 1.5 && away < 9 && n.y > 0.6) {            // player is up something: climb the nearest trunk
      let best = 1e9; for (const t of this.trees) { if (t.top < P.head.y - 1.2) continue; const d = Math.hypot(t.x - P.head.x, t.z - P.head.z) + Math.hypot(t.x - H.x, t.z - H.z) * 0.35; if (d < best) { best = d; target.set(t.x, H.y + 1.5, t.z); } }
    }
    want.copy(target).sub(H); if (n.y < 0.5 && high > 0.4) want.y += 2.5; want.addScaledVector(n, -want.dot(n)).normalize();
    side.crossVectors(n, want); want.addScaledVector(side, (away > 2.5 ? 0.85 : 0.5) * Math.sin(this.time * 4.6 + w.wob) + 0.35 * Math.sin(this.time * 2.7 + w.wob * 3));   // it feels its way, never straight at you
    for (const o of this.live) if (o !== w && !o.boss) { const q = H.distanceTo(o.head), m = (w.r + o.r) * 2.4; if (q < m && q > 1e-4) want.addScaledVector(b.copy(H).sub(o.head), (m - q) / q / m * 0.9); }
    w.dir.lerp(want.normalize(), Math.min(1, dt * 7)).normalize(); const go = w.speed * (away > 14 ? 1.5 : 1); w.phase += Math.min(19, go * GRIP * w.wave / (SQUEEZE * w.spacing)) * dt;
    H.addScaledVector(w.dir, go * (1 - GRIP * Math.cos(w.phase)) * dt);
    const d = W.dist(H.x, H.y, H.z); if (d < 0.55) { W.normal(H, n); H.addScaledVector(n, Math.max(w.r * 0.95 - d, -2.6 * dt)); if (d < w.r * 1.5) w.grip = n; else w.air = true; }   // lowers itself, never drops
  }
  /** Crawling: the body slides along the very track its head made, in waves of squeezing up and reaching out. */
  #slide(w, dt) {
    const S = w.seg, H = S[0], N = S.length, step = w.spacing * 0.45; let T = w.track;
    if (!T) { T = w.track = S.map((s, i) => ({ p: s.clone(), n: V(), v: 0, loose: s.y > heightAt(s.x, s.z) + w.radii[i] * 1.8 })); for (let i = 1; i < N; i++) w.len[i] = S[i].distanceTo(S[i - 1]); }
    const lay = (q) => { q.p.copy(H); if (w.grip && w.state === 'chase') q.n.copy(w.grip); else q.n.set(0, 0, 0); q.v = 0; q.loose = w.state === 'chase' && w.air; };
    lay(T[0]); if (T.length < 2 || T[0].p.distanceTo(T[1].p) > step) { const q = T.spare?.pop() || { p: V(), n: V() }; lay(q); T.unshift(q); }
    for (let k = 1; k < T.length; k++) { const q = T[k]; if (!q.loose) continue; q.v += G * dt; q.p.y -= Math.min(q.v * dt, 0.1); const d = this.world.dist(q.p.x, q.p.y, q.p.z); if (d < w.r) { this.world.normal(q.p, q.n); q.p.addScaledVector(q.n, w.r * 0.95 - d); q.loose = false; } }   // track laid in mid air drops to whatever is below
    let k = 0, t = 0, span = T[0].p.distanceTo(T[1].p);
    for (let i = 1; i < N; i++) {
      const squeeze = 1 - SQUEEZE * Math.cos(w.phase - w.wave * (i - 0.5)); w.len[i] = ease(w.len[i], w.spacing * w.reach * squeeze, dt * 14); let go = w.len[i];
      while (go > span - t && k < T.length - 2) { go -= span - t; t = 0; k++; span = T[k].p.distanceTo(T[k + 1].p); }
      t += go; const A = T[k], B = T[k + 1], u = span > 1e-6 ? t / span : 0, m = Math.min(1, u); S[i].copy(A.p).lerp(B.p, Math.min(u, 6));   // past the end of the track it carries straight on
      const fat = w.radii[i] * Math.min(1.2, Math.sqrt(w.spacing / w.len[i])), drop = w.r * 0.95 - fat * 0.92; S[i].addScaledVector(a.copy(A.n).lerp(B.n, m), -drop);
    }
    if (T.length > k + 4) { const q = T.pop(); (T.spare ??= []).length < 8 && T.spare.push(q); } w.prev.forEach((p, i) => p.copy(S[i]));
  }
  /** About to strike: the neck arches up and the head points straight at you. */
  #coil(w, dt, P) { const S = w.seg, k = Math.min(1, dt * 9), g = w.spacing, low = heightAt(S[0].x, S[0].z) + w.r; a.set(P.head.x - S[0].x, 0, P.head.z - S[0].z).normalize(); [[0.96, 0.1], [1.78, 0.62], [2.3, 1.45]].forEach(([back, down], i) => { b.copy(S[0]).addScaledVector(a, -g * back); b.y = Math.max(low, S[0].y - g * down); S[i + 1].lerp(b, k); }); }
  /** Muscle: bends that run along the body and never settle, for a worm that is held, bored in, or freshly cut. */
  #writhe(w, k, dt) {
    const S = w.seg, t = this.time; w.curl ??= V(1, 0, 0); w.curl.x += Math.sin(t * 1.3 + w.wob) * dt * 1.5; w.curl.y += Math.cos(t * 1.7 + w.wob * 2) * dt * 1.5; w.curl.z += Math.sin(t * 1.1 + w.wob * 3) * dt * 1.5; w.curl.normalize();
    const pull = Math.min(0.5, dt * 22 * Math.min(1, k)), whole = w.burnt ? 0.95 : 0.5 * Math.sin(t * 2.3 + w.wob);
    for (let i = 1; i < S.length - 1; i++) { b.copy(S[i + 1]).sub(S[i - 1]); side.crossVectors(b, w.curl); const l = side.length(); if (l < 1e-5) continue; const bend = whole + (w.burnt ? 0 : 0.62 * Math.sin(t * 8.5 - i * 0.85 + w.wob)); a.copy(S[i - 1]).add(S[i + 1]).multiplyScalar(0.5).addScaledVector(side, bend * w.spacing * 0.62 / l).sub(S[i]).multiplyScalar(pull); S[i].addScaledVector(a, 0.66); S[i - 1].addScaledVector(a, -0.33); S[i + 1].addScaledVector(a, -0.33); }
  }
  /** The body trails the head like a dragged rope. */
  #follow(w, solid, dt) {
    for (let i = 1; i < w.seg.length; i++) { w.len[i] = ease(w.len[i], w.spacing * w.reach, dt * 10); const p = w.seg[i], q = w.seg[i - 1]; a.copy(p).sub(q); const l = a.length(); const L = w.len[i]; if (l > L) p.copy(q).addScaledVector(a, L / l); else if (l < L * 0.6) p.addScaledVector(a.lengthSq() ? a : a.set(0, 0.01, 0), 0.1); if (solid) { const f = heightAt(p.x, p.z) + w.radii[i] * 0.8; if (p.y < f - w.radii[i] * 0.6) p.y += Math.min(0.05, f - p.y); else if (this.world.dist(p.x, p.y, p.z) < w.radii[i] * 0.8) this.world.pushOut(p, w.radii[i] * 0.85); else if (p.y > f && this.world.dist(p.x, p.y, p.z) > w.radii[i] * 1.6) p.y -= 0.02; } }
    w.prev.forEach((p, i) => p.copy(w.seg[i]));
  }
  /** Loose rope physics for anything limp, dangling or held. pins: [[index, position]]. alive: how hard it fights, 0 to 1 */
  #chain(w, dt, pins, alive) {
    const S = w.seg, h = Math.min(dt, 0.033);
    for (let i = 0; i < S.length; i++) { const p = S[i], q = w.prev[i], damp = 0.965; a.copy(p).sub(q).multiplyScalar(damp).clampLength(0, 0.35); q.copy(p); p.add(a); p.y -= G * h * h; }
    if (alive > 0.02) this.#writhe(w, alive, h);
    for (let it = 0; it < 5; it++) {
      for (const [i, pos] of pins) S[i].copy(pos);
      for (let i = 1; i < S.length; i++) { a.copy(S[i]).sub(S[i - 1]); const l = a.length() || 1e-5, f = (l - w.spacing) / l * 0.5; S[i - 1].addScaledVector(a, f); S[i].addScaledVector(a, -f); }
      for (let i = 2; i < S.length; i++) { a.copy(S[i]).sub(S[i - 2]); const l = a.length() || 1e-5, L = w.spacing * 1.62; if (l < L) { const f = (l - L) / l * 0.3; S[i - 2].addScaledVector(a, f); S[i].addScaledVector(a, -f); } }   // plump, so it bends but never folds
      for (let i = 0; i < S.length; i++) { const f = heightAt(S[i].x, S[i].z) + w.radii[i] * 0.75; if (S[i].y < f) { S[i].y = f; w.prev[i].lerp(S[i], 0.5); } }
    }
    for (const [i, pos] of pins) { S[i].copy(pos); w.prev[i].copy(pos); }
    if (w.life && (this.frame = (this.frame || 0) + 1) % 3 === 0) for (let i = 0; i < S.length; i += 2) this.world.pushOut(S[i], w.radii[i] * 0.7);
  }
  #sees(from, to) { const d = from.distanceTo(to); a.copy(to).sub(from).normalize(); const t = this.wallAt(from, b.copy(a), d); return t >= d - 0.4; }
  #bite(w, P) {
    w.spent = true;
    if (w.def.latch && this.live.filter((o) => o.state === 'latched').length < 3) { w.offset = V(this.near(-0.2, 0.2), this.near(-0.36, -0.2), -0.24); w.set('latched'); this.emit('bite', { w, damage: w.def.bite, pos: w.head, latch: true }); return; }
    this.emit('bite', { w, damage: w.def.bite, pos: w.head }); a.copy(w.head).sub(P.head).setY(0).normalize(); w.v.set(a.x * 3, 2, a.z * 3);
  }

  // ---- spit ------------------------------------------------------------------
  #spit(w, from, P, spread = 0) { const d = from.distanceTo(P.head), t = Math.max(0.45, d / 11), v = P.head.clone().addScaledVector(P.vel, t * 0.5).sub(from).divideScalar(t); v.y += G * t * 0.5 * 0.55; v.x += this.near(-spread, spread); v.y += this.near(0, spread); v.z += this.near(-spread, spread); this.globs.push({ p: from.clone(), v, damage: Math.round(w.def.bite * (w.boss ? 0.5 : 1.2)), t: 0, r: w.boss ? 0.15 : 0.08 }); this.emit('spit', { pos: from }); }
  #globs(dt, P) {
    this.globs = this.globs.filter((g) => {
      g.t += dt; g.v.y -= G * 0.55 * dt; g.p.addScaledVector(g.v, dt); a.copy(P.head); a.y -= 0.3;
      if (P.hands.some((h) => h.pos.distanceTo(g.p) < 0.16 + g.r)) { this.emit('splat', { pos: g.p, blocked: true }); return false; }   // swat it away
      if (P.alive && (g.p.distanceTo(P.head) < 0.26 + g.r || g.p.distanceTo(a) < 0.26 + g.r)) { this.emit('splat', { pos: g.p }); this.emit('bite', { damage: g.damage, pos: g.p, slime: true }); return false; }
      if (g.t > 6 || this.world.dist(g.p.x, g.p.y, g.p.z) < g.r) { this.emit('splat', { pos: g.p }); return false; } return true;
    });
  }

  // ---- hands -------------------------------------------------------------------
  /** Hand i closes at pos. Returns 'worm', 'sac', 'tough' or null. */
  grab(i, pos, strength = 1) {
    if (this.boss) for (const s of this.boss.sacs) if (s.alive && s.pos.distanceTo(pos) < this.boss.r * 0.45 + 0.16) { s.hand = i; s.from = pos.clone(); return 'sac'; }
    let best = null, bd = 1e9, bi = 0;
    for (const w of [...this.live, ...this.corpses]) { if (w.boss || w.state === 'under' || w.state === 'warn') continue; const other = this.holds(w, 1 - i); w.seg.forEach((s, k) => { if (other !== null && Math.abs(k - other) < 2) return; const d = s.distanceTo(pos) - w.radii[k]; if (d < (other !== null ? 0.36 : 0.13) && d < bd) { bd = d; best = w; bi = k; } }); }
    if (!best) return null; if (best.life) { best.pins = best.pins.filter((p) => p[2] !== i); best.pins.push([bi, pos.clone(), i]); best.life = Math.max(best.life, best.t + 6); return 'worm'; }
    if (best.def.tough && best.hp > best.maxHp * Math.min(0.9, 0.3 * strength)) return 'tough';
    best.grabs[i] = bi; best.prev.forEach((p, k) => p.copy(best.seg[k])); if (best.state !== 'held') { best.set('held'); this.emit('grabbed', { w: best, pos }); } return 'worm';
  }
  holds(w, i) { if (w.life) { const p = w.pins.find((p) => p[2] === i); return p ? p[0] : null; } return w.grabs[i]; }
  /** What hand i has hold of, if anything. */
  inHand(i) { return this.live.find((w) => w.grabs[i] !== null) || this.corpses.find((c) => c.pins.some((p) => p[2] === i)) || this.boss?.sacs.find((s) => s.alive && s.hand === i) || null; }
  release(i, vel, strength = 1) {
    for (const c of this.corpses) { const pin = c.pins.find((p) => p[2] === i); if (pin) { c.pins = c.pins.filter((p) => p !== pin); c.seg.forEach((s, k) => c.prev[k].copy(s).addScaledVector(vel, -1 / 72)); } }
    if (this.boss) for (const s of this.boss.sacs) if (s.hand === i) s.hand = undefined;
    for (const w of this.live) if (w.grabs[i] !== null) { w.grabs[i] = null; if (!w.held) { w.v.copy(vel).clampLength(0, 14); w.spent = true; w.thrown = vel.length() > 2.5 ? strength : 0; w.set('lunge'); } }
  }
  #held(w, dt, P) {
    const [i, j] = w.grabs, pins = []; if (i !== null) pins.push([i, P.hands[0].pos]); if (j !== null) pins.push([j, P.hands[1].pos]);
    this.#chain(w, dt, pins, 1); w.track = null; w.reach = 1;
    if (i !== null && j !== null) {
      const lo = Math.min(i, j), hi = Math.max(i, j), A = w.seg[lo].clone(), B = w.seg[hi].clone(), d = A.distanceTo(B), limit = Math.max(0.24, (hi - lo) * w.spacing * 1.2) + (0.1 + w.r * 0.5) / P.strength;
      if (d > (hi - lo) * w.spacing) for (let k = lo + 1; k < hi; k++) w.seg[k].lerpVectors(A, B, (k - lo) / (hi - lo)).add(a.set(0, 0, 0).random().subScalar(0.5).multiplyScalar(0.02));
      w.strain = Math.min(1, d / limit); if (w.strain > 0.75 && (w.tear = (w.tear || 0) - dt) < 0) { w.tear = 0.09; const m = (lo + hi) >> 1; this.emit('blood', { pos: w.seg[m], dir: UP, count: 5, speed: 1.6 }); this.emit('strain', { pos: w.seg[m] }); }
      if (d > limit) { w.dirRip = B.sub(A).normalize(); this.kill(w, 'rip', Math.max(lo + 1, (lo + hi + 1) >> 1)); }
    } else { const h = i !== null ? 0 : 1; if (P.hands[h].squeeze && w.r < 0.15) { if ((w.tear = (w.tear || 0) - dt) < 0) { w.tear = 0.1; this.emit('blood', { pos: w.seg[w.grabs[h]], dir: UP, count: 6, speed: 2 }); } this.hurt(w, 45 * P.strength * dt, w.seg[w.grabs[h]], w.grabs[h], 'squeeze'); } }
  }

  // ---- damage --------------------------------------------------------------------
  /** Returns true if it died. */
  hurt(w, damage, pos, k = 0, how = 'shot', dir = UP) {
    if (w.dead) return true; if (w.boss) { if (w.state === 'dying') return false; damage *= k === 0 && w.open > 0.5 ? 1.5 : 0.6; }
    w.hp -= damage; w.flash = 1; if (how === 'shot' || how === 'cut' || how === 'blast') { w.wounds.unshift({ k, off: a.copy(pos).sub(w.seg[k]).clone(), size: Math.min(1, 0.45 + damage / 90) * (how === 'cut' ? 1.3 : 1) }); w.wounds.length = Math.min(2, w.wounds.length); }
    if (how !== 'burn' && how !== 'squeeze') this.emit('blood', { pos, dir, count: Math.min(26, 5 + damage * 0.35), speed: 2.6 });
    if (w.hp > 0) return false; if (w.boss) { w.set('dying'); this.emit('bossdown', { w }); return false; }
    this.kill(w, how, k); return true;
  }
  hurtSac(w, s, damage, how) {
    if (!s.alive || w.state === 'dying') return; s.hp -= damage; w.flash = 0.6; this.emit('blood', { pos: s.pos, dir: UP, count: 8, speed: 3 });
    if (s.hp <= 0) { s.alive = false; s.hand = undefined; w.hp -= w.maxHp * (how === 'rip' ? 0.13 : 0.1); this.emit('sac', { pos: s.pos.clone(), w, how }); if (w.hp <= 0) { w.set('dying'); this.emit('bossdown', { w }); } }
  }
  #remove(w) { w.dead = true; this.live = this.live.filter((o) => o !== w); if (this.boss === w) this.boss = null; }
  kill(w, how, k = 0) {
    if (w.dead) return; const pay = Math.round(w.def.pay * (how === 'rip' ? 2 : 1)); this.#remove(w); const cut = how === 'rip' || how === 'cut' || how === 'blast' || w.r < 0.07 && how !== 'burn', N = w.seg.length; k = Math.min(N - 2, Math.max(2, k));
    const make = (lo, hi, bleed) => { const c = { seg: w.seg.slice(lo, hi), prev: w.seg.slice(lo, hi).map((s) => s.clone()), r: w.r, radii: w.radii.slice(lo, hi), spacing: w.spacing, colour: w.colour, from: lo, full: N, back: w.back?.clone(), young: w.young, burnt: how === 'burn', t: 0, life: 7, bleed, pins: [], open: 0.8, wob: this.rand() * 6.28, flash: 0, vigour: how === 'blast' ? 0.3 : how === 'squeeze' ? 0.4 : 1, wounds: w.wounds.filter((h) => h.k >= lo && h.k < hi).map((h) => ({ ...h, k: h.k - lo })) }; w.grabs.forEach((g, i) => { if (g !== null && g >= lo && g < hi) c.pins.push([g - lo, w.seg[g].clone(), i]); }); this.corpses.push(c); return c; };
    if (cut) { const A = make(0, k, k - 1), B = make(k, N, 0); if (how !== 'rip') for (const [c, s] of [[A, 1], [B, -1]]) for (const p of c.prev) { p.x -= this.near(-0.03, 0.03) + 0.02 * s; p.y -= this.near(0.01, 0.07); p.z -= this.near(-0.03, 0.03); } } else make(0, N, Math.min(N - 1, k));
    this.emit('kill', { w, how, pay, pos: w.seg[k].clone(), cut, dir: w.dirRip });
  }
  /** Keep pinned pieces in the hands that hold them. */
  carry(hands) { for (const c of this.corpses) for (const p of c.pins) p[1].copy(hands[p[2]].pos); }

  // ---- aiming ----------------------------------------------------------------------
  wallAt(o, d, max) { let t = 0; for (let i = 0; i < 160 && t < max; i++) { const h = this.world.dist(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (h < 0.015) return t; t += Math.max(0.02, h * 0.9); } return max; }
  ray(o, d, max = 45, fat = 0.03) {
    let best = { t: this.wallAt(o, d, max), w: null };
    const test = (p, r) => { a.copy(p).sub(o); const t = a.dot(d); if (t < 0 || t > best.t + r) return -1; const m = a.lengthSq() - t * t; return m < r * r ? t - Math.sqrt(r * r - m) : -1; };
    for (const w of this.live) { if (w.state === 'under') continue; w.seg.forEach((s, k) => { const t = test(s, w.radii[k] * (w.boss ? 1.05 : 1.35) + fat); if (t >= 0 && t < best.t) best = { t, w, k }; }); for (const s of w.sacs) if (s.alive) { const t = test(s.pos, w.r * 0.4 + fat); if (t >= 0 && t < best.t + 0.15) best = { t, w, k: s.seg, sac: s }; } }
    best.pos = o.clone().addScaledVector(d, best.t); return best;
  }
  /** Everything within reach of a blade from p to q. */
  slice(p, q, r) { const out = [], ab = b.copy(q).sub(p), len2 = ab.lengthSq() || 1e-6; const hit = (s, rad) => { const t = Math.min(1, Math.max(0, a.copy(s).sub(p).dot(ab) / len2)); return a.copy(p).addScaledVector(ab, t).distanceTo(s) < rad + r; }; for (const w of this.live) { if (w.state === 'under') continue; const s = w.sacs.find((s) => s.alive && hit(s.pos, w.r * 0.4)); if (s) { out.push({ w, k: s.seg, sac: s, pos: s.pos.clone() }); continue; } const k = w.seg.findIndex((s, i) => hit(s, w.radii[i])); if (k >= 0) out.push({ w, k, pos: w.seg[k].clone() }); } return out; }
  blast(pos, radius, damage) { this.emit('explode', { pos, radius }); for (const w of [...this.live]) { if (w.state === 'under' && !w.boss) continue; let d = 1e9, k = 0; w.seg.forEach((s, i) => { const q = s.distanceTo(pos) - w.radii[i]; if (q < d) { d = q; k = i; } }); if (d < radius) { const f = 1 - 0.6 * Math.max(0, d) / radius; for (const s of w.sacs) if (s.alive && s.pos.distanceTo(pos) < radius) this.hurtSac(w, s, damage * 0.6); if (!w.dead) this.hurt(w, damage * f, w.seg[k].clone(), k, 'blast', a.copy(w.seg[k]).sub(pos).normalize().clone()); } } for (const c of this.corpses) c.seg.forEach((s, i) => { const q = s.distanceTo(pos); if (q < radius) c.prev[i].addScaledVector(a.copy(s).sub(pos).setY(Math.abs(s.y - pos.y) + 0.4).normalize(), -0.14 * (1 - q / radius)); }); }

  // ---- bosses ------------------------------------------------------------------------
  #boss(w, dt, P) {
    if (w.state !== 'under') w.aimed = false;
    const H = w.head, D = w.def, s = w.state, floor = (p) => heightAt(p.x, p.z), rage = w.hp < w.maxHp * 0.4 ? 1.3 : 1; let open = 0.35 + 0.15 * Math.sin(this.time * 3);
    const under = (p) => w.seg.forEach((q, i) => q.set(p.x, floor(p) - w.r * 1.5 - i * w.spacing, p.z));
    if (s === 'under') {
      if (!w.aimed) { w.aimed = true; const rise = w.leaps >= D.leaps; w.rising = rise; w.spot = rise ? this.#clearing(P, w.r) : this.#runway(w, P); under(w.spot); }
      if ((w.dust = (w.dust || 0) - dt) < 0) { w.dust = 0.08; const q = this.near(0, 6.28), k = w.r * 1.6 * this.rand(); this.emit('dirt', { pos: V(w.spot.x + Math.cos(q) * k, floor(w.spot), w.spot.z + Math.sin(q) * k), size: 0.5 + w.t * 0.4 }); if (this.rand() < 0.35) this.emit('rumble', { pos: w.spot, size: 2 }); }
      if (w.t > 1.7 / rage) { this.emit('dirt', { pos: w.spot, size: 4 }); this.emit('roar', { pos: w.spot, w }); if (w.rising) { w.leaps = 0; w.shots = 0; w.set('rise'); } else { w.leaps++; H.set(w.spot.x, floor(w.spot), w.spot.z); const T = 1.5; w.v.set((w.land.x - H.x) / T, G * 0.8 * T / 2 + (floor(w.land) - H.y) / T, (w.land.z - H.z) / T); w.spent = false; w.set('leap'); } }
    } else if (s === 'leap') {                          // arcs over, or through, the player
      open = 1; w.v.y -= G * 0.8 * dt; H.addScaledVector(w.v, dt);
      if (!w.spent && P.alive && w.seg.some((q, i) => i < 8 && q.distanceTo(P.head) < w.radii[i] + 0.3)) { w.spent = true; this.emit('bite', { w, damage: D.bite, pos: H, knock: w.v.clone().setY(3).clampLength(0, 7) }); }
      if (w.v.y < 0 && H.y < floor(H) - w.r && !w.dug) { w.dug = true; this.emit('dirt', { pos: V(H.x, floor(H), H.z), size: 4 }); this.emit('rumble', { pos: H, size: 3 }); }
      if (w.dug) { w.v.x *= 0.9; w.v.z *= 0.9; w.v.y = -7; }
      const tail = w.seg[w.seg.length - 1]; if (w.dug && tail.y < floor(tail) - w.r || w.t > 6) { w.dug = false; w.set('under'); }
    } else if (s === 'rise') {                          // towers over you: this is the time to hurt it
      const tall = Math.min(w.seg.length * w.spacing * 0.42, 5.2), k = Math.min(1, w.t / 1.1), down = w.t > 11 ? Math.min(1, (w.t - 11) / 1.2) : 0, face = a.set(P.head.x - w.spot.x, 0, P.head.z - w.spot.z).normalize().clone(), up = tall * k * (1 - down) - w.r * 2 * down;
      side.set(-face.z, 0, face.x); const lean = 1.5 + 0.6 * Math.sin(this.time * 1.1); want.copy(w.spot).addScaledVector(face, lean * k * (1 - down)).addScaledVector(side, Math.sin(this.time * 1.7) * 1.1 * k); want.y = floor(w.spot) + up * (0.86 + 0.1 * Math.sin(this.time * 2.1)); H.lerp(want, Math.min(1, dt * 5));
      // A bent neck between the hole and the head.
      const L = Math.max(0.3, up * 1.15), visible = Math.max(2, Math.min(w.seg.length - 1, Math.round(L / w.spacing))); for (let i = 1; i < w.seg.length; i++) { const q = i / visible; if (q <= 1) { b.copy(w.spot); b.y = floor(w.spot) + up * 1.12; w.seg[i].copy(H).multiplyScalar((1 - q) ** 2).addScaledVector(b, 2 * q * (1 - q)).addScaledVector(b.set(w.spot.x, floor(w.spot), w.spot.z), q * q); } else w.seg[i].set(w.spot.x, floor(w.spot) - (i - visible) * w.spacing, w.spot.z); }
      const beat = (w.t - 1.6) * rage, shot = Math.floor(beat / 1.5); if (beat > 0 && w.t < 10.5) { open = beat % 1.5 > 0.9 ? 1 : 0.55; if (shot > w.shots - 1) { w.shots = shot + 1; const birth = D.attack === 'birth' || D.attack === 'both' && shot % 2; if (birth && this.live.length < 8) { for (let q = 0; q < 2; q++) { const g = this.spawn('grub', this.spot({ ...P, head: w.spot }, w.r * 1.5, w.r * 3 + 1), { hp: 1.3, speed: 1.1 }); g.brood = true; } } else for (let q = 0; q < 3; q++) this.#spit(w, H, P, 1.4); } }
      if (w.t > 12.2) w.set('under');
    } else if (s === 'dying') {
      open = 1; const i = Math.floor(w.t / 0.13); if (w.bang !== i && i < w.seg.length) { w.bang = i; const k = w.seg.length - 1 - i; this.emit('gore', { pos: w.seg[k].clone(), size: w.r }); w.radii[k] *= 0.25; }
      H.y += Math.sin(w.t * 25) * 0.04; if (w.t > w.seg.length * 0.13 + 0.2) { this.#remove(w); this.emit('kill', { w, how: 'boss', pay: D.pay, pos: H.clone() }); for (const o of [...this.live]) if (o.brood) this.kill(o, 'blast'); return; }
    }
    w.reach = ease(w.reach, s === 'leap' ? 1.08 : 1, dt * 3); if (s === 'leap') this.#follow(w, false, dt);
    w.open += (open - w.open) * Math.min(1, dt * 7);
    for (const q of w.sacs) if (q.alive) {
      const p = w.seg[q.seg], t = a.copy(w.seg[q.seg - 1]).sub(w.seg[q.seg + 1]).normalize(); b.set(P.head.x - p.x, 0, P.head.z - p.z); b.addScaledVector(t, -b.dot(t)); if (b.lengthSq() < 1e-5) b.set(1, 0, 0); b.normalize().applyAxisAngle(t, q.ang); q.pos.copy(p).addScaledVector(b, w.radii[q.seg] * 0.95);
      if (q.hand !== undefined) { const pull = P.hands[q.hand].pos.distanceTo(q.from); if (pull > 0.28 / P.strength) this.hurtSac(w, q, 1e9, 'rip'); }
    }
  }
  #clear(x, z, r) { const y = heightAt(x, z); return Math.min(this.world.dist(x, y + 1.2, z), this.world.dist(x + r, y + 2.5, z), this.world.dist(x - r, y + 2.5, z), this.world.dist(x, y + 2.5, z + r), this.world.dist(x, y + 2.5, z - r)) - Math.max(0, Math.hypot(x, z) - 54); }
  #clearing(P, r) { let best = null, bs = -1e9; for (let i = 0; i < 20; i++) { const q = P.yaw + Math.PI + this.near(-1.2, 1.2), d = this.near(5.5, 8), x = P.head.x + Math.sin(q) * d, z = P.head.z + Math.cos(q) * d, s = this.#clear(x, z, r); if (s > bs) { bs = s; best = V(x, heightAt(x, z), z); } } return best; }
  #runway(w, P) { let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const q = this.near(0, 6.28), d = this.near(5, 7), dx = Math.sin(q), dz = Math.cos(q), A = V(P.head.x + dx * d, 0, P.head.z + dz * d), B = V(P.head.x - dx * d * 0.9, 0, P.head.z - dz * d * 0.9), s = this.#clear(A.x, A.z, w.r) + this.#clear(B.x, B.z, w.r); if (s > bs) { bs = s; A.y = heightAt(A.x, A.z); B.y = heightAt(B.x, B.z); best = [A, B]; } } w.land = best[1]; return best[0]; }
}

/** The rules of a night: health, phases, breaks, winning money and dying. */
export class Fight {
  constructor(swarm, emit = () => {}) { this.swarm = swarm; this.emit = emit; this.state = 'off'; this.hp = this.maxHp = 100; this.phase = 0; this.kills = 0; this.earned = 0; }
  begin(phase, maxHp) { this.swarm.clear(); this.hp = this.maxHp = maxHp; this.phase = phase - 1; this.kills = this.earned = this.rips = 0; this.hurtAt = 0; this.state = 'break'; this.timer = 8; this.t = 0; }
  toughen(maxHp) { if (maxHp > this.maxHp) { this.hp += maxHp - this.maxHp; this.maxHp = maxHp; } }
  skip() { if (this.state === 'break') this.timer = Math.min(this.timer, 0.01); }
  get left() { return (this.queue?.length || 0) + this.swarm.live.length; }
  hurt(damage) { if (this.state === 'dead' || this.state === 'off') return; this.hp -= damage; this.hurtAt = this.t; if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.emit('dead', {}); } }
  killed(k) { if (k.how !== 'lost') this.kills++; if (k.how === 'rip') this.rips++; this.earned += k.pay; }
  update(dt, player) {
    if (this.state === 'off' || this.state === 'dead') return; this.t += dt; const S = this.swarm;
    if (this.t - this.hurtAt > 6) this.hp = Math.min(this.maxHp, this.hp + dt * this.maxHp * (this.state === 'break' ? 0.08 : 0.02));
    if (this.state === 'break') { this.timer -= dt; if (this.timer <= 0) { this.plan = phasePlan(++this.phase); this.queue = [...this.plan.list]; this.next = 0.5; this.state = 'fight'; this.emit('phase', { n: this.phase, boss: this.plan.boss }); if (this.plan.boss) S.spawnBoss(this.plan.boss, S.spot(player, 7, 10, 0.6), this.plan); } return; }
    this.next -= dt; if (this.queue.length && this.next <= 0 && S.live.length < this.plan.atOnce) { this.next = this.plan.gap; S.spawn(this.queue.shift(), S.spot(player, 8, 14, this.phase < 3 ? 1.1 : 2.6), this.plan); }
    if (!this.queue.length && !S.live.length) { this.state = 'break'; this.timer = BREAK; this.emit('cleared', { n: this.phase, boss: !!this.plan.boss }); }
  }
}
