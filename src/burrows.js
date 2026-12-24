// Where worms come up out of the ground. The earth swells and cracks, breaks open, and leaves a hole in a ring of loose
// soil, which caves in once the whole worm is out. A digger heaves up a ridge on its way to you.
// Nothing in here moves a worm: it looks at where their bodies pass through the ground, so in a lobby everybody sees the same holes.
import * as THREE from 'three';
import { heights, heightAt, CELLS, STEP, SIZE } from './terrain.js';
import { DEEP } from './swarm.js';
import { dusk } from './surfaces.js';

const HOLES = 48, RIDGE = 160, STAYS = 16, SINKS = 6, RUN = 0.4, FAR = 36, p = new THREE.Vector3();
const ease = (from, to, k) => from + (to - from) * Math.min(1, k), apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// The height of the forest floor, in the graphics chip: the same triangles as everywhere else.
const FLOOR = `
uniform highp sampler2D uLand; uniform sampler2D tMudN; varying vec4 vHeap; varying vec3 vW, vWN; varying vec2 vThrough; flat varying vec2 vOne;       // vHeap: how far down the hole, how near to the middle, how cracked, 1 below ground. vThrough: where you look through the ground, from the middle
float land(vec2 q) { vec2 f = clamp((q + ${(SIZE / 2).toFixed(1)}) / ${STEP.toFixed(6)}, 0., ${(CELLS - 0.001).toFixed(3)}); ivec2 i = ivec2(f); vec2 u = f - vec2(i); float b = texelFetch(uLand, i + ivec2(1, 0), 0).r, c = texelFetch(uLand, i + ivec2(0, 1), 0).r;
  if (u.x + u.y <= 1.) { float a = texelFetch(uLand, i, 0).r; return a + (b - a) * u.x + (c - a) * u.y; } float d = texelFetch(uLand, i + ivec2(1), 0).r; return d - (d - c) * (1. - u.x) - (d - b) * (1. - u.y); }
float lumps(vec2 q) { return textureLod(tMudN, q / .85, 4.2).z - .5; }\n`;
const EDGE = 'float edge(float a, vec2 one) { return one.x * 1.25 * (1. + .07 * sin(3. * a + one.y * 3.) + .05 * sin(5. * a + one.y * 9.)); }\n';

