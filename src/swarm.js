// The worms: how they move, attack, get grabbed and come apart. No rendering here;
// everything that should be seen or heard goes out through emit(name, data).
// Playing together, one machine runs the worms for the whole lobby. On the others the swarm is a `puppet`: it shows
// what it is told, but whatever you grab, throw or rip is yours to move at once, and tell(name, data) passes it on.
import { Vector3 } from 'three';
import { heightAt, ground } from './terrain.js';
import { WORMS, MODES, phasePlan, BREAK, BOSS_EVERY } from './phases.js';
import { Nav } from './nav.js';
import { Crowd } from './crowd.js';

/** How deep a worm starts below the ground: far enough for the earth to swell before it breaks. */
export const DEEP = 0.42;
const UP = new Vector3(0, 1, 0), G = 9.8, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const a = V(), b = V(), c = V(), n = V(), want = V(), side = V(), g1 = V(), g2 = V(), g3 = V(), earth = V(), wood = V(), land = {};
const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), ease = (from, to, k) => from + (to - from) * Math.min(1, k), ramp = (lo, hi, x) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
// How an earthworm crawls. Each stretch of it in turn goes short and fat and grips, then long and thin and reaches
// forward, and that wave runs back along the body. SQUEEZE: how much shorter. GRIP: how still the gripping part stands.
// On top of that it swings from side to side: SWING is how far (radians), and one full S is BENDS of its length.
// These never leave the ground: they slither up to you, and only the front half lifts to bite. Only the winged kind flies.
const SQUEEZE = 0.34, GRIP = 0.6, SWING = 0.78, BENDS = 0.72, SLIDE = new Set(['emerge', 'chase', 'dive', 'charge', 'dig', 'fly', 'swoop']), NECK = new Set(['windup', 'rear', 'strike', 'recoil']), BITING = new Set(['windup', 'strike', 'swoop']), BELOW = new Set(['under', 'warn']), LOOSE = new Set(['thrown', 'limp', 'ice']), ALONE = [], TELL = 0.45;

class Worm {
  constructor(type, def, at, mult) {
    Object.assign(this, { type, def, r: def.r, spacing: def.r * (def.charges ? 1.25 : 1.9), maxHp: def.hp * mult.hp, speed: def.speed ? def.speed * mult.speed : 6, colour: def.colour, state: 'emerge', t: 0, cool: 1, open: 0.2, flash: 0, wob: Math.random() * 6.28, still: 0, burst: 6 + Math.random() * 3, phase: Math.random() * 6.28, reach: 1, wounds: [], young: def.r < 0.06, sway: Math.random() * 6.28, id: 0, prey: null, owner: null, loose: 0, soft: 0, perch: 0, best: 1e9, since: 0, turn: 0, climb: 0, wedge: 0, lapse: 0, rush: 1, pace: 0.4, nerve: 1, look: 0, left: null, direct: true, orbit: Math.random() * 6.28, spin: (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.6), stun: 0, ice: 0, slow: 0, tool: null, fling: null });
    this.hp = this.maxHp; this.v = V(); this.dir = V(0, 1, 0); this.grabs = [null, null]; this.sacs = [];
    this.seg = Array.from({ length: def.segs }, (_, i) => V(at.x, at.y - def.r - DEEP - i * this.spacing, at.z)); this.prev = this.seg.map((s) => s.clone()); this.off = this.seg.map(() => V()); this.perchN = V(0, 1, 0); this.way = V(); this.foot = V(); this.here = V();       // off: how far each part is lifted or shoved out of its track by the worms around it
    this.free = new Uint8Array(def.segs); this.door = null; this.wave = 6.28 * (def.segs > 11 ? 1.25 : 1) / def.segs;       // free: which parts have come up out of the ground. door: where a digger is going in
    this.len = this.seg.map(() => this.spacing); this.track = null; this.curl = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    this.radii = this.seg.map((_, i) => { const k = i / (def.segs - 1); return this.r * (0.9 + 0.2 * Math.sin(Math.min(1, k * 2.2) * Math.PI)) * (k > 0.6 ? 1 - ((k - 0.6) / 0.4) ** 1.6 * 0.72 : 1); });
  }
  get head() { return this.seg[0]; }
  set(state) { if (state === 'chase' && this.def.fly) state = 'fly'; this.state = state; this.t = 0; this.best = 1e9; this.since = 0; this.past = 0; }
  get held() { return this.grabs[0] !== null || this.grabs[1] !== null; }
}

