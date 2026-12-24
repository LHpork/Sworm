// Blood that sprays, lands, runs and dries; chunks; dirt; fire and explosions. Fixed-size
// pools, so a massacre costs the same as a quiet moment.
import * as THREE from 'three';
import { settings } from './settings.js';
import { heightAt } from './terrain.js';
import { Puffs, LIT, FIRE, JET, WET } from './puffs.js';
const DROPS = 640, CLODS = 420, SPLATS = 230, CHUNKS = 64, SHARDS = 72, o = new THREE.Object3D(), v = new THREE.Vector3(), n = new THREE.Vector3(), m4 = new THREE.Matrix4(), bx = new THREE.Vector3(), by = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
const RED = [new THREE.Color('#8e0509'), new THREE.Color('#a8090c'), new THREE.Color('#5c0205')], DIRT = [new THREE.Color('#4a3524'), new THREE.Color('#2e2118')], SLIME = [new THREE.Color('#9fd22e'), new THREE.Color('#6f9a1c')], SOOT = new THREE.Color('#050403');
const HAZE = new THREE.Color(0.1, 0.004, 0.005), DUST = new THREE.Color(0.2, 0.15, 0.105), EARTH = new THREE.Color(0.13, 0.11, 0.088), SMOKE = new THREE.Color(0.12, 0.11, 0.105), MIST = new THREE.Color(0.15, 0.2, 0.25), STINK = new THREE.Color(0.17, 0.2, 0.04), RIME = new THREE.Color('#8fb4c8'), ICE = [new THREE.Color('#b9dcee'), new THREE.Color('#86b4cf'), new THREE.Color('#a4545c')];
// Which pictures in stains.webp suit what: rounded splashes, fine spray, spreading pools, runs down a wall, a burn mark.
const SPLASH = [0, 1, 2, 3, 4, 6, 7], FLUNG = [5, 7], SPRAY = [8, 9, 10, 11], POOL = [12, 13], RUNS = 14, BURN = 15;

const STAIN_V = `attribute vec4 aStain; varying vec4 vStain; varying vec2 vAt, vCell; varying vec3 vRight, vUpward;\n`;   // aStain: picture, when it landed, seconds to spread, 1 for wet
const STAIN_F = `
vec4 st = texture2D(uStains, vCell); float age = uTime - vStain.y, grown = clamp(age / vStain.z, 0., 1.); grown = 1. - pow(1. - grown, 3.); float runs = step(13.5, vStain.x) * step(vStain.x, 14.5), dry = smoothstep(8., 45., age) * vStain.w;
float there = smoothstep(.02, .2, st.r - (1. - runs) * (1. - grown) * .7) * mix(1., smoothstep(0., .05, vAt.y - 1.02 + grown * 1.04), runs); if (there < .01) discard;
diffuseColor.a = there * mix(st.r, 1., vStain.w); diffuseColor.rgb = mix(vec3(1.), vec3(mix(1.15, .42, st.r)) * mix(vec3(1.), vec3(.42, .3, .28), dry), vStain.w);`;