// One heap: how high the earth stands above the ground at q, metres from the middle of it.
const HEAP = FLOOR + EDGE + `
attribute vec4 aAt; attribute vec3 aHow; attribute vec2 aOut; attribute vec4 aClod; float rim, wide, top, rag;       // aAt: place, size of the opening, a number of its own. aHow: risen, open, sunk, all 0 to 1. aOut: the side on which the worm lay over the edge. aClod: a loose lump's distance, angle and size
void round_(float a) { float s = aAt.w, r = aAt.z; rag = .5 * sin(2. * a + s * 5.) + .3 * sin(3. * a + s * 11.) + .2 * sin(5. * a - s * 7.); rim = edge(a, vec2(r, s)); wide = (r * 2.35 + .13) * (1. + .17 * rag); top = .026 + .56 * r; }
float heap(vec2 q) {
  float d = length(q); round_(d > 1e-4 ? atan(q.y, q.x) : 0.); float t = clamp((d - rim) / (wide - rim), 0., 1.), crest = top * (1. + .3 * rag);
  float dome = top * 1.15 * pow(1. - smoothstep(0., wide, d), 1.25), hole = mix(top * .3, -2.2 * aAt.z, smoothstep(.45, 1., aHow.y)), side = d > rim ? crest * pow(1. - t, 1.6) : mix(crest, hole, smoothstep(rim, rim * .62, d));
  float lay = length(aOut); if (lay > .01 && d > rim * .7) side = min(side, mix(side, top * .12, lay * smoothstep(.45, .9, dot(q, aOut) / (d * lay))));
  float h = mix(dome, side, smoothstep(0., .35, aHow.y)); h += lumps(aAt.xy + q) * top * .75 * (1. - t) * smoothstep(-.3 * top, .2 * top, h); return h * aHow.x * (1. - aHow.z);
}`;
const PLACE = `
vec2 q; bool loose = aClod.z > 0.; if (loose) { float a = aClod.y + aAt.w * 6.283; round_(a); q = vec2(cos(a), sin(a)) * mix(rim * .9, wide * 1.2, aClod.x) * mix(.45, 1., smoothstep(0., .5, aHow.y)); } else { round_(position.y); q = vec2(cos(position.y), sin(position.y)) * (position.x < 1. ? rim * position.x : mix(rim, wide, position.x - 1.)); }
vec2 at = aAt.xy + q; float h = heap(q), g = land(at), e = .012 + .05 * aAt.z, d = length(q), t = clamp((d - rim) / (wide - rim), 0., 1.); vec3 P = vec3(at.x, g + h, at.y);
vec3 objectNormal = normalize(vec3(g + h - land(at + vec2(e, 0.)) - heap(q + vec2(e, 0.)), e, g + h - land(at + vec2(0., e)) - heap(q + vec2(0., e))));
vHeap = vec4(max(0., top * .5 - h) / aAt.z * step(d, rim), 1. - smoothstep(.35, 1.05, t) - (1. - aHow.x) * .8 - aHow.z * 1.3, aHow.x * (1. - smoothstep(.1, .5, aHow.y)), 0.); vOne = aAt.zw;
if (loose) { float s = aClod.z * (.009 + .1 * aAt.z) * smoothstep(.15, .7, aHow.x) * (1. - aHow.z), c = cos(aAt.w * 40.), n = sin(aAt.w * 40.); mat3 spin = mat3(c, 0., n, 0., 1., 0., -n, 0., c); P += spin * position * s; P.y += s * .35; objectNormal = spin * normal; vHeap = vec4(0., 9., 0., 0.); }
vW = P; vWN = objectNormal;
// The forest floor is solid, so what lies below it is drawn on its surface, exactly where you would see it through the opening. To the eye that is a real hole, in both eyes.
vec3 eye = -transpose(mat3(viewMatrix)) * viewMatrix[3].xyz; float lift = .006 + .0022 * distance(eye, P);
if (P.y < g + lift && !loose) { if (h > -.02 || eye.y - g < .1) P.y = g + lift; else { vec3 ray = P - eye, Q = P; for (int i = 0; i < 2; i++) Q = eye + ray * clamp((eye.y - land(Q.xz) - lift) / max(.05, -ray.y), .02, 1.); P = Q; vHeap.w = 1.; } } vThrough = P.xz - aAt.xy;`;

// The ridge above a digger: a strip of earth from one point of its way to the next, split along the top.
const STRIP = FLOOR + `
attribute vec4 aFrom, aTo, aLife;       // aFrom, aTo: a point and which way it was going there. aLife: how high and how far sunk at either end
vec3 strip(float u, float v, out float up) {
  vec2 a = aFrom.xy, b = aTo.xy; float l = distance(a, b), w = 1. - u; vec2 m = aFrom.zw * l, n = aTo.zw * l, c = a * (1. + 2. * u) * w * w + m * u * w * w + b * u * u * (3. - 2. * u) - n * u * u * w, go = (b - a) * 6. * u * w + m * w * (1. - 3. * u) + n * u * (3. * u - 2.); go = normalize(go + vec2(1e-5, 0.));
  vec2 at = c + vec2(-go.y, go.x) * v * .23 * (1. + .9 * lumps(c * .5)); float k = max(0., 1. - v * v), high = mix(aLife.x, aLife.y, u) * (1. - mix(aLife.z, aLife.w, u)); up = high * (.075 * k * sqrt(k) * (1. + 1.5 * lumps(c * .8 + 3.)) + lumps(at) * .06 * k - .03 * exp(-v * v * 60.)); return vec3(at.x, land(at) + up, at.y);
}`;
const LAID = `
float up, u1; vec3 P = strip(position.x, position.y, up), A = strip(position.x + .06, position.y, u1), B = strip(position.x, position.y + .06, u1), objectNormal = normalize(cross(B - P, A - P)); if (objectNormal.y < 0.) objectNormal = -objectNormal;
float high = mix(aLife.x, aLife.y, position.x), sunk = mix(aLife.z, aLife.w, position.x); vHeap = vec4(0., 1. - smoothstep(.35, 1.05, abs(position.y)) - max(0., 1. - high) * .8 - sunk * 1.3, .8 * exp(-position.y * position.y * 5.), 0.); vOne = vThrough = vec2(0.); vW = P; vWN = objectNormal; vec3 eye = -transpose(mat3(viewMatrix)) * viewMatrix[3].xyz; P.y = max(P.y, P.y - up + .006 + .0022 * distance(eye, P));`;

