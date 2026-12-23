// Hats, faces and the big expressive hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, ball, leafGeo } from './shapes.js';
import { find } from './cosmetics.js';
const cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), ring = (r, t, arc = 6.2832) => new THREE.TorusGeometry(r, t, 7, 24, arc), T = Math.PI * 2;

const HATS = {
  acorncap: () => { const l = [part(new THREE.SphereGeometry(0.172, 20, 8, 0, 7, 0, 1.35), '#8a5a2c', { scale: [1.06, 0.78, 1.04], at: [0, 0.052, 0.01] }), part(cyl(0.012, 0.018, 0.07, 7), '#5d3b1c', { at: [0.008, 0.215, 0.01], rot: [0, 0, -0.25] })];
    for (let r = 0; r < 4; r++) for (let i = 0, n = 16 - r * 3; i < n; i++) { const a = (i + r / 2) / n * T, e = 0.28 + r * 0.33; l.push(part(ball(0.026, 6), r % 2 ? '#a87238' : '#754a22', { scale: [1, 0.6, 1], at: [Math.cos(a) * Math.cos(e) * 0.176, 0.056 + Math.sin(e) * 0.128, 0.01 + Math.sin(a) * Math.cos(e) * 0.174] })); } return l; },
  toadstool: () => { const l = [part(new THREE.SphereGeometry(0.23, 24, 10, 0, 7, 0, 1.57), '#d2442f', { scale: [1, 0.72, 1], at: [0, 0.115, 0.01] }), part(cyl(0.225, 0.1, 0.035, 24), '#f7ead0', { at: [0, 0.1, 0.01] })];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, e = i ? 0.35 + (i % 3) * 0.33 : 1.5; l.push(part(ball(0.03, 8), '#fff6e2', { scale: [1, 0.55, 1], at: [Math.cos(a) * Math.cos(e) * 0.225, 0.118 + Math.sin(e) * 0.162, 0.01 + Math.sin(a) * Math.cos(e) * 0.225], shade: 0 })); } return l; },
  flowers: () => { const l = [part(ring(0.165, 0.013), '#4f8a35', { rot: [Math.PI / 2 - 0.12, 0, 0], at: [0, 0.075, 0.01] })], hue = ['#ffffff', '#ffb0c4', '#ffd45a', '#c3a5ff'];
    for (let i = 0; i < 10; i++) { const a = i / 10 * T, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.168 + 0.01, y = 0.08 - Math.sin(a) * 0.02; for (let k = 0; k < 5; k++) { const b = k / 5 * T, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(a), 0.45, Math.sin(a)).normalize()), o = new THREE.Vector3(Math.cos(b) * 0.021, Math.sin(b) * 0.021, 0.006).applyQuaternion(q); l.push(part(ball(0.016, 6), hue[i % 4], { at: [x + o.x, y + o.y, z + o.z], shade: 0.1 })); } l.push(part(ball(0.013, 6), i % 4 === 2 ? '#d2743a' : '#ffcb3d', { at: [x * 1.09, y + 0.006, z * 1.09], shade: 0 })); } return l; },
  antlers: () => { const l = []; for (const s of [-1, 1]) { const seg = (a, b, r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = cyl(r * 0.65, r, d.length(), 7); l.push(part(g, '#a5774a', { quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), at: A.addScaledVector(d, 0.5).toArray(), shade: 0.15 })); }, P = (x, y, z) => [s * x, y, z];
    seg(P(0.07, 0.1, 0), P(0.13, 0.23, 0.02), 0.017); seg(P(0.13, 0.225, 0.02), P(0.12, 0.36, 0.0), 0.013); seg(P(0.13, 0.23, 0.02), P(0.22, 0.29, -0.01), 0.011); seg(P(0.125, 0.29, 0.01), P(0.06, 0.36, -0.02), 0.009); seg(P(0.19, 0.27, 0), P(0.21, 0.36, 0.02), 0.008); l.push(part(leafGeo(0.07, 0.03), '#7fb046', { at: P(0.215, 0.35, 0.015), rot: [0, 0, -s * 0.6] })); } return l; },
  explorer: () => [part(cyl(0.255, 0.265, 0.016, 28), '#b99257', { at: [0, 0.078, 0.01], rot: [-0.08, 0, 0], shade: 0.1 }), part(cyl(0.135, 0.168, 0.12, 22), '#c8a166', { at: [0, 0.142, 0.012], rot: [-0.08, 0, 0] }), part(cyl(0.166, 0.17, 0.03, 22), '#6b3a24', { at: [0, 0.1, 0.01], rot: [-0.08, 0, 0] }), part(leafGeo(0.13, 0.03), '#e2543e', { at: [0.15, 0.11, 0.05], rot: [0.5, 1.4, 0.2] })],
  wizard: () => { const l = [part(cyl(0.25, 0.255, 0.014, 28), '#39347d', { at: [0, 0.082, 0.01], shade: 0 })]; let y = 0.086, z = 0.01; const r = [0.165, 0.125, 0.085, 0.045, 0.006]; for (let i = 0; i < 4; i++) { l.push(part(cyl(r[i + 1], r[i], 0.095, 18), '#4a43a0', { at: [0, y + 0.045, z + i * i * 0.004], rot: [i * 0.13, 0, 0], shade: 0.1 })); y += 0.088; z += 0.004 * i; } l.push(part(cyl(0.163, 0.168, 0.028, 20), '#ffc93c', { at: [0, 0.105, 0.01] }));
    for (const [a, h, q] of [[-1.3, 0.16, 0.022], [-2.1, 0.22, 0.017], [-0.5, 0.26, 0.015]]) { const R = 0.17 - (h - 0.09) * 0.46; l.push(part(new THREE.OctahedronGeometry(q), '#ffe27a', { at: [Math.cos(a) * R, h, Math.sin(a) * R + 0.012], shade: 0 })); } return l; },
  crown: () => { const l = [part(new THREE.CylinderGeometry(0.158, 0.15, 0.055, 24, 1, true), '#ffb81f', { at: [0, 0.112, 0.01], shade: 0.1 }), part(new THREE.CylinderGeometry(0.15, 0.144, 0.055, 24, 1, true).scale(-1, 1, 1), '#c47f0c', { at: [0, 0.112, 0.01] }), part(ring(0.152, 0.011), '#ffd75e', { rot: [Math.PI / 2, 0, 0], at: [0, 0.087, 0.01] })]; for (let i = 0; i < 7; i++) { const a = i / 7 * T - Math.PI / 2, x = Math.cos(a) * 0.156, z = Math.sin(a) * 0.156 + 0.01; l.push(part(new THREE.ConeGeometry(0.033, 0.085, 5), '#ffc533', { at: [x, 0.175, z], shade: 0.15 }), part(ball(0.013, 8), '#fff2c0', { at: [x, 0.222, z], shade: 0 }), part(new THREE.OctahedronGeometry(0.016), ['#e0354b', '#3aa0e8', '#46c46a'][i % 3], { at: [x * 1.04, 0.113, (z - 0.01) * 1.04 + 0.01], shade: 0 })); } return l; },
};
const FACES = {
  moustache: () => [-1, 1].flatMap((s) => [part(ball(0.026, 10), '#3b2417', { scale: [1.35, 0.62, 0.6], rot: [0, s * 0.25, s * -0.25], at: [s * 0.045, -0.098, -0.158] }), part(ball(0.017, 8), '#3b2417', { scale: [1.5, 0.55, 0.6], rot: [0, s * 0.5, s * 0.5], at: [s * 0.083, -0.094, -0.14] })]),
  specs: () => [...[-1, 1].flatMap((s) => [part(ring(0.044, 0.0065), '#d9a441', { at: [s * 0.062, 0.022, -0.163], shade: 0 }), part(cyl(0.0045, 0.0045, 0.15, 6), '#d9a441', { rot: [Math.PI / 2, 0, 0], at: [s * 0.13, 0.03, -0.085], shade: 0 })]), part(cyl(0.005, 0.005, 0.036, 6), '#d9a441', { rot: [0, 0, Math.PI / 2], at: [0, 0.028, -0.168], shade: 0 })],
  shades: () => [...[-1, 1].flatMap((s) => [part(new THREE.CapsuleGeometry(0.031, 0.03, 4, 12), '#15161c', { rot: [0, 0, Math.PI / 2], scale: [1, 1.05, 0.35], at: [s * 0.062, 0.018, -0.168], shade: 0.1 }), part(new THREE.CapsuleGeometry(0.005, 0.02, 2, 6), '#8fa6c9', { rot: [0, 0, 0.8], at: [s * 0.062 - 0.012, 0.028, -0.181], shade: 0 }), part(cyl(0.006, 0.006, 0.16, 6), '#15161c', { rot: [Math.PI / 2, 0, 0], at: [s * 0.133, 0.03, -0.088], shade: 0 })]), part(cyl(0.009, 0.009, 0.05, 6), '#15161c', { rot: [0, 0, Math.PI / 2], at: [0, 0.032, -0.168], shade: 0 })],
  leafmask: () => [-1, 1].flatMap((s) => [[1.05, 0.13, '#5d9a34'], [1.75, 0.12, '#7fb646'], [0.45, 0.1, '#8cc04c']].map(([r, l, c], i) => part(leafGeo(l, 0.05), c, { rot: [0.12, s * -0.35, -s * r], at: [s * 0.012, 0.058 - i * 0.012, -0.158 - i * 0.003] })).concat(part(ring(0.042, 0.009), '#3f7326', { at: [s * 0.062, 0.022, -0.16], shade: 0 }))),
  warpaint: () => [-1, 1].flatMap((s) => [[-0.008, '#ffffff'], [-0.026, '#ff5a3c']].map(([y, c]) => part(new THREE.CapsuleGeometry(0.0062, 0.034, 3, 6), c, { rot: [0, s * 0.72, Math.PI / 2 + s * 0.18], at: [s * 0.113, y - 0.008, -0.113 + y * 0.12], shade: 0 }))).concat(part(new THREE.CapsuleGeometry(0.0075, 0.04, 3, 6), '#ffffff', { rot: [-0.45, 0, 0], at: [0, 0.072, -0.142], shade: 0 })),
};
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const hatGeometry = (id) => HATS[id] ? memo('h' + id, () => mergeGeometries(HATS[id]().map((g) => g.index ? g.toNonIndexed() : g))) : null;
export const faceGeometry = (id) => FACES[id] ? memo('f' + id, () => mergeGeometries(FACES[id]().map((g) => g.index ? g.toNonIndexed() : g))) : null;

