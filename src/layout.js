// What the forest contains and where. Pure data plus colliders, no rendering,
// so tests and a future dedicated server can load exactly the same world.
import { Vector3, Quaternion, Euler, Matrix4 } from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mulberry, noise2 } from './rng.js';
import { World, MAT } from './colliders.js';
import { heightAt, ground, pathDistance, PLACES, WALL_RADIUS } from './terrain.js';

const V = (x, y, z) => new Vector3(x, y, z);
const onGround = (x, z, up = 0) => V(x, heightAt(x, z) + up, z);

export function buildLayout(seed = 7) {
  const rng = mulberry(seed), world = new World();
  const L = { world, trees: [], rim: [], rocks: [], caps: [], limbs: [], planks: [], ropes: [], shelves: [], ferns: [], flowers: [], bushes: [] };

  // ---- building blocks -------------------------------------------------
  const limb = (list, a, b, ra, rb, bark, mat) => { list.push({ a, b, ra, rb, bark }); world.cone(a, b, ra, rb, mat); };

  /** Is there anything between these two points that a branch would go through? */
  const blocked = (a, b, r, skip = 0) => { const n = Math.ceil(a.distanceTo(b) / 0.2), p = V(0, 0, 0); for (let i = 0; i <= n; i++) { p.copy(a).lerp(b, i / n); if (p.distanceTo(a) >= skip && (world.solid(p.x, p.y, p.z) < r + 0.03 || p.y < heightAt(p.x, p.z) + r)) return true; } return false; };

  function tree(kind, x, z, s = 1) {
    const base = onGround(x, z, -0.35), segs = [], puffs = [];
    const K = { oak: { h: 9, r: 0.42, bark: 0 }, birch: { h: 8.5, r: 0.23, bark: 1 }, pine: { h: 13, r: 0.36, bark: 2 } }[kind];
    const H = K.h * s, R = K.r * s; for (let y = 0.5; y < H; y += 0.55) if (world.solid(x, base.y + y, z) < R + 0.12) return null;   // something is in the way
    const n = kind === 'pine' ? 5 : 6, lean = kind === 'pine' ? 0.12 : 0.5;
    const pts = [base], rad = [R * 1.45];
    for (let i = 1; i <= n; i++) {
      const t = i / n, p = pts[i - 1].clone();
      p.y += H / n; p.x += rng.range(-lean, lean) * s; p.z += rng.range(-lean, lean) * s;
      if (i === 1) p.y = base.y + Math.min(H / n, 1.1);
      pts.push(p); rad.push(R * (1 - t * 0.72));
    }
    for (let i = 0; i < n; i++) limb(segs, pts[i], pts[i + 1], rad[i], rad[i + 1], K.bark);
    const top = pts[n], along = (y) => {
      let i = 0; while (i < n - 1 && pts[i + 1].y < y) i++;
      const t = Math.min(1, Math.max(0, (y - pts[i].y) / (pts[i + 1].y - pts[i].y)));
      return pts[i].clone().lerp(pts[i + 1], t);
    };
    let ang = rng() * 6.28;
    if (kind === 'pine') {
      for (let y = base.y + 1.9; y < top.y - 2; y += rng.range(0.75, 1)) {   // stubby rungs
        ang += 2.4; const a = along(y), l = rng.range(0.7, 1.2);
        limb(segs, a, a.clone().add(V(Math.cos(ang) * l, 0.12, Math.sin(ang) * l)), 0.075, 0.045, 2);
      }
      const tiers = 6;
      for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = base.y + H * (0.42 + 0.56 * t); puffs.push({ p: along(y).add(V(0, y - Math.min(y, top.y), 0)), r: (2.9 - 2.1 * t) * s, tier: true }); }
    } else {
      const start = kind === 'oak' ? 2.2 : 2.7;
      for (let y = base.y + start; y < top.y - 0.6; y += kind === 'oak' ? rng.range(0.85, 1.2) : rng.range(1, 1.4)) {
        ang += 2.4 + rng.range(-0.3, 0.3);
        const f = 1 - 0.45 * (y - base.y) / H, l = (kind === 'oak' ? rng.range(2.4, 3.6) : rng.range(1.3, 2)) * f * s;
        const a = along(y), r = kind === 'oak' ? 0.13 * s : 0.08; let b, c, tries = 0;
        do { b = a.clone().add(V(Math.cos(ang) * l * 0.55, l * 0.12, Math.sin(ang) * l * 0.55)); c = b.clone().add(V(Math.cos(ang + 0.35) * l * 0.5, l * 0.28, Math.sin(ang + 0.35) * l * 0.5)); } while ((blocked(a, b, r, R + 0.35) || blocked(b, c, r)) && (ang += 0.7, ++tries < 8));
        if (tries === 8) continue;
        limb(segs, a, b, r, r * 0.75, K.bark); limb(segs, b, c, r * 0.75, r * 0.4, K.bark);
        if (y - base.y > H * 0.36) puffs.push({ p: c.clone().add(V(0, 0.35, 0)), r: (kind === 'oak' ? rng.range(1.15, 1.6) : rng.range(0.8, 1.1)) * s });
      }
      puffs.push({ p: top.clone().add(V(0, 0.3, 0)), r: (kind === 'oak' ? 1.9 : 1.2) * s });
    }
    const t = { kind, x, z, s, segs, puffs, top, base, tint: rng() };
    L.trees.push(t); return t;
  }

  function hullRock(center, size, mat = MAT.stone, tint = rng(), n = 26, rot = rng() * 6.28) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rot, k = rng.range(0.8, 1.08);
      pts.push(V(Math.cos(a) * r * size.x * k, y * size.y * k, Math.sin(a) * r * size.z * k).applyAxisAngle(V(0, 1, 0), rot).add(center));
    }
    const geometry = new ConvexGeometry(pts); geometry.deleteAttribute('uv');
    L.rocks.push({ geometry, tint }); world.hull(geometry, mat);
  }
  function slab(center, half, quat, tint = 0.5) {
    const pts = [];
    for (let i = 0; i < 8; i++) for (const c of [0.86, 1]) pts.push(V(
      (i & 1 ? 1 : -1) * half.x * (c === 1 ? 0.9 : 1) * rng.range(0.94, 1), (i & 2 ? 1 : -1) * half.y * (c === 1 ? 1 : 0.94), (i & 4 ? 1 : -1) * half.z * (c === 1 ? 0.86 : 1) * rng.range(0.94, 1)).applyQuaternion(quat).add(center));
    const geometry = new ConvexGeometry(pts); geometry.deleteAttribute('uv');
    L.rocks.push({ geometry, tint, carved: true }); world.hull(geometry);
  }
  function plank(center, half, yaw, pitch = 0, roll = 0) {
    const quat = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
    L.planks.push({ center, half, quat, tint: rng() }); world.box(center, quat, half);
  }
  function mushroom(x, z, h, r, hue) {
    const foot = r * 0.3 + 0.08, a = onGround(x, z, -0.3); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) a.y = Math.min(a.y, heightAt(x + i * foot, z + j * foot) - 0.1); const b = onGround(x, z, h).add(V(rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25)));
    limb(L.limbs, a, b, r * 0.24 + 0.05, r * 0.15 + 0.04, 3, MAT.fungus);
    const pts = [];
    for (let ring = 0; ring < 5; ring++) { const e = ring / 4 * 1.45, m = 14; for (let i = 0; i < m; i++) pts.push(V(Math.cos(i / m * 6.283) * Math.cos(e) * r, Math.sin(e) * r * 0.5, Math.sin(i / m * 6.283) * Math.cos(e) * r).add(b)); }
    for (let i = 0; i < 14; i++) pts.push(V(Math.cos(i / 14 * 6.283) * r * 0.8, -r * 0.14, Math.sin(i / 14 * 6.283) * r * 0.8).add(b));
    const geometry = new ConvexGeometry(pts); geometry.deleteAttribute('uv');
    L.caps.push({ geometry, center: b, r, hue }); world.hull(geometry, MAT.bouncy);
    return b.clone().add(V(0, r * 0.5, 0));
  }

  // ---- landmark: the Elder Tree ----------------------------------------
  {
    const { x, z } = PLACES.elder, y0 = heightAt(x, z) - 0.6, R = 2.1, H = 22;
    const p = [V(x, y0, z), V(x, y0 + 2.4, z), V(x + 0.4, y0 + 8, z - 0.2), V(x + 0.1, y0 + 14, z + 0.4), V(x + 0.6, y0 + H, z)];
    const r = [R * 1.35, R, R * 0.86, R * 0.74, R * 0.34], segs = [], puffs = [];
    for (let i = 0; i < 4; i++) limb(segs, p[i], p[i + 1], r[i], r[i + 1], 0);
    for (let i = 0; i < 9; i++) {              // buttress roots
      const a = i / 9 * 6.283 + rng.range(-0.2, 0.2), l = rng.range(3.4, 5.4), ex = x + Math.cos(a) * l, ez = z + Math.sin(a) * l, mx = x + Math.cos(a + 0.12) * l * 0.62, mz = z + Math.sin(a + 0.12) * l * 0.62;
      const A = V(x + Math.cos(a) * 1.6, y0 + 2.3, z + Math.sin(a) * 1.6), B = onGround(mx, mz, 0.32), C = onGround(ex, ez, -0.25);
      limb(segs, A, B, 0.6, 0.36, 0); limb(segs, B, C, 0.36, 0.15, 0);
    }
    const at = (y) => { let i = 0; while (i < 3 && p[i + 1].y < y) i++; const t = (y - p[i].y) / (p[i + 1].y - p[i].y); return { c: p[i].clone().lerp(p[i + 1], t), r: r[i] + (r[i + 1] - r[i]) * t }; };
    for (let i = 0; i < 17; i++) {             // spiral of shelf fungus: the way up
      const y = y0 + 2.5 + i * 0.86, a = 1.2 + i * 0.62, { c, r: tr } = at(y), w = rng.range(0.62, 0.82), pts = [];
      const o = c.clone().add(V(Math.cos(a) * (tr - 0.12), 0, Math.sin(a) * (tr - 0.12)));
      for (let k = 0; k <= 8; k++) { const b = a - 1.57 + k / 8 * 3.14; for (const [m, dy] of [[1, 0.03], [0.93, 0.12], [0.6, -0.2]]) pts.push(V(Math.cos(b) * w * 1.15 * m, dy, Math.sin(b) * w * 1.15 * m).add(o)); }
      const geometry = new ConvexGeometry(pts); geometry.deleteAttribute('uv');
      L.shelves.push({ geometry, o, turn: a, w }); world.hull(geometry, MAT.fungus);
    }
    for (let i = 0; i < 9; i++) {              // boughs thick enough to run along
      const y = y0 + 9 + i * 1.25, a = 0.6 + i * 2.4, l = 7.6 - i * 0.42, { c } = at(y);
      const m = c.clone().add(V(Math.cos(a) * l * 0.55, 0.55, Math.sin(a) * l * 0.55)), e = m.clone().add(V(Math.cos(a + 0.3) * l * 0.5, 0.8, Math.sin(a + 0.3) * l * 0.5));
      limb(segs, c, m, 0.5 - i * 0.025, 0.34 - i * 0.015, 0); limb(segs, m, e, 0.34 - i * 0.015, 0.13, 0);
      puffs.push({ p: e.clone().add(V(0, 0.9, 0)), r: 2.3 }, { p: m.clone().add(V(Math.cos(a + 1.5) * 1.2, 1.9, Math.sin(a + 1.5) * 1.2)), r: 1.8 });
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; puffs.push({ p: p[4].clone().add(V(Math.cos(a) * 2.4, 0.6, Math.sin(a) * 2.4)), r: 2.2 }); }
    const nest = p[4].clone().add(V(0, 0.1, 0));   // look-out at the crown
    for (let i = -3; i <= 3; i++) plank(nest.clone().add(V(i * 0.42, 0, 0)), V(0.19, 0.06, Math.sqrt(2.9 - (i * 0.42) ** 2)), 0);
    L.crown = nest;
    L.trees.push({ kind: 'elder', x, z, s: 1, segs, puffs, top: p[4], base: p[0], tint: 0.35 });
  }

  // ---- landmark: standing stones ---------------------------------------
  {
    const { x, z } = PLACES.stones, stone = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283, h = 1.7 + (i % 3 === 2 ? -0.5 : rng.range(0.1, 0.5)), c = onGround(x + Math.cos(a) * 6.2, z + Math.sin(a) * 6.2);
      stone.push({ a, h, c });
      slab(c.clone().add(V(0, h - 0.5, 0)), V(0.72, h + 0.4, 0.42), new Quaternion().setFromEuler(new Euler(rng.range(-0.05, 0.05), -a + 1.57, rng.range(-0.05, 0.05))));
    }
    for (const i of [0, 3, 6]) {               // lintels
      const A = stone[i], B = stone[i + 1], c = A.c.clone().add(B.c).multiplyScalar(0.5); c.y = Math.max(A.c.y + A.h * 2, B.c.y + B.h * 2) - 0.02;
      const d = B.c.clone().sub(A.c);
      slab(c, V(d.length() / 2 + 0.7, 0.33, 0.5), new Quaternion().setFromEuler(new Euler(0, Math.atan2(-d.z, d.x), 0)));
    }
    slab(onGround(x, z, 0.2), V(1.3, 0.75, 0.8), new Quaternion().setFromEuler(new Euler(0, 0.5, 0)), 0.3);
  }

  // ---- landmark: mushroom hollow ---------------------------------------
  {
    const { x, z } = PLACES.mushrooms;
    const list = [[0, 0, 1.6, 1.9], [3.6, 1.2, 2.6, 1.6], [1.9, 4.4, 3.7, 1.7], [-2.4, 4.3, 4.9, 1.8], [-4.8, 0.6, 2.1, 1.4], [-3, -3.7, 1.1, 1.5], [1.6, -4, 2.9, 1.3], [5.8, -2.8, 1.3, 1.3], [-6.8, 4.6, 6.2, 2]];
    list.forEach(([dx, dz, h, r], i) => mushroom(x + dx, z + dz, h, r, i % 3));
  }

  // ---- landmark: Old Knuckle, a fist of boulders -----------------------
  {
    const { x, z } = PLACES.knuckle, y = heightAt(x, z);
    hullRock(V(x, y + 0.9, z), V(4.2, 2.3, 3.2), MAT.stone, 0.4, 40);
    hullRock(V(x + 0.3, y + 3.3, z - 0.6), V(3, 1.8, 2.4), MAT.stone, 0.55, 34);
    for (let i = 0; i < 4; i++) hullRock(V(x - 2.1 + i * 1.45, y + 5 + [0, 0.45, 0.4, -0.05][i], z + 0.7), V(0.8, 0.95, 1.5), MAT.stone, 0.45 + i * 0.05, 26, 0);
    hullRock(V(x + 3.6, y + 2.4, z + 1.7), V(1, 0.85, 1.7), MAT.stone, 0.5, 24, 0.5);
  }

  // ---- landmark: fallen giant and pond ---------------------------------
  {
    const a = onGround(7, 17.5, 0.7), m = onGround(16, 13.3, 0.58), b = onGround(22, 10.5, 0.42);      // it has settled along its whole length
    limb(L.limbs, a, m, 1.05, 0.82, 0); limb(L.limbs, m, b, 0.82, 0.6, 0);
    for (let i = 0; i < 6; i++) { const t = 0.15 + i * 0.15, c = t < 0.6 ? a.clone().lerp(m, t / 0.6) : m.clone().lerp(b, (t - 0.6) / 0.4), s = i % 2 ? 1 : -1; limb(L.limbs, c, c.clone().add(V(0.3 * s, 1.6 + (i % 3) * 0.35, 1.1 * s)), 0.15, 0.06, 0); }
    const { x, z } = PLACES.pond; L.pond = { x, z, y: heightAt(x, z) + 1.25, r: 9.5 };
    for (let i = 0; i < 7; i++) { const t = i / 6, px = x - 6.5 + t * 13, pz = z + Math.sin(t * 5) * 1.8; hullRock(V(px, L.pond.y - 0.35, pz), V(0.85, 0.75, 0.85), MAT.stone, 0.6, 22); }
  }

  // ---- landmark: the canopy walk ---------------------------------------
  {
    const spots = [[-27, 13, 3.4], [-34, 9, 5.2], [-41, 16, 7], [-35, 24, 8.8], [-26, 22, 10.4]], decks = [];
    for (const [x, z, h] of spots) {
      const base = onGround(x, z, -0.4), top = base.clone().add(V(0, h + 6.5, 0)), y = heightAt(x, z) + h, segs = [], puffs = [];
      const mid = base.clone().lerp(top, 0.5);
      const foot = [base, base.clone().add(V(0, 0.7, 0)), base.clone().add(V(0, 1.7, 0)), mid]; [0.82, 0.68, 0.6].forEach((r, k) => limb(segs, foot[k], foot[k + 1], r, [0.68, 0.6, 0.5][k], 0)); limb(segs, mid, top, 0.5, 0.25, 0);
      for (let i = -4; i <= 4; i++) { const w = Math.sqrt(3.3 - (i * 0.4) ** 2); if (Math.abs(i) > 1) plank(V(x + i * 0.4, y, z), V(0.18, 0.05, w), 0); else for (const s of [-1, 1]) plank(V(x + i * 0.4, y, z + s * (w / 2 + 0.33)), V(0.18, 0.05, w / 2 - 0.33), 0); }
      for (let k = 1; k * 0.75 < h - 0.4; k++) { const a = k * 1.9; const c = V(x, heightAt(x, z) + k * 0.75, z); limb(segs, c, c.clone().add(V(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05)), 0.085, 0.06, 0); }
      for (let i = 0; i < 7; i++) { const a = i * 2.4; const e = top.clone().add(V(Math.cos(a) * 2, -1.6 + (i % 3) * 0.9, Math.sin(a) * 2)); limb(segs, top.clone().add(V(0, -2 + (i % 3) * 0.8, 0)), e, 0.14, 0.07, 0); puffs.push({ p: e, r: 1.8 }); }
      puffs.push({ p: top.clone(), r: 2.1 });
      L.trees.push({ kind: 'oak', x, z, s: 1.4, segs, puffs, top, base, tint: rng(), deck: true }); decks.push(V(x, y, z));
    }
    for (let i = 0; i + 1 < decks.length; i++) {
      const d = decks[i + 1].clone().sub(decks[i]), flat = Math.hypot(d.x, d.z), dir = V(d.x / flat, 0, d.z / flat), yaw = Math.atan2(dir.x, dir.z);
      const A = decks[i].clone().addScaledVector(dir, 1.75), B = decks[i + 1].clone().addScaledVector(dir, -1.75), n = Math.floor(A.distanceTo(B) / 0.62), side = V(dir.z, 0, -dir.x);
      const point = (t) => { const p = A.clone().lerp(B, t); p.y -= Math.sin(t * Math.PI) * 0.7; return p; };
      for (let k = 0; k <= n; k++) if (!(i === 2 && (k === 4 || k === 5))) plank(point(k / n), V(0.62, 0.045, 0.2), yaw, rng.range(-0.05, 0.05), rng.range(-0.05, 0.05));
      for (const s of [-1, 1]) for (const up of [0, 0.75]) { const l = []; if (up) for (const t of [0, 1]) { const p = point(t).addScaledVector(side, s * 0.64); limb(L.limbs, p.clone().add(V(0, -0.14, 0)), p.clone().add(V(0, 0.84, 0)), 0.055, 0.045, 0); } for (let k = 0; k <= 10; k++) l.push(point(k / 10).addScaledVector(side, s * 0.64).add(V(0, up, 0))); L.ropes.push(l); }
    }
    L.decks = decks;
  }

  // ---- the forest itself -----------------------------------------------
  const free = (x, z, pad) => {
    if (pathDistance(x, z) < 1.5 + pad * 0.5) return false;
    for (const k in PLACES) if (Math.hypot(x - PLACES[k].x, z - PLACES[k].z) < PLACES[k].r + (k === 'spawn' ? 1 : -1)) return false;
    return !L.trees.some((t) => Math.hypot(x - t.x, z - t.z) < pad);
  };
  const G = {}, ring = (x, z, r, f) => { for (let i = 0; i < 10; i++) if (!f(x + Math.cos(i * 0.6283) * r, z + Math.sin(i * 0.6283) * r)) return false; return true; };
  const room = (x, z, r) => [0.5, 1].every((k) => ring(x, z, r * k, (X, Z) => { const h = heightAt(X, Z); return world.solid(X, h + 0.15, Z) > 0.12 && world.solid(X, h + 0.8, Z) > 0.12; }));
  const bedded = (x, z, s) => { let low = heightAt(x, z) - s * 0.08; for (const k of [0.7, 1.05, 1.35]) ring(x, z, s * k, (X, Z) => { low = Math.min(low, heightAt(X, Z) + (k > 1.1 ? s * 0.12 : 0)); return true; }); return V(x, low + s * 0.2, z); };     // sits in the ground on its lowest side
  for (let i = 0, made = 0; i < 9000 && made < 118; i++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * 60.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z, r > 50 ? 3.2 : 3.9)) continue;
    const zone = noise2(x / 22 + 5, z / 22 + 60);
    if (ground(x, z, G).ny > 0.76 && tree(zone < 0.4 ? 'pine' : zone > 0.62 ? 'birch' : 'oak', x, z, rng.range(0.85, 1.25))) made++;
  }
  for (let i = 0, made = 0; i < 1600 && made < 42; i++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * 58, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z, 1.9)) continue;
    const s = rng() ** 2 * 1.5 + 0.45, first = L.rocks.length; if (!room(x, z, s * 1.3) || !ring(x, z, s, (X, Z) => Math.abs(heightAt(X, Z) - heightAt(x, z)) < s * 0.55)) continue; hullRock(bedded(x, z, s), V(s * rng.range(0.9, 1.3), s * rng.range(0.6, 0.95), s)); made++;
    if (s > 1 && ring(x + s * 1.1, z + s * 0.5, s * 0.6, (X, Z) => Math.abs(heightAt(X, Z) - heightAt(x + s * 1.1, z + s * 0.5)) < s * 0.25) && room(x + s * 1.5, z + s * 0.7, s * 0.3)) hullRock(bedded(x + s * 1.1, z + s * 0.5, s * 0.5), V(s * 0.5, s * 0.45, s * 0.55));
    for (const r of L.rocks.slice(first)) r.wild = true;
  }
  for (let i = 0; i < 64; i++) {               // buttresses that break up the cliff foot
    const a = i / 64 * 6.283 + rng.range(-0.04, 0.04), r = rng.range(64.6, 67), s = rng.range(1.8, 3.6), x = Math.cos(a) * r, z = Math.sin(a) * r;
    hullRock(onGround(x, z, s * 0.2), V(s, s * rng.range(1, 1.9), s * 0.9), MAT.cliff, rng.range(0.2, 0.5), 13);
  }
  for (let i = 0, made = 0; i < 1200 && made < 11; i++) {   // smaller fallen logs
    const a = rng() * 6.283, r = Math.sqrt(rng()) * 54, x = Math.cos(a) * r, z = Math.sin(a) * r, b = rng() * 6.283, l = rng.range(2.5, 4.5);
    if (!free(x, z, 3)) continue; const R = rng.range(0.22, 0.4), A = onGround(x - Math.cos(b) * l / 2, z - Math.sin(b) * l / 2, R * 0.6), B = onGround(x + Math.cos(b) * l / 2, z + Math.sin(b) * l / 2, R * 0.6); let fits = Math.abs(A.y - B.y) < l * 0.35;
    for (let k = 0; k <= 20 && fits; k++) { const p = A.clone().lerp(B, k / 20), h = heightAt(p.x, p.z); if (p.y - R * 0.9 > h + 0.08 || p.y + R * 0.45 < h || world.solid(p.x, h + 0.3, p.z) < R + 0.15) fits = false; }
    if (!fits) continue; limb(L.limbs, A, B, R, R * 0.8, 0); L.limbs[L.limbs.length - 1].wild = true; made++;
  }
  for (let i = 0; i < 230; i++) {              // skyline above the cliff: scenery only
    const a = i / 230 * 6.283 + rng.range(-0.02, 0.02), r = rng.range(71.5, 88), x = Math.cos(a) * r, z = Math.sin(a) * r;
    L.rim.push({ p: onGround(x, z, -0.5), h: rng.range(8, 14), tint: rng(), rot: rng() * 6.28 });
  }
  for (let i = 0; i < 900; i++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * 63, x = Math.cos(a) * r, z = Math.sin(a) * r, d = pathDistance(x, z);
    if (d < 1.1 || Math.hypot(x - L.pond.x, z - L.pond.z) < 8.5 || Math.hypot(x - PLACES.spawn.x, z - PLACES.spawn.z) < 5) continue;
    const it = { p: onGround(x, z), s: rng.range(0.6, 1.25), rot: rng() * 6.28, tint: rng() }, bush = i % 9 === 0; if (ground(x, z, G).ny < 0.7 || world.solid(x, it.p.y + (bush ? 0.35 : 0.16), z) < (bush ? 0.4 * it.s : 0.12)) continue;
    (i % 9 === 0 ? L.bushes : i % 3 === 0 ? L.flowers : L.ferns).push(it);
  }

  // Room for a full lobby of 20: one in the middle, seven round them, twelve outside.
  L.spawns = Array.from({ length: 20 }, (_, i) => { const n = i < 8 ? 7 : 12, r = !i ? 0 : i < 8 ? 1.7 : 3.3, a = (i < 8 ? i : i + 0.5) / n * 6.283; return { p: onGround(Math.cos(a) * r, 31.5 + Math.sin(a) * r * 0.9, 1.1), yaw: 0 }; });
  L.wallRadius = WALL_RADIUS;
  return L;
}
