// The player: a proboscis monkey. Big drooping nose, pot belly, long grey arms, big
// hands and a tail. No legs: the body ends in a ragged fringe of fur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { label, FONT } from './textures.js';
import { C, part, ball } from './shapes.js';
import { hatGeometry, faceGeometry, handGeometry, curlHand } from './wardrobe.js';
import { cleanLook, find } from './cosmetics.js';

const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), handMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();

function build(fur) {
  const deep = '#' + C(fur).multiplyScalar(0.62).getHexString(), pale = '#ead2ae', skin = '#d39a78', flesh = '#c57f62', grey = '#ab9c8c', rnd = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
  const tuft = (l, r, colour, at, rot) => part(new THREE.ConeGeometry(r, l, 5).translate(0, l / 2, 0), colour, { at, rot, shade: 0.35 });
  const head = [part(ball(0.15, 20), fur, { scale: [1, 0.96, 1] }), part(new THREE.SphereGeometry(0.157, 20, 10, 0, 6.3, 0, 1.2), deep, { scale: [1.02, 1, 1.03], at: [0, 0.006, 0.012], rot: [0.3, 0, 0] }),
    part(ball(0.112, 18), skin, { scale: [1.04, 0.95, 0.62], at: [0, -0.008, -0.092] }), part(ball(0.07, 16), skin, { scale: [1.3, 0.72, 0.9], at: [0, -0.088, -0.098] }), part(new THREE.CapsuleGeometry(0.0055, 0.075, 3, 8), '#6b3227', { rot: [0, 0, Math.PI / 2], at: [0, -0.112, -0.156], shade: 0 }),
    part(new THREE.CapsuleGeometry(0.02, 0.12, 4, 10), flesh, { rot: [0, 0, Math.PI / 2], at: [0, 0.058, -0.143], scale: [1, 1, 0.8] })];
  // The nose: a bridge between the eyes swelling into a long pendulous bulb over the mouth.
  { const path = new THREE.CatmullRomCurve3([[0, 0.05, -0.138], [0, 0.015, -0.158], [0, -0.03, -0.184], [0, -0.075, -0.2], [0, -0.118, -0.202], [0, -0.15, -0.19]].map((p) => new THREE.Vector3(...p))), nose = new THREE.TubeGeometry(path, 26, 1, 16), p = nose.attributes.position, o = new THREE.Vector3(), t = new THREE.Vector3(), rad = [0.012, 0.022, 0.032, 0.041, 0.047, 0.046, 0.034, 0.002], swell = new THREE.SplineCurve(rad.map((r, i) => new THREE.Vector2(i, r)));
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 17) / 26, r = Math.max(0.001, swell.getPoint(u).y); path.getPointAt(u, o); t.fromBufferAttribute(p, i).sub(o).multiplyScalar(r); p.setXYZ(i, o.x + t.x * 1.05, o.y + t.y, o.z + t.z); }
    nose.computeVertexNormals();
    // Nostrils sit on the skin: the point of the nose furthest down and forward on each side.
    for (const s of [-1, 1]) { let best = -9, at; for (let i = 0; i < p.count; i++) { const k = p.getX(i) * s * 0.9 - p.getY(i) - p.getZ(i) * 0.75; if (k > best && p.getX(i) * s > 0.012 && p.getX(i) * s < 0.022) { best = k; at = [p.getX(i), p.getY(i), p.getZ(i)]; } } head.push(part(ball(0.0085, 10), '#4a1f18', { at, scale: [1.05, 0.7, 1], shade: 0 })); }
    head.push(part(nose, flesh, { shade: 0.1 })); }
  for (const s of [-1, 1]) {
    head.push(part(ball(0.03), '#fff6e4', { at: [s * 0.058, 0.026, -0.142], scale: [1, 1.05, 0.62], shade: 0 }), part(ball(0.0185, 10), '#a8641c', { at: [s * 0.056, 0.024, -0.1555], scale: [1, 1.05, 0.5], shade: 0 }), part(ball(0.0115, 10), '#120c0a', { at: [s * 0.056, 0.024, -0.1615], scale: [1, 1.1, 0.5], shade: 0 }), part(ball(0.0045, 6), '#ffffff', { at: [s * 0.051, 0.032, -0.167], shade: 0 }));
    head.push(part(ball(0.036, 12), skin, { at: [s * 0.152, 0.008, 0.008], scale: [0.45, 1.15, 0.85] }), part(ball(0.022, 10), flesh, { at: [s * 0.164, 0.006, 0.002], scale: [0.35, 1.1, 0.8], shade: 0 }));
    for (let i = 0; i < 5; i++) head.push(tuft(0.075, 0.024, i % 2 ? pale : fur, [s * (0.118 - i * 0.004), -0.03 - i * 0.022, -0.055 + i * 0.018], [0.4, 0, s * (-2.1 - i * 0.12)]));
  }
  for (let i = 0; i < 6; i++) head.push(tuft(0.07 + rnd(i) * 0.03, 0.022, i % 2 ? deep : fur, [(i - 2.5) * 0.016, 0.135, -0.02 + rnd(i + 3) * 0.05], [-0.35 + rnd(i) * 0.5, 0, (2.5 - i) * 0.17]));
  const body = [part(ball(0.15, 18), fur, { scale: [1.12, 1, 0.84], at: [0, -0.25, 0.01] }), part(ball(0.132, 18), fur, { scale: [1.02, 1.05, 0.95], at: [0, -0.39, -0.004] }), part(ball(0.128, 18), pale, { scale: [0.96, 1.18, 0.82], at: [0, -0.365, -0.052] }), part(ball(0.095, 14), pale, { scale: [1.05, 1, 0.6], at: [0, -0.25, -0.085] }), part(ball(0.009, 6), '#b98a68', { at: [0, -0.4, -0.158], shade: 0 })];
  const mane = []; for (let i = 0; i < 16; i++) { const t = i / 16 * 6.283; mane.push(tuft(0.12, 0.034, i % 3 ? fur : deep, [Math.sin(t) * 0.085, -0.125, Math.cos(t) * 0.075 + 0.008], [Math.PI - 0.62, t, 0, 'YXZ'])); }       // mane
  for (let i = 0; i < 18; i++) { const t = i / 18 * 6.283, f = Math.cos(t) < -0.55; body.push(tuft(0.1 + rnd(i) * 0.05, 0.034, f ? pale : i % 2 ? fur : deep, [Math.sin(t) * 0.1, -0.455, Math.cos(t) * 0.09 - 0.004], [Math.PI + 0.12, t, 0, 'YXZ'])); }  // ragged hem
  body.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.42, 0.09], [0, -0.5, 0.19], [0.02, -0.5, 0.32], [0.05, -0.4, 0.42], [0.06, -0.27, 0.43]].map((p) => new THREE.Vector3(...p))), 20, 0.017, 7), '#d9d0c0', { shade: 0.1 }), part(ball(0.024, 8), '#efe8da', { at: [0.06, -0.262, 0.43], scale: [1, 1.6, 1] }));
  const limb = (r0, r1, colour) => { const g = new THREE.CylinderGeometry(r1, r0, 1, 9, 3); g.translate(0, 0.5, 0); return part(g, colour, { shade: 0.1 }); };
  return { head: mergeGeometries(head), body: mergeGeometries([...body, ...mane]), bare: mergeGeometries(body),   // your own body has no mane: from inside it would only block the view
    upper: limb(0.046, 0.034, fur), lower: mergeGeometries([limb(0.034, 0.037, grey), part(ball(0.037, 10), fur)]) };
}
const cache = new Map();

