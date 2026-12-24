// One swarm, many players. The host's machine runs the worms and tells everyone where they are; the guests tell it
// what they did. No drawing and no connections in here, so a whole lobby can be tested without a browser.
//   link: { role: 'host' | 'guest', slot, send(slot, message), all(message, except), quick(bytes, slot?) }
import { Vector3 } from 'three';
import { packPose, packWorld, unpack, POSE, KINDS, defOf, NOBODY } from './wire.js';
import { BOSSES } from './phases.js';
import { cleanLook } from './cosmetics.js';
import { WEAPONS } from './arsenal.js';

const HOWS = ['shot', 'cut', 'blast', 'burn', 'punch', 'throw', 'squeeze', 'rip', 'smash', 'zap'], r2 = (n) => Math.round(n * 100) / 100, r3 = (n) => Math.round(n * 1000) / 1000;
const out = (p) => [r3(p.x), r3(p.y), r3(p.z)], num = (n, lo = -200, hi = 200) => { if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error('not a number'); return Math.min(hi, Math.max(lo, n)); };
const vec = (a, most = 200) => new Vector3(num(a[0]), num(a[1]), num(a[2])).clampLength(0, most), how = (n) => HOWS[n] || 'shot', whole = (n) => Math.floor(num(n, 0, 65535));
// What the host's worms do that the others should see and hear: how to write it down and how to read it back.
const EVENTS = {
  dirt: [(d) => [out(d.pos), r2(d.size)], (a) => ({ pos: vec(a[0]), size: num(a[1], 0, 6) })], trail: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })], rumble: [(d) => [out(d.pos), r2(d.size)], (a) => ({ pos: vec(a[0]), size: num(a[1], 0, 6) })],
  emerge: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })], screech: [(d) => [out(d.pos), d.w.r], (a) => ({ pos: vec(a[0]), w: { r: num(a[1], 0, 1) } })], roar: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })], thud: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })],
  chip: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })], thaw: [(d) => [out(d.pos)], (a) => ({ pos: vec(a[0]) })], press: [(d) => [out(d.pos), out(d.at)], (a) => ({ pos: vec(a[0]), at: vec(a[1]) })], crack: [(d) => [out(d.pos), r2(d.r)], (a) => ({ pos: vec(a[0]), r: num(a[1], 0, 6) })],
  blood: [(d) => [out(d.pos), out(d.dir), Math.round(d.count), r2(d.speed)], (a) => ({ pos: vec(a[0]), dir: vec(a[1], 1), count: num(a[2], 0, 40), speed: num(a[3], 0, 8) })],
  sac: [(d) => [d.w.id, d.w.sacs.findIndex((s) => s.pos.distanceTo(d.pos) < 1e-6), out(d.pos), HOWS.indexOf(d.how)], (a) => ({ id: whole(a[0]), i: whole(a[1]), pos: vec(a[2]), how: how(a[3]) })],
  boss: [(d) => [BOSSES.indexOf(d.w.def)], (a) => ({ w: { def: BOSSES[whole(a[0])] || BOSSES[0] } })], bossdown: [(d) => [d.w.id, out(d.w.head)], (a) => ({ w: { id: whole(a[0]), head: vec(a[1]) } })],
  spit: [(d) => [out(d.pos), d.glob.id, out(d.glob.v), d.glob.damage, d.glob.r], (a) => ({ pos: vec(a[0]), glob: { id: whole(a[1]), p: vec(a[0]), v: vec(a[2], 60), damage: num(a[3], 0, 60), r: num(a[4], 0.02, 0.3), t: 0 } })],
  phase: [(d) => [d.n, d.boss ? 1 : 0], (a) => ({ n: whole(a[0]), boss: !!a[1] })], cleared: [(d) => [d.n, d.boss ? 1 : 0], (a) => ({ n: whole(a[0]), boss: !!a[1] })], wiped: [(d) => [d.n], (a) => ({ n: whole(a[0]) })],
  kill: [(d) => [d.w.id, d.how, d.k || 0, d.by, [...(d.helped || [])], d.dir ? out(d.dir) : 0, d.fling ? out(d.fling) : 0, d.ice ? 1 : 0], (a) => ({ id: whole(a[0]), how: String(a[1]).slice(0, 8), k: whole(a[2]), by: whole(a[3]), helped: new Set(Array.isArray(a[4]) ? a[4].slice(0, 20) : []), dir: a[5] ? vec(a[5], 1) : null, fling: a[6] ? vec(a[6], 16) : null, ice: !!a[7] })],
};
// What players do that the others should see: how to read it back.
const ACTS = {
  shot: (d) => ({ id: d.id, from: vec(d.from), to: d.to.slice(0, 8).map((p) => vec(p)) }), rocket: (d) => ({ p: vec(d.p), v: vec(d.v, 60) }), toss: (d) => ({ id: d.id, n: whole(d.n), p: vec(d.p), v: vec(d.v, 30) }),
  set: (d) => ({ id: d.id, n: whole(d.n), p: vec(d.p), up: vec(d.up, 1), yaw: num(d.yaw, -7, 7), r: num(d.r, 0, 20), secs: num(d.secs, 0, 60) }), gone: (d) => ({ n: whole(d.n) }),
  boom: (d) => ({ pos: vec(d.pos), radius: num(d.radius, 0, 8) }), chill: (d) => ({ pos: vec(d.pos), radius: num(d.radius, 0, 6), secs: num(d.secs, 0, 10) }), quake: (d) => ({ pos: vec(d.pos), radius: num(d.radius, 0, 6) }), zap: (d) => ({ at: d.at.slice(0, 10).map((p) => vec(p)) }), hook: (d) => ({ p: d.p ? vec(d.p) : null }),
  dead: (d) => ({ pos: vec(d.pos) }), bite: (d) => ({ pos: vec(d.pos) }),
};
/** Turns the other machine's clock into ours, without jumping about when messages arrive unevenly. */
class Clock { local(t, now) { const off = now - t; if (this.off === undefined || Math.abs(off - this.off) > 0.6) this.off = off; else this.off += (off - this.off) * 0.08; return t + this.off; } }
/** Which moment to show. When messages were lost it waits at the last one it has, and then catches up by going a little faster, so nobody hops. After a long gap it starts afresh and says so. */
class Playhead { to(goal, now, newest) { const dt = Math.max(0, now - (this.now ?? now)), late = goal - (this.t ?? goal) - dt; this.now = now; const fresh = this.t === undefined || Math.abs(late) > 0.8; this.t = Math.min(newest, fresh ? goal : this.t + dt * (1 + Math.min(0.35, Math.max(-0.35, late * 4)))); return fresh; } }
const between = (queue, now) => { while (queue.length > 2 && queue[1].at < now) queue.shift(); const A = queue[0], B = queue[1] || A; return [A, B, B === A ? 0 : Math.min(1, Math.max(0, (now - A.at) / (B.at - A.at || 1)))]; };