/** The same flesh: pushed together it is fat, stretched it is thin; and where a hand squeezes there is a waist. */
export const fat = (spacing, gap) => Math.min(1.3, Math.max(0.72, Math.sqrt(spacing / Math.max(gap, spacing * 0.5)))), SQUEEZED = 0.86;
export class Swarm {
  constructor(world, trees, emit = () => {}, rand = Math.random) { this.world = world; this.trees = trees.map((t) => ({ x: t.segs[0].a.x, z: t.segs[0].a.z, r: t.segs[0].ra, top: t.top.y })); this.emit = emit; this.rand = rand; this.nav = new Nav(world); this.crowd = new Crowd(world); this.fangs = 4; this.slot = 0; this.by = null; this.puppet = false; this.tell = () => {}; this.nextId = 1; this.using = null; this.dt = 1 / 72; this.clear(); }        // using: the weapon this player is hurting them with right now
  clear() { this.live = []; this.corpses = []; this.globs = []; this.boss = null; this.gone = new Set(); this.lures = []; this.domes = []; }
  find(id) { return this.live.find((w) => w.id === id); }
  #number(w) { w.id = this.nextId; this.nextId = this.nextId % 65000 + 1; return w; }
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
  /** Open ground next to p, for the nth of a pack. */
  beside(p, r, n) { for (let i = 0; i < 6; i++) { const q = n * 2.4 + i, x = p.x + Math.sin(q) * r, z = p.z + Math.cos(q) * r, y = heightAt(x, z); if (this.world.dist(x, y + 0.45, z) > 0.35) return V(x, y, z); } return p.clone(); }
  spawn(type, at, mult = { hp: 1, speed: 1 }) { const w = this.#number(new Worm(type, WORMS[type], at, mult)); this.live.push(w); if (w.def.fly) { const y = heightAt(at.x, at.z) + this.near(3.5, 6); w.seg.forEach((q, i) => w.prev[i].copy(q.set(at.x, y + i * w.spacing * 0.7, at.z + i * w.spacing * 0.7))); this.world.pushOut(w.head, 0.3); w.set('fly'); w.cool = this.near(1, 2.5); this.emit('emerge', { pos: w.head, w }); return w; } if (w.def.burrow) w.set('under'); this.emit('dirt', { pos: at, size: 0.28 }); this.emit('emerge', { pos: at, w }); return w; }
  spawnBoss(def, at, mult) {
    const w = this.#number(new Worm('boss', def, at, mult)); w.boss = true; w.speed = 3.5; w.charges = 0; for (const s of w.seg) s.y -= 3;
    this.#lay(w);
    w.set('under'); w.spot = at.clone(); this.live.push(w); this.boss = w; this.emit('boss', { w }); return w;
  }

  #lay(w) { for (let i = 0; i < 6; i++) w.sacs.push({ seg: 2 + i * 2, ang: (i % 2 ? 1 : -1) * 0.9, hp: w.maxHp * 0.07, alive: true, pos: V() }); }
  /** A worm that lives on another machine. Its health runs from 1 down to 0. */
  mirror(id, type, def) { const w = new Worm(type, def, V(), { hp: 1 / def.hp, speed: 1 }); w.id = id; w.to = w.seg.map((s) => s.clone()); this.nextId = Math.max(this.nextId, id % 65000 + 1); if (type === 'boss') { w.boss = true; this.#lay(w); this.boss = w; } this.live.push(w); return w; }
  forget(w) { this.live = this.live.filter((o) => o !== w); if (this.boss === w) this.boss = null; }

  // ---- being alive ---------------------------------------------------------
  /** player: { head, vel, yaw, hands:[{pos, squeeze}], strength, alive }. others: the same for everyone else in the lobby, with remote: true */
  update(dt, player, others = ALONE) {
    this.time = (this.time || 0) + dt; this.dt = dt; this.me = player; this.players = others.length ? [player, ...others] : [player]; if (this.lures.length) this.lures = this.lures.filter((l) => (l.left -= dt) > 0); if (this.domes.length) this.domes = this.domes.filter((d) => (d.left -= dt) > 0);
    if (!this.puppet && this.live.length) { const who = this.players.filter((p) => p.alive || p === player); this.nav.update(this.lures.length ? [...who, ...this.lures] : who, this.lures.length ? 700 : 420); }
    for (const P of this.players) { P.crowd = 0; P.safe = this.domes.some((d) => d.p.distanceTo(P.head) < d.r + 0.15); for (const w of this.live) if (!w.def.fly && !w.boss && Math.abs(w.head.x - P.head.x) < 3 && Math.abs(w.head.z - P.head.z) < 3) P.crowd++; }
    for (const w of [...this.live]) {
      w.t += dt; w.cool -= dt; w.flash = Math.max(0, w.flash - dt * 6); if (w.held || w.owner !== null || this.puppet || w.state === 'thrown') { for (const q of w.off) q.set(0, 0, 0); if (w.raw) for (const q of w.raw) q.set(0, 0, 0); } else for (let i = 1; i < w.seg.length; i++) w.seg[i].sub(w.off[i]);
      if (w.owner !== null) { w.seg.forEach((q, i) => q.lerp(w.to[i], Math.min(1, dt * 16))); w.track = null; w.open += (0.9 - w.open) * Math.min(1, dt * 8); }      // in another player's hands: it goes where they pull it
      else if (this.puppet && !w.held && (w.loose = w.state === 'thrown' ? w.loose - dt : 0) <= 0) this.#mimic(w, dt, player);
      else { const P = this.#prey(w, dt); w.boss ? this.#boss(w, dt, P) : this.#step(w, dt, P); if (this.domes.length) this.#fence(w, dt); }
    }
    if (!this.puppet) this.crowd.settle(this.live, this.corpses, dt);
    for (const c of this.corpses) { c.t += dt; c.fight = c.burnt ? 0.9 * Math.exp(-c.t * 0.9) : c.vigour * Math.exp(-c.t * 0.42) * (0.35 + 0.65 * Math.max(0, Math.sin(c.t * 3.1 + c.wob)) ** 0.5); this.#chain(c, dt, c.pins, c.fight); if (!c.pins.length) this.#face(c, player, dt); }
    for (const w of this.live) if (!w.held && w.state !== 'ice') { this.#face(w, player, dt); if (!this.puppet && !w.boss) this.#calm(w, dt); } else w.drawn = null;
    for (const w of this.live) this.#solid(w);
    this.corpses = this.corpses.filter((c) => c.t < c.life); while (this.corpses.length > 24) this.corpses.shift();
    this.#globs(dt, player);
  }

  /** Who it is after: whoever is nearest, though it does not change its mind easily and a crowd puts it off. */
  #prey(w, dt) {
    if (this.lures.length && !w.boss) { let L = null, bd = 1e9; for (const l of this.lures) { const d = l.head.distanceTo(BELOW.has(w.state) && w.spot ? w.spot : w.head); if (d < l.reach && d < bd) { bd = d; L = l; } } if (L) return w.prey = L; } if (w.prey?.lure) w.prey = null;       // nothing smells better than bait
    const all = this.players; if (all.length === 1) return w.prey = all[0]; w.mind = (w.mind || 0) - dt; const now = all.includes(w.prey) ? w.prey : null;
    if (now?.alive && (w.mind > 0 || NECK.has(w.state) || w.state === 'charge' || w.state === 'rise')) return now; w.mind = this.near(1, 2);
    let best = now || all[0], bd = 1e9; for (const P of all) { const d = P.head.distanceTo(w.state === 'under' && w.spot ? w.spot : w.head) * (P === now ? 0.7 : 1) + this.live.reduce((n, o) => n + (o !== w && o.prey === P ? 1.3 : 0), 0) + (P.alive ? 0 : 1e4); if (d < bd) { bd = d; best = P; } } return w.prey = best;
  }
  /** Follows the machine that runs the worms. Each player's own machine decides whether that player was bitten, so what you see is what hits you. */
  #mimic(w, dt, me) {
    const soft = w.soft > 0 ? Math.min(1, dt * (4 + 14 * (1 - Math.min(1, w.soft * 2)))) : 1; w.soft -= dt; w.seg.forEach((q, i) => q.lerp(w.to[i], soft)); w.track = null; const H = w.head, near = (q) => this.#flesh(me, q.y, g1).distanceTo(q);
    if (w.state !== 'strike' && w.state !== 'charge' && w.state !== 'swoop') w.spent = false;
    else if (w.state === 'charge') this.#ram(w, me);
    if (!w.spent && me.alive && !me.safe && (w.state === 'strike' || w.state === 'swoop' && w.t > TELL) && w.prey === me && Math.min(near(H), me.head.distanceTo(H)) < 0.3 + w.r) { w.spent = true; this.emit('bite', { w, damage: w.def.bite, pos: H }); this.tell('bit', { w }); }
    if (!w.boss) return; if (w.state === 'dying') this.#burst(w); this.#sacs(w, w.prey || me);
  }

  /** Shoved from two sides at once, flesh still only moves so fast. */
  #calm(w, dt) { const Q = w.drawn ??= w.seg.map((s) => s.clone()), free = w.state !== 'chase' && !NECK.has(w.state) && (w.state !== 'thrown' || w.hurl); for (let i = 0; i < Q.length; i++) { const s = w.seg[i]; if (!free) { a.copy(s).sub(Q[i]); const l = a.length(), most = (i ? 8 : 9.4) * dt + Math.max(0, l - 0.2) * 0.2; if (l > most && l < 1) s.copy(Q[i]).addScaledVector(a, most / l); } Q[i].copy(s); } }
  /** You take up room too. Worms press against your chest and legs, but only the one biting gets near your face, and none swallows the camera. */
  #face(w, P, dt) {
    if (!w.boss && w.life === undefined && Math.abs(w.head.x - P.head.x) < 4 && Math.abs(w.head.z - P.head.z) < 4) {
      const bite = NECK.has(w.state) || w.state === 'swoop' || w.held, S = w.shove ??= w.seg.map(() => V()), k = Math.min(1, dt * 9);
      for (let i = 0; i < w.seg.length; i++) { const s = w.seg[i], up = s.y - P.head.y + 0.75, m = w.radii[i] + (up < 0 ? 0.2 : Math.min(0.62, 0.2 + up * 0.9)), x = s.x - P.head.x, z = s.z - P.head.z, d = Math.hypot(x, z); a.set(0, 0, 0); if (!bite && d < m && up > -0.6 && up < 1.5 && w.free[i]) a.set(x, 0, z).multiplyScalar((m - d) * 0.6 / Math.max(d, 1e-3)); s.add(S[i].lerp(a, k)); }     // eased, so running through them parts them instead of flicking them about
    }
    for (let i = 0; i < w.seg.length; i++) { const s = w.seg[i], m = w.radii[i] + 0.24; a.copy(s).sub(P.head); const d = a.length(); if (d < m) s.addScaledVector(d > 1e-3 ? a : a.set(0, -1, 0), (m - d) / Math.max(d, 1e-3)); }
  }

  // ---- knocked out, frozen, fenced off ---------------------------------------
  /** Lets go of whatever it was doing and becomes a loose thing, exactly as it lies there. */
  #drop(w, state) { w.seg.forEach((s, i) => { w.prev[i].copy(s); w.off[i].set(0, 0, 0); w.raw?.[i].set(0, 0, 0); }); w.track = null; w.v.set(0, 0, 0); w.hurl = 0; w.set(state); }
  /** Knocks a worm silly for so many seconds. v: how fast it goes flying, if it does. Bosses do not notice, brutes hardly. */
  daze(w, secs, v = null) {
    if (w.dead || w.boss || w.held || w.owner !== null || BELOW.has(w.state) || w.state === 'ice') return; const k = w.def.tough ? 0.35 : 1; if (w.state !== 'limp') { this.#drop(w, 'limp'); w.stun = 0; } w.stun = Math.max(w.stun, secs * k);
    if (v) { const l = v.length(), f = Math.min(l, 16) * k * this.dt / (l || 1); w.seg.forEach((s, i) => w.prev[i].copy(s).addScaledVector(v, -f * (0.8 + 0.4 * Math.sin(i * 1.7 + w.wob) ** 2))); w.hurl = l * k > 3.5 ? 1 : 0; w.thrower = this.by ?? this.slot; }
  }
  #limp(w, dt) {
    w.stun -= dt; w.reach = ease(w.reach, 1, dt * 6); w.open += (0.7 - w.open) * Math.min(1, dt * 6); const fast = a.copy(w.seg[0]).sub(w.prev[0]).length() / dt; this.#chain(w, dt, ALONE, w.stun < 0.3 ? 0.45 : 0.1 + 0.12 * Math.max(0, Math.sin(w.t * 11 + w.wob)));
    let hit = false; for (let i = 0; i < w.seg.length; i++) if (w.free[i] && this.world.dist(w.seg[i].x, w.seg[i].y, w.seg[i].z) < w.radii[i] * 0.85) { this.world.pushOut(w.seg[i], w.radii[i] * 0.9); hit = true; }
    if (hit && w.hurl && w.t > 0.05) { w.hurl = 0; if (fast > 3.5) { this.emit('thud', { pos: w.head }); const was = this.by; this.by = w.thrower === this.slot ? null : w.thrower; const died = this.hurt(w, fast * 2.4, w.head.clone(), 0, 'throw'); this.by = was; if (died) return; } }
    if (w.stun <= 0) this.#wake(w);
  }
  #wake(w) { w.stun = w.ice = 0; w.cool = this.near(0.5, 1.2); w.aim = w.grip = null; w.air = true; w.v.set(0, 0, 0); w.set('chase'); }
  /** Frozen stiff: it keeps the shape it had. In the air it drops like a stone, and a long drop breaks it. */
  #ice(w, dt) {
    w.ice -= dt; let gap = 9; for (let i = 0; i < w.seg.length; i++) { const s = w.seg[i]; gap = Math.min(gap, this.world.dist(s.x, s.y, s.z) - w.radii[i], s.y - heightAt(s.x, s.z) - w.radii[i]); }
    if (gap > 0.02) { w.v.y -= G * dt; const d = Math.max(w.v.y * dt, -Math.max(0.05, gap)); for (const s of w.seg) s.y += d; } else if (w.v.y < -4.5) { const was = this.by; this.by = w.thrower === this.slot ? null : w.thrower; this.kill(w, 'smash', w.seg.length >> 1); this.by = was; return; } else w.v.y = 0;
    w.prev.forEach((p, i) => p.copy(w.seg[i])); if (w.ice <= 0) { this.emit('thaw', { pos: w.head }); this.#wake(w); }
  }
  /** Freezes everything within reach. A boss only gets slower. */
  chill(pos, radius, secs) {
    for (const w of this.live) { if (BELOW.has(w.state) || w.dead) continue; let d = 1e9; w.seg.forEach((s, i) => { d = Math.min(d, s.distanceTo(pos) - w.radii[i]); }); if (d > radius) continue; if (w.boss) { w.slow = Math.max(w.slow, secs); continue; } if (w.held || w.owner !== null) continue; if (this.by === null) w.tool = 'frost'; (w.hitBy ??= new Set()).add(this.by ?? this.slot); if (w.state !== 'ice') this.#drop(w, 'ice'); w.thrower = this.by ?? this.slot; w.ice = Math.max(w.ice, secs * (w.def.tough ? 0.6 : 1) * (0.9 + 0.2 * this.rand())); }
  }
  /** Something that smells so good that every worm within reach forgets about you. */
  lure(pos, reach, secs) { const l = { lure: true, head: pos.clone().setY(pos.y + 0.32), vel: V(), yaw: 0, alive: false, hands: ALONE, reach, left: secs }; this.lures.push(l); return l; }
  /** A wall nothing that crawls or flies gets through. Whatever is inside when it goes up is thrown out. */
  dome(pos, r, secs) { const d = { p: pos.clone(), r, left: secs }; this.domes.push(d); if (!this.puppet) for (const w of [...this.live]) if (!w.boss && w.head.distanceTo(pos) < r + 0.3) this.daze(w, 0.5, a.copy(w.head).sub(pos).setY(0).normalize().multiplyScalar(5).setY(2.2).clone()); return d; }
  #fence(w, dt) {
    if (w.dead || w.held || BELOW.has(w.state) || w.state === 'ice') return; const H = w.head;
    for (const d of this.domes) {
      if (w.boss) { if (w.state !== 'charge' || !w.seg.some((s, i) => i < 6 && s.distanceTo(d.p) < d.r + w.radii[i])) continue; d.left = 0; w.spent = true; w.past ||= w.t; this.emit('crack', { pos: d.p, r: d.r }); continue; }       // one charge breaks it, but goes no further
      for (let i = 0; i < (w.state === 'limp' ? w.seg.length : 1); i++) { const s = w.seg[i], m = d.r + w.radii[i]; b.copy(s).sub(d.p); const l = b.length() || 1e-3; if (l >= m) continue; s.addScaledVector(b, Math.min(m - l, 7 * dt) / l); if (i) continue; if (w.v.dot(b) < 0) w.v.addScaledVector(b, -w.v.dot(b) / (l * l)); if ((d.hum = (d.hum || 0) - dt) < 0) { d.hum = 0.14; this.emit('press', { pos: H, at: d.p }); } }
    }
  }

  #step(w, dt, P) {
    const H = w.head, s = w.state; let open = 0.15 + 0.1 * Math.sin(this.time * 5 + w.wob);
    if (!Number.isFinite(H.x + H.y + H.z) || H.y < -60) { this.kill(w, 'lost'); return; }
    if (w.held) { this.#held(w, dt, this.me); w.open += (0.9 - w.open) * dt * 8; return; } if (s === 'limp') { this.#limp(w, dt); return; } if (s === 'ice') { this.#ice(w, dt); return; }
    if (s === 'fly' || s === 'swoop') { this.#fly(w, dt, P); w.reach = ease(w.reach, 1, dt * 4); w.open += ((s === 'swoop' ? 1 : 0.3) - w.open) * Math.min(1, dt * 10); this.#slide(w, dt); return; }
    if (s === 'emerge') this.#rise(w, dt, P);
    else if (s === 'chase') {
      this.#crawl(w, dt, P); const d = H.distanceTo(P.head);
      let stop = false; if (w.cool < 0 && !w.air && (d > 3 || this.#mayBite(w, P))) { const base = Math.round(w.seg.length * 0.52), B = w.seg[base]; if (w.free[base] && this.world.dist(B.x, B.y, B.z) < w.r * 1.8) {      // its back half must be out of the ground and have a grip before the front can lift
        const spit = w.def.spit && d < w.def.spit && d > 2.2 && this.#sees(H, P.head); stop = spit || P.alive && this.#flesh(P, B.y + base * w.spacing * 0.5, g1).distanceTo(B) < (base * w.spacing * 1.22 + w.r + 0.2) * w.nerve;
        if (stop && w.pace < 0.2) { this.#plant(w, base); w.set(spit ? 'rear' : 'windup'); if (!spit) this.emit('screech', { pos: H, w }); }
      } }
      w.pace = stop ? Math.max(0.1, w.pace - dt * 9) : Math.min(1, w.pace + dt * 4);       // it comes to rest before it lifts its front, and gathers speed again afterwards
      if (w.state === 'chase' && w.def.burrow && w.t > w.burst && w.air !== true && d > 2.5 && H.y - heightAt(H.x, H.z) < w.r * 1.7 && this.world.solid(H.x, H.y, H.z) > 0.4) { w.set('dive'); w.door = null; this.emit('dirt', { pos: H, size: 0.6 }); }
      // Never idle, and never through the ground: wedged, or no nearer although you stand still, it backs off to one side and tries another way round. Up a tree it lets go first.
      const left = w.left ?? d, ran = (w.mark ??= P.head.clone()).distanceTo(P.head); if (left < w.best - 0.4 + ran || w.waits || w.turn > 0) { w.best = left; w.since = 0; w.mark.copy(P.head); } else w.since += dt; w.turn -= dt; w.still = w.last && w.last.distanceTo(H) < 0.35 * dt ? w.still + dt : Math.max(0, w.still - dt); (w.last ??= V()).copy(H);
      if ((w.lap = (w.lap || 0) + dt) > 2) { w.lap = 0; w.round = !w.waits && d > 1.5 && w.t > 2 && w.was?.distanceTo(H) < 0.7 ? 1 : 0; (w.was ??= V()).copy(H); }       // going round in circles
      if (w.state === 'chase' && (w.still > 1.5 || w.since > 4 && d > 2.8 || w.round > 0)) { w.still = w.since = w.round = w.lap = 0; if (H.y - heightAt(H.x, H.z) < 0.5) { this.#aside(w, P); return; } if (w.perch > 0) return; this.world.normal(H, n); w.v.copy(n).multiplyScalar(1.4); w.hurl = 0; w.set('thrown'); return; }
      if (w.state === 'chase' && left > 15 && w.t > 1.5 && this.#unseen(H)) { const p = this.spot(P, 8, 13, 1.3); this.#place(w, p, p.y - w.r - DEEP); w.set('emerge'); this.emit('dirt', { pos: p, size: 0.28 }); this.emit('emerge', { pos: p, w }); return; }       // you ran away from it: like a new one, it comes up somewhere ahead of you
    } else if (s === 'windup' || s === 'rear') {          // the tell: the back half grips, the front lifts, feels for you and pulls back
      open = 1; w.reach = ease(w.reach, 0.8, dt * 6); const B = w.seg[w.base], L = w.base * w.spacing, spit = s === 'rear'; this.#flesh(P, B.y + L * 0.5, g1); a.copy(g1).sub(B); a.addScaledVector(w.up, -a.dot(w.up)).normalize(); side.crossVectors(w.up, a);
      want.copy(B).addScaledVector(a, L * ((spit ? 0.4 : 0.5) + 0.42 * Math.max(0, 1 - w.t * 2.6))).addScaledVector(side, L * 0.1 * Math.sin(w.t * 7 + w.wob)).addScaledVector(w.up, Math.min(L * (spit ? 0.58 : 0.44), Math.max(L * 0.2, a.copy(g1).sub(B).dot(w.up) + 0.2)) * Math.min(1, w.t * 3) + w.r); this.#neck(w, want, g1, dt, 0.8 + L);
      if (!spit && w.t > 0.7) { (w.goal ??= V()).copy(g1).addScaledVector(P.vel, 0.12); w.set('strike'); }
      if (spit && w.t > 0.9) { this.#spit(w, H, P); w.cool = this.near(2, 3.4); w.set('recoil'); }
    } else if (s === 'strike') {                          // the front stretches out long and thin to bite; the back half never leaves the ground
      open = 1; w.reach = ease(w.reach, 1.25, dt * 9); const B = w.seg[w.base], L = w.base * w.spacing; w.goal.lerp(this.#flesh(P, B.y + L * 0.5, g1), Math.min(1, dt * 2.5)); this.#neck(w, w.goal, w.goal, dt, 1.8 + L);
      const bit = P.remote ? w.bit : P.alive && !P.safe && Math.min(this.#flesh(P, H.y, g1).distanceTo(H), P.head.distanceTo(H)) < 0.3 + w.r; if (bit && !P.remote) this.emit('bite', { w, damage: w.def.bite, pos: H });
      if (bit || w.t > 0.8) { w.nerve = bit || P.vel.lengthSq() > 0.4 ? 1 : Math.max(0.4, w.nerve - 0.2); w.cool = bit ? this.near(1, 2) : this.near(0.3, 0.9); a.set(B.x - P.head.x, 0, B.z - P.head.z).normalize(); w.lay.multiplyScalar(0.5).addScaledVector(a, 0.5).add(b.set(-a.z, 0, a.x).multiplyScalar(b.dot(w.lay) < 0 ? -0.9 : 0.9)); w.lay.addScaledVector(w.up, -w.lay.dot(w.up)).normalize(); w.bit = false; w.set('recoil'); }     // turns aside, away from you
    } else if (s === 'recoil') {                          // one bite, then it lets go and lies down again. Nothing ever hangs on to you
      w.reach = ease(w.reach, 0.92, dt * 6); const B = w.seg[w.base], L = w.base * w.spacing; want.copy(B).addScaledVector(w.lay, L * 0.8).addScaledVector(w.up, w.r * 0.3); g1.copy(want).addScaledVector(w.lay, 1); this.#neck(w, want, g1, dt, 1.2 + L); if (w.t > 0.55) { w.aim = w.grip = null; w.air = true; w.set('chase'); }
    } else if (s === 'thrown') {                          // it only ever flies when you throw it
      open = 0.3; w.reach = ease(w.reach, 1, dt * 12); w.v.y -= G * dt; H.addScaledVector(w.v, dt);
      const hit = this.world.dist(H.x, H.y, H.z) < w.r;
      if (hit) { const speed = w.v.length(); this.world.pushOut(H, w.r); if (w.hurl && speed > 3) { const by = w.hurl; w.hurl = 0; this.emit('thud', { pos: H }); this.by = w.thrower ?? null; const died = this.hurt(w, speed * 3.5 * by, H, 0, 'throw'); this.by = null; if (died) return; } }
      if (hit && w.t > 0.12 || w.t > 1.6) { w.hurl = 0; w.cool = this.near(0.9, 1.9); w.aim = w.grip = null; w.air = true; w.set('chase'); }
    } else if (s === 'dive') {                            // nose down and pull the rest in after it
      w.dir.lerp(a.set(0, -1, 0), Math.min(1, dt * 9)).normalize(); H.addScaledVector(w.dir, 2.7 * dt); w.phase += dt * 14; if (w.seg.every((q) => q.y < heightAt(q.x, q.z) - w.r * 0.4) || w.t > 4) w.set('under'); }
    else if (s === 'under') {                              // on its way to you just below the ground, heaving up the earth. It goes round trees and rocks, and comes out only where there is room
      a.set(P.head.x - H.x, 0, P.head.z - H.z); const d = a.length(), room = this.#room(H.x, H.z, b), near = d < 2 || w.t > 9; a.normalize(); if (room < 0.6) a.addScaledVector(b, (0.6 - room) * 5).normalize(); if (d > 1.7 || room < 0.45) H.addScaledVector(a, w.speed * dt); H.y = heightAt(H.x, H.z) - w.r * 3;
      if ((w.dust = (w.dust || 0) - dt) < 0) { w.dust = 0.11; this.emit('trail', { pos: V(H.x, heightAt(H.x, H.z), H.z) }); }
      if (near && (room > 0.45 || w.t > 14)) { w.set('warn'); this.emit('rumble', { pos: V(H.x, heightAt(H.x, H.z), H.z), size: 1 }); }
    } else if (s === 'warn') { if ((w.dust -= dt) < 0) { w.dust = 0.1; this.emit('dirt', { pos: V(H.x, heightAt(H.x, H.z), H.z), size: 0.25 }); } if (w.t > 0.9) { w.cool = 0.4; w.burst = 7 + this.rand() * 4; w.set('emerge'); } }     // then it crawls out beside you
    w.open += (open - w.open) * Math.min(1, dt * 12); if (s === 'chase') w.reach = ease(w.reach, 1, dt * 4);
    if (s !== 'chase') w.off[0].multiplyScalar(Math.max(0, 1 - dt * 12)); if (SLIDE.has(w.state)) this.#slide(w, dt); else if (!NECK.has(s) && !NECK.has(w.state)) { w.track = null; this.#follow(w, w.state !== 'under' && w.state !== 'warn', dt); }
  }

  /** Puts it somewhere else, whole, hanging straight down below ground. */
  #place(w, p, top) { w.seg.forEach((q, i) => w.prev[i].copy(q.set(p.x, top - i * w.spacing, p.z))); w.track = w.door = null; w.free.fill(0); }
  /** Too far off, or far enough behind everybody's back, for anyone to see what happens there. */
  #unseen(p) { return this.players.every((q) => { const x = p.x - q.head.x, z = p.z - q.head.z, d = Math.hypot(x, z); return d > 34 || d > 14 && Math.sin(q.yaw) * x + Math.cos(q.yaw) * z > d * 0.3; }); }
  /** How far the nearest trunk, log or rock is from a place on the ground, up to 0.6 m. out: the way away from it. */
  #room(x, z, out) { const d = this.world.solid(x, out.y = heightAt(x, z) + 0.3, z); if (d < 0.6) { out.x = x; out.z = z; this.world.away(out, out).setY(0); if (out.lengthSq() < 1e-6) out.x = 1; out.normalize(); } return d; }
  /** Stuck: picks open ground a few steps to one side, to come at you from there. */
  #aside(w, P) { const H = w.head, at = Math.atan2(P.head.x - H.x, P.head.z - H.z), s = this.rand() < 0.5 ? -1 : 1; for (let i = 0; i < 12; i++) { const q = at + (i % 2 ? -s : s) * (0.7 + i * 0.19), l = this.near(1.2, 2.6), x = H.x + Math.sin(q) * l, z = H.z + Math.cos(q) * l; b.set(x, heightAt(x, z) + 0.3, z); if (Math.hypot(x, z) < 58 && this.#open(H, b)) { (w.aside ??= V()).copy(b); w.turn = l / w.speed + 0.3; return; } } }
  /** The ground is solid. What has come up out of it stays on top of it, however it is shoved or squeezed, and only goes back in where a digger's own head went in. */
  #solid(w) {
    const U = w.free, s = w.state, dig = s === 'dive' || s === 'dig', deep = BELOW.has(s) || s === 'rise'; if (deep || s === 'emerge' && w.saw !== s) U.fill(0); w.saw = s; if (deep) return; if (!dig) w.door = null; const loose = w.boss || w.held || w.owner !== null || LOOSE.has(s);
    for (let i = 0; i < U.length; i++) {
      const p = w.seg[i]; ground(p.x, p.z, land); const up = (p.y - land.h) * land.ny - w.radii[i] * 0.7; if (up >= 0) { U[i] = 1; continue; } if (!U[i]) continue;
      if (dig) { if (!i) w.door ??= V(p.x, land.h, p.z); if (w.door && flat(p, w.door) < w.r * 2.5) { U[i] = 0; continue; } } p.y -= up / land.ny; if (i && !loose) w.off[i].y -= up / land.ny; if (i && this.world.solid(p.x, p.y, p.z) < w.radii[i] * 0.5) this.world.pushOut(p, w.radii[i] * 0.7);
    }
  }
  /** Only so many have their teeth in you at once. The rest swarm round and over each other until there is room. */
  #mayBite(w, P) { let n = 0; for (const o of this.live) if (o !== w && o.prey === P && BITING.has(o.state)) n++; if (n < this.fangs) return true; w.cool = this.near(0.15, 0.4); return false; }
  /** Out of its hole: straight up, then over in one smooth arch towards you and down on to the ground, with the rest of it following through the same arch. */
  #rise(w, dt, P) {
    const H = w.head, up = H.y - heightAt(H.x, H.z), go = up < 0 ? 1.15 : 1.35; w.phase += dt * 9; w.move = go * dt; if (up < 0) { w.dir.set(0, 1, 0); H.y += w.move; return; }
    want.set(P.head.x - H.x, 0, P.head.z - H.z); if (this.#room(H.x, H.z, b) < 0.3) want.normalize().add(b); if (want.lengthSq() < 1e-6) want.x = 1; want.normalize(); want.y = Math.max(-1.1, Math.min(0.4, (w.r * 0.95 - up) / (w.r * 1.5))); this.#veer(w.dir, want.normalize(), w.move / (w.r * 1.9)); H.addScaledVector(w.dir, w.move); this.world.pushOut(H, w.r * 0.85);
    if (up < w.r * 1.2 && Math.abs(w.dir.y) < 0.35 || w.t > 3) { w.set('chase'); w.aim = null; }
  }
  /** Nothing in between, on ground flat enough to go straight at it. */
  #open(H, p) { const dx = p.x - H.x, dz = p.z - H.z, d = Math.hypot(dx, dz), y = heightAt(p.x, p.z); if (d > 12 || p.y - y > 1.9 || H.y - heightAt(H.x, H.z) > 0.6) return false; for (let t = 0.4; t < d; t += 0.45) { const x = H.x + dx * t / d, z = H.z + dz * t / d; if (this.world.dist(x, heightAt(x, z) + 0.34, z) < 0.2) return false; } return true; }
  #crawl(w, dt, P) {
    const H = w.head, W = this.world, d0 = W.dist(H.x, H.y, H.z), held = d0 < w.r + 0.28, stuck = held || w.perch > 0; w.perch -= dt; w.air = !stuck; w.grip = null;
    if (!stuck) { w.v.y -= G * dt; w.v.x *= 0.98; w.v.z *= 0.98; H.addScaledVector(w.v, dt); if (W.dist(H.x, H.y, H.z) < w.r) { W.pushOut(H, w.r); w.v.set(0, 0, 0); } return; }
    // Going round and round without getting nearer: the way on is over a gap. It stretches across, like a worm between two stones.
    if (w.since > 1.2 && !w.direct && !(w.gap > -2.5)) w.gap = 0.75 / w.speed + 0.15; if (w.gap > -2.5) w.gap -= dt;
    if (w.gap > 0) { a.copy(w.way).sub(H); const l = a.length(); if (l > 0.15 && a.y < 0.75 * l) { w.v.set(0, 0, 0); w.dir.lerp(a.divideScalar(l), Math.min(1, dt * 12)).normalize(); w.move = w.speed * 0.9 * dt; H.addScaledVector(w.dir, w.move); w.phase += dt * 9; w.air = false; if (W.dist(H.x, H.y, H.z) < w.r * 0.95) W.pushOut(H, w.r * 0.95); (w.aim ??= V()).copy(w.dir); return; } w.gap = 0; }
    w.v.set(0, 0, 0); if (held) W.normal(H, n); else n.copy(w.perchN); const target = c.copy(P.head); target.y -= 0.3; const away = flat(H, P.head), high = P.head.y - H.y;
    if ((w.look -= dt) < 0) { w.look = this.near(0.1, 0.18); w.left = this.nav.way(P, H, w.way, w.foot); w.direct = w.left === null || away < 1.1 && Math.abs(high) < 1.4 || this.#open(H, P.head); }
    if (!w.direct) target.copy(w.way); if (w.turn > 0) { target.copy(w.aside); if (flat(H, target) < 0.3) w.turn = 0; }
    // Between bites it slithers round you, close by, until it is ready to try again.
    const room = 0.8 + w.r * 3.5 + Math.min(1.5, (P.crowd || 0) * 0.04); w.waits = w.cool > 0 && away < room && Math.abs(high) < 1.6; if (w.waits) { a.set(H.x - P.head.x, 0, H.z - P.head.z); if (a.lengthSq() < 1e-4) a.set(Math.sin(w.wob), 0, Math.cos(w.wob)); a.normalize(); const round = w.wob > 3.14 ? 1 : -1; target.copy(H).addScaledVector(a, (room - away) * 2.5).add(b.set(-a.z * round, 0, a.x * round)); }
    want.copy(target).sub(H);
    if (!w.direct && n.y > 0.5 && want.y > 0.7 && Math.hypot(want.x, want.z) < 1.1) { want.y = 0; b.copy(H).addScaledVector(UP, 0.75); if (W.dist(b.x, b.y, b.z) < 0.57) { W.normal(b, a); a.y = 0; if (a.lengthSq() > 0.1) want.copy(a).multiplyScalar(-1); } else want.copy(w.foot).sub(H).setY(0); }      // the way is up: make for the foot of the trunk, not for the ground below a branch
    // Under the curve of a log the gap gets lower and lower. It does not squeeze itself in there: it goes up and over.
    ground(H.x, H.z, land); const low = H.y - land.h, near = W.solid(H.x, H.y, H.z); let corner = false; w.wedge -= dt; if ((w.lapse += dt) > 0.4) { if (!w.waits && near < w.r * 1.5 && w.pace > 0.8 && w.t > 0.6 && w.here.distanceTo(H) < 0.1) w.wedge = 0.7; w.lapse = 0; w.here.copy(H); }       // wedged between two roots: up and out over them
    if (near < w.r * 1.5 && (low < w.r * (w.climb > 0 ? 4 : 1.7) || w.wedge > 0)) { W.away(H, wood); if (w.wedge > 0 || wood.y < -0.1 && (w.climb > 0 || w.dir.dot(wood) < -0.3)) { w.climb = 0.15; n.copy(wood); want.multiplyScalar(0.3 / (want.length() || 1)).add(UP); } else corner = low < w.r * 1.3; } w.climb -= dt;
    // In the corner where wood meets the ground the way on is along the foot of it, not down into the corner. earth: the way up out of the ground.
    if (corner) earth.set(-land.sx, 1, -land.sz).multiplyScalar(land.ny); const out = (v) => { if (corner) for (const q of [earth, wood, earth]) v.addScaledVector(q, -Math.min(0, v.dot(q))); return v; };
    const l0 = want.length(); if (out(want.addScaledVector(n, -want.dot(n))).length() < l0 * 0.12) { out(want.copy(w.dir).addScaledVector(n, -w.dir.dot(n))); if (corner && want.lengthSq() < 0.02) want.crossVectors(UP, wood); }      // straight through the wood: keep going the way it was, never on the spot
    want.normalize(); for (const o of this.live) if (o !== w && !o.boss) { const q = H.distanceTo(o.head), m = (w.r + o.r) * 2; if (q < m && q > 1e-4) want.addScaledVector(b.copy(H).sub(o.head), (m - q) / q / m * 0.7); }
    // Where it is going, and round that the swing that draws an S along the ground.
    (w.aim ??= want.clone()).lerp(want.normalize(), Math.min(1, dt * 6)); out(w.aim.addScaledVector(n, -w.aim.dot(n))).normalize(); const far = w.left ?? away; w.rush = ease(w.rush, Math.max(1, Math.min(4.6 / (w.speed * 1.14), 1 + 0.6 * ramp(5, 9, far) + 0.8 * ramp(9, 20, far))), dt * 3); const go = w.speed * 1.14 * w.rush * w.pace, grip = GRIP / w.rush, move = go * (1 - grip * Math.cos(w.phase)) * dt; w.phase += Math.min(19, go * grip * w.wave / (SQUEEZE * w.spacing)) * dt; w.move = move;
    const bends = 1 / (w.seg.length * w.spacing * BENDS), calm = Math.min(1, 2.4 / (go * bends)); w.sway += move * 6.283 * bends * calm; const swing = (away > 1.6 ? n.y > 0.6 ? SWING : SWING * 0.5 : SWING * 0.65) * (0.4 + 0.6 * calm) * Math.sin(w.sway);       // in a hurry it lies in wider, flatter bends, instead of wriggling so fast that it flickers
    side.crossVectors(n, w.aim); want.copy(w.aim).multiplyScalar(Math.cos(swing)).addScaledVector(side, Math.sin(swing)); out(want).normalize();
    this.#veer(w.dir, want, Math.min(dt * 13, move / (w.r * 1.1) + dt * 1.5)); H.addScaledVector(w.dir, move);       // comes round in a curve, never on the spot
    const d = W.dist(H.x, H.y, H.z), sink = w.perch > 0.14 ? 0.2 : w.perch > 0 ? 1.2 : 2.6; if (d < 0.55) { W.normal(H, n); H.addScaledVector(n, Math.max(w.r * 0.95 - d, -sink * dt)); if (d < w.r * 1.5) w.grip = n; else if (w.perch <= 0) w.air = true; if (W.dist(H.x, H.y, H.z) < w.r * 0.8) W.pushOut(H, w.r * 0.85); } else H.y -= sink * dt;   // lowers itself, never drops
    // How far its head is held up off the ground by the bodies it is crossing. The rest of it follows over the same hump.
    if (w.perch > 0) { const e = d < 0.55 ? d - w.r * 0.95 : H.y - heightAt(H.x, H.z) - w.r * 0.95; w.off[0].copy(d < 0.55 ? n : UP).multiplyScalar(Math.max(0, e)); } else w.off[0].multiplyScalar(Math.max(0, 1 - dt * 12));
  }
  /** Turns dir towards `to` by at most this much: no neck snaps round in an instant. */
  #veer(dir, to, most) { const q = Math.acos(Math.max(-1, Math.min(1, dir.dot(to)))); if (q <= most) { dir.copy(to); return; } side.copy(to).addScaledVector(dir, -dir.dot(to)); if (side.lengthSq() < 1e-6) side.set(dir.z, 0, -dir.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); dir.multiplyScalar(Math.cos(most)).addScaledVector(side.normalize(), Math.sin(most)).normalize(); }
  /** On the wing: round and round you, closer and closer, then a warning hover and a dive. It bites as it passes and climbs away again. */
  #fly(w, dt, P) {
    const H = w.head, T = this.time, far = H.distanceTo(P.head); let speed = w.speed, turn = 2.8;
    if (w.state === 'fly') {
      w.orbit += dt * w.spin; const R = 2.5 + 1.2 * Math.sin(T * 0.37 + w.wob); want.set(P.head.x + Math.sin(w.orbit) * R, P.head.y + 0.9 + 0.75 * Math.sin(T * 0.9 + w.wob * 2), P.head.z + Math.cos(w.orbit) * R); want.y = Math.max(want.y, heightAt(H.x, H.z) + 0.9); if (far > 9) speed *= 1.7;
      if (w.cool < 0 && far < 7 && P.alive && this.#mayBite(w, P)) { if (this.#sees(H, P.head)) { w.set('swoop'); w.bit = false; this.emit('screech', { pos: H, w }); } else w.cool = 0.3; }
    } else {
      this.#flesh(P, H.y, g1).addScaledVector(P.vel, 0.12);
      if (w.t < TELL) { want.copy(H).addScaledVector(UP, 0.6).addScaledVector(a.copy(H).sub(P.head).setY(0).normalize(), 0.4); speed *= 0.35; turn = 6; }
      else if (!w.past) { want.copy(g1); speed *= 1.75; turn = 5; const near = Math.min(g1.distanceTo(H), P.head.distanceTo(H)), hit = P.remote ? w.bit : P.alive && !P.safe && near < 0.28 + w.r; if (hit && !P.remote) this.emit('bite', { w, damage: w.def.bite, pos: H }); if (hit || w.t > 3 || near < 1 && a.copy(g1).sub(H).dot(w.v) < 0) { w.past = w.t; w.bit = false; } }
      else { want.copy(H).addScaledVector(w.dir, 2).addScaledVector(UP, 1.6); speed *= 1.3; if (w.t - w.past > 0.7) { w.cool = this.near(1.2, 2.6); w.orbit = Math.atan2(H.x - P.head.x, H.z - P.head.z); w.set('fly'); } }
    }
    a.copy(want).sub(H); const l = a.length() || 1; a.multiplyScalar(speed * Math.min(1, 0.45 + l * 0.5) / l); side.crossVectors(UP, a).normalize(); if (w.state === 'fly') a.addScaledVector(side, Math.sin(T * 5.1 + w.wob) * 0.9).addScaledVector(UP, Math.sin(T * 6.7 + w.wob * 3) * 0.6);
    w.v.lerp(a, Math.min(1, dt * turn)); b.copy(H).addScaledVector(w.v, 0.28); const d = this.world.dist(b.x, b.y, b.z); if (d < 0.5) { this.world.normal(b, n); w.v.addScaledVector(n, (0.5 - d) * dt * 60); }       // round the trees, not through them
    H.addScaledVector(w.v, dt); if (this.world.dist(H.x, H.y, H.z) < w.r + 0.06) this.world.pushOut(H, w.r + 0.08); w.dir.copy(w.v).normalize(); w.phase += dt * 6; w.move = w.v.length() * dt; w.grip = null; w.off[0].set(0, 0, 0);
  }
  /** Crawling: the body slides along the very track its head made, in waves of squeezing up and reaching out. */
  #slide(w, dt) {
    const S = w.seg, H = S[0], N = S.length, step = w.spacing * 0.45, tight = w.def.fly ? 0.05 : SQUEEZE; let T = w.track;
    if (!T) {       // the way it lies now, as one smooth curve; it sets off where its nose points
      if (w.state === 'chase') w.dir.copy(H).sub(S[1]).normalize();
      T = w.track = []; const put = (p, i) => T.push({ p, n: V(), v: 0, d: 9, loose: p.y > heightAt(p.x, p.z) + w.radii[i] * 1.15 }); put(H.clone(), 0);
      for (let i = 1; i < N; i++) { const A = S[i - 1], B = S[i], X = S[i - 2] || A, Y = S[i + 1] || B; w.len[i] = 0; for (const u of [1 / 3, 2 / 3, 1]) { const p = V().copy(A).multiplyScalar(2 * u ** 3 - 3 * u * u + 1).addScaledVector(B, 3 * u * u - 2 * u ** 3).addScaledVector(a.copy(B).sub(X), (u ** 3 - 2 * u * u + u) / 2).addScaledVector(a.copy(Y).sub(A), (u ** 3 - u * u) / 2); w.len[i] += p.distanceTo(T[T.length - 1].p); put(p, i); } }
    }
    const lay = (q) => { q.p.copy(H).sub(w.off[0]); if (w.grip && (w.state === 'chase' || w.state === 'charge')) q.n.copy(w.grip); else q.n.set(0, 0, 0); q.v = 0; q.d = 9; q.loose = w.state === 'chase' && w.air; };
    lay(T[0]); if (T.length < 2 || T[0].p.distanceTo(T[1].p) > step) {
      const q = T.spare?.pop() || { p: V(), n: V() }; lay(q); T.unshift(q);
      if (!w.def.fly) for (let k = 1, i = 1, way = 0, at = w.len[1]; k < 5 && k < T.length - 1; k++) {       // a body cannot follow a sharp corner: it rounds it off
        const A = T[k - 1].p, p = T[k].p, C = T[k + 1].p, la = p.distanceTo(A), lc = p.distanceTo(C); a.copy(p).sub(A); b.copy(C).sub(p); if (!la || a.dot(b) > 0.92 * la * lc) { way += la; continue; }
        p.addScaledVector(b.sub(a), 0.25); if (p.y > heightAt(p.x, p.z) && this.world.dist(p.x, p.y, p.z) < w.r * 0.9) this.world.pushOut(p, w.r * 0.93);
        const now = p.distanceTo(A), less = la + lc - now - p.distanceTo(C); way += now; while (i < N - 1 && at < way) at += w.len[++i]; w.len[i] = Math.max(w.spacing * 0.35, w.len[i] - less);       // that way is shorter; whatever lies behind the corner stays where it is all the same
      }
    }
    for (let k = 1; k < T.length; k++) { const q = T[k]; if (!q.loose) continue; q.v += G * dt; q.p.y -= Math.min(q.v * dt, 0.1, 0.2 * dt + Math.max(0, (q.d ?? 9) - w.r * 0.9) * Math.min(1, dt * 14)); const d = q.d = this.world.dist(q.p.x, q.p.y, q.p.z); if (d < w.r) { this.world.normal(q.p, q.n); q.p.addScaledVector(q.n, w.r * 0.95 - d); q.loose = false; } }   // track laid in mid air drops to whatever is below
    let k = 0, t = 0, span = T[0].p.distanceTo(T[1].p);
    for (let i = 1; i < N; i++) {
      const squeeze = 1 - tight * Math.cos(w.phase - w.wave * (i - 0.5)); w.len[i] = ease(w.len[i], w.spacing * w.reach * squeeze, dt * Math.min(14, 2.5 + w.t * 12)); let go = w.len[i];
      while (go > span - t && k < T.length - 2) { go -= span - t; t = 0; k++; span = T[k].p.distanceTo(T[k + 1].p); }
      t += go; const A = T[k], B = T[k + 1], u = span > 1e-6 ? t / span : 0, m = Math.min(1, u); S[i].copy(A.p).lerp(B.p, Math.min(u, 6));   // past the end of the track it carries straight on
      const fat = w.radii[i] * Math.min(1.2, Math.sqrt(w.spacing / w.len[i])), drop = w.r * 0.95 - fat * 0.92; S[i].addScaledVector(a.copy(A.n).lerp(B.n, m), -drop);
    }
    const most = (w.boss ? 7 : w.def.fly ? 13 : Math.max(2.4, w.speed * (w.def.burrow ? 1.5 : 2.4)) * w.rush) * dt; for (let i = 1; i < N; i++) { a.copy(S[i]).sub(w.prev[i]); const l = a.length(); if (l > most) S[i].copy(w.prev[i]).addScaledVector(a, most / l); }     // no part of it can be yanked along
    if (T.length > k + 4) { const q = T.pop(); (T.spare ??= []).length < 8 && T.spare.push(q); } w.prev.forEach((p, i) => p.copy(S[i]));
  }
  /** The part of you a worm can bite: anywhere from chest to hip, as near to height y as it gets. */
  #flesh(P, y, out) { return out.set(P.head.x, Math.min(P.head.y - 0.25, Math.max(P.head.y - 1, y)), P.head.z); }
  /** The back half takes hold of the ground (or the trunk) it lies on. */
  #plant(w, base) { const S = w.seg; w.base = base; w.up = this.world.normal(S[base], w.up || V()).clone(); w.lay = S[base - 1].clone().sub(S[base]); w.lay.addScaledVector(w.up, -w.lay.dot(w.up)).normalize(); w.track = null; w.pace = 0; }
  /** Bends the free front half in one smooth curve from where it grips to the head, which moves towards `to` and points at `look`. */
  #neck(w, to, look, dt, speed) {
    const S = w.seg, m = w.base, B = S[m], H = S[0], L = m * w.spacing * w.reach, k = Math.min(1, dt * 14), h = L * 0.4; g2.copy(to).sub(B).clampLength(0, L * 0.97).add(B).sub(H).clampLength(0, speed * dt * Math.min(1, 0.25 + w.t * 6)); H.add(g2); g3.copy(look).sub(H).normalize();
    for (let i = 1; i < m; i++) { const t = 1 - i / m, u = 1 - t; g2.copy(B).multiplyScalar(u * u * u + 3 * u * u * t).addScaledVector(w.lay, 3 * u * u * t * h).addScaledVector(H, 3 * u * t * t + t * t * t).addScaledVector(g3, -3 * u * t * t * h); S[i].lerp(g2, k); }
    for (let it = 0; it < 4; it++) for (let i = 1; i <= m; i++) { g2.copy(S[i]).sub(S[i - 1]); const l = g2.length() || 1e-5, f = (l - L / m) / l, one = i === 1, end = i === m; if (one && end) break; if (!one) S[i - 1].addScaledVector(g2, end ? f : f * 0.5); if (!end) S[i].addScaledVector(g2, one ? -f : -f * 0.5); }
    for (let i = 0; i < m; i++) if (this.world.dist(S[i].x, S[i].y, S[i].z) < w.radii[i] * 0.9) this.world.pushOut(S[i], w.radii[i] * 0.95);
    for (let i = 0; i < m; i++) { g2.copy(S[i]).sub(w.prev[i]).clampLength(0, speed * 1.5 * dt); S[i].copy(w.prev[i]).add(g2); }     // no part of it moves faster than flesh can
    w.prev.forEach((p, i) => p.copy(S[i]));
  }
  /** Muscle: bends that run along the body and never settle, for a worm that is held, bored in, or freshly cut. */
  #writhe(w, k, dt) {
    const S = w.seg, t = this.time; w.curl ??= V(1, 0, 0); w.curl.x += Math.sin(t * 1.3 + w.wob) * dt * 1.5; w.curl.y += Math.cos(t * 1.7 + w.wob * 2) * dt * 1.5; w.curl.z += Math.sin(t * 1.1 + w.wob * 3) * dt * 1.5; w.curl.normalize();
    const pull = Math.min(0.5, dt * 22 * Math.min(1, k)), whole = w.burnt ? 0.95 : 0.5 * Math.sin(t * 2.3 + w.wob);
    for (let i = 1; i < S.length - 1; i++) { if (!w.free[i - 1] || !w.free[i] || !w.free[i + 1]) continue; b.copy(S[i + 1]).sub(S[i - 1]); side.crossVectors(b, w.curl); const l = side.length(); if (l < 1e-5) continue; const bend = whole + (w.burnt ? 0 : 0.62 * Math.sin(t * 8.5 - i * 0.85 + w.wob)); a.copy(S[i - 1]).add(S[i + 1]).multiplyScalar(0.5).addScaledVector(side, bend * w.spacing * 0.62 / l).sub(S[i]).multiplyScalar(pull); S[i].addScaledVector(a, 0.66); S[i - 1].addScaledVector(a, -0.33); S[i + 1].addScaledVector(a, -0.33); }
  }
  /** The body trails the head like a dragged rope. */
  #follow(w, solid, dt) {
    for (let i = 1; i < w.seg.length; i++) { w.len[i] = ease(w.len[i], w.spacing * w.reach, dt * 10); const p = w.seg[i], q = w.seg[i - 1]; a.copy(p).sub(q); const l = a.length(); const L = w.len[i]; if (l > L) p.copy(q).addScaledVector(a, L / l); else if (l < L * 0.6) p.addScaledVector(a.lengthSq() ? a : a.set(0, 0.01, 0), 0.1); if (solid && w.free[i]) { const f = heightAt(p.x, p.z) + w.radii[i] * 0.8; if (p.y < f - w.radii[i] * 0.6) p.y += Math.min(0.05, f - p.y); else if (this.world.dist(p.x, p.y, p.z) < w.radii[i] * 0.8) this.world.pushOut(p, w.radii[i] * 0.85); else if (p.y > f && this.world.dist(p.x, p.y, p.z) > w.radii[i] * 1.6) p.y -= 0.02; } }
    w.prev.forEach((p, i) => p.copy(w.seg[i]));
  }
  /** Loose rope physics for anything limp, dangling or held. What is still in the ground stays there until it is pulled out. pins: [[index, position]]. alive: how hard it fights, 0 to 1 */
  #chain(w, dt, pins, alive) {
    const S = w.seg, U = w.free, h = Math.min(dt, 0.033);
    for (let i = 0; i < S.length; i++) { const p = S[i], q = w.prev[i], damp = 0.965; if (!U[i]) { q.copy(p); continue; } a.copy(p).sub(q).multiplyScalar(damp).clampLength(0, 0.35); q.copy(p); p.add(a); p.y -= G * h * h; }
    if (alive > 0.02) this.#writhe(w, alive, h);
    for (let it = 0; it < 5; it++) {
      for (const [i, pos] of pins) S[i].copy(pos);
      for (let i = 1; i < S.length; i++) { a.copy(S[i]).sub(S[i - 1]); const l = a.length() || 1e-5, f = (l - w.spacing) / l * 0.5; if (f < 0 && !(U[i] && U[i - 1])) continue; S[i - 1].addScaledVector(a, f); S[i].addScaledVector(a, -f); }
      for (let i = 2; i < S.length; i++) { if (!(U[i] && U[i - 1] && U[i - 2])) continue; a.copy(S[i]).sub(S[i - 2]); const l = a.length() || 1e-5, L = w.spacing * 1.62; if (l < L) { const f = (l - L) / l * 0.3; S[i - 2].addScaledVector(a, f); S[i].addScaledVector(a, -f); } }   // plump, so it bends but never folds
      for (let i = 0; i < S.length; i++) { const f = heightAt(S[i].x, S[i].z) + w.radii[i] * 0.75; if (!U[i]) { if (S[i].y > f) U[i] = 1; } else if (S[i].y < f) { S[i].y = f; w.prev[i].lerp(S[i], 0.5); } }
    }
    for (const [i, pos] of pins) { S[i].copy(pos); w.prev[i].copy(pos); }
    if (w.life && (this.frame = (this.frame || 0) + 1) % 3 === 0) for (let i = 0; i < S.length; i += 2) if (U[i]) this.world.pushOut(S[i], w.radii[i] * 0.7);
  }
  #sees(from, to) { const d = from.distanceTo(to); a.copy(to).sub(from).normalize(); const t = this.wallAt(from, b.copy(a), d); return t >= d - 0.4; }

  // ---- spit ------------------------------------------------------------------
  #spit(w, from, P, spread = 0) { const d = from.distanceTo(P.head), t = Math.max(0.45, d / 11), v = P.head.clone().addScaledVector(P.vel, t * 0.5).sub(from).divideScalar(t); v.y += G * t * 0.5 * 0.55; v.x += this.near(-spread, spread); v.y += this.near(0, spread); v.z += this.near(-spread, spread); const g = this.#number({ p: from.clone(), v, damage: Math.round(w.def.bite * (w.boss ? 0.5 : 1.2)), t: 0, r: w.boss ? 0.15 : 0.08 }); this.globs.push(g); this.emit('spit', { pos: from, glob: g }); }
  #globs(dt, P) {
    this.globs = this.globs.filter((g) => {
      g.t += dt; g.v.y -= G * 0.55 * dt; g.p.addScaledVector(g.v, dt); a.copy(P.head); a.y -= 0.3; for (const d of this.domes) if (g.p.distanceTo(d.p) < d.r + g.r) { this.emit('splat', { pos: g.p }); return false; }
      if (P.hands.some((h) => h.pos.distanceTo(g.p) < 0.16 + g.r)) { this.emit('splat', { pos: g.p, blocked: true }); this.tell('gone', { id: g.id }); return false; }   // swat it away
      if (P.alive && (g.p.distanceTo(P.head) < 0.26 + g.r || g.p.distanceTo(a) < 0.26 + g.r)) { this.emit('splat', { pos: g.p }); this.emit('bite', { damage: g.damage, pos: g.p, slime: true }); this.tell('gone', { id: g.id }); return false; }
      if (g.t > 6 || this.world.dist(g.p.x, g.p.y, g.p.z) < g.r) { this.emit('splat', { pos: g.p }); return false; } return true;
    });
  }

  // ---- hands -------------------------------------------------------------------
  /** Hand i closes at pos. Returns 'worm', 'sac', 'tough' or null. */
  grab(i, pos, strength = 1) {
    if (this.boss) for (const s of this.boss.sacs) if (s.alive && s.pos.distanceTo(pos) < this.boss.r * 0.45 + 0.16) { s.hand = i; s.from = pos.clone(); return 'sac'; }
    let best = null, bd = 1e9, bi = 0;
    for (const w of [...this.live, ...this.corpses]) { if (w.boss || w.state === 'under' || w.state === 'warn' || w.state === 'held' && !w.held) continue; const other = this.holds(w, 1 - i); w.seg.forEach((s, k) => { if (other !== null && Math.abs(k - other) < 2 || !w.free[k]) return; const d = s.distanceTo(pos) - w.radii[k]; if (d < (other !== null ? 0.36 : 0.13) && d < bd) { bd = d; best = w; bi = k; } }); }
    if (!best) return null; if (best.state === 'ice') { this.hurt(best, 30 * strength, best.seg[bi].clone(), bi, 'punch'); return 'ice'; } if (best.life) { best.pins = best.pins.filter((p) => p[2] !== i); best.pins.push([bi, pos.clone(), i]); best.life = Math.max(best.life, best.t + 6); return 'worm'; }
    if (best.def.tough && best.hp > best.maxHp * Math.min(0.9, 0.3 * strength)) return 'tough';
    best.grabs[i] = bi; best.prev.forEach((p, k) => p.copy(best.seg[k])); if (best.state !== 'held') { best.set('held'); this.emit('grabbed', { w: best, pos }); this.tell('grab', { w: best }); } return 'worm';
  }
  holds(w, i) { if (w.life) { const p = w.pins.find((p) => p[2] === i); return p ? p[0] : null; } return w.grabs[i]; }
  /** What hand i has hold of, if anything. */
  inHand(i) { return this.live.find((w) => w.grabs[i] !== null) || this.corpses.find((c) => c.pins.some((p) => p[2] === i)) || this.boss?.sacs.find((s) => s.alive && s.hand === i) || null; }
  /** What a hand has its fingers round: a piece of a worm, how thick it is and which way it runs. i: your own hand, or null for somebody else's at pos. */
  wrapped(i, pos) {
    let w = null, k = 0; if (i !== null) { w = this.inHand(i); if (!w) return null; if (!w.seg?.length) return { id: 'worm', p: w.pos, r: this.boss.r * 0.45, axis: null }; k = this.holds(w, i); }
    else { let near = 0.05; for (const o of this.live) if (o.state === 'held') o.seg.forEach((s, j) => { const d = s.distanceTo(pos) - o.radii[j]; if (d < near) { near = d; w = o; k = j; } }); if (!w) return null; }
    const from = Math.max(0, k - 1), to = Math.min(w.seg.length - 1, k + 1), axis = V().subVectors(w.seg[to], w.seg[from]), long = axis.length(); return { id: 'worm', p: w.seg[k], r: w.radii[k] * fat(w.spacing, long / (to - from)) * (i !== null && !w.life ? SQUEEZED : 1), axis: axis.divideScalar(long || 1) };
  }
  release(i, vel, strength = 1) {
    for (const c of this.corpses) { const pin = c.pins.find((p) => p[2] === i); if (pin) { c.pins = c.pins.filter((p) => p !== pin); c.seg.forEach((s, k) => c.prev[k].copy(s).addScaledVector(vel, -1 / 72)); } }
    if (this.boss) for (const s of this.boss.sacs) if (s.hand === i) s.hand = undefined;
    for (const w of this.live) if (w.grabs[i] !== null) { w.grabs[i] = null; if (!w.held) { w.v.copy(vel).clampLength(0, 14); w.hurl = vel.length() > 2.5 ? strength : 0; w.thrower = w.tool = null; w.set('thrown'); if (this.puppet) { this.tell('free', { w, vel: w.v, hurl: w.hurl }); w.hurl = 0; w.loose = 0.35; w.soft = 0.5; } } }
  }
  /** Someone else had it first. */
  snatch(w) { w.grabs = [null, null]; w.loose = 0; w.soft = 0.4; }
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
  /** Returns true if it died. push: { v, daze }, sends it flying or knocks it out if it lives. */
  hurt(w, damage, pos, k = 0, how = 'shot', dir = UP, push = null) {
    if (w.dead) return true; const iced = w.state === 'ice'; if (this.by === null && this.using) w.tool = this.using; if (this.puppet) damage = this.#pass(w, { damage, k, how, dir, push }); else (w.hitBy ??= new Set()).add(this.by ?? this.slot); if (iced && !this.puppet) damage *= 2; if (w.boss) { if (w.state === 'dying') return false; damage *= k === 0 && w.open > 0.5 ? 1.5 : 0.6; }
    if (!this.puppet) w.hp -= damage; w.flash = 1; if (how === 'shot' || how === 'cut' || how === 'blast') { w.wounds.unshift({ k, off: a.copy(pos).sub(w.seg[k]).clone(), size: Math.min(1, 0.45 + damage / 90) * (how === 'cut' ? 1.3 : 1) }); w.wounds.length = Math.min(2, w.wounds.length); }
    if (iced) this.emit('chip', { pos }); else if (how !== 'burn' && how !== 'squeeze' && how !== 'zap') this.emit('blood', { pos, dir, count: Math.min(26, 5 + damage * 0.35), speed: 2.6 });
    if (w.hp > 0 || this.puppet) { if (push && !this.puppet) this.daze(w, push.daze || 0.3, push.v); return false; } w.fling = push?.v || null; if (w.boss) { w.set('dying'); this.emit('bossdown', { w }); return false; }
    this.kill(w, how, k); return true;
  }
  #pass(w, d) { this.tell('hit', { w, ...d }); return d.damage; }      // to the machine that runs the worms
  hurtSac(w, s, damage, how) {
    if (!s.alive || w.state === 'dying') return; if (this.puppet) { this.#pass(w, { damage, k: s.seg, how, dir: UP, sac: w.sacs.indexOf(s) }); s.hand = undefined; } else s.hp -= damage; w.flash = 0.6; this.emit('blood', { pos: s.pos, dir: UP, count: 8, speed: 3 });
    if (s.hp <= 0 && !this.puppet) { s.alive = false; s.hand = undefined; w.hp -= w.maxHp * (how === 'rip' ? 0.13 : 0.1); this.emit('sac', { pos: s.pos.clone(), w, how }); if (w.hp <= 0) { w.set('dying'); this.emit('bossdown', { w }); } }
  }
  #remove(w) { w.dead = true; this.forget(w); this.gone.add(w.id); if (this.gone.size > 200) this.gone.delete(this.gone.values().next().value); }
  /** by: who finished it. helped: everyone who hurt it. */
  kill(w, how, k = 0, by = this.by ?? this.slot, helped = w.hitBy) {
    if (w.dead) return; if (how === 'boss' || how === 'lost') { this.#remove(w); this.emit('kill', { w, how, pay: how === 'boss' ? w.def.pay : 0, pos: w.head.clone(), by, helped }); return; } if (this.puppet && w.held && how === 'rip' && by === this.slot) this.tell('rip', { w, k, dir: w.dirRip }); const pay = Math.round(w.def.pay * (how === 'rip' ? 2 : 1)), ice = w.state === 'ice'; this.#remove(w); if (ice) { this.emit('kill', { w, how, k: Math.min(w.seg.length - 1, k), pay, pos: w.seg[Math.min(w.seg.length - 1, k)].clone(), ice, by, helped }); return; } const cut = how === 'rip' || how === 'cut' || how === 'blast' || w.r < 0.07 && how !== 'burn', N = w.seg.length; k = Math.min(N - 2, Math.max(2, k));
    const make = (lo, hi, bleed) => { const c = { seg: w.seg.slice(lo, hi), prev: w.seg.slice(lo, hi).map((s) => s.clone()), r: w.r, radii: w.radii.slice(lo, hi), free: w.free.slice(lo, hi), spacing: w.spacing, colour: w.colour, wings: !!w.def.fly, from: lo, full: N, back: w.back?.clone(), young: w.young, burnt: how === 'burn' || how === 'zap', t: 0, life: 7, bleed, pins: [], open: 0.8, wob: this.rand() * 6.28, flash: 0, vigour: how === 'blast' ? 0.3 : how === 'smash' ? 0.2 : how === 'squeeze' ? 0.4 : 1, wounds: w.wounds.filter((h) => h.k >= lo && h.k < hi).map((h) => ({ ...h, k: h.k - lo })) }; w.grabs.forEach((g, i) => { if (g !== null && g >= lo && g < hi) c.pins.push([g - lo, w.seg[g].clone(), i]); }); this.corpses.push(c); return c; };
    if (cut) { const A = make(0, k, k - 1), B = make(k, N, 0); if (how !== 'rip') for (const [c, s] of [[A, 1], [B, -1]]) for (const p of c.prev) { p.x -= this.near(-0.03, 0.03) + 0.02 * s; p.y -= this.near(0.01, 0.07); p.z -= this.near(-0.03, 0.03); } } else make(0, N, Math.min(N - 1, k)); if (w.fling) for (const c of this.corpses.slice(cut ? -2 : -1)) for (const p of c.prev) p.addScaledVector(w.fling, -Math.min(1, 14 / (w.fling.length() || 1)) * this.dt);
    this.emit('kill', { w, how, k, pay, pos: w.seg[k].clone(), cut, dir: w.dirRip, fling: w.fling, by, helped });
  }
  /** Keep pinned pieces in the hands that hold them. */
  carry(hands) { for (const c of this.corpses) for (const p of c.pins) p[1].copy(hands[p[2]].pos); }

  // ---- aiming ----------------------------------------------------------------------
  wallAt(o, d, max) { let t = 0; for (let i = 0; i < 160 && t < max; i++) { const h = this.world.dist(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (h < 0.015) return t; t += Math.max(0.02, h * 0.9); } return max; }
  /** skip: worms it has gone through already. */
  ray(o, d, max = 45, fat = 0.03, skip = null) {
    let best = { t: this.wallAt(o, d, max), w: null };
    const test = (p, r) => { a.copy(p).sub(o); const t = a.dot(d); if (t < 0 || t > best.t + r) return -1; const m = a.lengthSq() - t * t; return m < r * r ? t - Math.sqrt(r * r - m) : -1; };
    for (const w of this.live) { if (w.state === 'under' || skip?.includes(w)) continue; w.seg.forEach((s, k) => { const t = test(s, w.radii[k] * (w.boss ? 1.05 : 1.35) + fat); if (t >= 0 && t < best.t) best = { t, w, k }; }); for (const s of w.sacs) if (s.alive) { const t = test(s.pos, w.r * 0.4 + fat); if (t >= 0 && t < best.t + 0.15) best = { t, w, k: s.seg, sac: s }; } }
    best.pos = o.clone().addScaledVector(d, best.t); return best;
  }
  /** The upper side of a worm: what shows of it over a bump in the ground. */
  top(w, k, out = V()) { return out.copy(w.seg[k]).setY(w.seg[k].y + w.radii[k] * 0.75); }
  /** The worm nearest to p, out of those that can be seen from there, and which part of it shows. skip: ones to leave out. */
  nearest(p, reach, skip = ALONE, sees = true) {
    const all = []; for (const w of this.live) { if (BELOW.has(w.state) || w.state === 'dying' || w.held || w.owner !== null || skip.includes(w)) continue; let d = reach, k = -1; for (let i = 0; i < w.seg.length; i += 2) { const q = w.seg[i].distanceTo(p) - w.radii[i]; if (q < d) { d = q; k = i; } } if (k >= 0) all.push({ w, k, d }); }
    all.sort((x, y) => x.d - y.d); for (const o of all.slice(0, 6)) { const n = o.w.seg.length; for (const k of sees ? [o.k, n >> 1, 1, n - 2] : [o.k]) { const pos = this.top(o.w, k); if (!sees || this.#sees(p, pos)) return { ...o, k, pos }; } } return null;
  }
  /** Everything within reach of a blade from p to q. */
  slice(p, q, r) { const out = [], ab = b.copy(q).sub(p), len2 = ab.lengthSq() || 1e-6; const hit = (s, rad) => { const t = Math.min(1, Math.max(0, a.copy(s).sub(p).dot(ab) / len2)); return a.copy(p).addScaledVector(ab, t).distanceTo(s) < rad + r; }; for (const w of this.live) { if (w.state === 'under') continue; const s = w.sacs.find((s) => s.alive && hit(s.pos, w.r * 0.4)); if (s) { out.push({ w, k: s.seg, sac: s, pos: s.pos.clone() }); continue; } const k = w.seg.findIndex((s, i) => hit(s, w.radii[i])); if (k >= 0) out.push({ w, k, pos: w.seg[k].clone() }); } return out; }
  blast(pos, radius, damage) { this.emit('explode', { pos, radius }); for (const w of [...this.live]) { if (w.state === 'under' && !w.boss) continue; let d = 1e9, k = 0; w.seg.forEach((s, i) => { const q = s.distanceTo(pos) - w.radii[i]; if (q < d) { d = q; k = i; } }); if (d < radius) { const f = 1 - 0.6 * Math.max(0, d) / radius; for (const s of w.sacs) if (s.alive && s.pos.distanceTo(pos) < radius) this.hurtSac(w, s, damage * 0.6); if (!w.dead) { const out = a.copy(w.seg[k]).sub(pos).normalize().clone(); this.hurt(w, damage * f, w.seg[k].clone(), k, 'blast', out, { v: out.clone().multiplyScalar(6.5 * f).setY(1.5 + 3 * f), daze: 0.25 + 0.5 * f }); } } } for (const c of this.corpses) c.seg.forEach((s, i) => { const q = s.distanceTo(pos); if (q < radius) c.prev[i].addScaledVector(a.copy(s).sub(pos).setY(Math.abs(s.y - pos.y) + 0.4).normalize(), -0.14 * (1 - q / radius)); }); }

  /** The ground jumps, and everything lying on it. */
  quake(pos, radius, damage, daze) { for (const w of [...this.live]) { if (w.boss || BELOW.has(w.state)) continue; let d = 1e9, k = 0; w.seg.forEach((s, i) => { const q = Math.hypot(s.x - pos.x, s.z - pos.z) + Math.max(0, Math.abs(s.y - pos.y) - 0.5) * 3; if (q < d) { d = q; k = i; } }); if (d > radius) continue; const f = 1 - 0.55 * d / radius, out = a.copy(w.seg[k]).sub(pos).setY(0).normalize().clone(); this.hurt(w, damage * f, w.seg[k].clone(), k, 'smash', UP, { v: out.multiplyScalar(1.5 + 2 * f).setY(2.5 + 2.5 * f), daze: daze * f }); } }

  // ---- bosses ------------------------------------------------------------------------
  #boss(w, dt, P) {
    if (w.slow > 0) { w.slow -= dt; dt *= 0.5; w.t -= dt; }
    if (w.state !== 'under') w.aimed = false;
    const H = w.head, D = w.def, s = w.state, floor = (p) => heightAt(p.x, p.z), rage = w.hp < w.maxHp * 0.4 ? 1.3 : 1; let open = 0.35 + 0.15 * Math.sin(this.time * 3);
    const under = (p) => this.#place(w, p, floor(p) - w.r * 1.5);
    if (s === 'under') {
      if (!w.aimed) { w.aimed = true; const rise = w.charges >= D.charges; w.rising = rise; w.spot = rise ? this.#clearing(P, w.r) : this.#runway(P, w.r); under(w.spot); }
      if ((w.dust = (w.dust || 0) - dt) < 0) { w.dust = 0.08; const q = this.near(0, 6.28), k = w.r * 1.6 * this.rand(); this.emit('dirt', { pos: V(w.spot.x + Math.cos(q) * k, floor(w.spot), w.spot.z + Math.sin(q) * k), size: 0.5 + w.t * 0.4 }); if (this.rand() < 0.35) this.emit('rumble', { pos: w.spot, size: 2 }); }
      if (w.t > 1.7 / rage) { this.emit('dirt', { pos: w.spot, size: 4 }); this.emit('roar', { pos: w.spot, w }); if (w.rising) { w.charges = 0; w.shots = 0; w.set('rise'); } else { w.charges++; w.track = null; w.dir.set(0, 1, 0); w.aim = V(P.head.x - H.x, 0, P.head.z - H.z).normalize(); w.spent = false; w.past = 0; w.sway = 0; w.set('charge'); } }
    } else if (s === 'charge') {                        // ploughs over the ground at you, swinging from side to side: get out of its way
      open = 1; const up = H.y - floor(H), go = w.speed * rage; a.set(P.head.x - H.x, 0, P.head.z - H.z); const d = a.length(); a.normalize(); if (!w.past && w.t > 1 && (d < w.r + 0.7 || a.dot(w.aim) < 0)) w.past = w.t; if (!w.past) w.aim.lerp(a, Math.min(1, dt * 1.8));
      for (const t of this.trees) { const x = H.x - t.x, z = H.z - t.z, l = Math.hypot(x, z) || 1, q = l - t.r - w.r; if (q < 1.6) w.aim.add(b.set(x / l, 0, z / l).multiplyScalar((1.6 - q) * dt * 5)); } w.aim.setY(0).normalize();
      const move = go * (1 - GRIP * Math.cos(w.phase)) * dt, swing = 0.6 * Math.sin(w.sway += move * 6.283 / (w.seg.length * w.spacing * 0.55)); w.phase += go * GRIP * w.wave / (SQUEEZE * w.spacing) * dt; want.copy(w.aim).multiplyScalar(Math.cos(swing)).add(b.set(-w.aim.z, 0, w.aim.x).multiplyScalar(Math.sin(swing))); want.y = w.t < 1.5 && up < w.r * 0.7 ? 1.3 : Math.max(-0.7, Math.min(0.7, (w.r * 0.85 - up) * 2));
      w.dir.lerp(want.normalize(), Math.min(1, dt * 7)).normalize(); H.addScaledVector(w.dir, move); w.grip = up > 0 ? UP : null; const fat = Math.min(0.5, w.r * 0.7); if (up > w.r * 0.5 && up < w.r * 2 && this.world.dist(H.x, H.y, H.z) < fat) this.world.pushOut(H, fat);     // distances over 0.6 are not measured
      if ((w.dust = (w.dust || 0) - dt) < 0) { w.dust = 0.14; this.emit('trail', { pos: V(H.x, floor(H), H.z) }); }
      if (this.#ram(w, this.me) && P === this.me) w.past ||= w.t;
      if (w.past && w.t - w.past > 1.3 || w.t > 7) { w.set('dig'); this.emit('dirt', { pos: V(H.x, floor(H), H.z), size: 4 }); this.emit('rumble', { pos: H, size: 3 }); }
    } else if (s === 'dig') {                           // nose down, and the whole length of it slides in after
      open = 0.6; w.dir.lerp(a.copy(w.aim).multiplyScalar(0.25).setY(-1).normalize(), Math.min(1, dt * 3)).normalize(); H.addScaledVector(w.dir, 5 * dt); w.phase += dt * 8; w.grip = null; const tail = w.seg[w.seg.length - 1]; if (tail.y < floor(tail) - w.r || w.t > 6) w.set('under');
    } else if (s === 'rise') {                          // towers over you: this is the time to hurt it
      const tall = Math.min(w.seg.length * w.spacing * 0.42, 5.2), k = 1 - (1 - Math.min(1, w.t / 2.2)) ** 2, down = w.t > 11 ? Math.min(1, (w.t - 11) / 1.2) : 0, face = a.set(P.head.x - w.spot.x, 0, P.head.z - w.spot.z).normalize().clone(), up = tall * k * (1 - down) - w.r * 2 * down;
      side.set(-face.z, 0, face.x); const lean = 1.5 + 0.6 * Math.sin(this.time * 1.1); want.copy(w.spot).addScaledVector(face, lean * k * (1 - down)).addScaledVector(side, Math.sin(this.time * 1.7) * 1.1 * k); want.y = floor(w.spot) + up * (0.86 + 0.1 * Math.sin(this.time * 2.1)); H.lerp(want, Math.min(1, dt * 5));
      // A bent neck between the hole and the head.
      const L = Math.max(0.3, up * 1.15), visible = Math.max(2, Math.min(w.seg.length - 1, Math.round(L / w.spacing))); for (let i = 1; i < w.seg.length; i++) { const q = i / visible; if (q <= 1) { b.copy(w.spot); b.y = floor(w.spot) + up * 1.12; w.seg[i].copy(H).multiplyScalar((1 - q) ** 2).addScaledVector(b, 2 * q * (1 - q)).addScaledVector(b.set(w.spot.x, floor(w.spot), w.spot.z), q * q); } else w.seg[i].set(w.spot.x, floor(w.spot) - (i - visible) * w.spacing, w.spot.z); }
      const beat = (w.t - 2.4) * rage, shot = Math.floor(beat / 1.5); if (beat > 0 && w.t < 10.5) { open = beat % 1.5 > 0.9 ? 1 : 0.55; if (shot > w.shots - 1) { w.shots = shot + 1; const birth = D.attack === 'birth' || D.attack === 'both' && shot % 2; if (birth && this.live.length < 7 + this.players.length) { for (let q = 0; q < 2; q++) { const g = this.spawn('grub', this.spot({ ...P, head: w.spot }, w.r * 1.5, w.r * 3 + 1), { hp: 1.3, speed: 1.1 }); g.brood = true; } } else for (let q = 0; q < 3; q++) this.#spit(w, H, P, 1.4); } }
      if (w.t > 12.2) w.set('under');
    } else if (s === 'dying') {
      open = 1; this.#burst(w);
      H.y += Math.sin(w.t * 25) * 0.04; if (w.t > w.seg.length * 0.13 + 0.2) { this.kill(w, 'boss'); for (const o of [...this.live]) if (o.brood) this.kill(o, 'blast'); return; }
    }
    w.reach = ease(w.reach, 1, dt * 3); if (SLIDE.has(w.state)) this.#slide(w, dt); else w.track = null;
    w.open += (open - w.open) * Math.min(1, dt * 7); this.#sacs(w, P);
  }
  /** A charging boss hits you once, wherever it was going. */
  #ram(w, me) { const H = w.head; if (w.spent || !me.alive || me.safe || !w.seg.some((q, i) => i < 8 && this.#flesh(me, q.y, g1).distanceTo(q) < w.radii[i] + 0.3)) return false; w.spent = true; this.emit('bite', { w, damage: w.def.bite, pos: H, knock: V(me.head.x - H.x, 0, me.head.z - H.z).normalize().multiplyScalar(3.5).setY(2) }); return true; }
  #burst(w) { const i = Math.floor(w.t / 0.13); if (w.bang === i || i >= w.seg.length) return; w.bang = i; const k = w.seg.length - 1 - i; this.emit('gore', { pos: w.seg[k].clone(), size: w.r }); w.radii[k] *= 0.25; }
  /** The glowing sacs sit on the side facing its prey. A hard enough pull tears one off. */
  #sacs(w, P) {
    for (const q of w.sacs) if (q.alive) {
      const p = w.seg[q.seg], t = a.copy(w.seg[q.seg - 1]).sub(w.seg[q.seg + 1]).normalize(); b.set(P.head.x - p.x, 0, P.head.z - p.z); b.addScaledVector(t, -b.dot(t)); if (b.lengthSq() < 1e-5) b.set(1, 0, 0); b.normalize().applyAxisAngle(t, q.ang); q.pos.copy(p).addScaledVector(b, w.radii[q.seg] * 0.95);
      if (q.hand !== undefined) { const pull = this.me.hands[q.hand].pos.distanceTo(q.from); if (pull > 0.28 / this.me.strength) this.hurtSac(w, q, 1e9, 'rip'); }
    }
  }
  #clear(x, z, r) { const y = heightAt(x, z); return Math.min(this.world.dist(x, y + 1.2, z), this.world.dist(x + r, y + 2.5, z), this.world.dist(x - r, y + 2.5, z), this.world.dist(x, y + 2.5, z + r), this.world.dist(x, y + 2.5, z - r)) - Math.max(0, Math.hypot(x, z) - 54); }
  #clearing(P, r) { let best = null, bs = -1e9; for (let i = 0; i < 20; i++) { const q = P.yaw + Math.PI + this.near(-1.2, 1.2), d = this.near(5.5, 8), x = P.head.x + Math.sin(q) * d, z = P.head.z + Math.cos(q) * d, s = this.#clear(x, z, r); if (s > bs) { bs = s; best = V(x, heightAt(x, z), z); } } return best; }
  #runway(P, r) { let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const q = this.near(0, 6.28), d = this.near(7, 9.5), x = P.head.x + Math.sin(q) * d, z = P.head.z + Math.cos(q) * d, k = this.#clear(x, z, r) + this.#clear((x + P.head.x) / 2, (z + P.head.z) / 2, r); if (k > bs) { bs = k; best = V(x, heightAt(x, z), z); } } return best; }
}

/** The rules of a night: health, phases, breaks, winning money and dying. */
export class Fight {
  constructor(swarm, emit = () => {}) { this.swarm = swarm; this.emit = emit; this.state = 'off'; this.hp = this.maxHp = 100; this.phase = 0; this.kills = 0; this.earned = 0; this.down = false; this.mode = 'medium'; this.ease = 1; }       // ease: goes below 1 on a machine that cannot keep up
  /** shared: a lobby, where dying only takes you out for a moment. guest: someone else's machine runs the phases. */
  begin(phase, maxHp, { shared = false, guest = false, mode = 'medium' } = {}) { this.swarm.clear(); this.mode = MODES[mode] ? mode : 'medium'; this.swarm.fangs = MODES[this.mode].fangs; this.shared = shared; this.guest = guest; this.count = null; this.plan = null; this.queue = []; this.hp = this.maxHp = maxHp; this.down = false; this.phase = phase - 1; this.kills = this.earned = this.rips = 0; this.hurtAt = 0; this.state = 'break'; this.timer = 8; this.t = 0; }
  toughen(maxHp) { if (maxHp > this.maxHp) { this.hp += maxHp - this.maxHp; this.maxHp = maxHp; } }
  skip() { if (this.state === 'break') this.timer = Math.min(this.timer, 0.01); }
  get left() { return this.guest ? this.count || 0 : (this.queue?.length || 0) + this.swarm.live.length; }
  get alive() { return !this.down && this.state !== 'dead' && this.state !== 'off'; }
  hurt(damage) { if (!this.alive) return; this.hp -= damage; this.hurtAt = this.t; if (this.hp <= 0) { this.hp = 0; this.down = true; if (!this.shared) this.state = 'dead'; this.emit('dead', {}); } }
  /** Only in a lobby. You get up again, but not as good as new. */
  revive() { this.down = false; this.hp = Math.round(this.maxHp / 2); this.hurtAt = this.t; }
  killed(k) { if (k.how !== 'lost') this.kills++; if (k.how === 'rip') this.rips++; this.earned += k.pay; }
  /** What the machine that runs the phases says. */
  follow({ phase, state, timer, left, boss, mode }) { this.phase = phase; if (MODES[mode]) { this.mode = mode; this.swarm.fangs = MODES[mode].fangs; } this.state = state; if (Math.abs(timer - this.timer) > 0.6) this.timer = timer; this.count = left; this.plan = { boss }; }
  /** The host left and this machine takes over: the same phase starts again after a short rest. */
  takeOver() { const again = this.state === 'fight'; this.swarm.clear(); this.guest = false; this.queue = []; if (again) this.phase--; this.state = 'break'; this.timer = Math.max(8, again ? 0 : this.timer); }
  update(dt, player, others = ALONE) {
    if (this.state === 'off' || this.state === 'dead') return; this.t += dt; const S = this.swarm;
    if (this.guest) { if (this.state === 'break') this.timer = Math.max(0, this.timer - dt); return; }
    const team = [player, ...others], up = this.shared ? team.filter((p) => p.alive) : team;
    if (!up.length) {                     // nobody standing: either everyone is in a menu, and the worms wait, or they won
      if (this.state === 'fight' && team.some((p) => p.down)) { const n = Math.floor((this.phase - 1) / BOSS_EVERY) * BOSS_EVERY + 1; S.clear(); this.queue = []; this.phase = n - 1; this.state = 'break'; this.timer = 14; this.emit('wiped', { n }); } return;
    }
    const at = up[Math.floor(Math.random() * up.length)];
    if (this.state === 'break') { this.timer -= dt; if (this.timer <= 0) { this.plan = phasePlan(++this.phase, team.length, this.mode); this.queue = [...this.plan.list]; this.next = 0.5; this.state = 'fight'; this.emit('phase', { n: this.phase, boss: this.plan.boss }); if (this.plan.boss) S.spawnBoss(this.plan.boss, S.spot(at, 7, 10, 0.6), { ...this.plan, hp: this.plan.bossHp }); } return; }
    this.next -= dt; const room = Math.min(this.queue.length, Math.round(this.plan.atOnce * this.ease) - S.live.length, this.plan.pack);
    if (room > 0 && this.next <= 0) { this.next = this.plan.gap; const p = S.spot(at, 8, 14, this.phase < 3 ? 1.1 : 2.6); for (let i = 0; i < room; i++) S.spawn(this.queue.shift(), i ? S.beside(p, 0.35 + 0.28 * i, i) : p, this.plan); }       // they come up in packs
    if (!this.queue.length && !S.live.length) { this.state = 'break'; this.timer = BREAK; this.emit('cleared', { n: this.phase, boss: !!this.plan.boss }); }
  }
}
