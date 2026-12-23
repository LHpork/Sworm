// The weapons and gadgets you hold: their shapes, and the metal, wood and glass they are made of. tools/arms builds the
// files; everything in them shares two pictures, so a whole arsenal costs one download and very little to draw.
import * as THREE from 'three';

const dot = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const shapes = {}, shared = { map: dot(120, 120, 120), normalMap: dot(128, 128, 120) };      // plain grey, until the pictures are in
let icons = null; const ORDER = 'pistol uzi shotgun smg flamer ak47 rpg machete crowbar bat katana axe hammer bombs mines frost bait hook coil banana turret dome'.split(' ');
/** Draws the little picture of a weapon, twice as wide as high, into a space of w by h. */
export function drawIcon(g, id, x, y, w, h) { const i = ORDER.indexOf(id); if (!icons || i < 0) return; const W = icons.width / 6, H = icons.height / 4, k = Math.min(w / W, h / H); g.drawImage(icons, i % 6 * W, Math.floor(i / 6) * H, W, H, x + (w - W * k) / 2, y + (h - H * k) / 2, W * k, H * k); }
/** Fetches the files. Has to be done before anything is drawn. */
export async function loadArms(folder = 'assets/') {
  const picture = async (name) => { const t = await new THREE.TextureLoader().loadAsync(folder + name); t.anisotropy = 4; return t; };
  const small = new Image(); small.src = folder + 'icons.webp'; small.decode().then(() => { icons = small; }, () => {});
  const [colour, pack, bin] = await Promise.all([picture('arms.webp'), picture('arms_n.webp'), fetch(folder + 'arms.bin').then((r) => { if (!r.ok) throw new Error('arms.bin is missing'); return r.arrayBuffer(); })]);
  colour.colorSpace = THREE.SRGBColorSpace; shared.map = colour; shared.normalMap = pack; for (const m of made) Object.assign(m, shared, { needsUpdate: true });
  const long = new DataView(bin).getUint32(0, true), index = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, long))); for (const id in index) shapes[id] = unpack(bin, 4 + long, index[id]);
}
/** Points are stored as whole numbers: place, spot in the picture, direction with metal, then glow. */
function unpack(bin, base, { at, points: n, index, count, size }) {
  const g = new THREE.BufferGeometry(), p = new Int16Array(bin, base + at, n * 3), place = new Float32Array(n * 3), turn = new Int8Array(bin, base + at + n * 10, n * 4), glow = new Uint8Array(bin, base + at + n * 14, n), stuff = new Uint8Array(n * 4), out = new Int8Array(turn); for (let i = 0; i < n * 3; i++) place[i] = p[i] / 32767 * size;
  for (let i = 0; i < n; i++) { stuff[i * 4] = turn[i * 4 + 3]; stuff[i * 4 + 1] = glow[i]; out[i * 4 + 3] = 0; }
  g.setAttribute('position', new THREE.BufferAttribute(place, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bin, base + at + n * 6, n * 2), 2, true)); g.setAttribute('normal', new THREE.BufferAttribute(out, 4, true)); g.setAttribute('aStuff', new THREE.BufferAttribute(stuff, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, base + index, count), 1)); g.computeBoundingSphere(); return g;
}
/** far: the rough copy, for other people's hands. */
export const shape = (id, far = false) => far && shapes[id + '_far'] || shapes[id] || (shapes[id] = new THREE.BoxGeometry(0.04, 0.04, 0.2));
/** The same shape moved, so that it turns round another point: once it has left your hand. */
const moved = {}; export const shapeAt = (id, [x, y, z]) => moved[id] ??= shape(id).clone().translate(-x, -y, -z);
const PARTS = { shotgun: ['shotgun_pump', 0], rpg: ['rocket', 0], hook: ['hook_head', 0], turret: ['turret_head', 0.34] };
/** The whole thing. Its `part` is the bit that moves: the pump, the rocket, the hook, the turret's head. */
export function model(id, mat, far = false) { const m = new THREE.Mesh(shape(id, far), mat), p = PARTS[id]; m.part = null; if (p) { m.part = new THREE.Mesh(shape(p[0], far), mat); m.part.position.y = p[1]; m.add(m.part); } return m; }
/** Turns a model somebody else is holding into another one. */
export function become(m, id) { if (m.id_ === id) return; m.id_ = id; m.geometry = shape(id, true); const p = PARTS[id]; if (!m.part) { m.part = new THREE.Mesh(undefined, m.material); m.add(m.part); } m.part.visible = !!p; if (p) { m.part.geometry = shape(p[0], true); m.part.position.set(0, p[1], 0); } }

