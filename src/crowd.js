// Worms are solid. Every frame, any two bodies that overlap push each other apart, and one that is blocked climbs over the
// other, so a swarm shoves, crosses and heaps up instead of sinking into itself.
// Each worm keeps the track it crawls along; `raw` is how far every part of it is lifted or shoved out of that track, and
// `off` follows that softly: it is what you see, so a heap heaves and slides instead of trembling.
import { Vector3 } from 'three';
import { heightAt } from './terrain.js';
const MAX = 1400, PAIRS = 9000, TABLE = 4096, CELL = 0.36, F = () => new Float32Array(MAX), X = F(), Y = F(), Z = F(), R = F(), TX = F(), TY = F(), TZ = F(), HALF = F(), M = F(), OX = F(), OY = F(), OZ = F(), UP = new Uint8Array(MAX), who = new Int16Array(MAX), part = new Int16Array(MAX), first = new Int32Array(TABLE), next = new Int32Array(MAX), A = new Int16Array(PAIRS), B = new Int16Array(PAIRS), p = new Vector3(), n = new Vector3();
const key = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (TABLE - 1), FIRM = 0.94, AIR = new Set(['fly', 'swoop']), LOOSE = new Set(['limp', 'ice']), NECK = new Set(['windup', 'rear', 'strike', 'recoil']);

