// The small, quick messages of a lobby, packed into bytes: where everybody is, and where every worm is.
// A full lobby of 20 with 30 worms fits in about 2.5 kilobytes.
import { Vector3, Quaternion } from 'three';
import { WORMS, BOSSES, MODES } from './phases.js';
import { WEAPONS } from './arsenal.js';

export const KINDS = [...Object.keys(WORMS), ...BOSSES], STATES = ['emerge', 'chase', 'windup', 'rear', 'strike', 'recoil', 'thrown', 'dive', 'under', 'warn', 'held', 'charge', 'dig', 'rise', 'dying', 'fly', 'swoop', 'limp', 'ice'], MODE_IDS = Object.keys(MODES);
export const defOf = (kind) => typeof kind === 'string' ? WORMS[kind] : kind;
export const HELD = ['', ...Object.keys(WEAPONS)], POSE = 1, WORLD = 2, NOBODY = 255;
const far = 500, clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n)), step = (def) => def.r * (def.charges ? 1.25 : 1.9) * 2.6 / 127;

class Pack {
  constructor(size = 32768) { this.b = new Uint8Array(size); this.v = new DataView(this.b.buffer); this.o = 0; }
  u8(n) { this.v.setUint8(this.o++, clamp(Math.round(n), 0, 255)); } u16(n) { this.v.setUint16(this.o, clamp(Math.round(n), 0, 65535)); this.o += 2; } u32(n) { this.v.setUint32(this.o, n >>> 0); this.o += 4; }
  i16(n) { this.v.setInt16(this.o, clamp(Math.round(n), -32768, 32767)); this.o += 2; } i8(n) { this.v.setInt8(this.o++, n); }
  at(p) { this.i16(p.x * far); this.i16(p.y * far); this.i16(p.z * far); }
  /** A rotation in four bytes: the biggest part is left out and worked out again from the other three. */
  turn(q) { const c = [q.x, q.y, q.z, q.w]; let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(c[i]) > Math.abs(c[m])) m = i; const s = c[m] < 0 ? -1 : 1; let n = m; for (let i = 0; i < 4; i++) if (i !== m) n = n * 1024 + clamp(Math.round((c[i] * s * Math.SQRT1_2 * 2 + 1) * 511.5), 0, 1023); this.u32(n); }
  done() { return this.b.slice(0, this.o); }
}
class Unpack {
  constructor(buf) { this.v = new DataView(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength); this.o = 0; }
  u8() { return this.v.getUint8(this.o++); } u16() { this.o += 2; return this.v.getUint16(this.o - 2); } u32() { this.o += 4; return this.v.getUint32(this.o - 4); } i16() { this.o += 2; return this.v.getInt16(this.o - 2); } i8() { return this.v.getInt8(this.o++); }
  at() { return new Vector3(this.i16() / far, this.i16() / far, this.i16() / far); }
  turn() { const n = this.u32(), m = n >>> 30, p = [(n >>> 20) & 1023, (n >>> 10) & 1023, n & 1023].map((k) => (k / 511.5 - 1) * Math.SQRT1_2); let k = 0; const c = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) if (i !== m) c[i] = p[k++]; c[m] = Math.sqrt(Math.max(0, 1 - c[0] ** 2 - c[1] ** 2 - c[2] ** 2)); return new Quaternion(...c); }
}