// ---- hands -----------------------------------------------------------------
// One mesh per hand. Thumb, index and the grip fingers each bend through two
// morph targets (half and full), so a fist closes like a fist in one draw call.
const Z = new THREE.Vector3(0, 0, -1), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
function handParts(side, fur, glove, pose) {
  const s = side ? 1 : -1, { skin, pad, tip, studs } = glove, l = [], o = (x) => ({ ...x, indexed: true });   // s: thumb points to -s
  const box = (w, h, d) => { const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** 0.55; p.setXYZ(i, f(p.getX(i)) * w, f(p.getY(i)) * h, f(p.getZ(i)) * d); } g.computeVertexNormals(); return g; };
  l.push(part(box(0.064, 0.03, 0.066), skin, o({ at: [0, 0, 0.004] })), part(box(0.05, 0.012, 0.05), pad, o({ at: [0, -0.024, 0.004], shade: 0 })), part(box(0.03, 0.022, 0.04), skin, o({ rot: [0, s * 0.5, 0], at: [-s * 0.045, -0.008, 0.012] })));
  for (let i = 0; i < 9; i++) { const a = i / 9 * T; l.push(part(new THREE.ConeGeometry(0.023, 0.06, 5), i % 2 ? fur : '#' + new THREE.Color(fur).multiplyScalar(0.72).getHexString(), o({ rot: [-Math.PI / 2 + Math.sin(a) * -0.35, Math.cos(a) * 0.35, 0], at: [Math.cos(a) * 0.036, Math.sin(a) * 0.024, 0.062], shade: 0 }))); }
  const bone = (from, dir, len, r, colour) => { l.push(part(new THREE.CapsuleGeometry(r, len, 3, 9), colour, o({ quat: new THREE.Quaternion().setFromUnitVectors(YA, dir), at: from.clone().addScaledVector(dir, len / 2).toArray(), shade: 0 }))); return from.clone().addScaledVector(dir, len); };
  const finger = (x, z, splay, lens, r, curl) => {
    let p = new THREE.Vector3(x, 0.002, z), a = -0.1 - curl * 0.1;
    if (studs) l.push(part(new THREE.IcosahedronGeometry(r * 0.72, 1), studs, { at: [x, 0.028, z + 0.004], shade: 0.1 }));
    lens.forEach((len, j) => { a -= curl * [1.25, 1.5, 0.95][j]; const d = Z.clone().applyAxisAngle(XA, a).applyAxisAngle(YA, splay); p = bone(p, d, len, r * (1 - j * 0.07), j === 2 ? tip : skin); });
  };
  finger(-s * 0.042, -0.05, s * 0.13, [0.038, 0.032, 0.02], 0.0205, pose[1]);
  finger(0.001, -0.056, 0, [0.041, 0.034, 0.021], 0.0212, pose[2]); finger(s * 0.042, -0.049, -s * 0.13, [0.036, 0.029, 0.019], 0.0198, pose[2]);
  const mix = (a, b) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), pose[0]).normalize();
  let p = new THREE.Vector3(-s * 0.056, -0.008, -0.004); p = bone(p, mix([-s * 0.8, -0.12, -0.6], [-s * 0.18, -0.62, -0.75]), 0.036, 0.0205, skin); bone(p, mix([-s * 0.45, -0.1, -0.9], [s * 0.85, -0.35, -0.4]), 0.03, 0.019, tip);
  // Studs are flat-shaded; give them a trivial index so everything can merge.
  return mergeGeometries(l.map((g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }));
}
export function handGeometry(side, furId, gloveId) {
  return memo(`g${side}${furId}${gloveId}`, () => {
    const fur = find('fur', furId).c, glove = find('hands', gloveId), base = handParts(side, fur, glove, [0, 0, 0]), pos = [], nor = [];
    for (const f of [0, 1, 2]) for (const k of [0.5, 1]) {
      const pose = [0, 0, 0]; pose[f] = k; const g = handParts(side, fur, glove, pose);
      for (const [name, out] of [['position', pos], ['normal', nor]]) { const a = g.attributes[name].array, b = base.attributes[name].array, d = new Float32Array(a.length); for (let i = 0; i < d.length; i++) d[i] = a[i] - b[i]; out.push(new THREE.BufferAttribute(d, 3)); }
    }
    base.morphAttributes.position = pos; base.morphAttributes.normal = nor; base.morphTargetsRelative = true; base.computeBoundingSphere(); base.boundingSphere.radius += 0.03; return base;
  });
}
/** Sets thumb, index and grip-finger curls (0 open, 1 closed) on a hand mesh. */
export function curlHand(mesh, fingers) { fingers.forEach((c, f) => { mesh.morphTargetInfluences[f * 2] = c < 0.5 ? c * 2 : 2 - c * 2; mesh.morphTargetInfluences[f * 2 + 1] = c < 0.5 ? 0 : c * 2 - 1; }); }