export class Monkey {
  /** look: { fur, hat, face, hands } ids from the shop catalogue. */
  constructor(look, { local = false, name = '' } = {}) {
    this.local = local; this.skin = local ? handMat.clone() : handMat; const mesh = (parent, m = mat) => { const o = new THREE.Mesh(undefined, m); parent.add(o); return o; };
    this.group = new THREE.Group(); this.head = mesh(this.group); this.body = mesh(this.group); this.head.visible = !local;
    this.hat = mesh(this.head); this.face = mesh(this.head);
    this.arms = [0, 1].map(() => ({ upper: mesh(this.group), lower: mesh(this.group), hand: mesh(this.group, this.skin), fingers: [0.2, 0.2, 0.2] }));
    this.setLook(look);
    if (local) this.group.traverse((o) => { o.frustumCulled = false; });
    this.yaw = null; this.sway = new THREE.Vector3();
    if (name) { const t = label(512, 96, (x, w, h) => { x.font = FONT(60); x.lineWidth = 12; x.strokeStyle = '#2b2018'; x.strokeText(name, w / 2, h / 2); x.fillStyle = '#fff6dd'; x.fillText(name, w / 2, h / 2); }); t.redraw(); this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); this.tag.scale.set(0.9, 0.169, 1); this.group.add(this.tag); }
  }
  /** Shapes are shared between players; only the name tag belongs to this one. */
  dispose() { this.tag?.material.map.dispose(); this.tag?.material.dispose(); }
  /** 0 clean, 1 soaked. Only your own hands get bloody. */
  bloody(k) { this.skin.color.setRGB(1 - k * 0.25, 1 - k * 0.86, 1 - k * 0.84); }
  setLook(look) {
    this.look = look = cleanLook(look); const fur = find('fur', look.fur).c; if (!cache.has(fur)) cache.set(fur, build(fur)); const g = cache.get(fur);
    this.head.geometry = g.head; this.body.geometry = this.local ? g.bare : g.body;
    for (const [m, geo] of [[this.hat, hatGeometry(look.hat)], [this.face, faceGeometry(look.face)]]) { m.visible = !!geo; if (geo) m.geometry = geo; }
    this.arms.forEach((a, i) => { a.upper.geometry = g.upper; a.lower.geometry = g.lower; a.hand.geometry = handGeometry(i, look.fur, look.hands); a.hand.updateMorphTargets(); curlHand(a.hand, a.fingers); });
  }
  /** fingers: per hand [thumb, index, grip], 0 open to 1 closed. World-space head and hand poses in; everything between is solved here. */
  update(headPos, headQuat, handPos, handQuat, fingers, dt) {
    this.head.position.copy(headPos); this.head.quaternion.copy(headQuat);
    a.set(0, 0, -1).applyQuaternion(headQuat); if (Math.hypot(a.x, a.z) < 0.25) a.set(0, a.y > 0 ? -1 : 1, 0).applyQuaternion(headQuat);
    const want = Math.atan2(-a.x, -a.z); if (this.yaw === null) this.yaw = want;
    let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 9);
    this.last ??= headPos.clone(); b.copy(this.last).sub(headPos).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 8); this.last.copy(headPos); this.sway.lerp(b, Math.min(1, dt * 6));
    q.setFromAxisAngle(UP, this.yaw); b.copy(this.sway).applyQuaternion(q.clone().invert());
    this.body.position.copy(headPos); this.body.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(e.set(-b.z * 0.07, 0, b.x * 0.07)));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, arm = this.arms[i], H = handPos[i];
      arm.hand.position.copy(H); arm.hand.quaternion.copy(handQuat[i]);
      arm.fingers.forEach((c, f) => { arm.fingers[f] = c + (fingers[i][f] - c) * Math.min(1, dt * 22); }); curlHand(arm.hand, arm.fingers);
      a.set(s * 0.165, -0.2, 0.015).applyQuaternion(q).add(headPos);                       // shoulder
      c.set(0, 0, 0.06).applyQuaternion(handQuat[i]).add(H);                              // wrist
      d.copy(c).sub(a); const len = Math.max(0.05, d.length()), L = Math.max(0.36, len * 0.503);
      b.set(s * 0.7, -0.75, 0.35).applyQuaternion(q); b.addScaledVector(d, -b.dot(d) / (len * len)).normalize();
      b.multiplyScalar(Math.sqrt(Math.max(0, L * L - len * len / 4))).add(a).addScaledVector(d, 0.5);   // elbow
      stretch(arm.upper, a, b); stretch(arm.lower, b, c);
    }
    if (this.tag) this.tag.position.copy(headPos).y += 0.46;
  }
}
function stretch(m, from, to) { d.copy(to).sub(from); const l = d.length() || 1e-3; m.position.copy(from); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); }
