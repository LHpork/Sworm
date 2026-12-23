// Trunks, branches, roots, logs and fallen sticks: smooth tubes of real bark.
import * as THREE from 'three';
import { mulberry, noise2, smooth, clamp } from './rng.js';
import { heightAt } from './terrain.js';
import { scanned } from './surfaces.js';

export class Builder {                       // gathers one merged mesh
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, c, u = 0, w = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.u.push(u, w); }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); if (this.i.length) g.setIndex(this.i); return g; }
}
export const sector = (x, z) => `${Math.floor((x + 100) / 50)},${Math.floor((z + 100) / 50)}`;

const BARK = [{ metres: 1.05, tall: 1 }, { metres: 1.1, tall: 2 }, { metres: 1.5, tall: 1 }];     // how much trunk each picture covers: oak, pale, pine
const side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();

/** Rounds off the sharp corners between pieces, by less than a finger's width. */
function bend(pts, rad) {
  const P = [pts[0]], R = [rad[0]]; for (let i = 1; i + 1 < pts.length; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], la = a.distanceTo(b), lc = b.distanceTo(c); if (rad[i] < 0.05 || v.copy(b).sub(a).dot(side.copy(c).sub(b)) > 0.985 * la * lc) { P.push(b); R.push(rad[i]); continue; } const k = Math.min(0.42, la * 0.4, lc * 0.4), p = b.clone().lerp(a, k / la), q = b.clone().lerp(c, k / lc); P.push(p, p.clone().lerp(q, 0.5).lerp(b, 0.5), q); R.push(rad[i] + (rad[i - 1] - rad[i]) * k / la, rad[i], rad[i] + (rad[i + 1] - rad[i]) * k / lc); }
  P.push(pts[pts.length - 1]); R.push(rad[rad.length - 1]); return [P, R];
}

/** Skins a chain of points with bark. The points and widths are the ones hands and worms touch, so the skin only strays from them by a finger's width. */
function tube(B, pts, rad, { sides, bark, paint, seed = 0, step = 0.7, flare = 0, collar = 0, rough = 0.035, end = 'tip', start = null, round = false }) {
  if (round) [pts, rad] = bend(pts, rad); const P = [], R = [], S = []; let run = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const len = pts[i].distanceTo(pts[i + 1]), k = Math.max(1, Math.round(len / step)); for (let j = i ? 1 : 0; j <= k; j++) { P.push(pts[i].clone().lerp(pts[i + 1], j / k)); R.push(rad[i] + (rad[i + 1] - rad[i]) * j / k); S.push(run + len * j / k); } run += len; }
  const { metres, tall } = BARK[bark], mean = R.reduce((x, y) => x + y, 0) / R.length, big = mean > 1 ? 1.9 : 1, wrap = Math.max(1, Math.round(6.283 * mean / (metres * big))), first = B.count, W = sides + 1, grid = []; let t = seed % 1;
  dir.copy(P[1]).sub(P[0]).normalize(); side.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
  for (let r = 0; r < P.length; r++) {
    dir.copy(P[Math.min(r + 1, P.length - 1)]).sub(P[Math.max(r - 1, 0)]).normalize(); side.addScaledVector(dir, -side.dot(dir)).normalize(); up.copy(dir).cross(side);
    if (r) t += (S[r] - S[r - 1]) * wrap / (6.283 * Math.max(R[r], 0.04) * tall);
    const wide = R[r] * (1 + collar * Math.exp(-S[r] / 0.32)), low = flare ? Math.exp(-Math.max(0, P[r].y - heightAt(P[r].x, P[r].z)) / 0.42) * flare : 0;
    for (let i = 0; i <= sides; i++) {
      const w = i % sides / sides * 6.28318, ridge = low ? Math.max(0, Math.cos(w * 5 + seed * 7 + 0.9 * Math.sin(w * 2 + seed))) ** 1.6 * low : 0, q = wide * (1 + ridge + rough * (Math.sin(w * 3 + S[r] * 1.7 + seed * 5) + 0.7 * Math.sin(w * 5 - S[r] * 2.3 + seed * 9) + 0.5 * Math.sin(w * 2 + S[r] * 4.1 + seed)));
      grid.push(P[r].clone().addScaledVector(side, Math.cos(w) * q).addScaledVector(up, Math.sin(w) * q), i / sides * wrap, t);
    }
  }
  const G = (r, i) => grid[(r * W + (i + sides) % sides) * 3];
  for (let r = 0; r < P.length; r++) for (let i = 0; i <= sides; i++) {
    a.copy(G(r, i + 1)).sub(G(r, i - 1)); b.copy(G(Math.min(r + 1, P.length - 1), i)).sub(G(Math.max(r - 1, 0), i)); n.copy(a).cross(b).normalize(); const k = (r * W + i) * 3; paint(c, grid[k], n, S[r] / run); B.vert(grid[k], n, c, grid[k + 1], grid[k + 2]);
  }
  for (let r = 0; r + 1 < P.length; r++) for (let i = 0; i < sides; i++) { const k = first + r * W + i, m = k + W; B.i.push(k, k + 1, m, m, k + 1, m + 1); }
  for (const [kind, r, sign] of [[end, P.length - 1, 1], [start, 0, -1]]) {      // a rounded tip, or the hollow of a snapped log
    if (!kind) continue; const hollow = kind === 'hollow', k = B.count; dir.copy(P[r]).sub(P[r - sign]).normalize(); paint(c, P[r], dir, 1); if (hollow) c.multiplyScalar(0.12); B.vert(v.copy(P[r]).addScaledVector(dir, hollow ? -R[r] * 0.7 : R[r] * 0.9), dir, c, 0.5, t);
    for (let i = 0; i <= sides; i++) { const g = G(r, i), w = i / sides * 6.28318, q = R[r] / metres; paint(c, g, dir, 1); if (hollow) c.multiplyScalar(0.75); B.vert(g, dir, c, 0.5 + Math.cos(w) * q, t + Math.sin(w) * q / tall); }
    for (let i = 1; i <= sides; i++) sign > 0 ? B.i.push(k, k + i, k + i + 1) : B.i.push(k, k + i + 1, k + i);
  }
}

