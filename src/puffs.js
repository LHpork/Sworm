// Things with no solid shape: fireballs, smoke, dust, blood in the air. Each is a flat card that
// always faces you and plays a short film from a sheet of 8 x 8 frames. One draw call per sheet.
import * as THREE from 'three';
/** The lamps the cards are lit by; the game moves these every frame. */
export const LIT = { uEye: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3() }, uAim: { value: new THREE.Vector3(0, 0, -1) }, uLampCol: { value: new THREE.Color(0) }, uFlash: { value: new THREE.Vector3() }, uFlashCol: { value: new THREE.Color(0) } };
export const LIGHT = `
uniform vec3 uEye, uLamp, uAim, uLampCol, uFlash, uFlashCol;
vec3 lightAt(vec3 p){ vec3 a = p - uLamp; float d = max(.4, length(a)), b = distance(p, uFlash); return vec3(.05, .07, .105) + uLampCol * smoothstep(.814, .92, dot(a / d, uAim)) * pow(d, -.6) * .32 + uFlashCol * pow(max(1.3, b), -1.6) * .26; }`;
const VERTEX = LIGHT + `
attribute vec4 aPos, aLook, aTint; varying vec4 vUv; varying vec3 vTint, vLight; varying vec4 vLook; varying float vFog, vLow, vNear;   // aLook: frame, turn, strength, 1 for plain smoke, 2 for soft mist. aTint.w: height of the ground
vec2 cell(float f){ f = clamp(floor(f), 0., 63.); return vec2((mod(f, 8.) + uv.x) / 8., 1. - (floor(f / 8.) + 1. - uv.y) / 8.); }
void main(){
  vec3 f = uEye - aPos.xyz; float d = length(f), c = cos(aLook.y), s = sin(aLook.y); f /= max(d, 1e-4); vec3 r = normalize(cross(vec3(0., 1., 0.), f) + vec3(1e-5, 0., 0.)), u = cross(f, r); vec2 q = mat2(c, s, -s, c) * position.xy;
  vec3 at = aPos.xyz + (r * q.x + u * q.y) * aPos.w + f * min(aPos.w * .28, d * .35);
  vUv = vec4(cell(aLook.x), cell(aLook.x + 1.)); vTint = aTint.xyz; vLow = (at.y - aTint.w) / aPos.w; vLight = lightAt(aPos.xyz); vNear = smoothstep(.3, 1.8, d / aPos.w); vLook = vec4(fract(aLook.x), aLook.y, aLook.z * smoothstep(.22, .6, d), aLook.w); vFog = clamp((d - 3.) / 49., 0., 1.); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
}`;
const FRAME = `uniform sampler2D uSheet; varying vec4 vUv; varying vec3 vTint, vLight; varying vec4 vLook; varying float vFog, vLow, vNear;
void main(){ vec4 t = mix(texture2D(uSheet, vUv.xy), texture2D(uSheet, vUv.zw), vLook.x); vec3 col; float a; BODY
  gl_FragColor = vec4(mix(col, vec3(.007, .01, .014) * a, vFog), a) * vLook.z * smoothstep(.0, .13, vLow);     // melts into the ground instead of being cut off by it
  if (gl_FragColor.a + gl_FragColor.r < .004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// A fireball that fills your view is dimmer than one far off: it must not blind you, least of all in a headset.
export const FIRE = `
  float plain = min(1., vLook.w), g = pow(t.r, 1.75) * 7.5 * (1. - plain) * mix(.09, 1., vNear * vNear), body = t.g * 1.25 + t.b * .06; a = t.b * mix(.7, 1., max(plain, vNear));
  if (vLook.w > 1.5) { vec2 q = fract(vUv.xy * 8.) - .5; a = smoothstep(.5, .04, length(q)); a *= a * (.45 + .55 * t.b); body = a * (.3 + .55 * t.g); }
  col = vTint * body * vLight * mix(1., 2.4, plain);
  col += vec3(1.9, .56, .1) * g * 1.25 + vec3(1.5, .95, .42) * g * g * .16;`;
// Burning fuel: it hides what is behind it, so a thick jet glows orange and yellow rather than plain white.
export const JET = `
  float g = smoothstep(.12, .75, t.r); a = max(g * .8, t.b * .3); col = mix(vec3(1.35, .2, .02), vec3(2.6, 1.35, .34), g * g) * g * .8 + vTint * t.g * vLight * .5;`;
export const WET = `
  a = smoothstep(.06, .3, t.b); vec2 n2 = t.rg * 2. - 1.; float cs = cos(vLook.y), sn = sin(vLook.y); vec3 n = vec3(n2.x * cs - n2.y * sn, n2.x * sn + n2.y * cs, 0.); n.z = sqrt(max(.03, 1. - dot(n, n)));
  vec3 L = normalize(vec3(-.25, .5, .83)); float dif = .3 + .8 * saturate(dot(n, L)), sp = pow(saturate(dot(n, normalize(L + vec3(0., 0., 1.)))), 60.);
  col = (vTint * exp(-t.b * vec3(.7, 1.6, 1.6)) * dif * .78 + sp * vec3(1., .8, .75) * .34 + vec3(.5, .6, .8) * pow(1. - n.z, 4.) * .05) * vLight * a;`;

export class Puffs {
  constructor(scene, sheet, look, max) {
    this.max = max; this.live = []; const g = this.geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    [this.pos, this.look, this.tint] = [['aPos', 4], ['aLook', 4], ['aTint', 4]].map(([k, n]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...LIT, uSheet: { value: sheet } }, vertexShader: VERTEX, fragmentShader: FRAME.replace('BODY', look), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  /** p, size, grow (size at the end), life, from and to (frames), rush (over 1: starts fast), v, drag, fall, turn, spin, tint, strength, plain (true: smoke, 2: mist), wait, floor (height of the ground) */
  add(o) { if (this.live.length >= this.max) this.live.shift(); this.live.push({ t: -(o.wait || 0), grow: o.size, rush: 1, drag: 2, fall: 0, turn: 0, spin: 0, strength: 1, fade: 0.35, floor: -99, ...o, p: o.p.clone(), v: o.v ? o.v.clone() : new THREE.Vector3(), tint: o.tint || Puffs.SOOT }); }
  clear() { this.live = []; this.geo.instanceCount = 0; this.mesh.visible = false; }
  update(dt) {
    this.live = this.live.filter((f) => (f.t += dt) < f.life); if (!(this.mesh.visible = this.live.length > 0)) return; const eye = LIT.uEye.value;
    for (const f of this.live) { if (f.t < 0) continue; f.v.multiplyScalar(Math.exp(-f.drag * dt)); f.v.y -= f.fall * dt; f.p.addScaledVector(f.v, dt); f.d = f.p.distanceToSquared(eye); }
    this.live.sort((a, b) => (b.d || 0) - (a.d || 0)); let n = 0;
    for (const f of this.live) { if (f.t < 0) continue; const k = f.t / f.life, e = 1 - (1 - k) ** f.rush; this.pos.setXYZW(n, f.p.x, f.p.y, f.p.z, f.size + (f.grow - f.size) * (1 - (1 - k) ** 2)); this.look.setXYZW(n, f.from + (f.to - f.from) * e, f.turn + f.spin * f.t, f.strength * Math.min(1, (1 - k) / f.fade) * (f.plain ? Math.min(1, k * 9) : 1), +f.plain || 0); this.tint.setXYZW(n++, f.tint.r, f.tint.g, f.tint.b, f.floor); }
    this.geo.instanceCount = n; this.pos.needsUpdate = this.look.needsUpdate = this.tint.needsUpdate = true;
  }
}
Puffs.SOOT = new THREE.Color(0.075, 0.066, 0.06);