export class Coop {
  /** hooks: { event(name, data), act(slot, name, data), joined(slot), left(slot), look(slot, look), drop() } */
  constructor(swarm, fight, link, hooks, now = () => performance.now() / 1000) {
    Object.assign(this, { swarm, fight, link, hooks, now }); this.peers = new Map(); this.looks = new Map(); this.news = []; this.hits = new Map(); this.acc = 0; this.world = []; this.clock = new Clock(); this.head = new Playhead(); this.ready = new Set(); this.votes = [0, 0]; this.heard = now();
    swarm.slot = link.slot; swarm.puppet = link.role === 'guest'; swarm.tell = (n, d) => this.#tell(n, d);
  }
  get host() { return this.link.role === 'host'; }
  get rate() { const n = this.peers.size + 1; return n > 14 ? 1 / 10 : n > 8 ? 1 / 12 : 1 / 15; }
  get size() { return this.peers.size + 1; }
  /** Everyone else, as the worms see them. */
  others() { return [...this.peers.values()].filter((p) => p.pose).map((p) => p.body); }
  stop() { this.swarm.puppet = false; this.swarm.tell = () => {}; this.swarm.slot = 0; for (const w of this.swarm.live) w.owner = null; }

  #peer(slot) {
    let p = this.peers.get(slot); if (!p) { p = { slot, queue: [], clock: new Clock(), pose: null, body: { slot, remote: true, head: new Vector3(), vel: new Vector3(), yaw: 0, alive: false, down: false, strength: 1, hands: [{ pos: new Vector3() }, { pos: new Vector3() }] } }; this.peers.set(slot, p); this.hooks.joined?.(slot); } return p;
  }
  #posed(p, pose, at) {
    const b = p.body, dt = p.queue.length ? at - p.queue[p.queue.length - 1].at : 0; if (dt > 0.02) b.vel.lerp(new Vector3().copy(pose.head).sub(b.head).divideScalar(dt).clampLength(0, 12), 0.5); b.head.copy(pose.head); const f = new Vector3(0, 0, -1).applyQuaternion(pose.hq); b.yaw = Math.atan2(-f.x, -f.z); b.alive = pose.up && !pose.down; b.down = pose.down; pose.hands.forEach((h, i) => b.hands[i].pos.copy(h)); p.pose = pose; p.at = this.now(); p.queue.push({ at, pose }); if (p.queue.length > 12) p.queue.shift();
  }
  /** Where to draw another player this very moment. */
  shown(p) {
    if (!p.queue.length) return null; const now = this.now(); (p.head ??= new Playhead()).to(now - this.#lag(), now, p.queue.at(-1).at); const [A, B, k] = between(p.queue, p.head.t), a = A.pose, b = B.pose, s = p.show ??= { head: new Vector3(), hq: b.hq.clone(), hands: [new Vector3(), new Vector3()], quats: [b.quats[0].clone(), b.quats[1].clone()] };
    s.head.lerpVectors(a.head, b.head, k); s.hq.slerpQuaternions(a.hq, b.hq, k); for (const i of [0, 1]) { s.hands[i].lerpVectors(a.hands[i], b.hands[i], k); s.quats[i].slerpQuaternions(a.quats[i], b.quats[i], k); } s.fingers = b.fingers; s.held = b.held; s.flame = b.flame; s.down = b.down; s.up = b.up; s.hp = b.hp; return s;
  }
  #lag() { return this.rate * (this.host ? 1.5 : 1.8) + 0.03; }

  // ---- what this machine tells the others ---------------------------------------
  /** Something this player did to a worm. */
  #tell(name, d) {
    if (this.host) { if (name === 'gone') this.link.all({ t: 'x', id: d.id }); return; }
    if (name === 'hit') { const key = [d.w.id, d.how, d.sac ?? -1].join(), h = this.hits.get(key); const P = d.push; if (h) { h[2] += d.damage; h[1] = d.k; if (P?.v) h[6] = out(P.v); h[7] = Math.max(h[7], r2(P?.daze || 0)); } else this.hits.set(key, [d.w.id, d.k, d.damage, HOWS.indexOf(d.how), d.dir ? out(d.dir) : 0, d.sac ?? -1, P?.v ? out(P.v) : 0, r2(P?.daze || 0)]); return; }
    this.#flush(); const id = d.w ? d.w.id : d.id; this.link.send(0, name === 'grab' ? { t: 'g', id } : name === 'free' ? { t: 'f', id, v: out(d.vel), s: r2(d.hurl) } : name === 'rip' ? { t: 'r', id, k: d.k, d: d.dir ? out(d.dir) : 0 } : name === 'bit' ? { t: 'b', id } : { t: 'x', id });
  }
  #flush() { if (!this.hits.size) return; const h = [...this.hits.values()].map((q) => [q[0], q[1], r2(Math.min(q[2], 5000)), ...q.slice(3)]); this.hits.clear(); this.link.send(0, { t: 'h', h }); }
  /** Something the host's worms did. */
  event(name, d) { if (!this.host || !EVENTS[name] || !this.peers.size) return; const by = name === 'kill' ? d.by : this.swarm.by ?? this.link.slot; if (this.news.length < 400) this.news.push([name, by, ...EVENTS[name][0](d)]); }
  /** Something to look at: a shot, a bomb, an explosion, a death. */
  act(name, data) { const m = { t: 'a', a: [name, data] }; this.host ? this.link.all({ ...m, s: this.link.slot }) : this.link.send(0, m); }
  wear(look) { this.look = look; this.host ? this.link.all({ t: 'l', s: this.link.slot, look }) : this.link.send(0, { t: 'l', look }); }
  /** Votes to start the next phase early. */
  vote() { if (!this.host) { this.link.send(0, { t: 'y' }); return; } this.ready.add(this.link.slot); this.#count(); }
  #count() { const all = [this.link.slot, ...this.peers.keys()], n = all.filter((s) => this.ready.has(s)).length; this.votes = [n, all.length]; if (this.fight.state !== 'break') { this.ready.clear(); return; } if (n * 2 > all.length) { this.ready.clear(); this.votes = [0, all.length]; this.fight.skip(); } this.link.all({ t: 'v', n: this.votes[0] }); }

  // ---- every frame --------------------------------------------------------------------
  /** Before the worms move: catch up with what has arrived. */
  before() {
    if (this.host) { for (const w of this.swarm.live) if (w.owner !== null && !this.peers.has(w.owner)) this.#letGo(w); return; }
    if (!this.world.length) return; const S = this.swarm, now = this.now(), head = this.head, seen = head.t !== undefined; if (head.to(now - this.#lag(), now, this.world.at(-1).at) && seen) for (const w of S.live) w.soft = Math.max(w.soft || 0, 0.4); const [A, B, k] = between(this.world, head.t); this.fight.follow(B.fight);
    for (const [id, b] of B.worms) {
      if (S.gone.has(id)) continue; const from = A.worms.get(id), a = from && from.seg[0].distanceTo(b.seg[0]) < 2 ? from : b; let w = S.find(id); if (!w) w = S.mirror(id, b.boss ? 'boss' : b.kind, defOf(b.kind));
      w.to.forEach((g, i) => g.lerpVectors(a.seg[i], b.seg[i], k)); if (!w.shown) { w.shown = true; w.seg.forEach((s, i) => s.copy(w.to[i])); w.prev.forEach((s, i) => s.copy(w.to[i])); }
      w.missing = 0; w.hp = b.hp; w.prey = b.prey === this.link.slot ? this.swarm.me : this.peers.get(b.prey)?.body || null; if (w.held || w.loose > 0) continue; if (w.state !== b.state) { w.set(b.state); if (b.state === 'dying') w.bang = undefined; if (b.state === 'ice') w.ice = 1; } w.open += (b.open - w.open) * 0.3; w.flash = Math.max(w.flash, b.flash); if (b.boss) w.slow = b.slow; if (b.boss) w.sacs.forEach((s, i) => { s.alive = !!(b.sacs & 1 << i); if (!s.alive) s.hand = undefined; });
    }
    for (const w of [...S.live]) if (!B.worms.has(w.id) && w.shown && (w.missing = (w.missing || 0) + 1) > 20) S.forget(w);
  }
  /** After everything moved: send it out. pose: this player's own body, or null while it has none. */
  after(dt, pose) {
    this.acc += dt; if (this.acc < this.rate || !pose) return; this.acc = Math.min(this.acc - this.rate, this.rate); const t = Math.round(this.now() * 1000);
    if (!this.host) { this.#flush(); this.link.quick(packPose(t, pose, this.swarm.live.filter((w) => w.held && !w.boss).slice(0, 2))); return; }
    if (this.news.length) { this.link.all({ t: 'e', e: this.news }); this.news = []; } if (!this.peers.size) return;
    const people = new Map([[this.link.slot, pose]]); for (const p of this.peers.values()) if (p.pose) people.set(p.slot, p.pose);
    const place = (P) => !P || P.lure ? NOBODY : P.remote ? P.slot : this.link.slot; this.link.quick(packWorld(t, this.fight, people, this.swarm.live.slice(0, 90), place));
  }

  // ---- what arrives -----------------------------------------------------------------------
  /** Bytes from another machine. Anything that makes no sense is dropped. */
  bytes(slot, buf) {
    let m; try { m = unpack(buf); } catch { return; } const now = this.now();
    if (this.host) {
      if (m.kind !== POSE || !this.peers.has(slot)) return; const p = this.#peer(slot); this.#posed(p, m.pose, p.clock.local(m.time, now));
      for (const g of m.worms) { const w = this.swarm.find(g.id); if (w && w.owner === slot && KINDS.indexOf(w.type) === KINDS.indexOf(g.kind)) g.seg.forEach((s, i) => w.to[i].copy(s)); } return;
    }
    if (m.kind === POSE || this.last !== undefined && m.time <= this.last) return; this.last = m.time; this.heard = now; const at = this.clock.local(m.time, now);
    for (const [s, pose] of m.people) if (s !== this.link.slot && s < 64) this.#posed(this.#peer(s), pose, at); for (const s of this.peers.keys()) if (!m.people.has(s) && now - (this.peers.get(s).at ?? now) > 1.5) this.left(s);
    this.world.push({ at, fight: m.fight, worms: new Map(m.worms.map((w) => [w.id, w])) }); if (this.world.length > 12) this.world.shift();
  }
  message(slot, m) { try { this.host ? this.#fromGuest(slot, m) : this.#fromHost(m); } catch { /* badly made: ignore it */ } }
  /** Host only: somebody came in. */
  join(slot) { this.#peer(slot); const looks = [...this.looks]; if (this.look) looks.push([this.link.slot, this.look]); this.link.send(slot, { t: 'w', looks }); }
  left(slot) { if (!this.peers.has(slot)) return; if (this.host) for (const w of this.swarm.live) if (w.owner === slot) this.#letGo(w); this.peers.delete(slot); this.looks.delete(slot); this.ready.delete(slot); this.hooks.left?.(slot); if (this.host) this.link.all({ t: 'q', s: slot }); }
  #letGo(w) { w.owner = null; w.prev.forEach((p, i) => p.copy(w.seg[i])); w.v.set(0, 0, 0); w.hurl = 0; w.set('thrown'); }
  #look(slot, look) { look = cleanLook(look); this.looks.set(slot, look); this.hooks.look?.(slot, look); return look; }

  #fromGuest(slot, m) {
    if (!this.peers.has(slot)) return; const S = this.swarm, w = m.id === undefined ? null : S.find(whole(m.id)), as = (f) => { S.by = slot; try { f(); } finally { S.by = null; } };
    if (m.t === 'h') for (const [id, k, damage, h, dir, sac, fl, dz] of m.h.slice(0, 60)) { const o = S.find(whole(id)); if (!o || o.state === 'under') continue; const d = num(damage, 0, 5000), i = Math.min(o.seg.length - 1, whole(k)); as(() => { const s = o.sacs[sac]; if (s) S.hurtSac(o, s, how(h) === 'rip' ? 1e9 : d, how(h)); else if (sac < 0) S.hurt(o, d, o.seg[i].clone(), i, how(h), dir ? vec(dir, 1) : undefined, fl || dz ? { v: fl ? vec(fl, 16) : null, daze: num(dz || 0, 0, 3) } : null); }); }
    else if (m.t === 'g') { if (!w || w.boss || w.owner !== null || w.held || w.state === 'under' || w.state === 'warn') { this.link.send(slot, { t: 'd', id: m.id }); return; } w.owner = slot; w.to = w.seg.map((s) => s.clone()); w.set('held'); S.emit('grabbed', { w, pos: w.head }); }
    else if (m.t === 'f' && w?.owner === slot) { this.#letGo(w); w.v.copy(vec(m.v, 14)); w.hurl = num(m.s, 0, 3); w.thrower = slot; }
    else if (m.t === 'r' && w?.owner === slot) { w.owner = null; w.dirRip = m.d ? vec(m.d, 1) : new Vector3(1, 0, 0); S.kill(w, 'rip', whole(m.k), slot); }
    else if (m.t === 'b' && w?.prey?.slot === slot) { if (w.state === 'strike' || w.state === 'swoop') w.bit = true; else w.cool = Math.max(w.cool, 1.2); }
    else if (m.t === 'x') { const g = S.globs.find((q) => q.id === m.id); if (g) { S.globs = S.globs.filter((q) => q !== g); S.emit('splat', { pos: g.p }); } this.link.all({ t: 'x', id: whole(m.id) }, slot); }
    else if (m.t === 'a') { const [name, d] = this.#act(m.a); as(() => this.#felt(name, d)); this.hooks.act?.(slot, name, d); this.link.all({ t: 'a', s: slot, a: m.a }, slot); }
    else if (m.t === 'l') this.link.all({ t: 'l', s: slot, look: this.#look(slot, m.look) }, slot); else if (m.t === 'y') { this.ready.add(slot); this.#count(); }
  }
  #fromHost(m) {
    const S = this.swarm, me = this.link.slot;
    if (m.t === 'e') for (const [name, by, ...a] of m.e.slice(0, 500)) try {
      if (!Object.hasOwn(EVENTS, name)) continue; const d = EVENTS[name][1](a);
      if (name === 'kill') { S.gone.add(d.id); const w = S.find(d.id); if (!w) continue; if (d.dir) w.dirRip = d.dir; w.fling = d.fling; if (d.ice) w.state = 'ice'; else if (w.state === 'ice') w.state = 'chase'; S.kill(w, d.how, d.k, d.by, d.helped); }
      else if (name === 'sac') { const w = S.find(d.id), s = w?.sacs[d.i]; if (s) { s.alive = false; s.hand = undefined; } this.hooks.event('sac', { ...d, by }); }
      else if (name === 'bossdown') { const w = S.find(d.w.id); if (w) { w.set('dying'); w.bang = undefined; } this.hooks.event(name, d); }
      else if (name === 'spit') { if (S.globs.length < 60) S.globs.push(d.glob); this.hooks.event(name, d); } else if (name === 'blood' && by === me) continue;       // you already saw that one
      else { if (name === 'crack') S.domes = S.domes.filter((o) => o.p.distanceTo(d.pos) > 0.5); if (name === 'wiped') { const ids = S.live.map((w) => w.id); S.clear(); for (const id of ids) S.gone.add(id); } this.hooks.event(name, d); }
    } catch { /* skip one bad event */ }
    else if (m.t === 'w') for (const [s, look] of m.looks.slice(0, 40)) this.#look(whole(s), look); else if (m.t === 'l') { if (m.s !== me) this.#look(whole(m.s), m.look); } else if (m.t === 'q') this.left(m.s);
    else if (m.t === 'd') { const w = S.find(m.id); if (w?.held) { S.snatch(w); this.hooks.drop?.(); } } else if (m.t === 'x') S.globs = S.globs.filter((g) => g.id !== m.id); else if (m.t === 'a') { if (m.s !== me) { const [name, d] = this.#act(m.a); this.#felt(name, d); this.hooks.act?.(whole(m.s), name, d); } } else if (m.t === 'v') this.votes = [whole(m.n), this.size];
  }
  /** Checks what another player says they did before anything is drawn. */
  #act([name, d]) {
    if (!Object.hasOwn(ACTS, name)) throw new Error('unknown act'); if ('id' in d && !Object.hasOwn(WEAPONS, d.id)) throw new Error('unknown thing'); return [name, ACTS[name](d)];
  }
  /** Some of what players do the worms notice: a dome stands on every machine, bait and frost only matter where the worms are run. */
  #felt(name, d) { const S = this.swarm; if (name === 'set' && d.id === 'dome' && S.domes.length < 12) S.dome(d.p, d.r, d.secs); else if (!this.host) return; else if (name === 'set' && d.id === 'bait' && S.lures.length < 12) S.lure(d.p, d.r, d.secs); else if (name === 'chill') S.chill(d.pos, d.radius, d.secs); }
  /** The lobby has a new host: either this machine, or one it has just connected to. */
  relink(link) {
    this.link = link; const S = this.swarm; S.slot = link.slot; S.puppet = !this.host; this.world = []; this.last = undefined; this.clock = new Clock(); this.head = new Playhead(); this.news = []; this.hits.clear(); this.ready.clear(); this.heard = this.now();
    if (this.host) this.fight.takeOver(); else { S.clear(); this.fight.guest = true; } for (const s of [...this.peers.keys()]) { this.peers.delete(s); this.hooks.left?.(s, true); }
  }
}