// pose: { head, hq, hands: [2], quats: [2], fingers: [2][3], held: [2 weapon ids], up, down, flame, hp }
function putPose(p, s) {
  p.u8((s.up ? 1 : 0) | (s.down ? 2 : 0) | (s.flame ? 4 : 0)); p.u8(clamp(s.hp, 0, 1) * 255); p.at(s.head); p.turn(s.hq); for (const id of s.held) p.u8(Math.max(0, HELD.indexOf(id || '')));
  for (const i of [0, 1]) { const h = s.hands[i]; p.i16((h.x - s.head.x) * 4000); p.i16((h.y - s.head.y) * 4000); p.i16((h.z - s.head.z) * 4000); p.turn(s.quats[i]); for (const f of s.fingers[i]) p.u8(f * 255); }
}
function getPose(p) {
  const f = p.u8(), s = { up: !!(f & 1), down: !!(f & 2), flame: !!(f & 4), hp: p.u8() / 255, head: p.at(), hq: p.turn(), hands: [], quats: [], fingers: [] }; s.held = [HELD[p.u8()] || '', HELD[p.u8()] || ''];
  for (const i of [0, 1]) { s.hands[i] = new Vector3(p.i16(), p.i16(), p.i16()).divideScalar(4000).add(s.head); s.quats[i] = p.turn(); s.fingers[i] = [p.u8() / 255, p.u8() / 255, p.u8() / 255]; } return s;
}
/** Each piece of a worm is stored as the step from the piece before it. */
function putWorm(p, w, prey) {
  const kind = w.boss ? KINDS.indexOf(w.def) : KINDS.indexOf(w.type), k = step(w.def), at = w.seg[0].clone(); p.u16(w.id); p.u8(kind); p.u8(STATES.indexOf(w.state)); p.u8(prey); p.u8(w.hp > 0 ? Math.max(1, w.hp / w.maxHp * 255) : 0); p.u8(Math.round(clamp(w.flash, 0, 1) * 15) * 16 + Math.round(clamp(w.open, 0, 1) * 15)); if (w.boss) p.u8(w.sacs.reduce((n, s, i) => n | (s.alive ? 1 << i : 0), w.slow > 0 ? 128 : 0));
  p.at(at); at.set(Math.round(at.x * far) / far, Math.round(at.y * far) / far, Math.round(at.z * far) / far);
  for (let i = 1; i < w.seg.length; i++) for (const a of ['x', 'y', 'z']) { const n = clamp(Math.round((w.seg[i][a] - at[a]) / k), -127, 127); p.i8(n); at[a] += n * k; }
}
function getWorm(p) {
  const w = { id: p.u16(), kind: KINDS[p.u8()], state: STATES[p.u8()], prey: p.u8(), hp: p.u8() / 255 }, f = p.u8(); if (!w.kind || !w.state) throw new Error('unknown worm'); w.flash = (f >> 4) / 15; w.open = (f & 15) / 15; w.boss = typeof w.kind !== 'string'; w.sacs = w.boss ? p.u8() : 0; w.slow = w.sacs & 128 ? 0.3 : 0;
  const def = defOf(w.kind), k = step(def), at = p.at(); w.seg = [at.clone()]; for (let i = 1; i < def.segs; i++) { at.x += p.i8() * k; at.y += p.i8() * k; at.z += p.i8() * k; w.seg.push(at.clone()); } return w;
}
const pack = new Pack();
/** A guest's own body, and any worm it is holding. */
export function packPose(time, pose, worms) { pack.o = 0; pack.u8(POSE); pack.u32(time); putPose(pack, pose); pack.u8(worms.length); for (const w of worms) putWorm(pack, w, NOBODY); return pack.done(); }
/** Everything, from the machine that runs the worms. people: Map of place in the lobby to pose. */
export function packWorld(time, fight, people, worms, placeOf) {
  pack.o = 0; pack.u8(WORLD); pack.u32(time); pack.u16(fight.phase); pack.u8((fight.state === 'fight' ? 1 : 0) | Math.max(0, MODE_IDS.indexOf(fight.mode)) << 1); pack.u8(fight.timer * 4); pack.u16(fight.left); pack.u8(fight.plan?.boss ? 1 : 0);
  pack.u8(people.size); for (const [slot, s] of people) { pack.u8(slot); putPose(pack, s); } pack.u8(worms.length); for (const w of worms) putWorm(pack, w, placeOf(w.prey)); return pack.done();
}
/** Throws on anything malformed. */
export function unpack(buf) {
  const p = new Unpack(buf), kind = p.u8(), time = p.u32() / 1000;
  if (kind === POSE) { const pose = getPose(p), n = p.u8(); if (n > 2) throw new Error('too many worms'); return { kind, time, pose, worms: Array.from({ length: n }, () => getWorm(p)) }; }
  if (kind !== WORLD) throw new Error('unknown message'); const phase = p.u16(), f = p.u8(), fight = { phase, state: f & 1 ? 'fight' : 'break', mode: MODE_IDS[f >> 1] || 'medium', timer: p.u8() / 4, left: p.u16(), boss: !!p.u8() }, people = new Map(); for (let n = p.u8(); n > 0; n--) people.set(p.u8(), getPose(p));
  return { kind, time, fight, people, worms: Array.from({ length: p.u8() }, () => getWorm(p)) };
}
