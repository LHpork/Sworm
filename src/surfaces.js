// How the forest's surfaces are shaded. The pictures are scans of real bark, leaf litter, mud and
// rock: one for colour, and one (_n) that says which way each spot leans and how high it stands.
import * as THREE from 'three';
import { noise2, smooth, clamp } from './rng.js';
import { pathDistance, PLACES } from './terrain.js';

const SPAN = 156, MAP = 512;                  // the plan of the forest floor: metres covered, and dots across
const LEAN = 'vec3 lean(vec2 q) { q = q * 2.0 - 1.0; return vec3(q, sqrt(max(0.02, 1.0 - dot(q, q)))); }\n';

/** What lies beyond the fog is the colour of the fog, so nothing else is worked out for it. */
export const dusk = (s, where = 'void main() {', alpha = '1.0') => { s.fragmentShader = s.fragmentShader.replace(where, where + `\n if (vFogDepth > fogFar) { gl_FragColor = vec4(fogColor, ${alpha}); return; }`); };
const place = (s) => s.vertexShader = 'varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * normal;');

/** Bark, boards: anything with its own texture coordinates. Moss settles on whatever faces the sky. */
export function scanned(T, name, { bump = 1, shine = 0.5, moss = 0, ...more } = {}) {
  const map = T[name], normalMap = T[name + '_n'];
  const m = new THREE.MeshPhongMaterial({ map, normalMap, vertexColors: true, specular: '#5a6a80', shininess: 22, ...more }); m.normalScale.setScalar(bump);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uShine: { value: shine }, uMoss: { value: moss }, tMoss: { value: T.moss }, tMossN: { value: T.moss_n } }); place(s);
    s.fragmentShader = 'uniform float uShine, uMoss; uniform sampler2D tMoss, tMossN; varying vec3 vW, vWN;\n' + LEAN + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 lay = texture2D(normalMap, vNormalMapUv).xyz, mn = vec3(0.5); vec2 mp = vW.xz / 1.1, mx = dFdx(mp), my = dFdy(mp); float green = 0.0, up = normalize(vWN).y;
        if (up > 0.08) { mn = textureGrad(tMossN, mp, mx, my).xyz; green = uMoss * smoothstep(0.38, 0.8, up + (mn.z - 0.5) * 0.7 - (lay.z - 0.5) * 0.4); if (green > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, textureGrad(tMoss, mp, mx, my).rgb * vec3(0.55, 0.85, 0.36), green); }`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = lay.z * uShine * (1.0 - green);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = lean(mix(lay.xy, mn.xy, green)); mapN.xy *= normalScale; normal = normalize(tbn * mapN);'); dusk(s);
  };
  m.customProgramCacheKey = () => 'scanned'; return m;
}

// Rock has no texture coordinates: the picture is thrown on from the side, the top and the front, and blended where they meet.
const ROCK = `uniform sampler2D tRock, tRockN;
  vec3 rockAt(vec3 P, vec3 N, vec3 dx, vec3 dy, out vec3 bump, out float high) {
    vec3 b = max(abs(N) - 0.28, 0.0); b *= b; b /= b.x + b.y + b.z; vec3 c = vec3(0.0); bump = vec3(0.0); high = 0.0; vec3 n;
    if (b.x > 0.02) { c += b.x * textureGrad(tRock, P.zy, dx.zy, dy.zy).rgb; n = textureGrad(tRockN, P.zy, dx.zy, dy.zy).xyz; high += b.x * n.z; n.xy = n.xy * 2.0 - 1.0; bump += b.x * vec3(0.0, n.y, n.x); }
    if (b.y > 0.02) { c += b.y * textureGrad(tRock, P.xz, dx.xz, dy.xz).rgb; n = textureGrad(tRockN, P.xz, dx.xz, dy.xz).xyz; high += b.y * n.z; n.xy = n.xy * 2.0 - 1.0; bump += b.y * vec3(n.x, 0.0, n.y); }
    if (b.z > 0.02) { c += b.z * textureGrad(tRock, P.xy, dx.xy, dy.xy).rgb; n = textureGrad(tRockN, P.xy, dx.xy, dy.xy).xyz; high += b.z * n.z; n.xy = n.xy * 2.0 - 1.0; bump += b.z * vec3(n.x, n.y, 0.0); }
    return c;
  }\n`;
const TURN = '#include <normal_fragment_maps>', TURNED = 'normal = normalize((viewMatrix * vec4(gN + bump, 0.0)).xyz);';

export function rockMaterial(T, name = 'rock', metres = 2.1) {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#5a6a80', shininess: 26 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRock: { value: T[name] }, tRockN: { value: T[name + '_n'] }, uScale: { value: 1 / metres }, tMoss: { value: T.moss }, tMossN: { value: T.moss_n } }); place(s);
    s.fragmentShader = 'varying vec3 vW, vWN; uniform float uScale; uniform sampler2D tMoss, tMossN;\n' + ROCK + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 gN = normalize(vWN), P = vW * uScale, bump; float high; vec3 rock = rockAt(P, gN, dFdx(P), dFdy(P), bump, high);
        vec3 mn = vec3(0.5); vec2 mp = vW.xz / 1.3, mx = dFdx(mp), my = dFdy(mp); float green = 0.0;
        if (gN.y > 0.3) { mn = textureGrad(tMossN, mp, mx, my).xyz; green = smoothstep(0.55, 0.85, gN.y + (mn.z - 0.5) * 0.5 - (high - 0.5) * 0.45); if (green > 0.0) rock = mix(rock, textureGrad(tMoss, mp, mx, my).rgb * vec3(0.6, 0.88, 0.4), green); } bump = mix(bump * 2.1, vec3(mn.x * 2.0 - 1.0, 0.0, mn.y * 2.0 - 1.0) * 0.8, green); diffuseColor.rgb *= rock;`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (0.04 + 0.16 * high) * (1.0 - green);').replace(TURN, TURNED); dusk(s);
  };
  m.customProgramCacheKey = () => 'rock'; return m;
}

