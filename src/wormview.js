// Draws every worm, living, dead or in halves, as one smooth earthworm body: a long
// tube bent along its spine on the graphics chip. All worms together are one draw call.
import * as THREE from 'three';
import { heightAt } from './terrain.js';
const ROWS = 92, COLS = 26, FINE = [56, 16, 26], ROUGH = [26, 9, ROWS], SHADES = 760, WINGS = 128,       // FINE, ROUGH: rings, sides and how many at most, for worms close by and further off
   o = new THREE.Object3D(), t = new THREE.Vector3(), n = new THREE.Vector3(), side = new THREE.Vector3(), c3 = new THREE.Vector3(), c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color('#ffd9c8'), CHAR = new THREE.Color('#17100d');

const VERTEX = `
uniform highp sampler2D uSpine; attribute float aId; attribute vec2 aGap; attribute vec4 aInfo; attribute vec3 aTint; attribute vec4 aWound; attribute vec4 aState;   // aInfo: points, first point's place in the whole worm, start and end of this piece (0 to 1). aGap: spacing in body radii, and how grown up it is (only adults have the pale saddle). aWound: place and angle of two wounds. aState: their sizes, burnt (1) or frozen (2 to 3), a number of its own
varying vec3 vTint, vAxis, vRound; varying vec4 vWorm, vWound; varying vec3 vPlace; varying vec3 vSizes;
vec4 spine(int i, int row){ return texelFetch(uSpine, ivec2(i, int(aId + .5) * 2 + row), 0); }
float tip(float s){ s = 1. - clamp(s, 0., 1.); return sqrt(max(0., 1. - s * s)); }
float band(float u){ return aGap.y * smoothstep(.2, .225, u) * smoothstep(.36, .335, u); }
float girth(float x, float e0, float e1){ float u = mix(aInfo.z, aInfo.w, x / (aInfo.x - 1.)), g = 1. + .07 * band(u); if (aInfo.z < .001) g *= mix(.5, 1., smoothstep(0., 1., (x + e0) * aGap.x / 7.)) * tip((x + e0) * aGap.x / 2.4); if (aInfo.w > .999) g *= tip((aInfo.x - 1. + e1 - x) * aGap.x / 4.); return g; }
// A torn end: a lip of muscle curling outwards, the hollow of the body, and the gut poking out of the middle.
float torn(float k, float a){ float rag = sin(a * 3. + aState.w * 9.) * .5 + sin(a * 7. + aState.w * 23.) * .3; return .34 * smoothstep(1., .86, k) * (1. + rag) - (.75 + .2 * rag) * smoothstep(.86, .55, k) + (1. + .3 * sin(aState.w * 40.)) * smoothstep(.45, .3, k) - .25 * k; }`;
const BODY = `
float wn = aInfo.x, e0 = (aInfo.z < .001 ? 1. : .3) / aGap.x, e1 = (aInfo.w > .999 ? 1. : .3) / aGap.x, wx = mix(-e0, wn - 1. + e1, position.x), capped = step(position.z, 0.), wk = capped > .5 ? position.z + 2. : 1.;
int wi = int(clamp(floor(wx), 0., wn - 2.)); float wf = clamp(wx - float(wi), 0., 1.), over = wx - float(wi) - wf;
vec4 pb = spine(wi, 0), pc = spine(wi + 1, 0); vec3 pa = wi > 0 ? spine(wi - 1, 0).xyz : 2. * pb.xyz - pc.xyz, pd = float(wi) < wn - 2.5 ? spine(wi + 2, 0).xyz : 2. * pc.xyz - pb.xyz;
vec3 k1 = pc.xyz - pa, k2 = 2. * pa - 5. * pb.xyz + 4. * pc.xyz - pd, k3 = 3. * (pb.xyz - pc.xyz) + pd - pa;
vec3 axis = .5 * (k1 + 2. * k2 * wf + 3. * k3 * wf * wf), wormAt = .5 * (2. * pb.xyz + (k1 + (k2 + k3 * wf) * wf) * wf) + axis * over; axis = normalize(axis + vec3(0., 1e-6, 0.));
vec3 back = mix(spine(wi, 1).xyz, spine(wi + 1, 1).xyz, wf); back = normalize(back - axis * dot(back, axis)); vec3 out_ = back * cos(position.y) + cross(axis, back) * sin(position.y);
float wr = mix(pb.w, pc.w, wf * wf * (3. - 2. * wf)), g0 = girth(wx, e0, e1), g1 = girth(wx + .06, e0, e1), end = sign(position.x - .5); bool cutEnd = capped > .5 && (end < 0. ? aInfo.z > .001 : aInfo.w < .999);
wormAt += out_ * wr * g0 * wk; vec3 objectNormal = normalize(out_ - axis * (g1 - g0) / (.06 * aGap.x));
if (capped > .5) { objectNormal = axis * end; if (cutEnd) { float d0 = torn(wk, position.y); wormAt += axis * end * d0 * wr * .8; objectNormal = normalize(axis * end - out_ * (torn(min(1., wk + .05), position.y) - torn(max(0., wk - .05), position.y)) * 8. * step(.02, wk)); } }
vTint = aTint; vAxis = normalMatrix * axis; vRound = normalMatrix * cross(axis, out_); vPlace = vec3(position.y, mix(aInfo.z, aInfo.w, wx / (wn - 1.)), wr); vSizes = aState.xyz;
vWorm = vec4((aInfo.y + wx) * aGap.x, min(aInfo.z > .001 ? wx * aGap.x : 99., aInfo.w < .999 ? (wn - 1. - wx) * aGap.x : 99.), capped > .5 ? 1. + wk : 0., band(vPlace.y));
vWound = vec4((wx - aWound.x) * aGap.x, aWound.y, (wx - aWound.z) * aGap.x, aWound.w);`;
// Skin, wounds and torn ends. wet: how strongly it shines. bump: slope along the body and round it.
const SKIN = `
float cut = step(.5, vWorm.z), rnd = vPlace.x / 6.28318, open_ = 0.; vec2 grain = vec2(vWorm.x * .425, rnd); vec3 sk = texture2D(uSkin, grain).xyz, big = texture2D(uSkin, vec2(vWorm.x * .031, rnd * 2. + .3)).xyz; vec2 bump = (sk.xy * 2. - 1.) * vec2(1., .8) * (1. - .55 * vWorm.w); float wet = 1.;
float dorsal = smoothstep(-.85, .75, cos(vPlace.x) + (big.z - .6) * .7); vec3 skin = vTint * mix(vec3(1.3, 1.06, .98), vec3(.5, .36, .38), dorsal); skin = mix(skin, skin * vec3(.74, .6, .66), smoothstep(.3, .0, vPlace.y) * dorsal);
skin = mix(skin, vTint * vec3(1.02, .84, .7) + vec3(.02, .01, .006), vWorm.w * .62); skin = mix(skin, skin * vec3(.7, .22, .26), .6 * smoothstep(.93, 1., cos(vPlace.x) + (sk.z - .8) * .1) * (1. - vWorm.w));
skin *= .42 + .78 * sk.z; skin *= .62 + .62 * big.z; float ice = clamp(vSizes.z - 2., 0., 1.), burnt = vSizes.z < 1.5 ? vSizes.z : 0.; skin = mix(skin, vec3(.02, .014, .011) * (.6 + sk.z), burnt); wet *= 1. - .8 * burnt;
vec2 meatAt = vec2(vWorm.x * .16, rnd); vec3 meat = texture2D(uFlesh, meatAt).xyz;
float soak = 0.; if (vWorm.y < 40.) soak = smoothstep(3.2, .15, vWorm.y + (meat.z - .5) * 3.4);
for (int i = 0; i < 2; i++) { vec2 w = i == 0 ? vWound.xy : vWound.zw; float size = i == 0 ? vSizes.x : vSizes.y; if (size > 0.) { vec2 q = vec2(w.x, sin((vPlace.x - w.y) * .5) * 2.) / (size * .62); float d = length(q) + (meat.z - .5) * .5; soak = max(soak, smoothstep(2.9, .9, length(q * vec2(1., .55)) + (meat.z - .5) * 1.8)); float hole = smoothstep(1., .72, d); open_ = max(open_, hole); bump += normalize(q + 1e-4) * smoothstep(.55, .85, d) * smoothstep(1.35, .95, d) * -.9; } }
skin = mix(skin, skin * vec3(.42, .06, .07) + vec3(.022, .0, .0), soak * .93); vec3 raw = mix(vec3(.10, .0, .003), vec3(.52, .055, .045), meat.z);
if (cut > .5) {
  float k = vWorm.z - 1.; vec2 disc = vec2(cos(vPlace.x), sin(vPlace.x)) * k; meat = texture2D(uFlesh, disc * .42 + vTint.xy).xyz; float gut = smoothstep(.47, .4, k), wall = smoothstep(.6, .72, k);
  raw = mix(vec3(.05, .0, .003), mix(vec3(.3, .02, .022), vec3(.74, .2, .16), meat.z), wall); raw = mix(raw, mix(vec3(.16, .03, .02), vec3(.48, .17, .1), meat.z), gut); raw = mix(raw, raw * vec3(.5, .1, .1) + vec3(.03, 0., 0.), .62 * smoothstep(.7, .3, meat.z)); raw = mix(raw, skin, smoothstep(.93, 1., k) * .6); bump = vec2(0.); open_ = 1.;
}
bump = mix(bump, (meat.xy * 2. - 1.) * 1.1, open_); wet = mix(wet, 1.35, max(open_, soak * .8)) * (1. - .45 * cut); diffuseColor.rgb = mix(skin, raw, open_);
if (ice > 0.) { float rime = smoothstep(.4, .78, big.z * .62 + meat.z * .48); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(.35, .55, .7) + vec3(.09, .19, .27), vec3(.6, .74, .84), rime), ice); wet = mix(wet, 1.8, ice); bump *= 1. - .5 * ice; }`;
const BUMP = `
vec3 wa = normalize(vAxis), wb = normalize(vRound); if (cut > .5) { wa = normalize(cross(normal, wb + vec3(.01, 0., .003))); wb = cross(normal, wa); } normal = normalize(normal + wa * bump.x * 1.05 + wb * bump.y * .9);`;
// Light sinks into flesh and comes out redder past the edge of the shadow; slime adds a second, much tighter shine.
const LIGHT = (chunk) => chunk.replace(/float dotNL = saturate\([^;]*;\s*vec3 irradiance = dotNL \* directLight\.color;/, `
float raw_ = dot( geometryNormal, directLight.direction ), dotNL = saturate( raw_ ); vec3 irradiance = dotNL * directLight.color; reflectedLight.directDiffuse += directLight.color * vec3( .3, .075, .05 ) * ( saturate( ( raw_ + .45 ) / 1.45 ) - dotNL * .6 ) * BRDF_Lambert( material.diffuseColor + .02 );
reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, vec3( .05 ), 260. ) * material.specularStrength;`);
const GLOW = `
{ vec3 vd = normalize(vViewPosition), rr = inverseTransformDirection(reflect(-vd, normal), viewMatrix); float fr = .03 + .5 * pow(1. - saturate(dot(normal, vd)), 4.); totalEmissiveRadiance += vec3(.012, .034, .052) * ice + vTint * .02 * (1. - cut) + mix(vec3(.004, .006, .006), vec3(.1, .13, .19), smoothstep(-.1, .8, rr.y)) * fr * wet; }`;

export class WormView {
  /** A smooth tube, bent into shape on the graphics chip. */
  #tube([RINGS, SIDES, most], m, scene) {
    const cap = [0, 0.3, 0.42, 0.55, 0.72, 0.86, 1].map((k) => k - 2), rings = [...cap.map((k) => [0, k]), ...Array.from({ length: RINGS + 1 }, (_, i) => { const u = i / RINGS; return [u < 0.5 ? 2 * u * u * 0.45 + u * 0.55 : 1 - (2 * (1 - u) ** 2 * 0.45 + (1 - u) * 0.55), 1]; }), ...cap.toReversed().map((k) => [1, k])], pos = [], idx = [], S = SIDES + 1;
    rings.forEach(([u, k], r) => { for (let i = 0; i < S; i++) { pos.push(u, i / SIDES * Math.PI * 2, k); if (r < rings.length - 1 && i < SIDES) { const a = r * S + i, b = a + S; idx.push(a, a + 1, b, a + 1, b + 1, b); } } });
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.length, 3));   // never read, but without it three.js shades flat
    g.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(0), 1)); const per = [['aInfo', 4], ['aGap', 2], ['aTint', 3], ['aWound', 4], ['aState', 4], ['aId', 1]].map(([k, n]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const body = new THREE.Mesh(g, m); body.frustumCulled = false; body.visible = false; scene.add(body); return { g, per, body, most, n: 0 };
  }
  constructor(scene, T) {
    this.data = new Float32Array(COLS * ROWS * 2 * 4); this.tex = new THREE.DataTexture(this.data, COLS, ROWS * 2, THREE.RGBAFormat, THREE.FloatType);
    const m = new THREE.MeshPhongMaterial({ specular: '#4a3c38', shininess: 26 }); m.onBeforeCompile = (s) => {
      s.uniforms.uSpine = { value: this.tex }; s.uniforms.uSkin = { value: T.skin }; s.uniforms.uFlesh = { value: T.flesh }; s.vertexShader = VERTEX + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', BODY).replace('#include <begin_vertex>', 'vec3 transformed = wormAt;');
      s.fragmentShader = 'uniform sampler2D uSkin, uFlesh; varying vec3 vTint, vAxis, vRound; varying vec4 vWorm, vWound; varying vec3 vPlace; varying vec3 vSizes;\n' + s.fragmentShader.replace('#include <lights_phong_pars_fragment>', LIGHT(THREE.ShaderChunk.lights_phong_pars_fragment)).replace('#include <color_fragment>', SKIN).replace('#include <specularmap_fragment>', 'float specularStrength = wet * (.55 + .6 * big.z);').replace('#include <normal_fragment_maps>', BUMP).replace('#include <emissivemap_fragment>', GLOW);
    };
    this.tubes = [this.#tube(FINE, m, scene), this.#tube(ROUGH, m, scene)]; this.#wings(scene, T);
    // Egg sacs (thin veined bags with light inside) and spit (a lump of clear slime). Both wobble like the liquid they are full of.
    const bag = (colour, inside, veins, lump, max) => { const g = new THREE.IcosahedronGeometry(1, 5); g.setAttribute('normal', g.attributes.position.clone()); const m = new THREE.MeshPhongMaterial({ color: colour, specular: '#a8a496', shininess: 120, transparent: !veins }); m.onBeforeCompile = (s) => { s.uniforms.uFlesh = { value: T.flesh }; s.uniforms.uTime = this.time; s.uniforms.uInside = { value: new THREE.Color(...inside) };
      const f = `float bagSize(vec3 q, float id_){ return 1. + ${lump.toFixed(2)} * (sin(uTime * 6. + q.y * 2.6 + q.x * 1.7 + id_) + .7 * sin(uTime * 8.3 + q.x * 3.1 - q.z * 2.3 + id_ * 1.7) + .4 * sin(q.y * 5.2 - q.x * 4.3 + uTime * 5. + id_ * 2.3)); }\n`;
      s.vertexShader = 'uniform float uTime; varying vec3 vB;\n' + f + s.vertexShader.replace('#include <beginnormal_vertex>', `vB = position; float id_ = float(gl_InstanceID) * 2.1, sz = bagSize(position, id_); vec3 tu = normalize(cross(position, vec3(.31, .9, .29))), tv = cross(position, tu); vec3 objectNormal = normalize(position * sz - tu * (bagSize(position + tu * .08, id_) - sz) * 12.5 - tv * (bagSize(position + tv * .08, id_) - sz) * 12.5);`).replace('#include <begin_vertex>', 'vec3 transformed = position * sz;');
      s.fragmentShader = 'uniform sampler2D uFlesh; uniform vec3 uInside; varying vec3 vB;\n' + s.fragmentShader.replace('#include <color_fragment>', `vec3 q_ = normalize(vB), fl = texture2D(uFlesh, q_.xy * .55 + q_.z * .23).xyz; float vein = smoothstep(.55, .2, fl.z) * ${veins.toFixed(2)}; diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .13, .1), vein);`).replace('#include <normal_fragment_maps>', `normal = normalize(normal + vec3(fl.xy * 2. - 1., 0.) * ${(veins * 0.4).toFixed(2)});`)
        .replace('#include <emissivemap_fragment>', `float thick = saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uInside * (.12 + .88 * thick * thick) * (1. - .7 * vein) ${veins ? '' : '* (.55 + .45 * normal.y); diffuseColor.a = mix(.92, .5, thick * thick)'};`); }; return new THREE.InstancedMesh(g, m, max); };
    this.time = { value: 0 }; this.sac = bag('#b8763a', [1.35, 0.4, 0.07], 0.75, 0.05, 8); this.glob = bag('#8aa82c', [0.26, 0.38, 0.03], 0, 0.17, 24);
    for (const m of [this.sac, this.glob]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    // A soft shadow under every stretch of body, or they look as if they hover.
    const card = new THREE.PlaneGeometry(1, 1); this.dim = new THREE.InstancedBufferAttribute(new Float32Array(SHADES), 1); card.setAttribute('aDim', this.dim); this.shade = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute float aDim; varying vec3 v; void main(){ vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); v=vec3(position.xy*2.,aDim*(1.-smoothstep(10.,26.,-m.z))); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 v; void main(){ float d=1.-min(1.,length(v.xy)); gl_FragColor=vec4(0.,0.,0.,d*d*(3.-2.*d)*v.z); }' }), SHADES); this.shade.frustumCulled = false; this.shade.renderOrder = 2; this.shade.count = 0; scene.add(this.shade);
  }
  /** Four veined wings on every flying worm. They beat on the graphics chip, and bend as they do. */
  #wings(scene, T) {
    const g = new THREE.PlaneGeometry(1, 1, 7, 2).rotateX(-Math.PI / 2).translate(0.5, 0, 0); this.beat = new THREE.InstancedBufferAttribute(new Float32Array(WINGS * 3), 3); this.beat.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBeat', this.beat);
    const m = new THREE.MeshPhongMaterial({ map: T.wing, transparent: true, depthWrite: false, side: THREE.DoubleSide, specular: '#8f8a80', shininess: 60, emissive: '#5c4a40', emissiveMap: T.wing }); m.onBeforeCompile = (s) => { s.uniforms.uTime = this.time; s.vertexShader = 'uniform float uTime; attribute vec3 aBeat;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'float turn = aBeat.y * sin(uTime * aBeat.z + aBeat.x - position.x * .9) + (aBeat.y > .01 ? .12 : -.55 * position.x); vec3 objectNormal = vec3(-sin(turn), cos(turn), 0.);').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x * cos(turn), position.x * sin(turn), position.z + .1 * position.x * position.x);'); };
    this.wing = new THREE.InstancedMesh(g, m, WINGS); this.wing.frustumCulled = false; this.wing.count = 0; this.wing.renderOrder = 3; scene.add(this.wing);
  }
  #fan(w, time) {
    const from = w.from || 0, D = this.data; if (from > 1 || this.beats > WINGS - 4) return; const at = w.row * 2 * COLS * 4;
    for (const [k, size, lag] of [[2, 7.2, 0], [3, 5.6, 1.1]]) { const i = k - from; if (i < 1 || i > w.seg.length - 2) continue; t.set(D[at + (i + 1) * 4] - D[at + (i - 1) * 4], D[at + (i + 1) * 4 + 1] - D[at + (i - 1) * 4 + 1], D[at + (i + 1) * 4 + 2] - D[at + (i - 1) * 4 + 2]).normalize(); n.fromArray(D, at + (COLS + i) * 4); if (!w.life && !w.held) n.lerp(UP, 0.6); n.addScaledVector(t, -n.dot(t)).normalize();
      for (const s of [-1, 1]) { side.crossVectors(n, t).multiplyScalar(s); o.matrix.makeBasis(side, n, t); const r = w.r * size; o.matrix.scale(c3.set(r, r, r * 0.42)); o.matrix.setPosition(D[at + i * 4] + n.x * w.radii[i] * 0.7 + side.x * w.radii[i] * 0.45, D[at + i * 4 + 1] + n.y * w.radii[i] * 0.7 + side.y * w.radii[i] * 0.45, D[at + i * 4 + 2] + n.z * w.radii[i] * 0.7 + side.z * w.radii[i] * 0.45);
        this.beat.setXYZ(this.beats, w.wob * 3 + lag, w.life || w.state === 'ice' || w.state === 'limp' ? 0 : w.state === 'swoop' ? 0.5 : 0.85, w.held ? 95 : 62); this.wing.setMatrixAt(this.beats++, o.matrix); } }
  }
  #row(w, row, time, tube) {
    const S = w.seg, D = this.data, len = S.length, at = row * 2 * COLS * 4, at2 = at + COLS * 4, fade = w.life ? Math.min(1, (w.life - w.t) / 1.2) : 1, up = w.back ??= new THREE.Vector3(0, 1, 0), calm = w.life ? Math.max(0, 1 - w.t / 4) : 1, idle = w.state === 'ice' ? 0 : w.boss || w.state !== 'chase' ? 0.07 * calm : 0, slow = w.boss ? 3.2 : 7;
    const feel = w.state === 'chase' && !(w.perch > 0) ? 1 : 0, wounds = (w.wounds || []).slice(0, 2);
    up.addScaledVector(UP, 0.04); n.copy(up);
    for (let i = 0; i < len; i++) {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(len - 1, i + 1)]; t.copy(b).sub(a); const gap = t.length() / (i && i < len - 1 ? 2 : 1); if (gap > 1e-5) t.divideScalar(t.length()); else t.set(0, 0, 1);
      n.addScaledVector(t, -n.dot(t)); if (n.lengthSq() < 1e-6) n.set(t.y, -t.x, 0.01).addScaledVector(t, -n.dot(t)); n.normalize(); if (i === 0) up.copy(n);     // carried along the spine, so the back never twists
      const wave = 1 + idle * Math.sin(time * slow - i * 0.8 + w.wob), thin = Math.min(1.3, Math.max(0.72, Math.sqrt(w.spacing / Math.max(gap, w.spacing * 0.5)))), swell = !w.life && i < 3 ? 1 + (w.open || 0) * 0.16 : 1;   // the same flesh: squeezed it is fat, stretched it is thin
      const s = S[i]; let x = s.x, y = s.y, z = s.z; if (feel && i < 3) { const k = (3 - i) / 3, q = k * k * w.r, lift = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.9 + w.wob)); side.crossVectors(t, UP).normalize(); x += side.x * q * 1.1 * Math.sin(time * 5.7 + w.wob * 2); z += side.z * q * 1.1 * Math.sin(time * 5.7 + w.wob * 2); y += q * 1.5 * lift; }   // the nose lifts and feels about
      D[at + i * 4] = x; D[at + i * 4 + 1] = y; D[at + i * 4 + 2] = z; D[at + i * 4 + 3] = w.radii[i] * wave * thin * swell * fade; D[at2 + i * 4] = n.x; D[at2 + i * 4 + 1] = n.y; D[at2 + i * 4 + 2] = n.z;
      for (const h of wounds) if (h.k === i && h.ang === undefined) h.ang = Math.atan2(h.off.dot(side.crossVectors(t, n)), h.off.dot(n));     // where round the body it was hit
    }
    w.row = row; row = tube.n++; const [aInfo, aGap, aTint, aWound, aState, aId] = tube.per, from = w.from || 0, full = w.full || len, [A, B] = wounds; aId.setX(row, w.row); aInfo.setXYZW(row, len, from, from ? from / (full - 1) : 0, (from + len) >= full ? 1 : (from + len - 1) / (full - 1));
    aWound.setXYZW(row, A?.k ?? 0, A?.ang ?? 0, B?.k ?? 0, B?.ang ?? 0); aState.setXYZW(row, A?.size ?? 0, B?.size ?? 0, w.burnt ? 1 : w.state === 'ice' ? 2 + Math.min(1, w.t * 5) * Math.min(1, 0.55 + w.ice * 0.9) : w.slow > 0 ? 2 + Math.min(0.5, w.slow) : 0, w.wob % 1);
    aGap.setXY(row, w.spacing / w.r, w.young ? 0 : 1); c.set(w.colour); if (w.maxHp) c.multiplyScalar(0.8 + 0.2 * Math.max(0, w.hp / w.maxHp)); if (w.flash > 0) c.lerp(WHITE, w.flash * 0.45); aTint.setXYZ(row, c.r, c.g, c.b);
  }
  #shade(w, every) {
    for (let i = 0; i < w.seg.length && this.shades < SHADES; i += every) { const s = w.seg[i], R = w.radii[i], g = heightAt(s.x, s.z), h = s.y - g - R; if (h > R * 5 + 0.25 || h < -R * 2.2) continue; n.set(heightAt(s.x - 0.12, s.z) - heightAt(s.x + 0.12, s.z), 0.24, heightAt(s.x, s.z - 0.12) - heightAt(s.x, s.z + 0.12)).normalize(); const up = Math.max(0, h) / (R * 5 + 0.25); o.position.set(s.x, g, s.z).addScaledVector(n, 0.02); o.quaternion.setFromUnitVectors(Z, n); o.scale.setScalar(R * (3.6 + up * 4) * (every > 1 ? 1.35 : 1)); o.updateMatrix(); this.dim.setX(this.shades, 0.62 * (1 - up) ** 2); this.shade.setMatrixAt(this.shades++, o.matrix); }
  }
  update(swarm, time, eye) {
    let rows = 0, s = 0; this.shades = this.beats = 0; this.time.value = time; for (const u of this.tubes) u.n = 0; const all = this.list ??= []; all.length = 0; for (const w of swarm.live) if (w.state !== 'under' || w.boss) all.push(w); for (const w of swarm.corpses) all.push(w);
    for (const w of all) w.away = w.boss ? 0 : eye ? eye.distanceTo(w.seg[w.seg.length >> 1]) : 3; all.sort((p, q) => p.away - q.away);
    for (const w of all) { if (rows >= ROWS) break; const near = this.tubes[0].n < this.tubes[0].most && (w.away < 5.5 || w.r > 0.12), u = this.tubes[near ? 0 : 1]; if (u.n >= u.most) continue; this.#row(w, rows++, time, u); if (w.away < 16) this.#shade(w, w.away < 4 || w.boss ? 1 : 2); if (w.full ? w.wings : w.def.fly) this.#fan(w, time); if (w.sacs) for (const q of w.sacs) if (q.alive && s < 8) { o.position.copy(q.pos); o.quaternion.identity(); o.scale.setScalar(w.r * (0.36 + 0.05 * Math.sin(time * 6 + q.seg))); o.updateMatrix(); this.sac.setMatrixAt(s++, o.matrix); } }
    swarm.globs.slice(0, 24).forEach((g, i) => { const sp = g.v?.length() || 0; o.position.copy(g.p); if (sp > 0.01) o.quaternion.setFromUnitVectors(Z, t.copy(g.v).divideScalar(sp)); else o.quaternion.identity(); const long = 1 + Math.min(0.45, sp * 0.035); o.scale.set(g.r / Math.sqrt(long), g.r / Math.sqrt(long), g.r * long); o.updateMatrix(); this.glob.setMatrixAt(i, o.matrix); });
    this.shade.count = this.shades; this.shade.visible = this.shades > 0; this.shade.instanceMatrix.needsUpdate = this.dim.needsUpdate = true; for (const u of this.tubes) { u.g.instanceCount = u.n; u.body.visible = u.n > 0; if (u.n) for (const a of u.per) a.needsUpdate = true; } this.tex.needsUpdate = true; this.wing.count = this.beats; this.wing.visible = this.beats > 0; this.wing.instanceMatrix.needsUpdate = this.beat.needsUpdate = true; this.sac.count = s; this.glob.count = Math.min(24, swarm.globs.length); for (const m of [this.sac, this.glob]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
