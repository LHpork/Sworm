// Boulders, standing stones, cliffs and pebbles, the giant mushrooms and the boards of the canopy walk.
import * as THREE from 'three';
import { mulberry, noise2, smooth, clamp } from './rng.js';
import { heightAt } from './terrain.js';
import { Builder, sector } from './timber.js';
import { rockMaterial, scanned, dusk } from './surfaces.js';

const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), hex = (h) => new THREE.Color(h);

/** The block that hands touch, with its edges worn round and its faces made uneven, always a little inside the block. */
function worn(B, geometry, k, wear, paint) {
  const p = geometry.attributes.position, key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, soft = new Map(), A = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), face = new THREE.Vector3(), tris = [];
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); C.fromBufferAttribute(p, i + 1); D.fromBufferAttribute(p, i + 2); face.copy(C).sub(A).cross(D.clone().sub(A)); const area = face.length(); if (area < 1e-6) continue; face.divideScalar(area); tris.push([A.clone(), C.clone(), D.clone(), face.clone(), key(i), key(i + 1), key(i + 2)]);
    for (let j = 0; j < 3; j++) { const l = soft.get(key(i + j)) ?? soft.set(key(i + j), []).get(key(i + j)); if (!l.some((q) => q.dot(face) > 0.995)) l.push(face.clone()); }
  }
  for (const [q, l] of soft) soft.set(q, l.reduce((s, f) => s.add(f), new THREE.Vector3()).normalize());
  for (const [a, b, d, f, ka, kb, kd] of tris) {
    const na = soft.get(ka), nb = soft.get(kb), nd = soft.get(kd), first = B.count, row = (i) => i * (2 * k + 3 - i) / 2;
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
      const s = i / k, t = j / k, r = 1 - s - t; v.copy(a).multiplyScalar(r).addScaledVector(b, s).addScaledVector(d, t); n.copy(na).multiplyScalar(r).addScaledVector(nb, s).addScaledVector(nd, t).normalize(); const edge = 1 - smooth(0, 0.4, Math.min(r, s, t) * 3), corner = smooth(0.75, 1, Math.max(r, s, t));
      const dent = wear * (0.35 * corner + 0.8 * noise2(v.x * 2.1 + v.y * 1.3, v.z * 2.1 - v.y * 1.7)); v.addScaledVector(n, -dent); n.lerp(f, 0.85 * (1 - edge)).normalize(); paint(c, v, n); B.vert(v, n, c);
    }
    for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) { const q = first + row(i) + j, w = first + row(i + 1) + j; B.i.push(q, w, q + 1); if (j < k - i - 1) B.i.push(w, w + 1, q + 1); }
  }
}

/** Mushroom flesh: wet, and finely pitted, so that the moon breaks up on it instead of shining like plastic. */
function fungus(T) {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#5c6470', shininess: 30 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tPit: { value: T.pale_n }, tGrain: { value: T.litter_n } }); s.vertexShader = 'varying vec3 vP, vPN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vPN = normal;');
    s.fragmentShader = 'varying vec3 vP, vPN; uniform sampler2D tPit, tGrain;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec3 up = normalize(vPN); vec2 fp = abs(up.y) > 0.5 ? vP.xz : vec2(vP.x + vP.z, vP.y * 0.35); vec3 pit = texture2D(tPit, fp / 0.9).xyz, grain = texture2D(tGrain, fp / 1.7).xyz; diffuseColor.rgb *= 0.62 + 0.5 * grain.z + 0.25 * (pit.z - 0.5);')
      .replace('#include <specularmap_fragment>', 'float specularStrength = 0.1 + 0.55 * grain.z * grain.z;')
      .replace('#include <normal_fragment_maps>', 'vec2 fb = (pit.xy - 0.5) * 0.9 + (grain.xy - 0.5) * 0.45; normal = normalize(normal + (viewMatrix * vec4(abs(up.y) > 0.5 ? vec3(fb.x, 0.0, fb.y) : vec3(fb.x * 0.7, fb.y * 0.3, fb.x * 0.7), 0.0)).xyz);'); dusk(s);
  }; return m;
}

