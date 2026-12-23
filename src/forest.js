// Turns the layout into meshes: merged or instanced per map sector so a headset
// draws only what is in view, in few calls.
import * as THREE from 'three';
import { mulberry, noise2, smooth, clamp } from './rng.js';
import { heights, CELLS, STEP, SIZE, pathDistance, heightAt, PLACES } from './terrain.js';

const col = (h) => new THREE.Color(h), v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export const SUN = new THREE.Vector3(0.52, 0.66, -0.55).normalize();
export const wind = { value: 0 };

class Builder {                       // accumulates one merged mesh
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, c, u, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.u.push(u, w); }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); if (this.i.length) g.setIndex(this.i); return g; }
}
const sector = (x, z) => `${Math.floor((x + 100) / 50)},${Math.floor((z + 100) / 50)}`;

function swaying(material, amount, extra = '') {
  material.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; vec3 root = instanceMatrix[3].xyz;
      #else
        vec3 root = vec3(0.0);
      #endif
      ${extra}
      float gust = 0.6 + 0.4 * sin(uWind * 0.5 + root.x * 0.05 + root.z * 0.04);
      wp.xz += ${amount} * gust * vec2(sin(uWind * 1.7 + wp.x * 0.9 + wp.y), cos(uWind * 1.4 + wp.z * 0.9 + wp.y * 0.7));
      vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  material.customProgramCacheKey = () => amount + extra; return material;
}