const SOIL = `
if (vHeap.w > 0. && length(vThrough) > edge(atan(vThrough.y, vThrough.x), vOne)) discard;       // here the earth in front of the hole is in the way
vec2 u = vW.xz / .85; vec3 mn = texture2D(tMudN, u).xyz, raw = texture2D(tMud, u).rgb; float high = mn.z, grain = min(dot(raw, vec3(.35, .5, .15)), .09) / .09, near = vHeap.y + (high - .5) * .9; if (near < .75) near += (texture2D(tMudN, u * 3.3).z - .5) * .7; float soft = max(fwidth(near), .02);
diffuseColor.a = smoothstep(.26 - soft, .26 + soft, near); if (diffuseColor.a < .02) discard;
float crack = vHeap.z > .01 ? vHeap.z * smoothstep(.44, .27, texture2D(tMudN, vW.xz / .57 + .37, 1.5).z) : 0.;
float dark = exp(-2.6 * vHeap.x) * (1. - .6 * crack);
diffuseColor.rgb = mix(vec3(.02, .013, .0085), vec3(.094, .06, .037), smoothstep(.12, .9, high) * .65 + .35 * grain) * dark;`;
function earth(T, tex, shape, place) {
  const m = new THREE.MeshPhongMaterial({ specular: '#6a6058', shininess: 18, alphaToCoverage: true }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLand: { value: tex }, tMud: { value: T.mud }, tMudN: { value: T.mud_n } }); s.vertexShader = shape + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', place).replace('#include <begin_vertex>', 'vec3 transformed = P;');
    s.fragmentShader = 'uniform sampler2D tMud, tMudN; varying vec4 vHeap; varying vec3 vW, vWN; varying vec2 vThrough; flat varying vec2 vOne;\n' + EDGE + s.fragmentShader.replace('#include <map_fragment>', SOIL).replace('#include <specularmap_fragment>', 'float specularStrength = .16 * high * dark;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vWN) + vec3(mn.x * 2. - 1., 0., mn.y * 2. - 1.) * 1.15, 0.)).xyz);'); dusk(s);
  }; m.customProgramCacheKey = () => place; return m;
}

