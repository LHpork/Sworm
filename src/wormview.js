// Draws every worm, living, dead or in halves, as one smooth earthworm body: a long
// tube bent along its spine on the graphics chip. All worms together are one draw call.
import * as THREE from 'three';
const ROWS = 48, COLS = 26, RINGS = 70, SIDES = 18, o = new THREE.Object3D(), t = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color('#ffd9c8'), CHAR = new THREE.Color('#17100d');

const VERTEX = `
uniform highp sampler2D uSpine; attribute float aId; attribute float aGap; attribute vec4 aInfo; attribute vec3 aTint;   // aInfo: points, first point's place in the whole worm, start and end of this piece (0 to 1). aGap: spacing in body radii
varying vec3 vTint, vAxis; varying vec4 vWorm;
vec4 spine(int i, int row){ return texelFetch(uSpine, ivec2(i, int(aId + .5) * 2 + row), 0); }
float tip(float s){ s = 1. - clamp(s, 0., 1.); return sqrt(max(0., 1. - s * s)); }
float band(float u){ return smoothstep(.2, .225, u) * smoothstep(.36, .335, u); }
float girth(float x, float e0, float e1){ float g = 1. + .13 * band(mix(aInfo.z, aInfo.w, x / (aInfo.x - 1.))); if (aInfo.z < .001) g *= tip((x + e0) * aGap / 4.2); if (aInfo.w > .999) g *= tip((aInfo.x - 1. + e1 - x) * aGap / 5.); return g; }`;
const BODY = `
float wn = aInfo.x, e0 = (aInfo.z < .001 ? 1. : .3) / aGap, e1 = (aInfo.w > .999 ? 1. : .3) / aGap, wx = mix(-e0, wn - 1. + e1, position.x), capped = step(position.z, 0.), wk = capped > .5 ? position.z + 2. : 1.;
int wi = int(clamp(floor(wx), 0., wn - 2.)); float wf = clamp(wx - float(wi), 0., 1.), over = wx - float(wi) - wf;
vec4 pb = spine(wi, 0), pc = spine(wi + 1, 0); vec3 pa = wi > 0 ? spine(wi - 1, 0).xyz : 2. * pb.xyz - pc.xyz, pd = float(wi) < wn - 2.5 ? spine(wi + 2, 0).xyz : 2. * pc.xyz - pb.xyz;
vec3 k1 = pc.xyz - pa, k2 = 2. * pa - 5. * pb.xyz + 4. * pc.xyz - pd, k3 = 3. * (pb.xyz - pc.xyz) + pd - pa;
vec3 axis = .5 * (k1 + 2. * k2 * wf + 3. * k3 * wf * wf), wormAt = .5 * (2. * pb.xyz + (k1 + (k2 + k3 * wf) * wf) * wf) + axis * over; axis = normalize(axis + vec3(0., 1e-6, 0.));
vec3 back = mix(spine(wi, 1).xyz, spine(wi + 1, 1).xyz, wf); back = normalize(back - axis * dot(back, axis)); vec3 out_ = back * cos(position.y) + cross(axis, back) * sin(position.y);
float wr = mix(pb.w, pc.w, wf * wf * (3. - 2. * wf)), g0 = girth(wx, e0, e1), g1 = girth(wx + .06, e0, e1); wormAt += out_ * wr * g0 * wk;
vec3 objectNormal = capped > .5 ? axis * sign(position.x - .5) : normalize(out_ - axis * (g1 - g0) / (.06 * aGap));
vTint = aTint; vAxis = normalize(normalMatrix * axis); vWorm = vec4((aInfo.y + wx) * aGap, cos(position.y), capped > .5 ? 1. + wk : 0., band(mix(aInfo.z, aInfo.w, wx / (wn - 1.))));`;
const SKIN = `
float cut = step(.5, vWorm.z), coil = vWorm.x * 3.4, fine = smoothstep(.95, .3, fwidth(coil)) * (1. - cut) * (1. - .7 * vWorm.w), groove = .5 + .5 * cos(coil * 6.28318);
vec3 skin = vTint * mix(vec3(1.3, 1.16, 1.1), vec3(.74, .62, .6), smoothstep(-.75, .7, vWorm.y)); skin = mix(skin, vTint * vec3(1.32, 1.02, .84) + .025, vWorm.w * .75);
skin = mix(skin, skin * vec3(.62, .3, .34), .55 * smoothstep(.965, 1., vWorm.y)); skin *= 1. - .2 * fine * groove * groove;
diffuseColor.rgb = mix(skin, mix(vec3(.05, .0, .004), vec3(.38, .015, .02), smoothstep(1.25, 1.75, vWorm.z)), cut);`;