// What shiny metal mirrors out here: a grey-blue night between black trunks, and dark ground. Working it out is far cheaper than keeping a picture of it.
const NIGHT = `
uniform float uGold, uAll, uBlood, uShow; varying vec2 vStuff; varying vec3 vAt;
vec3 night(vec3 r, float rough){
  float soft = .08 + rough * .9, up = smoothstep(-soft, soft, r.y), a = atan(r.z, r.x), t = sin(a * 7.) + .7 * sin(a * 17. + 1.3) + .5 * sin(a * 31. + 4.); float gap = mix(smoothstep(-.5 - rough * 3., .5 + rough * 3., t), 1., smoothstep(.35, .95, r.y));
  return mix(vec3(.05, .038, .03), vec3(.2, .25, .35) * (.25 + .95 * gap) * mix(.7, 1.25, smoothstep(.1, 1., r.y)), up);
}
float chance(vec3 p){ p = fract(p * .3183 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cloud(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(chance(i), chance(i + vec3(1., 0., 0.)), f.x), mix(chance(i + vec3(0., 1., 0.)), chance(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(chance(i + vec3(0., 0., 1.)), chance(i + vec3(1., 0., 1.)), f.x), mix(chance(i + vec3(0., 1., 1.)), chance(i + vec3(1.)), f.x), f.y), f.z); }`;
const LOOK = `
vec3 pack = texture2D(normalMap, vNormalMapUv).xyz; float metal_ = vStuff.x, rough_ = 1. - pack.z;
{ float g = uGold * max(smoothstep(.25, .6, metal_), uAll); if (g > 0.) { float l = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .62, .16) * (.5 + .9 * sqrt(l)), g * .92); metal_ = mix(metal_, 1., g); rough_ = mix(rough_, min(rough_, .3), g * .7); } }
if (uBlood > .01) { float b = uBlood * smoothstep(.1, .3, length(vAt)), m = smoothstep(1.02 - b, 1.14 - b * .7, cloud(vAt * 42.) * .55 + cloud(vAt * 13.) * .55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .003, .005), m * .96); metal_ *= 1. - m; rough_ = mix(rough_, .16, m); }`;
const patch = (own) => (s) => {
  Object.assign(s.uniforms, own); s.vertexShader = 'attribute vec4 aStuff; varying vec2 vStuff; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStuff = aStuff.xy; vAt = position;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', NIGHT + '\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n' + LOOK).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough_;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal_;')
    .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(pack.xy * 2. - 1., 0.); mapN.z = sqrt(max(.01, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vStuff.y * 3.;')
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance += night(inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), material.roughness) * (1. + uShow * 3.);');
};
const made = [];
/** all: gold covers every bit of it, because there is no bare metal on it. look: uGold and uBlood, from 0 to 1, to be changed at any time; uShow: brighter, for the shop. */
export function armsMaterial(all = false) {
  const look = { uGold: { value: 0 }, uAll: { value: all ? 1 : 0 }, uBlood: { value: 0 }, uShow: { value: 0 } }, m = new THREE.MeshStandardMaterial({ ...shared }); m.onBeforeCompile = patch(look); m.customProgramCacheKey = () => 'arms'; m.look = look; made.push(m); return m;
}
