// Collision world built from signed distance shapes. Distances make sphere sweeps
// cheap, exact and free of the tunnelling you get from thin triangle meshes.
import { Vector3, Quaternion } from 'three';
import { ground, WALL_RADIUS, CLIFF_START } from './terrain.js';

export const MAT = {
  earth: { name: 'earth', grip: true },
  wood: { name: 'wood', grip: true },
  stone: { name: 'stone', grip: true },
  fungus: { name: 'fungus', grip: true },
  bouncy: { name: 'fungus', grip: true, bounce: 1 },
  cliff: { name: 'stone', grip: false, slick: true },   // the edge of the world
};
const CELL = 3, REACH = 0.6;
const terrainShape = { mat: MAT.earth }, cliffShape = { mat: MAT.cliff }, wallShape = { mat: MAT.cliff };
const g = {}, q = new Vector3(), qi = new Quaternion();

export class World {
  constructor() { this.cells = new Map(); this.shapes = []; }

  /** Tapered capsule: trunks, branches, logs, roots. */
  cone(a, b, ra, rb, mat = MAT.wood) {
    const d = b.clone().sub(a), r = Math.max(ra, rb);
    return this.#add({ a: a.clone(), d, len2: d.lengthSq() || 1e-9, ra, rb, mat,
      min: a.clone().min(b).subScalar(r), max: a.clone().max(b).addScalar(r),
      dist(x, y, z) {
        x -= this.a.x; y -= this.a.y; z -= this.a.z;
        const t = Math.min(1, Math.max(0, (x * d.x + y * d.y + z * d.z) / this.len2));
        return Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t) - (ra + (rb - ra) * t);
      } });
  }
  /** Oriented box: planks and platforms. */
  box(center, quat, half, mat = MAT.wood) {
    const inv = quat.clone().invert(), e = new Vector3(), min = center.clone(), max = center.clone();
    for (let i = 0; i < 8; i++) {
      e.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z).applyQuaternion(quat).add(center);
      min.min(e); max.max(e);
    }
    return this.#add({ mat, min, max, dist(x, y, z) {
      q.set(x, y, z).sub(center).applyQuaternion(inv);
      const dx = Math.abs(q.x) - half.x, dy = Math.abs(q.y) - half.y, dz = Math.abs(q.z) - half.z;
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
    } });
  }
  /** Convex hull from a triangle geometry in world space: rocks, caps, monoliths. */
  hull(geometry, mat = MAT.stone) {
    const p = geometry.attributes.position, planes = [], a = new Vector3(), b = new Vector3(), c = new Vector3();
    const min = new Vector3(1e9, 1e9, 1e9), max = min.clone().negate();
    for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); min.min(a); max.max(a); }
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
      b.cross(c); if (b.lengthSq() < 1e-10) continue; b.normalize();
      const w = b.dot(a);
      let same = false;
      for (let k = 0; k < planes.length; k += 4)
        if (planes[k] * b.x + planes[k + 1] * b.y + planes[k + 2] * b.z > 0.9999 && Math.abs(planes[k + 3] - w) < 1e-3) { same = true; break; }
      if (!same) planes.push(b.x, b.y, b.z, w);
    }
    const f = new Float32Array(planes);
    return this.#add({ mat, min, max, dist(x, y, z) {
      let m = -1e9;
      for (let k = 0; k < f.length; k += 4) { const s = f[k] * x + f[k + 1] * y + f[k + 2] * z - f[k + 3]; if (s > m) m = s; }
      return m;
    } });
  }
  #add(s) {
    this.shapes.push(s);
    for (let i = Math.floor((s.min.x - REACH) / CELL); i <= Math.floor((s.max.x + REACH) / CELL); i++)
      for (let j = Math.floor((s.min.z - REACH) / CELL); j <= Math.floor((s.max.z + REACH) / CELL); j++) {
        const k = i * 4096 + j; let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(s);
      }
    return s;
  }

  /** Distance to the nearest surface (capped at REACH); this.hit is that surface. */
  dist(x, y, z) {
    const r = Math.hypot(x, z);
    ground(x, z, g);
    let best = (y - g.h) * g.ny;
    this.hit = r > CLIFF_START - 1 && g.ny < 0.72 ? cliffShape : terrainShape;
    if (WALL_RADIUS - r < best) { best = WALL_RADIUS - r; this.hit = wallShape; }
    if (best > REACH) best = REACH;
    const list = this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (list) for (const s of list) {
      if (x < s.min.x - best || x > s.max.x + best || y < s.min.y - best || y > s.max.y + best || z < s.min.z - best || z > s.max.z + best) continue;
      const d = s.dist(x, y, z);
      if (d < best) { best = d; this.hit = s; }
    }
    return best;
  }
  /** Distance to the nearest thing that stands on the ground, leaving out the ground itself. Capped at REACH. */
  solid(x, y, z) {
    let best = REACH; for (const s of this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []) if (y > s.min.y - best && y < s.max.y + best) best = Math.min(best, s.dist(x, y, z)); return best;
  }
  /** Which way leads away from that thing. */
  away({ x, y, z }, out) {
    const e = 0.01; out.set(this.solid(x + e, y, z) - this.solid(x - e, y, z), this.solid(x, y + e, z) - this.solid(x, y - e, z), this.solid(x, y, z + e) - this.solid(x, y, z - e));
    return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize();
  }
  normal(p, out) {
    const e = 0.004, { x, y, z } = p;
    const a = this.dist(x + e, y - e, z - e), b = this.dist(x - e, y - e, z + e), c = this.dist(x - e, y + e, z - e), d = this.dist(x + e, y + e, z + e);
    out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
    return out.lengthSq() < 1e-14 ? out.set(0, 1, 0) : out.normalize();
  }
  /**
   * Moves a sphere from `from` towards `to`, stopping at the first surface.
   * Writes the end position to `out`; returns the surface hit or null.
   */
  sweep(from, to, radius, out) {
    const SKIN = 0.002;
    let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    out.copy(from);
    if (len < 1e-7) { const d = this.dist(from.x, from.y, from.z); return d < radius + SKIN ? this.hit : null; }
    dx /= len; dy /= len; dz /= len;
    let t = 0, d = this.dist(out.x, out.y, out.z) - radius;
    if (d < SKIN) {            // resting on something: only blocked if moving into it
      const hit = this.hit;
      this.normal(out, nrm);
      if (nrm.x * dx + nrm.y * dy + nrm.z * dz < -1e-4) return hit;
      t = Math.min(len, SKIN * 2);
    }
    for (let i = 0; i < 96 && t < len; i++) {
      out.set(from.x + dx * t, from.y + dy * t, from.z + dz * t);
      d = this.dist(out.x, out.y, out.z) - radius;
      if (d < SKIN) {
        const hit = this.hit;
        this.normal(out, nrm);
        if (nrm.x * dx + nrm.y * dy + nrm.z * dz < -1e-4) { t = Math.max(0, t - SKIN); out.set(from.x + dx * t, from.y + dy * t, from.z + dz * t); return hit; }
        d = SKIN * 2;
      }
      t += Math.min(d * 0.85 + 0.0005, 0.12);
    }
    out.copy(to);
    return null;
  }
  /** Pushes a sphere out of everything it overlaps. onHit(normal, surface). */
  pushOut(p, radius, onHit) {
    let moved = false;
    for (let i = 0; i < 6; i++) {
      const d = this.dist(p.x, p.y, p.z) - radius;
      if (d >= 0) break;
      const s = this.hit;
      this.normal(p, nrm);
      p.addScaledVector(nrm, -d + 0.0005);
      onHit?.(nrm, s); moved = true;
    }
    return moved;
  }
}
const nrm = new Vector3();