export class WormView {
  constructor(scene) {
    const rings = [[0, -2], [0, -1.45], [0, -1], ...Array.from({ length: RINGS + 1 }, (_, i) => { const u = i / RINGS; return [u < 0.5 ? 2 * u * u * 0.45 + u * 0.55 : 1 - (2 * (1 - u) ** 2 * 0.45 + (1 - u) * 0.55), 1]; }), [1, -1], [1, -1.45], [1, -2]], pos = [], idx = [], S = SIDES + 1;
    rings.forEach(([u, k], r) => { for (let i = 0; i < S; i++) { pos.push(u, i / SIDES * Math.PI * 2, k); if (r < rings.length - 1 && i < SIDES) { const a = r * S + i, b = a + S; idx.push(a, a + 1, b, a + 1, b + 1, b); } } });
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.length, 3));   // never read, but without it three.js shades flat
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: ROWS }, (_, i) => i), 1)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 4), 4)); g.setAttribute('aGap', new THREE.InstancedBufferAttribute(new Float32Array(ROWS), 1)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 3), 3)); g.instanceCount = 0;
    this.data = new Float32Array(COLS * ROWS * 2 * 4); this.tex = new THREE.DataTexture(this.data, COLS, ROWS * 2, THREE.RGBAFormat, THREE.FloatType);
    const m = new THREE.MeshPhongMaterial({ specular: '#6b5450', shininess: 38 }); m.onBeforeCompile = (s) => {
      s.uniforms.uSpine = { value: this.tex }; s.vertexShader = VERTEX + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', BODY).replace('#include <begin_vertex>', 'vec3 transformed = wormAt;');
      s.fragmentShader = 'varying vec3 vTint, vAxis; varying vec4 vWorm;\n' + s.fragmentShader.replace('#include <color_fragment>', SKIN).replace('#include <normal_fragment_maps>', 'normal = normalize(normal - normalize(vAxis) * fine * .2 * sin(coil * 6.28318));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTint * .035 + vec3(.3, .1, .1) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * (1. - cut);');
    };
    this.body = new THREE.Mesh(g, m); this.body.frustumCulled = false; this.body.visible = false; scene.add(this.body);
    const boil = new THREE.IcosahedronGeometry(1, 2), p = boil.attributes.position, k = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.set('#ffc04a').lerp(CHAR.clone().set('#ff4a1c'), 0.5 - p.getY(i) * 0.5); k.set([c.r, c.g, c.b], i * 3); } boil.setAttribute('color', new THREE.BufferAttribute(k, 3));
    this.sac = new THREE.InstancedMesh(boil, new THREE.MeshBasicMaterial({ vertexColors: true }), 8); this.glob = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: '#a9cf3a', emissive: '#3a4a10' }), 24);
    for (const m of [this.sac, this.glob]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  }
  #row(w, row, time) {
    const S = w.seg, D = this.data, len = S.length, at = row * 2 * COLS * 4, at2 = at + COLS * 4, fade = w.life ? Math.min(1, (w.life - w.t) / 1.2) : 1, up = w.back ??= new THREE.Vector3(0, 1, 0);
    up.addScaledVector(UP, 0.04); n.copy(up);
    for (let i = 0; i < len; i++) {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(len - 1, i + 1)]; t.copy(b).sub(a); const gap = t.length() / (i && i < len - 1 ? 2 : 1); if (gap > 1e-5) t.divideScalar(t.length()); else t.set(0, 0, 1);
      n.addScaledVector(t, -n.dot(t)); if (n.lengthSq() < 1e-6) n.set(t.y, -t.x, 0.01).addScaledVector(t, -n.dot(t)); n.normalize(); if (i === 0) up.copy(n);     // carried along the spine, so the back never twists
      const wave = w.life ? 1 : 1 + 0.1 * Math.sin(time * 8 - i * 0.9 + w.wob), thin = Math.min(1.12, Math.sqrt(w.spacing / Math.max(gap, w.spacing * 0.6))), swell = !w.life && i < 3 ? 1 + (w.open || 0) * 0.16 : 1;   // stretching thins it; it swells before it strikes
      const s = S[i]; D[at + i * 4] = s.x; D[at + i * 4 + 1] = s.y; D[at + i * 4 + 2] = s.z; D[at + i * 4 + 3] = w.radii[i] * wave * thin * swell * fade; D[at2 + i * 4] = n.x; D[at2 + i * 4 + 1] = n.y; D[at2 + i * 4 + 2] = n.z;
    }
    const from = w.from || 0, full = w.full || len; this.geo.attributes.aInfo.setXYZW(row, len, from, from / (full - 1) * (from ? 1 : 0), (from + len) >= full ? 1 : (from + len - 1) / (full - 1));
    this.geo.attributes.aGap.setX(row, w.spacing / w.r); c.set(w.colour); if (w.burnt) c.lerp(CHAR, 0.85); else if (w.maxHp) c.multiplyScalar(0.75 + 0.25 * Math.max(0, w.hp / w.maxHp)); if (w.flash > 0) c.lerp(WHITE, w.flash * 0.7); this.geo.attributes.aTint.setXYZ(row, c.r, c.g, c.b);
  }
  update(swarm, time) {
    let rows = 0, s = 0; for (const w of [...swarm.live, ...swarm.corpses]) { if (rows >= ROWS) break; if (w.state === 'under' && !w.boss) continue; this.#row(w, rows++, time); if (w.sacs) for (const q of w.sacs) if (q.alive && s < 8) { o.position.copy(q.pos); o.quaternion.identity(); o.scale.setScalar(w.r * (0.36 + 0.05 * Math.sin(time * 6 + q.seg))); o.updateMatrix(); this.sac.setMatrixAt(s++, o.matrix); } }
    swarm.globs.slice(0, 24).forEach((g, i) => { o.position.copy(g.p); o.scale.set(g.r, g.r * (1 + 0.2 * Math.sin(time * 20)), g.r); o.updateMatrix(); this.glob.setMatrixAt(i, o.matrix); });
    this.geo.instanceCount = rows; this.body.visible = rows > 0; this.tex.needsUpdate = this.geo.attributes.aInfo.needsUpdate = this.geo.attributes.aGap.needsUpdate = this.geo.attributes.aTint.needsUpdate = true; this.sac.count = s; this.glob.count = Math.min(24, swarm.globs.length); for (const m of [this.sac, this.glob]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
