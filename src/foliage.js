// Everything that grows leaves: crowns, fir boughs, bushes, ferns, nettles, sorrel, grass and the
// far skyline. All of it is cut from one sheet of pictures of real plants, assets/leaves.webp.
import * as THREE from 'three';
import { mulberry, noise2, clamp } from './rng.js';
import { heightAt, ground, pathDistance } from './terrain.js';
import { Builder, sector } from './timber.js';
import { dusk } from './surfaces.js';

export const wind = { value: 0 };
const cell = (x, y, w, h) => ({ u: x / 2048, v: 1 - (y + h) / 4096, w: w / 2048, h: h / 4096 }), hex = (h) => new THREE.Color(h);
export const LEAF = { ash: [cell(0, 0, 1024, 1024), cell(1024, 0, 1024, 1024)], oak: [cell(0, 1024, 1024, 1024), cell(1024, 1024, 1024, 1024)], bough: [0, 1, 2, 3].map((i) => cell(i * 512, 2048, 512, 1024)), fir: [0, 1, 2].map((i) => cell(i * 256, 3072, 256, 512)), far: cell(768, 3072, 256, 512), fern: [0, 1, 2].map((i) => cell(1024 + i * 256, 3072, 256, 1024)), nettle: cell(1792, 3072, 256, 512), sorrel: cell(1792, 3584, 256, 256) };
const TILE = 16;                              // metres a side for the undergrowth's pieces
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();

/** Leaves sway, are lit softly from both sides, and keep their fullness far away instead of thinning out. */
function leafy(material, amount, extra = '') {
  material.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = vec4(transformed, 1.0); vec3 root = vec3(0.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; root = instanceMatrix[3].xyz;
      #endif
      ${extra}
      float gust = 0.55 + 0.45 * sin(uWind * 0.5 + wp.x * 0.05 + wp.z * 0.04);
      wp.xz += ${amount} * gust * vec2(sin(uWind * 1.6 + wp.x * 0.8 + wp.y), cos(uWind * 1.3 + wp.z * 0.8 + wp.y * 0.7));
      vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 dx = dFdx(vMapUv) * vec2(2048.0, 4096.0), dy = dFdy(vMapUv) * vec2(2048.0, 4096.0); diffuseColor.a *= 1.0 + 0.3 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= 1.45; reflectedLight.directDiffuse *= 1.12;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    dusk(s, '#include <alphatest_fragment>', 'diffuseColor.a');
  };
  material.customProgramCacheKey = () => 'leafy' + amount + extra; return material;
}
const leafMaterial = (T, amount, extra) => leafy(new THREE.MeshLambertMaterial({ map: T.leaves, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }), amount, extra);