export class Crowd {
  constructor(world) { this.world = world; this.touching = 0; }
  settle(live, corpses, dt) {
    let N = 0; const list = [];
    const add = (w, mass) => { const id = list.push(w) - 1, S = w.seg, m = S.length; for (let i = 0; i < m && N < MAX; i++) { const s = S[i]; if (mass && !AIR.has(w.state) && s.y < heightAt(s.x, s.z) - w.r) continue; const a = S[i ? i - 1 : 0], b = S[i < m - 1 ? i + 1 : i], l = a.distanceTo(b) || 1; X[N] = s.x; Y[N] = s.y; Z[N] = s.z; R[N] = w.radii[i] * FIRM; TX[N] = (b.x - a.x) / l; TY[N] = (b.y - a.y) / l; TZ[N] = (b.z - a.z) / l; HALF[N] = w.spacing * 0.5; M[N] = mass; who[N] = id; part[N++] = i; } };
    // Carry the hump along with the body, let it sink, and put it back on.
    for (const w of live) {
      if (w.boss || w.held || w.owner !== null || w.state === 'under' || w.state === 'warn' || w.state === 'thrown' || LOOSE.has(w.state)) continue; const O = w.raw ??= w.off.map((o) => o.clone()), k = Math.min(1, (w.move || 0) / w.spacing), rest = w.rest ??= new Float32Array(O.length), side = Math.max(0, 1 - dt * 2.2), neck = NECK.has(w.state) ? w.base : 0; w.move = 0; O[0].copy(w.off[0]);
      for (let i = O.length - 1; i > 0; i--) { const o = O[i]; if (k) { o.lerp(O[i - 1], k); w.off[i].lerp(w.off[i - 1], k); } o.x *= side; o.z *= side; const fall = (0.12 + rest[i]) * dt; o.y = o.y > fall ? o.y - fall : o.y < 0 ? o.y * side : 0; if (neck && i < neck) o.lerp(p.copy(O[neck]).multiplyScalar(i / neck), Math.min(1, dt * 6)); }
      for (let i = 1; i < O.length; i++) { n.copy(O[i - 1]); if (i < O.length - 1) n.add(O[i + 1]).multiplyScalar(0.5); O[i].addScaledVector(n.sub(O[i]), 0.2); w.seg[i].add(O[i]); } add(w, 1 / (w.r * w.r));
    }
    const moving = N; if (moving < 2) { this.#keep(list, 0, dt); return; } for (const w of live) if (w.boss && w.state !== 'under' || w.held || w.owner !== null || LOOSE.has(w.state)) add(w, 0); for (const c of corpses) if (c.t < c.life - 0.8) add(c, 0);
    OX.set(X); OY.set(Y); OZ.set(Z); UP.fill(0); first.fill(-1); let big = false;
    for (let i = 0; i < N; i++) { if (R[i] > 0.18) { big = true; continue; } const h = key(Math.floor(X[i] / CELL), Math.floor(Y[i] / CELL), Math.floor(Z[i] / CELL)); next[i] = first[h]; first[h] = i; }
    let P = 0; for (let i = 0; i < moving; i++) {
      const cx = Math.floor(X[i] / CELL), cy = Math.floor(Y[i] / CELL), cz = Math.floor(Z[i] / CELL);
      for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) for (let j = first[key(cx + x, cy + y, cz + z)]; j >= 0; j = next[j]) { if (who[j] === who[i] || j < i && j < moving) continue; const dx = X[i] - X[j], dy = Y[i] - Y[j], dz = Z[i] - Z[j], m = R[i] + R[j] + HALF[j] + 0.02; if (dx * dx + dy * dy + dz * dz < m * m && P < PAIRS) { A[P] = i; B[P++] = j; } }
      if (big) for (let j = moving; j < N; j++) if (R[j] > 0.18) { const dx = X[i] - X[j], dy = Y[i] - Y[j], dz = Z[i] - Z[j], m = R[i] + R[j] + HALF[j]; if (dx * dx + dy * dy + dz * dz < m * m && P < PAIRS) { A[P] = i; B[P++] = j; } }
    }
    this.touching = 0;
    for (let it = 0; it < 3; it++) for (let q = 0; q < P; q++) {
      const i = A[q], j = B[q]; let dx = X[i] - X[j], dy = Y[i] - Y[j], dz = Z[i] - Z[j]; const t = Math.min(HALF[j], Math.max(-HALF[j], dx * TX[j] + dy * TY[j] + dz * TZ[j])); dx -= TX[j] * t; dy -= TY[j] * t; dz -= TZ[j] * t;       // nearest point along the other body, so they slide over each other like tubes, not like beads
      const m = R[i] + R[j], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= m * m) continue; if (!it) this.touching++; let d = Math.sqrt(d2); if (d < 1e-4) { dy = 1e-3; d = 1e-3; } const pen = m - d; dx /= d; dy /= d; dz /= d;
      const mi = M[i], mj = M[j], ai = part[i], aj = part[j], wi = list[who[i]], wj = list[who[j]]; let ki = mi / (mi + mj), up = 0;
      if (mj && !AIR.has(wi.state) && !AIR.has(wj.state)) { if (ai < 2 && aj >= 2) up = 1; else if (aj < 2 && ai >= 2) up = -1; else if (ai < 2) up = who[i] > who[j] ? 1 : -1; else if (Math.abs(dy) > 0.25) up = dy > 0 ? 1 : -1; } else if (!mj) up = 1;
      // The one on top is lifted; nothing is ever pressed down into the ground. A nose that meets a body goes over it.
      if (up > 0) { dy = Math.max(dy, 0) + (ai < 2 ? 0.75 : 0.12); ki = Math.max(ki, 0.8); } else if (up < 0) { dy = Math.min(dy, 0) - (aj < 2 ? 0.75 : 0.12); ki = Math.min(ki, 0.2); }
      const l = pen / Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.9, kj = mj ? 1 - ki : 0; if (!mj) ki = 1; X[i] += dx * l * ki; Z[i] += dz * l * ki; if (dy > 0) { Y[i] += dy * l * (up > 0 ? 1 : ki); UP[i] = 1; } if (mj) { X[j] -= dx * l * kj; Z[j] -= dz * l * kj; if (dy < 0) { Y[j] -= dy * l * (up < 0 ? 1 : kj); UP[j] = 1; } }
      if (ai === 0 && dy > 0.3) { wi.perch = 0.15; wi.perchN.lerp(p.set(dx * l, dy * l, dz * l).normalize(), 0.3).normalize(); } if (aj === 0 && dy < -0.3 && mj) { wj.perch = 0.15; wj.perchN.lerp(p.set(-dx * l, -dy * l, -dz * l).normalize(), 0.3).normalize(); }
    }
    this.#keep(list, moving, dt);
  }
  /** Writes the shoves back, not faster than flesh can move, and never into the ground or a tree. */
  #keep(list, count, dt) {
    const most = 4.5 * dt, calm = Math.min(1, dt * 30);
    for (let q = 0; q < count; q++) {
      const m = list[who[q]]; m.rest[part[q]] = UP[q] ? 0 : Math.min(2.4, m.rest[part[q]] + 9 * dt);          // what lies on something lies still; what does not, falls
      let x = X[q] - OX[q], y = Y[q] - OY[q], z = Z[q] - OZ[q]; const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-5) continue; const w = list[who[q]], i = part[q], s = w.seg[i], k = i ? Math.min(1, most / l) : Math.min(0.35, most * 0.6 / l); x *= k; y *= k; z *= k; p.set(s.x + x, s.y + y, s.z + z);
      if (x * x + z * z > 1e-7) { const r = w.radii[i] * 0.85, d = this.world.dist(p.x, p.y, p.z); if (d < r) { this.world.normal(p, n); p.addScaledVector(n, r - d); } } if (i) w.raw[i].add(n.copy(p).sub(s)); s.copy(p);
    }
    for (const w of list) if (w.off && w.owner === null && !w.held && !w.boss && !LOOSE.has(w.state)) { const O = w.raw, S = w.seg; for (let i = 1; i < O.length; i++) { S[i].sub(O[i]); w.off[i].add(n.copy(O[i]).sub(w.off[i]).multiplyScalar(calm).clampLength(0, 4 * dt)); S[i].add(w.off[i]); } }
  }
}