export function buildForest(L, T, scene) {
  const rng = mulberry(99), root = new THREE.Group(); scene.add(root);
  const add = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; root.add(m); return m; };
  const moss = col('#6f9a3c');

  // ---- ground ----------------------------------------------------------
  {
    const N = CELLS + 1, grassA = col('#5f8f35'), grassB = col('#86a83f'), dirt = col('#a5835a'), floor = col('#6c6236'), rockA = col('#c2b29c'), rockB = col('#938b86'), sand = col('#b3a273');
    const mat = new THREE.MeshLambertMaterial({ map: T.ground, vertexColors: true }), c = new THREE.Color(), n = new THREE.Vector3(), H = (i, j) => heights[clamp(j, 0, CELLS) * N + clamp(i, 0, CELLS)], P = CELLS / 4;
    for (let pj = 0; pj < 4; pj++) for (let pi = 0; pi < 4; pi++) {
      const b = new Builder();
      for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) {
        const I = pi * P + i, J = pj * P + j, x = I * STEP - SIZE / 2, z = J * STEP - SIZE / 2, y = H(I, J);
        n.set(H(I - 1, J) - H(I + 1, J), 2 * STEP, H(I, J - 1) - H(I, J + 1)).normalize();
        c.lerpColors(grassA, grassB, noise2(x / 7, z / 7)).lerp(floor, smooth(0.5, 0.8, noise2(x / 5 + 30, z / 5)) * 0.65);
        c.lerp(dirt, 1 - smooth(0.7, 1.7, pathDistance(x, z)));
        c.lerp(sand, 1 - smooth(L.pond.r - 2.5, L.pond.r + 0.5, Math.hypot(x - L.pond.x, z - L.pond.z)));
        c.lerp(dirt, (1 - smooth(2.4, 4, Math.hypot(x, z - 34))) * 0.6);
        const steep = 1 - smooth(0.6, 0.82, n.y); if (steep > 0) { const s = new THREE.Color().lerpColors(rockA, rockB, 0.5 + 0.5 * Math.sin(y * 1.7 + noise2(x / 4, z / 4) * 5)); c.lerp(s, steep); }
        b.vert(v.set(x, y, z), n, c, x / 3.2, (z + y * steep) / 3.2);
      }
      for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) { const a = j * (P + 1) + i, d = a + P + 1; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
      add(b.geometry(), mat);
    }
  }

  // ---- trunks, branches, logs ------------------------------------------
  {
    const mats = { bark: new THREE.MeshLambertMaterial({ map: T.bark, vertexColors: true }), birch: new THREE.MeshLambertMaterial({ map: T.birch, vertexColors: true }), stem: new THREE.MeshLambertMaterial({ vertexColors: true }) };
    const tint = [col('#b58a62'), col('#ffffff'), col('#bd7f5e'), col('#efe0c0')], cut = col('#d9b27c'), groups = {}, side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    const limb = ({ a, b, ra, rb, bark }, x, z, log, joined) => {
      const key = (bark === 1 ? 'birch' : bark === 3 ? 'stem' : 'bark') + '|' + sector(x, z), B = groups[key] ??= new Builder(), R = ra > 1.2 ? 20 : ra > 0.3 ? 11 : ra > 0.12 ? 7 : 5, s = B.count, len = a.distanceTo(b), wrapU = Math.max(1, Math.round(ra * 5));
      dir.copy(b).sub(a).normalize(); side.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize(); up.copy(dir).cross(side);
      for (let e = 0; e < 2; e++) for (let i = 0; i <= R; i++) {
        const t = i / R * 6.28318, r = e ? rb : ra; n.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t)); v.copy(e ? b : a).addScaledVector(n, r);
        c.copy(tint[bark]); const g = heightAt(v.x, v.z); c.multiplyScalar(0.55 + 0.45 * smooth(0, 1.6, v.y - g));
        if (bark !== 3) c.lerp(moss, clamp(smooth(0.35, 0.85, n.y) * (log ? 0.95 : 0.55) + (1 - smooth(0.2, 1.5, v.y - g)) * 0.45 * (noise2(v.x * 2, v.z * 2 + e)), 0, 0.9) * (bark === 1 ? 0.5 : 1));
        B.vert(v, n, c, i / R * wrapU, (e ? len : 0) / 2.2 + a.y * 0.31);
      }
      for (let i = 0; i < R; i++) { const k = s + i, m = k + R + 1; B.i.push(k, k + 1, m, m, k + 1, m + 1); }
      for (const [p, r, sgn] of [...(joined ? [] : [[b, rb, 1]]), ...(log ? [[a, ra, -1]] : [])]) {   // rounded tip or sawn face
        const k = B.count; n.copy(dir).multiplyScalar(sgn); const cc = log ? cut : tint[bark];
        B.vert(v.copy(p).addScaledVector(n, log ? 0.01 : r * 0.8), n, cc, 0.5, 0.5);
        for (let i = 0; i <= R; i++) { const t = i / R * 6.28318; v.copy(p).addScaledVector(side, Math.cos(t) * r).addScaledVector(up, Math.sin(t) * r); B.vert(v, n, cc, 0.5 + Math.cos(t) * 0.3, 0.5 + Math.sin(t) * 0.1); }
        for (let i = 1; i <= R; i++) sgn > 0 ? B.i.push(k, k + i, k + i + 1) : B.i.push(k, k + i + 1, k + i);
      }
    };
    for (const t of L.trees) t.segs.forEach((s, i) => limb(s, t.x, t.z, false, t.segs[i + 1]?.a === s.b));
    for (const s of L.limbs) limb(s, s.a.x, s.a.z, s.bark !== 3);
    for (const k in groups) add(groups[k].geometry(), mats[k.split('|')[0]]);
  }

  // ---- rocks, caps, shelves, planks -------------------------------------
  {
    const stone = new THREE.MeshLambertMaterial({ map: T.stone, vertexColors: true }), fungus = new THREE.MeshLambertMaterial({ vertexColors: true }), wood = new THREE.MeshLambertMaterial({ map: T.wood, vertexColors: true });
    const groups = {}, A = col('#d6cdbd'), Bc = col('#b3b9b8'), n = new THREE.Vector3(), c = new THREE.Color();
    const face = (g, x, z, kind, paint, smoothFrom) => {
      const B = groups[kind + '|' + sector(x, z)] ??= new Builder(), p = g.attributes.position, nn = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(nn, i); paint(c, v, n); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); const [s, t] = ay > ax && ay > az ? [v.x, v.z] : ax > az ? [v.z, v.y] : [v.x, v.y]; if (smoothFrom) n.copy(v).sub(smoothFrom).normalize(); B.vert(v, n, c, s / 1.7, t / 1.7); }
    };
    for (const r of L.rocks) { const p = r.geometry.attributes.position; face(r.geometry, p.getX(0), p.getZ(0), 'stone', (c, p, n) => { c.lerpColors(A, Bc, r.tint).multiplyScalar(0.62 + 0.4 * smooth(-0.1, 1.2, p.y - heightAt(p.x, p.z))); c.lerp(moss, smooth(0.55, 0.95, n.y) * (r.carved ? 0.55 : 0.8)); }); }
    const caps = [col('#d2553a'), col('#e09a3c'), col('#8f5bb0')], pale = col('#f4e6c6'), spot = col('#fff3d8');
    for (const m of L.caps) {
      face(m.geometry, m.center.x, m.center.z, 'fungus', (c, p, n) => { if (n.y < -0.2) c.copy(pale).multiplyScalar(0.75); else c.copy(caps[m.hue]).multiplyScalar(0.72 + 0.4 * (p.y - m.center.y) / (m.r * 0.5)); }, m.center.clone().add(new THREE.Vector3(0, -m.r * 0.7, 0)));
      for (let i = 0; i < 13; i++) {          // spots sit on the cap surface
        const a = i * 2.4, e = 0.28 + (i / 13) * 1.05, s = m.r * (0.07 + 0.07 * rng()), g = new THREE.SphereGeometry(s, 8, 4, 0, 6.3, 0, 1.6).toNonIndexed(), cx = Math.cos(a) * Math.cos(e), cz = Math.sin(a) * Math.cos(e), cy = Math.sin(e);
        n.set(cx, cy * 2, cz).normalize(); g.scale(1, 0.35, 1); g.applyQuaternion(Q.setFromUnitVectors(UP, n)); g.translate(m.center.x + cx * m.r * 0.965, m.center.y + cy * m.r * 0.48, m.center.z + cz * m.r * 0.965);
        face(g, m.center.x, m.center.z, 'fungus', (c) => c.copy(spot));
      }
    }
    for (const s of L.shelves) { s.geometry.computeBoundingBox(); const b = s.geometry.boundingBox; face(s.geometry, 0, 0, 'fungus', (c, p, n) => { c.copy(n.y < -0.1 ? pale : caps[1]).multiplyScalar(0.65 + 0.45 * (p.y - b.min.y) / (b.max.y - b.min.y)); }); }
    for (const p of L.planks) { const g = new THREE.BoxGeometry(p.half.x * 2, p.half.y * 2, p.half.z * 2).toNonIndexed(); g.applyQuaternion(p.quat); g.translate(p.center.x, p.center.y, p.center.z); face(g, p.center.x, p.center.z, 'wood', (c) => c.set('#b58a5c').multiplyScalar(0.75 + p.tint * 0.4)); }
    for (const k in groups) add(groups[k].geometry(), { stone, fungus, wood }[k.split('|')[0]]);
    const rope = new THREE.MeshLambertMaterial({ color: '#c9a869' }); for (const l of L.ropes) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 20, 0.022, 5), rope);
  }

  // ---- foliage -----------------------------------------------------------
  const instanced = (geo, mat, items, opts) => {
    const by = {}; for (const it of items) (by[sector(it.p.x, it.p.z)] ??= []).push(it); const out = [];
    for (const k in by) { const m = new THREE.InstancedMesh(geo, mat, by[k].length); by[k].forEach((it, i) => { M.compose(it.p, it.q ?? Q.setFromAxisAngle(UP, it.rot ?? 0), it.scale); m.setMatrixAt(i, M); if (it.color) m.setColorAt(i, it.color); }); m.castShadow = opts?.cast ?? true; m.receiveShadow = opts?.receive ?? false; m.computeBoundingSphere(); m.boundingSphere.radius += 1; m.matrixAutoUpdate = false; root.add(m); out.push(m); }
    return out;
  };
  const cards = (list) => {               // [{ o, n, s, roll?, down? }] -> alpha-cut quads with soft normals
    const b = new Builder(), z = new THREE.Vector3(0, 0, 1), c = new THREE.Color(), p = new THREE.Vector3();
    for (const k of list) { const q = k.q ?? new THREE.Quaternion().setFromUnitVectors(z, k.n).multiply(new THREE.Quaternion().setFromAxisAngle(z, k.roll)), s = b.count; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.set(x * k.s, (k.top ? y - 1 : y) * (k.h ?? k.s), 0).applyQuaternion(q).add(k.o); c.setScalar(k.shade(p)); b.vert(p, k.n, c, (x + 1) / 2, (y + 1) / 2); } b.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    return b.geometry();
  };
  const leafMat = (map, amt) => swaying(new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true }), amt);
  const shell = (count) => { const l = []; for (let i = 0; i < count; i++) { const y = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - y * y), a = i * 2.4 + rng(), k = 0.5 + rng() * 0.32, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), tilt = n.clone().add(new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(1.1)).normalize(); l.push({ o: n.clone().multiplyScalar(k), n: n.clone(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tilt), s: 0.5, shade: (p) => clamp(0.5 + 0.38 * p.y + 0.2 * p.length(), 0.32, 1.1) }); } return l; };
  const tier = () => { const l = []; for (const [n, r, y, sl] of [[9, 0.12, 0.22, 0.75], [8, 0.02, 0.5, 0.95]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + y, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.57 + sl, -a + 1.57, 0, 'YXZ')); l.push({ o: out.clone().multiplyScalar(r).setY(y), n: new THREE.Vector3(out.x * 0.7, 0.7, out.z * 0.7), q, s: 0.42, h: 0.5, top: true, shade: (p) => 0.5 + 0.55 * Math.hypot(p.x, p.z) }); } return l; };
  const puffGeo = cards(shell(34)), tierGeo = cards(tier()), greens = { oak: ['#5f9a35', '#8fb53e'], birch: ['#b9c545', '#e0c24c'], elder: ['#6fa63a', '#a9c446'], pine: ['#3d7a4a', '#5b9455'] };
  const puffs = [], tiers = [];
  for (const t of L.trees) for (const p of t.puffs) { const [a, b] = greens[t.kind], color = col(a).lerp(col(b), clamp(t.tint * 0.7 + rng() * 0.3, 0, 1)); p.tier ? tiers.push({ p: p.p.clone().add(new THREE.Vector3(0, 0.25 * p.r, 0)), scale: new THREE.Vector3(p.r, p.r * 0.85, p.r), rot: rng() * 6, color }) : puffs.push({ p: p.p, scale: new THREE.Vector3(p.r, p.r * 0.8, p.r), rot: rng() * 6, color }); }
  for (const b of L.bushes) puffs.push({ p: b.p.clone().add(new THREE.Vector3(0, 0.25, 0)), scale: new THREE.Vector3(0.8, 0.65, 0.8).multiplyScalar(b.s), rot: b.rot, color: col('#5d8f3a').lerp(col('#8aa845'), b.tint) });
  for (const t of L.rim) for (let i = 0; i < 4; i++) { const r = t.h * (0.3 - i * 0.06); tiers.push({ p: t.p.clone().add(new THREE.Vector3(0, t.h * (0.22 + i * 0.22), 0)), scale: new THREE.Vector3(r, r * 1.1, r), rot: t.rot + i, color: col('#2f6647').lerp(col('#4d8455'), t.tint) }); }
  const lm = leafMat(T.leaves, '0.05'), nm = leafMat(T.needles, '0.04'), foliage = [...instanced(puffGeo, lm, puffs, { receive: true }), ...instanced(tierGeo, nm, tiers, { receive: true })];
  { const b = new THREE.CylinderGeometry(0.12, 0.3, 1, 5, 1, true); b.translate(0, 0.5, 0); instanced(b, new THREE.MeshLambertMaterial({ color: '#6e4d3a' }), L.rim.map((t) => ({ p: t.p, scale: new THREE.Vector3(1, t.h * 0.7, 1) })), { cast: false }); }

  // ferns and flowers
  { const l = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); l.push({ o: new THREE.Vector3(0, 0.02, 0), n: new THREE.Vector3(out.x * 0.4, 0.9, out.z * 0.4), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.85 + (i % 2) * 0.25, -a + 1.57, 0, 'YXZ')), s: 0.17, h: 0.36, shade: (p) => 0.45 + p.length() * 0.8 }); }
    for (const k of l) k.o.add(new THREE.Vector3(0, k.h, 0).applyQuaternion(k.q));
    instanced(cards(l), leafMat(T.fern, '0.02'), L.ferns.map((f) => ({ p: f.p, scale: v.clone().setScalar(f.s), rot: f.rot, color: col('#5f9c45').lerp(col('#9bbb4e'), f.tint) })), { cast: false, receive: true });
    const fl = []; for (let i = 0; i < 5; i++) { const a = i * 2.4, o = new THREE.Vector3(Math.cos(a) * 0.2, 0.22 + (i % 3) * 0.07, Math.sin(a) * 0.2), n = new THREE.Vector3(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4).normalize(); fl.push({ o, n, roll: a, s: 0.065, shade: () => 1 }); }
    const hues = ['#ffffff', '#ffd05c', '#f08aa6', '#a99cf0', '#ff8d5c'].map(col); instanced(cards(fl), leafMat(T.flower, '0.02'), L.flowers.map((f, i) => ({ p: f.p, scale: v.clone().setScalar(f.s * 1.2), rot: f.rot, color: hues[Math.floor(noise2(f.p.x / 9, f.p.z / 9) * 9.9) % 5] })), { cast: false }); }

  // ---- grass: tiles near the player only ----------------------------------
  const grass = [], reach = { value: 26 };
  {
    const b = new Builder(), c = new THREE.Color(), n = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.9, x = Math.cos(a * 2.3) * 0.13, z = Math.sin(a * 2.3) * 0.13, h = 0.17 + (i % 3) * 0.06, w = 0.016, dx = Math.cos(a), dz = Math.sin(a), s = b.count; for (const [t, k] of [[-1, 0], [1, 0], [-0.7, 0.55], [0.7, 0.55], [0, 1]]) { c.setScalar(0.5 + k * 0.65); b.vert(v.set(x + dx * w * t + dz * k * k * 0.09, h * k, z + dz * w * t - dx * k * k * 0.09), n, c, 0, k); } b.i.push(s, s + 1, s + 2, s + 1, s + 3, s + 2, s + 2, s + 3, s + 4); }
    const geo = b.geometry(), mat = swaying(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), '0.035 * uv.y', 'float far = distance(root.xz, cameraPosition.xz); wp.xyz = mix(root, wp.xyz, 1.0 - smoothstep(uReach * 0.6, uReach, far));');
    const hook = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { hook(s); s.uniforms.uReach = reach; s.vertexShader = 'uniform float uReach;\n' + s.vertexShader; };
    const TILE = 10, ga = col('#6c9c38'), gb = col('#a3bd4b');
    for (let gx = -7; gx < 7; gx++) for (let gz = -7; gz < 7; gz++) {
      const l = [];
      for (let i = 0; i < 380; i++) { const x = (gx + rng()) * TILE, z = (gz + rng()) * TILE, r = Math.hypot(x, z); if (r > 62 || pathDistance(x, z) < 1.25 || noise2(x / 5 + 30, z / 5) > 0.74 || Math.hypot(x - L.pond.x, z - L.pond.z) < 8.3 || Math.hypot(x, z + 4) < 2.2 || Math.hypot(x, z - 34) < 2) continue; l.push([x, z]); }
      if (!l.length) continue; const m = new THREE.InstancedMesh(geo, mat, l.length), p = new THREE.Vector3(), s = new THREE.Vector3();
      l.forEach(([x, z], i) => { M.compose(p.set(x, heightAt(x, z) - 0.02, z), Q.setFromAxisAngle(UP, rng() * 6.28), s.setScalar(rng.range(0.75, 1.7))); m.setMatrixAt(i, M); m.setColorAt(i, c.lerpColors(ga, gb, noise2(x / 7, z / 7) * 0.8 + rng() * 0.2)); });
      m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.userData = { x: (gx + 0.5) * TILE, z: (gz + 0.5) * TILE, full: l.length }; root.add(m); grass.push(m);
    }
  }

  // ---- air: light shafts, drifting motes, water, birds, butterflies -------
  {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial({ map: T.shaft, color: '#7fa2d6', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), items = [];
    const q0 = new THREE.Quaternion().setFromUnitVectors(UP, SUN);
    for (const [x, z, s] of [[-5, 26, 1.1], [6, 22, 0.9], [-3, 8, 1.2], [9, -8, 1.3], [-12, 2, 1], [-34, -26, 1.6], [35, -27, 1.6], [31, 24, 1.3], [3, -38, 1.2], [-28, 18, 1.1], [18, 6, 1]]) for (const r of [0, 1.05, 2.1]) { const q = q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, r)); items.push({ p: new THREE.Vector3(x, heightAt(x, z), z).addScaledVector(SUN, 7.5 * s), q, scale: new THREE.Vector3(3.2 * s, 17 * s, 1) }); }
    for (const i of instanced(g, m, items, { cast: false })) i.renderOrder = 5;
  }
  const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: wind, uC: { value: new THREE.Vector3() }, uMap: { value: T.glow } },
    vertexShader: `uniform float uT; uniform vec3 uC; attribute float k; varying float vA; void main(){ vec3 p = position + vec3(sin(uT*.3+k*40.)*.6, uT*(.06+.05*k), cos(uT*.23+k*70.)*.6); p = uC + mod(p - uC + 9., 18.) - 9.; vec4 mv = viewMatrix*vec4(p,1.); float d=-mv.z; vA = smoothstep(9.,4.,d)*smoothstep(.3,1.2,d)*(.35+.65*abs(sin(uT*.8+k*90.))); gl_PointSize = clamp((14.+22.*k)/d*3., 2., 40.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(.75,.42,.3), texture2D(uMap, gl_PointCoord).a*vA*.7); }` }));
  { const p = [], k = []; for (let i = 0; i < 260; i++) { p.push(rng() * 18, rng() * 18, rng() * 18); k.push(rng()); } motes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); motes.geometry.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); motes.frustumCulled = false; root.add(motes); }
  {
    const m = new THREE.ShaderMaterial({ transparent: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uSun: { value: SUN } }]),
      vertexShader: `varying vec3 vW; varying vec2 vR; #include <fog_pars_vertex>
        void main(){ vR = position.xy; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; #include <fog_vertex>
        }`.replace(/; #include/g, ';\n#include'),
      fragmentShader: `uniform float uT; uniform vec3 uSun; varying vec3 vW; varying vec2 vR;\n#include <fog_pars_fragment>
        void main(){ vec2 p = vW.xz; vec2 g = vec2(cos(p.x*2.1+uT*1.1)+cos(p.x*3.7-p.y*2.3+uT*1.6), cos(p.y*2.4-uT*.9)+cos(p.y*4.1+p.x*1.9-uT*1.3));
        vec3 n = normalize(vec3(g.x*.035,1.,g.y*.035)), e = normalize(cameraPosition-vW); float f = pow(1.-max(dot(n,e),0.),3.);
        vec3 c = mix(vec3(.09,.004,.006), vec3(.2,.1,.13), clamp(f*.8+.04,0.,1.)); c += vec3(1.,.5,.4)*pow(max(dot(reflect(-e,n),uSun),0.),120.)*1.6;
        gl_FragColor = vec4(c, mix(.72,.95,f)*smoothstep(1.,.93,length(vR)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        }` });
    m.uniforms.uT = wind; const w = new THREE.Mesh(new THREE.CircleGeometry(1, 48), m); w.rotation.x = -Math.PI / 2; w.scale.setScalar(L.pond.r + 2); w.position.set(L.pond.x, L.pond.y, L.pond.z); root.add(w);
  }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0, 0, 0.4, 1, 0, -0.1, 0, 0, -0.5, -1, 0, -0.1, 0, 0, 0.4], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); const make = (n) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; root.add(i); return i; };
    const birds = make(12 * 1), flies = make(18), hues = ['#8f8a7a', '#6d7480', '#9a8f7c', '#7c6a64'].map(col), spots = L.flowers.filter((_, i) => i % 9 === 0).slice(0, 18);
    for (let i = 0; i < 12; i++) birds.setColorAt(i, col('#050507')); for (let i = 0; i < 18; i++) flies.setColorAt(i, hues[i % 4]);
    const p = new THREE.Vector3(), p2 = new THREE.Vector3(), s = new THREE.Vector3(), o = new THREE.Object3D();
    root.userData.fly = (t) => {
      for (let i = 0; i < 12; i++) { const f = (T) => p2.set(Math.cos(T * 0.12 + i * 0.9) * (28 + (i % 4) * 6), 27 + (i % 5) * 2 + Math.sin(T * 0.3 + i), Math.sin(T * 0.12 + i * 0.9) * (28 + (i % 4) * 6)); p.copy(f(t)); o.position.copy(p); o.lookAt(f(t - 0.5)); const w = Math.sin(t * 9 + i * 2) * smooth(-0.3, 0.4, Math.sin(t * 0.5 + i)); o.scale.set(0.55 - Math.abs(w) * 0.15, 1, 0.5); o.rotation.z += w * 0.35; o.updateMatrix(); birds.setMatrixAt(i, o.matrix); }
      for (let i = 0; i < spots.length; i++) { const c = spots[i].p, f = (T) => p2.set(c.x + Math.sin(T * 0.7 + i) * 1.6 + Math.sin(T * 2.3 + i * 5) * 0.3, c.y + 0.75 + Math.sin(T * 1.9 + i) * 0.3, c.z + Math.cos(T * 0.55 + i * 2) * 1.6); p.copy(f(t)); o.position.copy(p); o.lookAt(f(t - 0.2)); s.set(0.02 + 0.055 * Math.abs(Math.sin(t * 11 + i)), 1, 0.075); o.scale.copy(s); o.updateMatrix(); flies.setMatrixAt(i, o.matrix); }
      birds.instanceMatrix.needsUpdate = flies.instanceMatrix.needsUpdate = true;
    };
  }

  // ---- sky, sun, fog -------------------------------------------------------
  const fogCol = col('#141a20'); scene.fog = new THREE.Fog(fogCol, 3, 52);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uF: { value: fogCol }, uT: wind },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uSun,uF; uniform float uT; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec3 v=normalize(d); float s=dot(v,uSun); vec3 c=mix(uF*1.15, vec3(.012,.018,.04), smoothstep(-.02,.55,v.y)); c+=vec3(.16,.02,.015)*exp(-max(v.y,0.)*7.)*.55;
        vec2 sp=v.xz/(abs(v.y)+.6)*70., g=floor(sp), sf=fract(sp)-.5; c+=vec3(.8,.85,1.)*step(.992,h(g))*smoothstep(.16,.02,length(sf))*smoothstep(.12,.5,v.y)*(.3+.7*h(g+3.));
        float m=smoothstep(.9945,.9952,s); vec3 q=v-uSun; float crater=n(q.xy*42.)*.5+n(q.yz*85.+9.)*.3; c=mix(c,vec3(.95,.3,.2)*(1.15-crater*.75),m); c+=vec3(.6,.1,.06)*pow(max(s,0.),60.)*.5*(1.-m)+vec3(.3,.05,.04)*pow(max(s,0.),8.)*.35;
        vec2 p=v.xz/(v.y+.25)*2.2+uT*.012; float k=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2; c=mix(c,vec3(.035,.03,.04)+vec3(.3,.06,.04)*pow(max(s,0.),10.),smoothstep(.45,.75,k)*smoothstep(.05,.3,v.y)*.85); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; root.add(sky);
  root.add(new THREE.HemisphereLight('#6f8fb8', '#2a201a', 0.85));
  const sun = new THREE.DirectionalLight('#a9c0e6', 1.15); sun.position.copy(SUN).multiplyScalar(130); const sc = sun.shadow.camera; sc.left = sc.bottom = -74; sc.right = sc.top = 74; sc.near = 20; sc.far = 260; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.05; root.add(sun);

  let density = 1;
  return {
    root, sun, foliage, puffs: L.trees.flatMap((t) => t.puffs),
    quality(q) { sun.castShadow = q > 0; reach.value = [15, 25, 36][q]; density = [0.45, 0.8, 1][q]; for (const g of grass) g.count = Math.floor(g.userData.full * density); },
    update(t, eye) { wind.value = t; motes.material.uniforms.uC.value.copy(eye); sky.position.copy(eye); root.userData.fly(t); for (const g of grass) g.visible = Math.hypot(g.userData.x - eye.x, g.userData.z - eye.z) < reach.value + 7; },
  };
}