export class Gore {
  constructor(scene, world, T) {
    this.world = world; this.drops = []; this.jets = []; this.chunks = []; this.splatAt = this.dropAt = this.clodAt = this.chunkAt = this.shardAt = 0; this.frame = 0; this.time = { value: 0 };
    this.smoke = new Puffs(scene, T.fireball, FIRE, 46); this.gush = new Puffs(scene, T.blood, WET, 26); this.gush.mesh.renderOrder = 2; this.jet = new Puffs(scene, T.fireball, JET, 46); this.lastPuff = 0;
    // Drops: round in front, drawn out to a thread behind.
    const drop = new THREE.IcosahedronGeometry(1, 2), dp = drop.attributes.position; drop.setAttribute('normal', dp.clone()); for (let i = 0; i < dp.count; i++) { const z = dp.getZ(i), k = z < 0 ? Math.max(0, 1 + z) ** 0.8 / Math.sqrt(1 - z) : 1; dp.setXYZ(i, dp.getX(i) * k, dp.getY(i) * k, z < 0 ? z * 1.7 : z * 0.8); }
    this.dropMesh = new THREE.InstancedMesh(drop, new THREE.MeshPhongMaterial({ specular: '#c9a8a0', shininess: 90 }), DROPS); for (let i = 0; i < DROPS; i++) { this.drops.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() }); this.dropMesh.setColorAt(i, RED[0]); } this.dropMesh.count = 0;
    // Crumbs of earth: small dull lumps that tumble as they fly.
    const clod = new THREE.IcosahedronGeometry(1, 0), cp = clod.attributes.position; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = 0.95 + 0.3 * Math.sin(x * 4 + y * 3) * Math.cos(z * 4); cp.setXYZ(i, x * k, y * k * 0.8, z * k * 0.65); }
    this.clods = Array.from({ length: CLODS }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() })); this.clodMesh = new THREE.InstancedMesh(clod, new THREE.MeshLambertMaterial({ flatShading: true }), CLODS); for (let i = 0; i < CLODS; i++) this.clodMesh.setColorAt(i, DIRT[i % 2]); this.clodMesh.count = 0;
    // Stains: shaped like the scans they come from, wet and shiny when fresh, brown and dull when old.
    const card = new THREE.PlaneGeometry(1, 1); this.stain = new THREE.InstancedBufferAttribute(new Float32Array(SPLATS * 4), 4); card.setAttribute('aStain', this.stain); const wet = new THREE.MeshPhongMaterial({ transparent: true, depthWrite: false, specular: '#5e4843', shininess: 64, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    wet.onBeforeCompile = (s) => {
      s.uniforms.uStains = { value: T.stains }; s.uniforms.uTime = this.time; s.vertexShader = STAIN_V + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvStain = aStain; vAt = uv; vCell = vec2((mod(aStain.x, 4.) + uv.x) / 4., 1. - (floor(aStain.x / 4.) + 1. - uv.y) / 4.); vRight = normalMatrix * (mat3(instanceMatrix) * vec3(1., 0., 0.)); vUpward = normalMatrix * (mat3(instanceMatrix) * vec3(0., 1., 0.));`);
      s.fragmentShader = 'uniform sampler2D uStains; uniform float uTime;\n' + STAIN_V.replace('attribute vec4 aStain;', '') + s.fragmentShader.replace('#include <map_fragment>', STAIN_F).replace('#include <specularmap_fragment>', 'float specularStrength = vStain.w * mix(1., .1, dry) * smoothstep(.1, .4, st.r);').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (normalize(vRight) * (st.g * 2. - 1.) + normalize(vUpward) * (st.b * 2. - 1.)) * 1.1 * vStain.w * (1. - dry * .6));');
    };
    this.splatMesh = new THREE.InstancedMesh(card, wet, SPLATS); this.splatMesh.renderOrder = 1; for (let i = 0; i < SPLATS; i++) this.splatMesh.setColorAt(i, RED[0]);
    // Meat: torn lumps with a wet, folded surface.
    const lump = new THREE.IcosahedronGeometry(1, 3), p = lump.attributes.position; lump.setAttribute('normal', p.clone()); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.26 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7 + y * 2) + 0.13 * Math.sin(x * 6.3 + z * 4.1) * Math.sin(y * 5.7 + 2); p.setXYZ(i, x * k * 1.25, y * k * 0.62, z * k * 0.95); }
    const meat = new THREE.MeshPhongMaterial({ specular: '#b59088', shininess: 70 }); meat.onBeforeCompile = (s) => { s.uniforms.uFlesh = { value: T.flesh }; s.vertexShader = 'varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xz * .55 + position.y * .4;'); s.fragmentShader = 'uniform sampler2D uFlesh; varying vec2 vF;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 fl = texture2D(uFlesh, vF).xyz; diffuseColor.rgb = mix(diffuseColor.rgb * .22, diffuseColor.rgb * vec3(1.1) + vec3(.16, .035, .03), fl.z);').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3(fl.xy * 2. - 1., 0.) * .9);'); };
    this.chunkMesh = new THREE.InstancedMesh(lump, meat, CHUNKS); for (let i = 0; i < CHUNKS; i++) { this.chunks.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() }); this.chunkMesh.setColorAt(i, RED[i % 3]); }
    // Splinters of frozen worm.
    this.shards = Array.from({ length: SHARDS }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() })); this.shardMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1).scale(0.55, 1.15, 0.4), new THREE.MeshPhongMaterial({ specular: '#e4f4ff', shininess: 130, flatShading: true, transparent: true, opacity: 0.86, emissive: '#0c222e' }), SHARDS); for (let i = 0; i < SHARDS; i++) this.shardMesh.setColorAt(i, ICE[i % 3]); this.shardMesh.visible = false;
    o.scale.setScalar(0); o.updateMatrix(); for (const [m, k] of [[this.dropMesh, DROPS], [this.clodMesh, CLODS], [this.splatMesh, SPLATS], [this.chunkMesh, CHUNKS], [this.shardMesh, SHARDS]]) { for (let i = 0; i < k; i++) m.setMatrixAt(i, o.matrix); m.frustumCulled = false; scene.add(m); }
    // Embers: points of light that cool as they fly.
    this.fire = Array.from({ length: 110 }, () => ({ t: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 })); this.fireAt = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.fire.length * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(this.fire.length * 2), 2));
    this.fireMesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 k; varying float a; void main(){ a=k.x; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(k.y*(1.-a*.6)*900./max(.3,-m.z),0.,60.); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(3.2,1.5,.45),vec3(2.2,.4,.05),a)*smoothstep(1.,.1,d)*(1.-a),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.fireMesh.frustumCulled = false; this.fireMesh.renderOrder = 4; scene.add(this.fireMesh);
  }
  get amount() { return settings.gore ? 0.3 : 1; }
  clear() { for (const d of [...this.drops, ...this.clods, ...this.chunks, ...this.shards]) d.on = false; this.shardMesh.visible = false; for (const f of this.fire) f.t = 99; this.smoke.clear(); this.gush.clear(); this.jet.clear(); this.jets = []; o.scale.setScalar(0); o.updateMatrix(); for (const [m, k] of [[this.splatMesh, SPLATS], [this.chunkMesh, CHUNKS], [this.shardMesh, SHARDS]]) { for (let i = 0; i < k; i++) m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; } }
  #drop(pos, vel, size, colour, stain) { const i = this.dropAt = (this.dropAt + 1) % DROPS, d = this.drops[i]; d.on = true; d.t = 0; d.p.copy(pos); d.v.copy(vel); d.s = size; d.stain = stain; d.c = colour; }
  #clod(pos, vel, size) { const c = this.clods[this.clodAt = (this.clodAt + 1) % CLODS]; c.on = true; c.t = 0; c.p.copy(pos); c.v.copy(vel); c.s = size; }
  /** How far a card must be turned so its top points along dir, as you see it. */
  #turn(pos, dir) { n.copy(LIT.uEye.value).sub(pos).normalize(); bx.crossVectors(UP, n).normalize(); by.crossVectors(n, bx); return Math.atan2(-dir.dot(bx), dir.dot(by)); }
  /** A burst from pos, mostly along dir: threads and mist in the air, and heavy drops that land and stain. */
  blood(pos, dir, count = 12, speed = 2.5, colours = RED) {
    const red = colours === RED;
    if (count >= 8 && !(red && settings.gore)) {
      const big = Math.min(1.5, 0.34 + count * 0.02) * (0.7 + speed * 0.1), aimed = dir.y < 0.95, tint = red ? RED[1] : SLIME[0];
      if (aimed) this.gush.add({ p: v.copy(pos).addScaledVector(dir, big * 0.36), size: big * 0.9, grow: big * 1.15, life: 0.62, from: 32, to: 63, rush: 1.7, v: n.copy(dir).multiplyScalar(speed * 0.16), fall: 1.5, turn: this.#turn(pos, dir), tint });
      if (!aimed || count > 14) this.gush.add({ p: pos, size: big * 0.8, grow: big * 1.1, life: rnd(0.55, 0.72), from: 0, to: 31, rush: 1.7, fall: 2.2, turn: rnd(-0.5, 0.5), tint });
      if (red && count > 10) for (let i = 0; i < Math.min(3, count / 14); i++) this.smoke.add({ p: v.copy(pos).add(n.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(big * 0.16)), size: big * 0.35, grow: big * rnd(0.9, 1.3), life: rnd(0.55, 0.95), from: 50, to: 63, v: n.copy(dir).multiplyScalar(speed * 0.2), fall: 0.8, turn: rnd(0, 6), spin: rnd(-0.5, 0.5), strength: 0.3, plain: true, fade: 0.9, tint: HAZE });
    }
    count = Math.ceil(count * this.amount); for (let i = 0; i < count; i++) { v.set(rnd(-1, 1), rnd(-0.4, 1.2), rnd(-1, 1)).multiplyScalar(0.75).addScaledVector(dir, 0.9).multiplyScalar(speed * rnd(0.3, 1.3)); const k = Math.random() ** 2.2; this.#drop(pos, v, (0.0028 + 0.0105 * k) * (speed > 4 ? 1.25 : 1), colours[i % colours.length], red ? 0.12 + 0.38 * k + rnd(0, 0.1) : colours === SLIME ? 0.25 : 0); }
  }
  slime(pos) { this.blood(pos, UP, 14, 2, SLIME); }
  dirt(pos, size) {
    const c = Math.min(60, 5 + size * 14); for (let i = 0; i < c; i++) { v.set(rnd(-1, 1), rnd(1, 3.2), rnd(-1, 1)).multiplyScalar(0.7 + size * 0.45); n.copy(pos); n.x += rnd(-0.2, 0.2) * size; n.z += rnd(-0.2, 0.2) * size; n.y += 0.05; this.#clod(n, v, rnd(0.008, 0.024) * Math.min(1.5, 0.8 + size * 0.25)); }
    if (size > 0.3) for (let i = 0; i < Math.min(5, 1 + size); i++) this.#dust(n.copy(pos).add(v.set(rnd(-0.3, 0.3) * size, 0.12 + 0.1 * size, rnd(-0.3, 0.3) * size)), 0.35 + size * 0.35, v.set(rnd(-1, 1), rnd(0.4, 1.4), rnd(-1, 1)).multiplyScalar(0.3 + size * 0.25), size < 2.5 ? 0.6 : 0.4, size < 2.5 ? EARTH : DUST, rnd(0.9, 1.6), size < 2.5 ? 2 : true);
  }
  #dust(p, size, vel, strength, tint = DUST, life = rnd(0.9, 1.6), plain = true) { this.smoke.add({ p, size: size * 0.45, grow: size * 1.5, life, from: rnd(42, 50), to: 63, v: vel, drag: 2.6, turn: rnd(-0.7, 0.7), spin: rnd(-0.3, 0.3), strength, plain, fade: 0.8, tint, floor: heightAt(p.x, p.z) - size * 0.05 }); }
  /** Softer than dust: breath, frost, gun smoke. */
  #mist(p, size, vel, strength, tint, life) { this.#dust(p, size, vel, strength, tint, life, 2); }
  spark(pos, dir) { for (let i = 0; i < 7; i++) { v.set(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).addScaledVector(dir, 1); this.#clod(pos, v, rnd(0.004, 0.009)); } this.#dust(pos, 0.3, v.copy(dir).multiplyScalar(0.8), 0.45, DUST, 0.6); }
  /** Blood that keeps squirting from a wound. follow() returns { pos, dir } or null when gone. */
  squirt(follow, secs = 2.6, force = 3.4) { this.jets.push({ follow, t: 0, secs, force }); if (this.jets.length > 14) this.jets.shift(); }
  meat(pos, count, speed, size) { if (settings.gore) return; for (let i = 0; i < count; i++) { const k = this.chunkAt = (this.chunkAt + 1) % CHUNKS, c = this.chunks[k]; c.on = true; c.t = 0; c.p.copy(pos); c.v.set(rnd(-1, 1), rnd(0.3, 1.6), rnd(-1, 1)).multiplyScalar(speed); c.s = size * rnd(0.4, 1.25); c.r = rnd(0, 6); c.drip = 0; } }
  /** Leaves a mark. how: { pic, spread (seconds), along (a direction to stretch it in), wet } */
  splat(p, size, colour = RED[0], how = {}) {
    const off = this.world.dist(p.x, p.y, p.z), N = this.world.normal(p, n), i = this.splatAt = (this.splatAt + 1) % SPLATS, wall = N.y < 0.5 && colour !== SOOT; let pic = how.pic ?? any(size > 0.24 ? SPLASH : [...SPLASH, ...SPRAY]), w = size * rnd(1.25, 1.75), h = size * 1.5, spread = how.spread ?? 0.16;
    if (wall && how.pic === undefined && Math.random() < 0.6) { pic = RUNS; by.copy(UP); h = w * rnd(1.3, 2.2); spread = rnd(2, 4); } else { by.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (how.along) { const q = v.copy(how.along).addScaledVector(N, -how.along.dot(N)).length() / (how.along.length() || 1); if (q > 0.55) { by.copy(v); h *= 1 + q * 1.2; if (Math.random() < 0.4) pic = any(FLUNG); } } }
    by.addScaledVector(N, -by.dot(N)); if (by.lengthSq() < 1e-6) by.set(N.y, -N.x, 0.01).addScaledVector(N, -by.dot(N)); by.normalize(); bx.crossVectors(by, N); m4.makeBasis(bx.multiplyScalar(w), by.multiplyScalar(h), N).setPosition(v.copy(p).addScaledVector(N, -off + 0.012 + (i % 9) * 0.0012)); this.splatMesh.setMatrixAt(i, m4); this.splatMesh.setColorAt(i, colour); this.stain.setXYZW(i, pic, this.time.value, spread, how.wet ?? 1);
    this.splatMesh.instanceMatrix.needsUpdate = this.splatMesh.instanceColor.needsUpdate = this.stain.needsUpdate = true;
  }
  #ember(p, vel, size, life) { const f = this.fire[this.fireAt = (this.fireAt + 1) % this.fire.length]; f.t = 0; f.life = life; f.s = size; f.p.copy(p); f.v.copy(vel); }
  /** Call every frame while the flamethrower is on: a thin jet that swells into rolling fire and leaves smoke. */
  flame(pos, dir) {
    if (this.time.value - this.lastPuff < 0.0125) return; this.lastPuff = this.time.value; const far = rnd(0.8, 1.15);
    this.jet.add({ p: n.copy(pos).addScaledVector(dir, 0.06), size: 0.16, grow: far, life: rnd(0.44, 0.6), from: rnd(8, 12), to: rnd(28, 35), v: v.copy(dir).multiplyScalar(rnd(9.5, 11.5)).add(bx.set(rnd(-1, 1), rnd(-0.4, 1), rnd(-1, 1)).multiplyScalar(0.45)), drag: 1.7, fall: -1.8, turn: rnd(0, 6.28), spin: rnd(-2.5, 2.5), fade: 0.4, floor: heightAt(pos.x + dir.x * 4, pos.z + dir.z * 4) - 0.1 });
    if (Math.random() < 0.3) this.#ember(pos, v.copy(dir).multiplyScalar(rnd(5, 11)).add(bx.set(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), rnd(0.008, 0.02), rnd(0.5, 1.1)); if (Math.random() < 0.13) this.#dust(n.copy(pos).addScaledVector(dir, rnd(2.4, 4)), rnd(0.5, 0.9), v.copy(dir).multiplyScalar(2).setY(1.2), 0.3, SMOKE);
  }
  // ---- what gadgets and rockets leave in the air ----------------------------------
  #shard(p, speed, size) { const c = this.shards[this.shardAt = (this.shardAt + 1) % SHARDS]; c.on = true; c.t = 0; c.p.copy(p); c.v.set(rnd(-1, 1), rnd(0.2, 1.5), rnd(-1, 1)).multiplyScalar(speed); c.s = size * rnd(0.5, 1.3); c.r = rnd(0, 6); c.w = rnd(4, 14); this.shardMesh.visible = true; }
  /** A few splinters fly off something frozen. */
  chip(pos) { for (let i = 0; i < 4; i++) this.#shard(pos, 1.6, 0.014); }
  /** A frozen worm goes to pieces. */
  shatter(seg, r) { const n = Math.min(26, 8 + seg.length * 1.4 + r * 30); for (let i = 0; i < n; i++) this.#shard(seg[i % seg.length], 1.7 + r * 5, 0.012 + r * 0.34); for (let i = 0; i < seg.length; i += 3) this.#mist(seg[i], 0.45 + r * 2, v.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(0.8), 0.5, MIST, rnd(0.6, 1.1)); }
  /** A frost bomb: a cloud of ice that rolls out and leaves the ground white. */
  frost(pos, radius) {
    const floor = heightAt(pos.x, pos.z), y = Math.max(floor + 0.15, pos.y); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.28 + rnd(-0.2, 0.2); this.#mist(n.set(pos.x + Math.cos(a) * radius * 0.18, y, pos.z + Math.sin(a) * radius * 0.18), radius * rnd(0.45, 0.75), v.set(Math.cos(a), rnd(0.05, 0.3), Math.sin(a)).multiplyScalar(radius * rnd(1.4, 2.5)), 0.62, MIST, rnd(1.2, 2.4)); }
    for (let i = 0; i < 16; i++) this.#shard(n.set(pos.x, y, pos.z), rnd(2, 4), 0.02); if (this.world.dist(pos.x, floor, pos.z) < 0.5) this.splat(n.set(pos.x, floor, pos.z).clone(), radius * 0.95, RIME, { pic: BURN, spread: 0.25, wet: 0 });
  }
  /** The ground jumps: a ring of dust runs outwards, clods hop. */
  ring(pos, radius) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + rnd(-0.2, 0.2); this.#mist(n.set(pos.x + Math.cos(a) * radius * 0.35, pos.y + 0.08, pos.z + Math.sin(a) * radius * 0.35), radius * rnd(0.3, 0.45), v.set(Math.cos(a), rnd(0.02, 0.16), Math.sin(a)).multiplyScalar(radius * rnd(2, 3)), 0.55, EARTH, rnd(0.6, 1.1)); } this.dirt(pos, 1.1); }
  /** Behind a rocket, every frame: flame, then smoke that hangs in the air. */
  exhaust(p, dir) { this.jet.add({ p, size: 0.12, grow: 0.3, life: 0.13, from: rnd(8, 12), to: 24, v: v.copy(dir).multiplyScalar(-3), turn: rnd(0, 6), fade: 0.5 }); this.#dust(p, rnd(0.3, 0.42), v.copy(dir).multiplyScalar(-1.5).setY(rnd(0, 0.5)), 0.6, SMOKE, rnd(0.8, 1.5), 2); }
  /** Out of the muzzle, or out of the back of the tube. */
  puff(p, dir, size, strength = 0.3) { this.#mist(n.copy(p).clone(), size, v.copy(dir), strength, SMOKE, rnd(0.35, 0.7)); }
  stink(p) { this.#mist(n.copy(p).clone(), rnd(0.35, 0.6), v.set(rnd(-0.4, 0.4), rnd(0.3, 0.8), rnd(-0.4, 0.4)), 0.4, STINK, rnd(1.2, 2)); }
  /** Points of light, like off a spark plug. */
  glint(p, count = 6, speed = 2) { for (let i = 0; i < count; i++) this.#ember(p, v.set(rnd(-1, 1), rnd(-0.3, 1.3), rnd(-1, 1)).multiplyScalar(speed), rnd(0.005, 0.012), rnd(0.15, 0.4)); }
  /** Slime that comes off a flying glob. */
  drip(p, vel) { this.#drop(p, v.copy(vel).multiplyScalar(0.55).add(n.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.4)), rnd(0.006, 0.018), any(SLIME), 0.12); }
  /** A bomb going off: a rolling fireball that turns to smoke, dust racing out along the ground, embers, clods and a burn. */
  boom(pos, radius) {
    const floor = Math.max(heightAt(pos.x, pos.z), pos.y - 0.8), size = radius * 1.5, turn = () => rnd(-0.12, 0.12);
    this.smoke.add({ p: n.set(pos.x, floor + size * 0.36, pos.z), size: size * 0.96, grow: size * 1.12, life: 2.7, from: 1, to: 62, rush: 1.5, v: v.set(0, 0.25, 0), drag: 0.4, turn: turn(), fade: 0.45, floor });
    for (let i = 0; i < 3; i++) { const a = rnd(0, 6.28), s = size * rnd(0.4, 0.66); this.smoke.add({ p: n.set(pos.x + Math.cos(a) * radius * 0.32, floor + s * 0.36, pos.z + Math.sin(a) * radius * 0.32), size: s, grow: s * 1.25, life: rnd(1.5, 2.3), wait: rnd(0, 0.09), from: 2, to: 62, rush: 1.4, v: v.set(Math.cos(a), 0.5, Math.sin(a)).multiplyScalar(radius * 0.35), turn: turn(), fade: 0.5, floor }); }
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + rnd(-0.2, 0.2); this.#dust(n.set(pos.x + Math.cos(a) * radius * 0.2, floor + 0.2, pos.z + Math.sin(a) * radius * 0.2), radius * rnd(0.35, 0.6), v.set(Math.cos(a), rnd(0.02, 0.14), Math.sin(a)).multiplyScalar(radius * rnd(2, 3.4)), 0.5, DUST, rnd(1, 1.8)); }
    for (let i = 0; i < 46; i++) this.#ember(pos, v.set(rnd(-1, 1), rnd(0.1, 1.5), rnd(-1, 1)).normalize().multiplyScalar(radius * rnd(1.4, 5.2)), rnd(0.012, 0.034), rnd(0.5, 1.7));
    this.dirt(pos, 3); if (this.world.dist(pos.x, floor, pos.z) < 0.5) this.splat(n.set(pos.x, floor, pos.z).clone(), radius * 0.62, SOOT, { pic: BURN, spread: 0.12, wet: 0 });
  }
  /** lights: { eye, lamp, flash } */
  update(dt, lights) {
    this.frame++; this.time.value += dt; const W = this.world;
    if (lights) { const { eye, lamp, flash } = lights; LIT.uEye.value.copy(eye); LIT.uLamp.value.copy(lamp.position); LIT.uAim.value.copy(lamp.target.position).sub(lamp.position).normalize(); LIT.uLampCol.value.copy(lamp.color).multiplyScalar(lamp.intensity); LIT.uFlash.value.copy(flash.position); LIT.uFlashCol.value.copy(flash.color).multiplyScalar(flash.intensity); }
    this.jets = this.jets.filter((j) => {
      j.t += dt; const f = j.t < j.secs && j.follow(); if (!f) return false; const beat = Math.max(0, Math.sin(j.t * 11)) ** 0.6 * (1 - j.t / j.secs); j.acc = (j.acc || 0) + dt * 130 * beat * this.amount;
      while (j.acc > 1) { j.acc--; v.copy(f.dir).multiplyScalar(j.force * (0.55 + 0.6 * beat)).add(n.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(0.32)); this.#drop(f.pos, v, rnd(0.0035, 0.01), RED[j.acc > 3 ? 1 : 0], rnd(0.1, 0.32)); }
      if (!settings.gore && beat > 0.5 && !(j.pulse > Math.floor(j.t * 1.75))) { j.pulse = Math.floor(j.t * 1.75) + 1; const s = 0.3 + j.force * 0.075; v.copy(f.dir).normalize(); this.gush.add({ p: n.copy(f.pos).addScaledVector(v, s * 0.36).clone(), size: s * 0.8, grow: s * 1.2, life: 0.5, from: 33, to: 63, rush: 1.6, v: v.clone().multiplyScalar(0.7), fall: 2.5, turn: this.#turn(f.pos, v), tint: RED[1] }); }
      if (!j.pool && j.t > 0.7 && W.dist(f.pos.x, f.pos.y, f.pos.z) < 0.3) { j.pool = true; this.splat(f.pos.clone(), (0.24 + j.force * 0.06) * (0.4 + 0.6 * this.amount), RED[0], { pic: any(POOL), spread: 5 }); }   // it lies there and bleeds out
      return true;
    });
    let live = 0; this.drops.forEach((d, i) => {
      if (!d.on) return; d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const floor = heightAt(d.p.x, d.p.z);
      if (d.p.y < floor + 0.01 || (i + this.frame) % 3 === 0 && W.dist(d.p.x, d.p.y, d.p.z) < 0.02 || d.t > 4) { d.on = false; if (d.stain && d.t < 4 && (Math.random() < 0.5)) { if (d.p.y < floor) d.p.y = floor; this.splat(d.p, d.stain * 0.8, d.c, { along: d.v }); } return; }
      const sp = d.v.length(); o.position.copy(d.p); o.quaternion.setFromUnitVectors(Z, n.copy(d.v).divideScalar(sp || 1)); o.scale.set(d.s, d.s, d.s * (1 + Math.min(4.5, sp * 0.8))); o.updateMatrix(); this.dropMesh.setMatrixAt(live, o.matrix); this.dropMesh.setColorAt(live++, d.c);
    }); this.dropMesh.count = live; this.dropMesh.visible = live > 0; this.dropMesh.instanceMatrix.needsUpdate = this.dropMesh.instanceColor.needsUpdate = true;
    live = 0; this.clods.forEach((c, i) => {
      if (!c.on) return; c.t += dt; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < heightAt(c.p.x, c.p.z) + 0.01 || (i + this.frame) % 3 === 0 && W.dist(c.p.x, c.p.y, c.p.z) < 0.02 || c.t > 4) { c.on = false; return; }
      o.position.copy(c.p); o.rotation.set(i + c.t * 11, i * 2.1 + c.t * 6, 0); o.scale.setScalar(c.s); o.updateMatrix(); this.clodMesh.setMatrixAt(live, o.matrix); this.clodMesh.setColorAt(live++, DIRT[i % 2]);
    }); this.clodMesh.count = live; this.clodMesh.visible = live > 0; this.clodMesh.instanceMatrix.needsUpdate = this.clodMesh.instanceColor.needsUpdate = true;
    this.chunks.forEach((c, i) => {
      if (!c.on) return; c.t += dt; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); const r = c.s * 0.6; if (W.dist(c.p.x, c.p.y, c.p.z) < r) W.pushOut(c.p, r, (N) => { const k = c.v.dot(N); if (k < -1.5) this.splat(c.p.clone(), c.s * 4.5, RED[2], { along: c.v }); if (k < 0) c.v.addScaledVector(N, -k * 1.25); c.v.multiplyScalar(0.6); }); else { c.r += dt * 9; if (c.t < 1.2 && (c.drip -= dt) < 0) { c.drip = 0.045; this.#drop(c.p, v.copy(c.v).multiplyScalar(0.5), rnd(0.003, 0.009), RED[0], 0.1); } }
      const fade = Math.min(1, (9 - c.t) / 1.5); if (fade <= 0) c.on = false; o.position.copy(c.p); o.rotation.set(c.r, c.r * 0.7, i); o.scale.setScalar(Math.max(0, c.s * fade)); o.updateMatrix(); this.chunkMesh.setMatrixAt(i, o.matrix);
    }); this.chunkMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.visible) { let any_ = false; this.shards.forEach((c, i) => {
      if (!c.on) return; any_ = true; c.t += dt; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); const f = Math.max(heightAt(c.p.x, c.p.z), -99) + c.s * 0.4; if (c.p.y < f) { c.p.y = f; if (c.v.y < 0) c.v.y *= -0.35; c.v.x *= 0.7; c.v.z *= 0.7; c.w *= 0.6; } c.r += dt * c.w; const fade = Math.min(1, (4 - c.t) / 1.2); if (fade <= 0) c.on = false;
      o.position.copy(c.p); o.rotation.set(c.r, c.r * 0.7 + i, i * 1.3); o.scale.setScalar(Math.max(0, c.s * fade)); o.updateMatrix(); this.shardMesh.setMatrixAt(i, o.matrix);
    }); this.shardMesh.visible = any_; this.shardMesh.instanceMatrix.needsUpdate = true; }
    const P = this.fireMesh.geometry.attributes.position, K = this.fireMesh.geometry.attributes.k; let lit = false; this.fire.forEach((f, i) => { f.t += dt; const a = f.t / (f.life || 1); if (a < 1) { lit = true; f.v.multiplyScalar(1 - 0.9 * dt); f.v.y -= 5 * dt; f.p.addScaledVector(f.v, dt); } P.setXYZ(i, f.p.x, f.p.y, f.p.z); K.setXY(i, Math.min(1, a), a < 1 ? f.s : 0); }); this.fireMesh.visible = lit; P.needsUpdate = K.needsUpdate = true;
    this.smoke.update(dt); this.gush.update(dt); this.jet.update(dt);
  }
}