export function buildStones(L, T, add) {
  const rng = mulberry(17), groups = {}, get = (kind, x, z) => groups[kind + '|' + sector(x, z)] ??= new Builder();
  const tone = (t) => (c, p) => { const g = 0.7 + 0.5 * t; c.setRGB(g * 1.06, g, g * 0.9).multiplyScalar(0.45 + 0.55 * smooth(-0.15, 0.9, p.y - heightAt(p.x, p.z))); };
  for (const r of L.rocks) { r.geometry.computeBoundingSphere(); const { center: o, radius } = r.geometry.boundingSphere; const far = Math.hypot(o.x, o.z) > 61; worn(get(far ? 'cliff' : radius > 1.3 && !r.carved ? 'crag' : 'stone', o.x, o.z), r.geometry, far ? 2 : r.carved || radius > 2.6 ? 4 : radius > 1 ? 3 : 2, Math.min(0.05, radius * 0.05), tone(r.tint)); }
  const pebble = new THREE.OctahedronGeometry(1, 1), at = pebble.attributes.position;
  for (let i = 0; i < 260; i++) {            // pebbles, half sunk
    const a = rng() * 6.283, q = Math.sqrt(rng()) * 60, x = Math.cos(a) * q, z = Math.sin(a) * q, s = 0.035 + 0.1 * rng() ** 3, k = rng() * 9, B = get('stone', x, z), y = heightAt(x, z), t = rng.range(0.5, 1); if (L.world.dist(x, y + 0.05, z) < 0.03) continue;
    for (let j = 0; j < at.count; j++) { n.fromBufferAttribute(at, j); const d = s * (0.8 + 0.35 * noise2(n.x * 1.6 + k, n.z * 1.6 + n.y + k)); v.set(x + n.x * d * 1.3, y + n.y * d * 0.75 + s * 0.12, z + n.z * d); B.vert(v, n, c.setScalar(t * (0.5 + 0.5 * smooth(-1, 0.6, n.y)))); B.i.push(B.count - 1); }
  }

  // ---- mushrooms: wet caps with warts and gills --------------------------
  const skins = [['#561812', '#7a4430'], ['#6e4a26', '#a08256'], ['#453238', '#74595a']].map((l) => l.map(hex)), pale = hex('#c9b794'), wart = hex('#d8ccb0'), gill = hex('#a08a6c'), B0 = new THREE.Vector3();
  const sheet = (B, rows, cols, f, flip) => { const first = B.count; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { f(i / rows, j / cols); B.vert(v, n, c); } for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + cols + 1; flip ? B.i.push(a, a + 1, b, b, a + 1, b + 1) : B.i.push(a, b, a + 1, b, b + 1, a + 1); } };
  for (const m of L.caps) {
    const B = get('flesh', m.center.x, m.center.z), o = m.center, [d, l] = skins[m.hue], r = m.r;
    sheet(B, 9, 44, (s, t) => { const w = t * 6.283, e = s * 1.52, lump = 1 - 0.02 * noise2(Math.cos(w) * 3 + o.x, Math.sin(w) * 3 + e * 2); v.set(Math.cos(w) * Math.cos(e) * r * lump, Math.sin(e) * r * 0.5 * lump, Math.sin(w) * Math.cos(e) * r * lump).add(o); n.set(Math.cos(w) * Math.cos(e), Math.sin(e) * 2, Math.sin(w) * Math.cos(e)).normalize(); c.lerpColors(l, d, smooth(0, 0.55, s) * (0.7 + 0.5 * noise2(Math.cos(w) * 5 + o.z, Math.sin(w) * 5 + e * 4))).multiplyScalar(0.75 + 0.25 * smooth(0, 0.2, s)); });
    sheet(B, 3, 132, (s, t) => { const w = t * 6.283, q = r * (0.99 - 0.8 * s), blade = Math.round(t * 132) % 2; v.set(Math.cos(w) * q, -r * 0.13 * smooth(0, 0.35, s) + (blade ? 0.05 * r * smooth(0, 0.2, s) : 0), Math.sin(w) * q).add(o); n.set(-Math.sin(w) * (blade ? 0.5 : -0.5), -1, Math.cos(w) * (blade ? 0.5 : -0.5)).normalize(); c.copy(gill).multiplyScalar((blade ? 0.4 : 1) * (0.9 - 0.35 * s)); }, true);
    for (let i = 0; i < 18; i++) {           // warts sit on the cap surface
      const a = i * 2.4 + rng() * 0.5, e = 0.22 + (i / 18) * 1.2, s = r * rng.range(0.025, 0.07), x = Math.cos(a) * Math.cos(e), z = Math.sin(a) * Math.cos(e), y = Math.sin(e); B0.set(x, y * 2, z).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(UP, B0), O = new THREE.Vector3(x * r * 0.97, y * r * 0.483, z * r * 0.97).add(o);
      sheet(B, 2, 7, (f, t) => { const w = t * 6.283, k = s * (1 - f * 0.55) * (f === 1 ? 0 : 1) * (0.8 + 0.4 * noise2(i + Math.cos(w), Math.sin(w) + i)); v.set(Math.cos(w) * k, s * 0.42 * f, Math.sin(w) * k).applyQuaternion(q).add(O); n.set(Math.cos(w) * (1 - f), 0.4 + f, Math.sin(w) * (1 - f)).normalize().applyQuaternion(q); c.copy(wart).multiplyScalar(0.55 + 0.4 * f); });
    }
  }
  for (const s of L.limbs.filter((q) => q.bark === 3)) {      // fibrous stalks, swollen at the foot, with a ragged ring
    const B = get('flesh', s.a.x, s.a.z), len = s.b.y - s.a.y; sheet(B, 12, 24, (f, t) => { const w = t * 6.283, q = (s.ra + (s.rb - s.ra) * f) * (1 + 0.22 * Math.exp(-f * len / 0.35) + 0.03 * Math.sin(w * 9 + f * 3)); v.copy(s.a).lerp(s.b, f); v.x += Math.cos(w) * q; v.z += Math.sin(w) * q; n.set(Math.cos(w), 0.05, Math.sin(w)).normalize(); c.copy(pale).multiplyScalar((0.62 + 0.4 * noise2(w * 7, f * len * 0.8 + s.a.x)) * (0.4 + 0.6 * smooth(0, 0.8, v.y - heightAt(v.x, v.z)))); });
    const at = 0.74, q = s.ra + (s.rb - s.ra) * at; for (const under of [false, true]) sheet(B, 2, 26, (f, t) => { const w = t * 6.283, k = q * (1.02 + f * (0.3 + 0.06 * Math.sin(w * 5 + s.a.x))); v.copy(s.a).lerp(s.b, at); v.x += Math.cos(w) * k; v.z += Math.sin(w) * k; v.y -= f * f * q * (0.75 + 0.1 * Math.sin(w * 7) + 0.07 * Math.sin(w * 13)); n.set(Math.cos(w) * 0.5, under ? -0.8 : 0.8, Math.sin(w) * 0.5).normalize(); c.copy(pale).multiplyScalar(under ? 0.45 : 0.8); }, !under);
  }
  const bands = [hex('#2a1c14'), hex('#6b4526'), hex('#8f6a3c'), hex('#c7b48c')];
  for (const s of L.shelves) {               // bracket fungus: a ringed half disc
    const { o, turn, w } = s, B = get('flesh', o.x, o.z), ring = (k, t) => { const u = clamp(k + 0.05 * Math.sin(t * 17 + o.y * 3), 0, 0.999) * 3, i = Math.floor(u); return c.lerpColors(bands[i], bands[i + 1], u - i).multiplyScalar(0.72 + 0.3 * Math.sin(k * 34) ** 2); };
    sheet(B, 8, 18, (k, t) => { const a = turn - 1.62 + t * 3.24, q = w * 1.15 * k; v.set(Math.cos(a) * q + o.x, o.y + 0.12 - 0.09 * k ** 4 + 0.012 * Math.sin(k * 30), Math.sin(a) * q + o.z); n.set(Math.cos(a) * k ** 4, 1, Math.sin(a) * k ** 4).normalize(); ring(k, t); });
    sheet(B, 4, 18, (k, t) => { const a = turn - 1.62 + t * 3.24, q = w * 1.15 * (1 - 0.5 * k); v.set(Math.cos(a) * q + o.x, o.y + 0.03 - 0.2 * smooth(0, 1, k), Math.sin(a) * q + o.z); n.set(Math.cos(a) * 0.5, -0.8, Math.sin(a) * 0.5).normalize(); c.copy(bands[3]).multiplyScalar(0.75 - 0.35 * k); });
  }

  // ---- boards: every plank is one board of the scan --------------------------
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  L.planks.forEach((p, j) => {
    const B = get('wood', p.center.x, p.center.z), long = p.half.x > p.half.z ? 0 : 2, h = [p.half.x, p.half.y, p.half.z], ax = [X.set(1, 0, 0).applyQuaternion(p.quat), Y.set(0, 1, 0).applyQuaternion(p.quat), Z.set(0, 0, 1).applyQuaternion(p.quat)], board = (j * 5 % 6 + 0.06) / 6, slide = p.tint * 3;
    for (let f = 0; f < 6; f++) {
      const k = f >> 1, sign = f & 1 ? 1 : -1, a = (k + 1) % 3, b = (k + 2) % 3, first = B.count; n.copy(ax[k]).multiplyScalar(sign);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = [0, 0, 0]; w[k] = sign; w[a] = s; w[b] = t; v.copy(p.center); for (let i = 0; i < 3; i++) v.addScaledVector(ax[i], w[i] * h[i]); const along = w[long] * h[long], cross = long === 0 ? (k === 1 ? w[2] : w[1] * 0.12) : (k === 1 ? w[0] : w[1] * 0.12); c.setScalar((0.8 + p.tint * 0.45) * (k === long ? 0.55 : k === 1 ? 1 : 0.7)); B.vert(v, n, c, along / 2 + slide, board + (cross + 1) / 2 * 0.88 / 6); }
      sign > 0 ? B.i.push(first, first + 1, first + 2, first, first + 2, first + 3) : B.i.push(first, first + 2, first + 1, first, first + 3, first + 2);
    }
  });
  const mats = { stone: rockMaterial(T), cliff: rockMaterial(T, 'cliff', 4.6), crag: rockMaterial(T, 'cliff', 3), flesh: fungus(T), wood: scanned(T, 'boards', { bump: 1.2, shine: 0.1, moss: 0.35 }) };
  for (const k in groups) add(groups[k].geometry(), mats[k.split('|')[0]]);
  const rope = new Builder(); for (const l of L.ropes) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 26, 0.022, 6), p = g.attributes.position, m = g.attributes.normal, first = rope.count; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(m, i); rope.vert(v, n, c.set('#6b5638').multiplyScalar(i * 5 % 7 < 3 ? 0.55 : 1)); } for (const i of g.index.array) rope.i.push(first + i); } add(rope.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
}