export class Burrows {
  constructor(scene, T, gore) {
    this.gore = gore; this.clear(); const tex = new THREE.DataTexture(heights, CELLS + 1, CELLS + 1, THREE.RedFormat, THREE.FloatType); tex.needsUpdate = true;
    this.heaps = this.#many(scene, earth(T, tex, HEAP, PLACE), this.#rings(13), [['aAt', 4], ['aHow', 3], ['aOut', 2]], HOLES);
    const pos = [], nor = [], idx = [], L = 4, W = [-1, -0.72, -0.42, -0.17, 0, 0.17, 0.42, 0.72, 1], n = W.length; for (let j = 0; j <= L; j++) W.forEach((v, i) => { pos.push(j / L, v, 0); nor.push(0, 1, 0); if (j && i) { const a = j * n + i; idx.push(a, a - 1, a - n, a - 1, a - n - 1, a - n); } });
    this.ridge = this.#many(scene, earth(T, tex, STRIP, LAID), { pos, nor, idx }, [['aFrom', 4], ['aTo', 4], ['aLife', 4]], RIDGE);
  }
  /** Rings of earth round a middle, and loose lumps lying about on it. */
  #rings(clods) {
    const pos = [], nor = [], clod = [], idx = [], sides = 26; for (const [k, x] of [0, 0.3, 0.55, 0.72, 0.86, 1, 1.1, 1.25, 1.45, 1.7, 2].entries()) for (let i = 0; i < sides; i++) { pos.push(x, i / sides * Math.PI * 2, 0); nor.push(0, 1, 0); clod.push(0, 0, 0, 0); if (k) { const a = k * sides + i, b = k * sides + (i + 1) % sides; idx.push(a, a - sides, b); if (k > 1) idx.push(b, a - sides, b - sides); } }
    const ball = new THREE.IcosahedronGeometry(1, 0), bp = ball.attributes.position; for (let k = 0; k < clods; k++) { const q = k * 2.4, far = ((k * 0.618) % 1) ** 0.8, size = 0.6 + ((k * 0.377) % 1) * 1.1, at = {}; for (let i = 0; i < bp.count; i++) { p.fromBufferAttribute(bp, i); const same = p.toArray().map((x) => x.toFixed(3)).join(); if (same in at) { idx.push(at[same]); continue; } const r = 0.75 + 0.35 * Math.sin(p.x * 3 + k * 1.7) * Math.cos(p.z * 3 + p.y * 2 + k); idx.push(at[same] = pos.length / 3); pos.push(p.x * r, p.y * r * 0.8, p.z * r); nor.push(p.x, p.y, p.z); clod.push(far, q, size, k); } }
    return { pos, nor, idx, clod };
  }
  /** The same shape many times over in one go. per: what differs from one to the next. */
  #many(scene, m, { pos, nor, idx, clod }, per, most) {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (clod) g.setAttribute('aClod', new THREE.Float32BufferAttribute(clod, 4));
    per = per.map(([k, n]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh); return { g, per, mesh, most, n: 0 };
  }
  clear() { this.holes = []; this.runs = []; for (const u of [this.heaps, this.ridge]) if (u) u.mesh.visible = false; }

  /** The burrow at this place: the one that is there already, or a new one. */
  #at(x, z, r) {
    let best = null, bd = 1; for (const b of this.holes) { const d = Math.hypot(b.x - x, b.z - z) / ((b.r + r) * (b.open < 0.1 ? 1.3 : 0.8) + 0.04); if (d < bd && b.sunk < 0.5) { bd = d; best = b; } }
    if (best) { best.r = Math.max(best.r, r); return best; } const b = { x, z, r, seed: Math.random(), up: 0, rise: 0, open: 0, broken: false, fell: false, sunk: 0, rest: 0, ox: 0, oz: 0, crumbs: 0 };
    if (this.holes.length < HOLES) this.holes.push(b); else { let k = 0; this.holes.forEach((o, i) => { if (o.rest > this.holes[k].rest) k = i; }); this.holes[k] = b; } return b;
  }
  #dirt(b, size, up = 0) { if (size > 0.3 || !this.eye || apart(b, this.eye) < 18) this.gore?.dirt(p.set(b.x, heightAt(b.x, b.z) + up, b.z), size); }
  /** Something presses up from below. k: how nearly it is through. */
  #swell(x, z, r, k) { const b = this.#at(x, z, r); b.rise = Math.max(b.rise, k); b.rest = 0; b.sunk = 0; }
  /** A body goes through the ground here. ox, oz: which way it lies when it is out. */
  #pass(x, z, r, ox, oz, dt) {
    const b = this.#at(x, z, r), k = Math.min(1, dt * 6), l = Math.hypot(ox, oz); if (!b.broken) { b.broken = true; this.#dirt(b, Math.min(3, 0.25 + r * 4)); } b.rise = 1; b.rest = 0; b.sunk = 0; if (b.open < 0.6) { b.x = ease(b.x, x, dt * 10); b.z = ease(b.z, z, dt * 10); }
    const dx = x - b.x, dz = z - b.z, off = Math.hypot(dx, dz) - b.r * 0.55; if (off > 0) { const m = Math.min(off, dt * 2.5) / (off + b.r * 0.55); b.x += dx * m; b.z += dz * m; }       // a body that leans on the edge pushes the hole along with it
    if (l > 1e-4) { const f = Math.min(1, l * 1.4) / l; b.ox = ease(b.ox, ox * f, k); b.oz = ease(b.oz, oz * f, k); } if ((b.crumbs -= dt) < 0) { b.crumbs = 0.1 + Math.random() * 0.12; this.#dirt(b, 0.06 + r * 0.3, 0.04 + b.r * 0.5); }
  }
  /** Finds every place where this body goes through the ground. */
  #look(w, dt) {
    const S = w.seg, H = S[0], room = (r) => r * 1.12 + 0.018, deep = w.state === 'under';
    if (deep && !w.boss) { this.#ridge(w); return; } w.run = null; if (deep || w.state === 'warn') { this.#swell(H.x, H.z, room(w.r), Math.min(1, w.t / (deep ? 1.5 : 0.7))); return; } if (!w.free.includes(0)) return;
    let up = H.y - heightAt(H.x, H.z); if (up < 0 && w.state === 'emerge') this.#swell(H.x, H.z, room(w.r), Math.max(0.1, 1 + (up + w.r) / DEEP));
    for (let i = 1; i < S.length; i++) {
      const s = S[i], was = up; up = s.y - heightAt(s.x, s.z); if (was > 0 === up > 0) continue; const q = S[i - 1], k = was / (was - up), o = was > 0 ? S[Math.max(0, i - 2)] : S[Math.min(S.length - 1, i + 1)];       // o: a part of it that is out, a little further on
      const x = q.x + (s.x - q.x) * k, z = q.z + (s.z - q.z) * k, l = (w.spacing || 0.1) * 2; this.#pass(x, z, room(Math.max(w.radii[i - 1], w.radii[i], w.r * 0.6)), (o.x - x) / l, (o.z - z) / l, dt);
    }
  }
  /** A digger on its way: the last point goes along with it, and every so often one stays behind. */
  #ridge(w) {
    const H = w.head; let R = w.run, L = R?.[R.length - 1]; if (!L || apart(H, L) > 1.5) { R = w.run = [0, 0].map(() => ({ x: H.x, z: H.z, t: 0 })); R.far = 0; R.seed = Math.random() * 6; this.runs.push(R); return; }
    const B = R[R.length - 2], l = apart(H, B) || 1, wind = Math.sin((R.far + l) * 2.3 + R.seed) * 0.06; L.x = H.x - (H.z - B.z) / l * wind; L.z = H.z + (H.x - B.x) / l * wind; L.t = 0; if (l > RUN) { R.far += l; R.push({ x: L.x, z: L.z, t: 0 }); }
  }

  /** eye: only what is near enough to be seen is drawn. */
  update(dt, swarm, eye) {
    this.eye = eye; for (const w of swarm.live) if (!w.def.fly) this.#look(w, dt); for (const c of swarm.corpses) if (!c.wings && c.t < c.life - 1) this.#look(c, dt);
    const seen = (b) => !eye || apart(b, eye) < FAR, [A, H, O] = this.heaps.per, [F, T, V] = this.ridge.per; let n = 0, gone = false;
    for (const b of this.holes) {
      b.rest += dt; b.up = ease(b.up, b.rise, dt * (b.broken ? 16 : 9)); const full = b.rest < 0.2; if (b.broken) b.open = full ? Math.min(1, b.open + dt * 7) : Math.max(0.3, b.open - dt * 0.75);
      if (!full && b.broken && !b.fell) this.#dirt(b, 0.12 + b.r, 0.03); b.fell = !full; if (b.rest > STAYS * (this.holes.length > HOLES * 0.8 ? 0.5 : 1)) b.sunk += dt / SINKS; if (b.sunk >= 1) { gone = true; continue; }
      if (seen(b)) { A.setXYZW(n, b.x, b.z, b.r, b.seed); H.setXYZ(n, b.up, b.open, b.sunk); O.setXY(n++, b.ox, b.oz); }
    }
    if (gone) this.holes = this.holes.filter((b) => b.sunk < 1); this.heaps.n = n; n = 0;
    const way = (R, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = apart(a, b) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; }, high = (q) => Math.min(1, q.t * 9) * (1 + 0.6 * Math.exp(-q.t * 3)), sunk = (q) => Math.min(1, Math.max(0, (q.t - 8) / 4));
    for (const R of this.runs) { for (const q of R) q.t += dt; while (R.length > 1 && R[1].t > 12) R.shift(); }
    for (const old of [false, true]) for (const R of this.runs) {       // what is freshly dug comes first, should there be more than can be drawn
      for (let i = R.length - 2; i >= 0 && n < RIDGE; i--) { const a = R[i], b = R[i + 1]; if (b.t > 4 !== old || !seen(a)) continue; F.setXYZW(n, a.x, a.z, ...way(R, i)); T.setXYZW(n, b.x, b.z, ...way(R, i + 1)); V.setXYZW(n++, high(a) * (i ? 1 : 0.3), i < R.length - 2 ? high(b) : 0, sunk(a), sunk(b)); }
    }
    if (this.runs.some((R) => R[R.length - 1].t > 12)) this.runs = this.runs.filter((R) => R[R.length - 1].t <= 12); this.ridge.n = n;
    for (const u of [this.heaps, this.ridge]) { u.g.instanceCount = u.n; u.mesh.visible = u.n > 0; if (u.n) for (const a of u.per) a.needsUpdate = true; }
  }
}