export function buildTimber(L, T, add) {
  const rng = mulberry(41), groups = {}, get = (bark, x, z) => groups[bark + '|' + sector(x, z)] ??= new Builder(), moss = new THREE.Color('#6f8f2e'), tints = ['#ffffff', '#f2f0ea', '#e8dccf'].map((h) => new THREE.Color(h));
  // Bark is darkest and greenest near the ground; whatever lies flat grows moss on top.
  const skin = (bark, lie, tone = 1) => (c, p, n) => { const h = p.y - heightAt(p.x, p.z); c.copy(tints[bark]).multiplyScalar(tone * (0.5 + 0.5 * smooth(-0.1, 1.3, h))); c.lerp(moss, clamp(smooth(0.3, 0.9, n.y) * lie * 0.4 + (1 - smooth(0.1, 1.7, h)) * 0.55 * noise2(p.x * 2.3, p.z * 2.3 + p.y), 0, 0.9)); };
  // Pieces that carry on from each other become one tube.
  const chains = (segs) => { const out = []; let now = null; for (const s of segs) { if (now && now.pts[now.pts.length - 1] === s.a) { now.pts.push(s.b); now.rad.push(s.rb); } else out.push(now = { pts: [s.a, s.b], rad: [s.ra, s.rb], bark: s.bark }); } return out; };
  for (const t of L.trees) {
    const tone = 0.8 + 0.4 * t.tint;
    chains(t.segs).forEach((k, i) => {
      const r = k.rad[0], trunk = i === 0, seed = t.tint * 9 + i * 1.7, B = get(k.bark, t.x, t.z), slim = k.bark === 2 && !trunk;
      if (trunk) { k.pts = k.pts.slice(); k.rad = k.rad.slice(); k.pts.unshift(k.pts[0].clone().add(v.set(0, -0.7, 0))); k.rad.unshift(k.rad[0]); }
      const foot = !trunk && t.kind === 'elder' && r > 0.55 && k.pts[0].y < t.base.y + 4; if (foot) { const p = k.pts[0]; k.pts = [p.clone().add(v.set((t.x - p.x) * 0.1, 1.5, (t.z - p.z) * 0.1)), p.clone().add(v.set((t.x - p.x) * 0.02, 0.55, (t.z - p.z) * 0.02)), ...k.pts.slice(1)]; k.rad = [0.16, 0.44, ...k.rad.slice(1)]; }   // buttresses run up into the trunk
      tube(B, k.pts, k.rad, { sides: r > 1.5 ? 32 : trunk ? 12 : r > 0.3 ? 10 : r > 0.1 ? 6 : 4, bark: k.bark, paint: skin(k.bark, trunk ? 0.2 : 0.6, tone), seed, step: r > 1.5 ? 0.9 : trunk ? (t.kind === 'pine' ? 1 : 0.75) : 1.1, flare: trunk ? (t.kind === 'elder' ? 0.12 : 0.24) : 0, collar: trunk || foot ? 0 : slim ? 0.5 : 0.75, rough: trunk ? 0.03 : 0.05, round: true });
    });
    if (t.kind === 'elder') continue;
    for (let i = 0, m = t.kind === 'oak' ? 4 : 3; i < m; i++) {            // roots that show for a step or two, then dive
      const w = i / m * 6.283 + t.tint * 9 + rng() * 0.7, l = t.segs[0].ra * rng.range(1.7, 3.1), r = t.segs[0].ra * rng.range(0.17, 0.26), pts = [], rad = [];
      for (let j = 0; j < 5; j++) { const q = t.segs[0].ra * 0.55 + l * j / 4, e = w + 0.35 * Math.sin(j * 1.4 + i), x = t.x + Math.cos(e) * q, z = t.z + Math.sin(e) * q; pts.push(new THREE.Vector3(x, heightAt(x, z) + r * [1.6, 0.35, -0.25, -0.5, -1.4][j], z)); rad.push(r * [1.5, 1.05, 0.85, 0.65, 0.4][j]); }
      tube(get(t.segs[0].bark, t.x, t.z), pts, rad, { sides: 5, bark: t.segs[0].bark, paint: skin(t.segs[0].bark, 0.7, tone), seed: i + t.tint * 5, step: 9, rough: 0.07, end: null });
    }
  }
  for (const k of chains(L.limbs.filter((s) => s.bark !== 3))) { const r = k.rad[0], log = r > 0.2, p = k.pts[0]; tube(get(k.bark, p.x, p.z), k.pts, k.rad, { sides: r > 0.7 ? 20 : log ? 12 : 7, bark: k.bark, paint: skin(k.bark, log ? 0.95 : 0.5, 0.85), seed: p.x, step: 0.6, rough: 0.05, collar: log ? 0 : 0.7, end: log ? 'hollow' : 'tip', start: log ? 'hollow' : null }); }
  for (let i = 0; i < 300; i++) {                                         // sticks on the forest floor, too thin to trip on
    const w = rng() * 6.283, q = Math.sqrt(rng()) * 58, x = Math.cos(w) * q, z = Math.sin(w) * q; if (Math.hypot(x - L.pond.x, z - L.pond.z) < L.pond.r + 1) { rng(); continue; }
    const e = rng() * 6.283, l = rng.range(0.35, 1.3), r = rng.range(0.008, 0.024), pts = [], rad = []; for (let j = 0; j < 4; j++) { const f = (j / 3 - 0.5) * l, bend = Math.sin(j * 2.1 + i) * l * 0.06, X = x + Math.cos(e) * f - Math.sin(e) * bend, Z = z + Math.sin(e) * f + Math.cos(e) * bend; pts.push(new THREE.Vector3(X, heightAt(X, Z) + r * 0.6, Z)); rad.push(r * (1.15 - j * 0.22)); }
    tube(get(i % 3 ? 0 : 2, x, z), pts, rad, { sides: 3, bark: i % 3 ? 0 : 2, paint: (c) => c.setScalar(0.8), seed: i, step: 9, rough: 0 });
  }
  const mats = [scanned(T, 'oak', { bump: 1.3, shine: 0.14, moss: 1 }), scanned(T, 'pale', { bump: 1.1, shine: 0.1, moss: 0.8 }), scanned(T, 'pine', { bump: 1.25, shine: 0.12, moss: 0.9 })];
  for (const k in groups) add(groups[k].geometry(), mats[k[0]]);
}