/** The forest floor: moss, leaf litter, trodden mud and bare cliff, laid over each other by a plan drawn at start-up. */
export function groundMaterial(T, L) {
  const m = new THREE.MeshPhongMaterial({ specular: '#a39a90', shininess: 46, vertexColors: true }), plan = drawPlan(L);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tPlan: { value: plan } }); for (const [k, v] of [['tMoss', 'moss'], ['tLitter', 'litter'], ['tMud', 'mud'], ['tRock', 'cliff']]) { s.uniforms[k] = { value: T[v] }; s.uniforms[k + 'N'] = { value: T[v + '_n'] }; } place(s);
    s.fragmentShader = 'varying vec3 vW, vWN; uniform sampler2D tPlan, tMoss, tMossN, tLitter, tLitterN, tMud, tMudN;\n' + ROCK + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 gN = normalize(vWN), bump; vec2 p = vW.xz; vec4 plan = texture2D(tPlan, p / ${SPAN.toFixed(1)} + 0.5);
        vec2 ua = p / 2.7, ub = mat2(0.8, 0.6, -0.6, 0.8) * p / 1.7, uc = mat2(0.6, -0.8, 0.8, 0.6) * p / 2.35, cx = dFdx(uc), cy = dFdy(uc), ax = dFdx(ua), ay = dFdy(ua), bx = dFdx(ub), by = dFdy(ub); vec3 P = vW / 4.6, Px = dFdx(P), Py = dFdy(P);
        vec3 na = vec3(0.5), nb = vec3(0.5), nc = vec3(0.5); float broad = vColor.r, mud = plan.r, leaf = clamp(plan.g + (broad - 0.5) * 0.5, 0.0, 1.0);
        vec3 w = vec3((1.0 - leaf) * (1.0 - mud), leaf * (1.0 - mud), mud * 1.35); float lead = max(w.x, max(w.y, w.z)) - 0.8;     // layers that cannot show through here are not looked up
        if (w.x > lead) { na = textureGrad(tMossN, ua, ax, ay).xyz; w.x += na.z * 0.55; } if (w.y > lead) { nb = textureGrad(tLitterN, ub, bx, by).xyz; w.y += nb.z * 0.55; } if (mud > 0.01 && w.z > lead) { nc = textureGrad(tMudN, uc, cx, cy).xyz; w.z += nc.z * 0.4; }
        w = max(w - max(w.x, max(w.y, w.z)) + 0.28, 0.0); w /= w.x + w.y + w.z;
        vec3 soil = vec3(0.0); if (w.x > 0.0) soil += w.x * textureGrad(tMoss, ua, ax, ay).rgb * vec3(0.86, 1.0, 0.74); if (w.y > 0.0) soil += w.y * textureGrad(tLitter, ub, bx, by).rgb * vec3(1.0, 0.9, 0.7); if (w.z > 0.0) soil += w.z * textureGrad(tMud, uc, cx, cy).rgb * 1.25;
        float wet = max(plan.a, w.z * smoothstep(0.55, 0.15, nc.z + (broad - 0.5) * 0.7)); soil *= (0.72 + 0.56 * broad) * mix(1.0, 0.42, wet); vec2 q = (w.x * na.xy + w.y * nb.xy + w.z * nc.xy) * 2.0 - 1.0; q *= mix(1.25, 0.3, wet); bump = vec3(q.x, 0.0, q.y); float gloss = 0.015 + 0.11 * wet;
        float cliff = smoothstep(0.86, 0.66, gN.y + (na.z - 0.5) * 0.22);
        if (cliff > 0.01) { vec3 rb; float high; vec3 rock = rockAt(P, gN, Px, Py, rb, high); rock *= 0.62 + 0.5 * broad; cliff = smoothstep(0.25, 0.75, cliff + (high - 0.5) * 0.6); soil = mix(soil, rock, cliff); bump = mix(bump, rb * 1.6, cliff); gloss = mix(gloss, 0.1 * high, cliff); }
        diffuseColor.rgb *= soil * plan.b;`)
      .replace('#include <color_fragment>', '').replace('#include <specularmap_fragment>', 'float specularStrength = gloss * plan.b;').replace(TURN, TURNED); dusk(s);
  };
  m.customProgramCacheKey = () => 'ground'; return m;
}

/** Red: trodden mud. Green: leaf litter. Blue: the gloom at the foot of things. Alpha: wet. */
function drawPlan(L) {
  const d = new Uint8Array(MAP * MAP * 4), at = (i) => (i + 0.5) / MAP * SPAN - SPAN / 2, dot = (x) => (x + SPAN / 2) / SPAN * MAP, gloom = new Float32Array(MAP * MAP).fill(1), litter = new Float32Array(MAP * MAP);
  const near = (x, z, r, f) => { for (let j = Math.max(0, Math.floor(dot(z - r))); j <= Math.min(MAP - 1, dot(z + r)); j++) for (let i = Math.max(0, Math.floor(dot(x - r))); i <= Math.min(MAP - 1, dot(x + r)); i++) f(j * MAP + i, Math.hypot(at(i) - x, at(j) - z)); };
  const foot = (x, z, r, dark = 0.62, soft = 0.75) => near(x, z, r + soft * 2, (k, q) => { gloom[k] = Math.min(gloom[k], 1 - dark * (1 - smooth(r * 0.7, r + soft * 1.6, q))); });
  for (const t of L.trees) { const r = t.segs[0].ra; foot(t.x, t.z, r, 0.66, t.kind === 'elder' ? 2 : 0.8); near(t.x, t.z, 4.5, (k, q) => { litter[k] = Math.max(litter[k], (t.kind === 'pine' ? 0.95 : 0.55) * (1 - smooth(1.2, 4.2, q))); }); }
  for (const r of L.rocks) { r.geometry.computeBoundingBox(); const b = r.geometry.boundingBox; foot((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2, 0.6, 0.5); }
  for (const s of L.limbs) for (let i = 0, n = Math.ceil(s.a.distanceTo(s.b) / 0.4); i <= n; i++) foot(s.a.x + (s.b.x - s.a.x) * i / n, s.a.z + (s.b.z - s.a.z) * i / n, Math.min(s.ra, 0.8), 0.55, 0.4);
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
    const x = at(i), z = at(j), k = j * MAP + i, o = k * 4, path = pathDistance(x, z), pond = Math.hypot(x - L.pond.x, z - L.pond.z), glade = Math.hypot(x - PLACES.spawn.x, z - PLACES.spawn.z);
    d[o] = 255 * clamp(Math.max(1 - smooth(0.45, 1.9, path), 1 - smooth(L.pond.r - 1.6, L.pond.r + 1.4, pond), (1 - smooth(1.5, 4.5, glade)) * 0.6), 0, 1);
    d[o + 1] = 255 * clamp(Math.max(smooth(0.42, 0.7, noise2(x / 8 + 30, z / 8)), litter[k]), 0, 1); d[o + 2] = 255 * gloom[k]; d[o + 3] = 255 * (1 - smooth(L.pond.r - 0.8, L.pond.r + 1.2, pond));
  }
  const t = new THREE.DataTexture(d, MAP, MAP); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