export function buildFoliage(L, T, add, root) {
  const rng = mulberry(99), groups = {}, low = {}, get = (p) => groups[sector(p.x, p.z)] ??= new Builder(), under = (p) => low[`${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`] ??= new Builder(), c = new THREE.Color(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), z = new THREE.Vector3(), e = new THREE.Euler();

  /** A leafy branch: a picture on a shallow dish, so that it never looks like a flat card. Light falls on the tree's crown as a whole, not on each branch by itself. */
  function card(B, o, q, s, k, middle, colour, flip, bulge = 0.22) {
    e1.set(flip ? -s : s, 0, 0).applyQuaternion(q); e2.set(0, s, 0).applyQuaternion(q); z.set(0, 0, s * bulge).applyQuaternion(q); const f = B.count;
    for (const [x, y, d] of [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 1]]) { v.copy(o).addScaledVector(e1, x).addScaledVector(e2, y).addScaledVector(z, d); n.copy(v).sub(middle.p); const l = Math.min(1.2, n.length() / middle.r); n.normalize().addScaledVector(UP, 0.35).normalize(); c.copy(colour).multiplyScalar(clamp(0.55 + 0.42 * l + 0.12 * n.y, 0.45, 1.15)); B.vert(v, n, c, k.u + (x + 1) / 2 * k.w, k.v + (y + 1) / 2 * k.h); }
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) B.i.push(f + i, f + j, f + 4);
  }
  /** One spray of leaves at the end of a branch. Ragged on purpose: some branches reach out, some hang. */
  function crown(B, p, r, kind, colour, middle, m) {
    for (let i = 0; i < m; i++) {
      const out = i % 4 === 1, w = i * 2.4 + rng() * 0.9, reach = out ? r * rng.range(0.8, 1.1) : r * rng.range(0.1, 0.72), y = out ? rng.range(-0.25, 0.3) : rng.range(-0.55, 0.6), s = Math.min(1.25, r * rng.range(0.5, 0.9)), lie = i % 3 === 0;
      e.set(lie ? rng.range(-1.9, -1.1) : rng.range(-0.5, 0.4), w * 1.7 + rng(), rng.range(-0.6, 0.6), 'YXZ'); card(B, new THREE.Vector3(p.x + Math.cos(w) * reach, p.y + y * r * 0.75, p.z + Math.sin(w) * reach), Q.setFromEuler(e), s, LEAF[kind][Math.floor(rng() * 2)], middle, c2.copy(colour).multiplyScalar(rng.range(0.86, 1.12)), rng() < 0.5, rng.range(0.2, 0.45));
    }
  }
  const c2 = new THREE.Color();
  /** A strip that bends as it goes: fir boughs and fern fronds. */
  function frond(B, o, yaw, lift, droop, len, wide, k, colour, { rows = 3, fold = 0, roll = 0, dark = 0.45 } = {}) {
    const f = B.count, out = [Math.cos(yaw), Math.sin(yaw)], cols = fold ? [-1, 0, 1] : [-1, 1]; let x = 0, y = 0, tilt = lift;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows; if (r) { x += Math.cos(tilt) * len / rows; y += Math.sin(tilt) * len / rows; tilt -= droop / rows; }
      for (const s of cols) { const w = s * wide, dip = fold ? -Math.abs(s) * wide * fold : 0; v.set(o.x + out[0] * x - out[1] * w, o.y + y + dip + w * roll, o.z + out[1] * x + out[0] * w); n.set(out[0] * 0.45 - out[1] * s * 0.35, 0.8, out[1] * 0.45 + out[0] * s * 0.35).normalize(); c.copy(colour).multiplyScalar(dark + (1 - dark) * t); B.vert(v, n, c, k.u + (s + 1) / 2 * k.w, k.v + t * k.h); }
    }
    const C = cols.length; for (let r = 0; r < rows; r++) for (let i = 0; i + 1 < C; i++) { const a = f + r * C + i, b = a + C; B.i.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  /** Upright plants: the same picture on two or three crossed cards. */
  function upright(B, p, k, w, h, turns, yaw, colour, lean = 0) {
    for (let i = 0; i < turns; i++) { const a = yaw + i * Math.PI / turns, x = Math.cos(a), q = Math.sin(a), f = B.count; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { v.set(p.x + x * s * w + lean * t * q, p.y + t * h, p.z + q * s * w + lean * t * x); n.set(-q * 0.3, 0.9, x * 0.3).normalize(); c.copy(colour).multiplyScalar(0.6 + 0.4 * t); B.vert(v, n, c, k.u + (s + 1) / 2 * k.w, k.v + t * k.h); } B.i.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  }

  const mix = (a, b, t, bright = 1) => hex(a).lerp(hex(b), clamp(t, 0, 1)).multiplyScalar(bright);
  for (const t of L.trees) {
    if (t.kind === 'pine') {                  // whorls of drooping boughs all the way up, longest at the bottom
      const list = t.puffs, low = list[0].p.y - 0.5, high = list[list.length - 1].p.y + 0.35, colour = mix('#aebd9c', '#d6dcae', t.tint), B = get(t.base); let turn = t.tint * 6;
      const axis = (y) => { let i = 0; while (i < list.length - 2 && list[i + 1].p.y < y) i++; const k = clamp((y - list[i].p.y) / (list[i + 1].p.y - list[i].p.y), -0.6, 1); return { x: list[i].p.x + (list[i + 1].p.x - list[i].p.x) * clamp(k, 0, 1), z: list[i].p.z + (list[i + 1].p.z - list[i].p.z) * clamp(k, 0, 1), r: list[i].r + (list[i + 1].r - list[i].r) * k }; };
      for (let y = low; y < high; y += 0.34 + 0.16 * (high - y) / (high - low)) { const f = (y - low) / (high - low), g = axis(y), m = f > 0.85 ? 4 : 5; turn += 0.9; for (let i = 0; i < m; i++) { const len = Math.max(0.35, g.r * rng.range(0.78, 1.12)); frond(B, { x: g.x, y: y + rng.range(-0.12, 0.12), z: g.z }, turn + i / m * 6.283 + rng.range(-0.25, 0.25), -0.18 + f * 0.95, 0.42 - f * 0.25, len, len * 0.34 + 0.08, LEAF.bough[Math.floor(rng() * 4)], c.copy(colour).multiplyScalar(rng.range(0.85, 1.1)).clone(), { fold: 0.28, roll: rng.range(-0.3, 0.3), dark: 0.35 }); } }
      upright(B, { x: list[list.length - 1].p.x, y: high - 0.75, z: list[list.length - 1].p.z }, LEAF.fir[1], 0.42, 1.6, 2, t.tint * 3, colour); continue;
    }
    const kind = t.kind === 'birch' ? 'ash' : 'oak', [a, b] = { oak: ['#a6a283', '#cdb98a'], birch: ['#b6bb94', '#dccb94'], elder: ['#a4a88a', '#bdba94'] }[t.kind];
    const middle = { p: t.puffs.reduce((q, p) => q.add(p.p), new THREE.Vector3()).divideScalar(t.puffs.length), r: 0 }; middle.p.y -= 0.6; for (const p of t.puffs) middle.r = Math.max(middle.r, p.p.distanceTo(middle.p) + p.r * 0.6);
    for (const p of t.puffs) crown(get(t.base), p.p, p.r * 1.12, kind, mix(a, b, t.tint * 0.7 + rng() * 0.3), middle, t.kind === 'elder' ? 15 : t.kind === 'birch' ? 10 : 12);
  }
  for (const b of L.bushes) { const p = b.p.clone().add(v.set(0, 0.24 * b.s, 0)), r = 0.7 * b.s; crown(under(b.p), p, r, 'oak', mix('#a9b184', '#d2cf92', b.tint), { p: b.p.clone().add(v.set(0, -0.3, 0)), r: r * 1.7 }, 7); }
  for (const t of L.rim) { const leaf = t.tint > 0.86, k = leaf ? LEAF.far : LEAF.fir[Math.floor(t.rot * 10) % 3], h = t.h * (leaf ? 0.85 : 1.1); upright(get(t.p), t.p, k, h * (leaf ? 0.38 : [0.28, 0.27, 0.36][Math.floor(t.rot * 10) % 3]), h, 2, t.rot, mix('#7f9a86', '#a7b792', t.tint)); }
  for (const f of L.ferns) { const m = 8 + Math.floor(f.tint * 4), B = under(f.p), colour = mix('#a3a878', '#d3c98e', f.tint), l = 0.78 * f.s; for (let i = 0; i < m; i++) { const inner = i >= m - 3; frond(B, { x: f.p.x, y: f.p.y - 0.02, z: f.p.z }, f.rot + i * 2.4, (inner ? 1.25 : 0.85) + rng.range(-0.12, 0.12), inner ? 1.1 : 1.35, l * rng.range(0.8, 1.15), l * 0.15, LEAF.fern[i % 3], colour, { roll: rng.range(-0.25, 0.25), dark: 0.4 }); } }
  L.flowers.forEach((f, i) => { const B = under(f.p), g = 0.85 + 0.3 * f.tint; if (i % 5 < 3) for (let j = 0; j < 3; j++) { const w = f.rot + j * 2.1, x = f.p.x + Math.cos(w) * 0.16 * j, y = f.p.z + Math.sin(w) * 0.16 * j; upright(B, { x, y: heightAt(x, y) - 0.015, z: y }, LEAF.sorrel, 0.17 * f.s, 0.2 * f.s, 2, w, mix('#d7dcc4', '#ffffff', f.tint, g)); } else for (let j = 0; j < 4; j++) { const w = f.rot + j * 1.9, d = 0.1 + 0.09 * j, x = f.p.x + Math.cos(w) * d, y = f.p.z + Math.sin(w) * d, h = rng.range(0.42, 0.78) * f.s; upright(B, { x, y: heightAt(x, y) - 0.02, z: y }, LEAF.nettle, h * 0.25, h, 2, w, mix('#a9b58c', '#d5d9a6', f.tint), rng.range(-0.08, 0.08)); } });

  const leaves = leafMaterial(T, '0.05'), foliage = Object.values(groups).map((B) => add(B.geometry(), leaves)); for (const m of foliage) m.renderOrder = 1;

  // Undergrowth and grass are drawn near the player only, and melt away with distance.
  const reach = { value: 26 }, near = [], grass = [], fade = (mat) => { const hook = mat.onBeforeCompile, key = mat.customProgramCacheKey; mat.onBeforeCompile = (s) => { hook(s); s.uniforms.uReach = reach; s.fragmentShader = 'uniform float uReach;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(uReach * 0.72, uReach, length(vViewPosition));\n#include <alphatest_fragment>'); }; mat.customProgramCacheKey = () => 'fade' + key(); return mat; };
  const small = fade(leafMaterial(T, '0.02')); for (const k in low) { const [x, y] = k.split(',').map(Number), m = add(low[k].geometry(), small); m.renderOrder = 1; m.userData = { x: (x + 0.5) * TILE, z: (y + 0.5) * TILE }; near.push(m); }
  {
    // A tuft: five blades of the picture leaning outward from one root.
    const b = new Builder(), k = cell(0, 3584, 512, 512); for (let i = 0; i < 4; i++) { const a = i * 1.571 + (i % 2) * 0.3, x = Math.cos(a), q = Math.sin(a), f = b.count, lean = 0.3 + 0.12 * (i % 2); for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) b.vert(v.set(x * s * 0.5 - q * (0.06 + lean * t), t * (0.95 - 0.1 * (i % 2)), q * s * 0.5 + x * (0.06 + lean * t)), n.set(-q * 0.4, 0.9, x * 0.4).normalize(), c.setScalar(1), k.u + (s + 1) / 2 * k.w, k.v + t * k.h * 0.98); b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); }
    const geo = b.geometry(), mat = fade(leafMaterial(T, '0.05 * position.y')), hook = mat.onBeforeCompile;
    mat.onBeforeCompile = (s) => { hook(s); s.vertexShader = 'attribute float low;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x += low * 0.25;'); };
    const g = {}, SIDE = 10;
    for (let gx = -7; gx < 7; gx++) for (let gz = -7; gz < 7; gz++) {
      const l = [];
      for (let i = 0; i < 300; i++) {
        const x = (gx + rng()) * SIDE, y = (gz + rng()) * SIDE, r = Math.hypot(x, y), thick = noise2(x / 6 + 11, y / 6 + 4), tall = rng(); if (r > 63 || thick < 0.34 + 0.4 * rng() || pathDistance(x, y) < 1.2 || Math.hypot(x - L.pond.x, y - L.pond.z) < L.pond.r - 1 || Math.hypot(x, y - 34) < 2.2) continue; if (ground(x, y, g).ny < 0.72 || L.world.dist(x, g.h + 0.12, y) < 0.06) continue; l.push([x, y, tall < 0.6 ? 1 : 0, thick]);
      }
      if (!l.length) continue; const m = new THREE.InstancedMesh(geo.clone(), mat, l.length), p = new THREE.Vector3(), s = new THREE.Vector3(); m.geometry.setAttribute('low', new THREE.InstancedBufferAttribute(new Float32Array(l.map((q) => q[2])), 1));
      l.forEach(([x, y, short, thick], i) => { const h = (short ? rng.range(0.42, 0.72) : rng.range(0.4, 0.75)) * (0.65 + thick * 0.55); M.compose(p.set(x, heightAt(x, y) - 0.03, y), Q.setFromAxisAngle(UP, rng() * 6.28), s.set(h * rng.range(0.95, 1.3), h, h * rng.range(0.95, 1.3))); m.setMatrixAt(i, M); m.setColorAt(i, short ? mix('#b5ae78', '#dccf96', rng()) : mix('#b9ae84', '#d8c89c', rng())); });
      m.receiveShadow = true; m.renderOrder = 1; m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.userData = { x: (gx + 0.5) * SIDE, z: (gz + 0.5) * SIDE, full: l.length }; root.add(m); grass.push(m);
    }
  }
  return { foliage, grass, near, reach };
}
