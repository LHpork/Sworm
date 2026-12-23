// Blood that sprays, lands and stays; chunks; dirt; fire. Fixed-size pools, so a
// massacre costs the same as a quiet moment.
import * as THREE from 'three';
import { settings } from './settings.js';
import { heightAt } from './terrain.js';
const DROPS = 640, SPLATS = 230, CHUNKS = 64, o = new THREE.Object3D(), v = new THREE.Vector3(), n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), rnd = (a, b) => a + Math.random() * (b - a);
const RED = [new THREE.Color('#8e0509'), new THREE.Color('#b30a0d'), new THREE.Color('#5c0205')], DIRT = [new THREE.Color('#4a3524'), new THREE.Color('#2e2118')], SLIME = [new THREE.Color('#9fd22e'), new THREE.Color('#6f9a1c')];

export class Gore {
  constructor(scene, world, T) {
    this.world = world; this.drops = []; this.jets = []; this.chunks = []; this.splatAt = this.dropAt = this.chunkAt = 0; this.frame = 0;
    const wet = new THREE.MeshPhongMaterial({ specular: '#5a1a16', shininess: 40 }), drop = new THREE.IcosahedronGeometry(1, 1); drop.setAttribute('normal', drop.attributes.position.clone());
    this.dropMesh = new THREE.InstancedMesh(drop, wet, DROPS); for (let i = 0; i < DROPS; i++) { this.drops.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() }); this.dropMesh.setColorAt(i, RED[0]); } this.dropMesh.count = 0;
    this.splatMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshPhongMaterial({ map: T.splat, transparent: true, depthWrite: false, specular: '#6a2420', shininess: 70, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), SPLATS); this.splatMesh.renderOrder = 1; for (let i = 0; i < SPLATS; i++) this.splatMesh.setColorAt(i, RED[0]);
    const lump = new THREE.IcosahedronGeometry(1, 2), p = lump.attributes.position; lump.setAttribute('normal', p.clone()); for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.22 * Math.sin(p.getX(i) * 3.1 + 1) * Math.cos(p.getZ(i) * 2.7 + p.getY(i) * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }   // lumpy, with soft round shading
    this.chunkMesh = new THREE.InstancedMesh(lump, new THREE.MeshPhongMaterial({ specular: '#6a2f2a', shininess: 45 }), CHUNKS); for (let i = 0; i < CHUNKS; i++) { this.chunks.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() }); this.chunkMesh.setColorAt(i, RED[i % 3]); }
    o.scale.setScalar(0); o.updateMatrix(); for (const [m, k] of [[this.dropMesh, DROPS], [this.splatMesh, SPLATS], [this.chunkMesh, CHUNKS]]) { for (let i = 0; i < k; i++) m.setMatrixAt(i, o.matrix); m.frustumCulled = false; scene.add(m); }
    // Fire: soft additive sprites in one draw call.
    this.fire = Array.from({ length: 150 }, () => ({ t: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 })); this.fireAt = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(450), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(300), 2));
    this.fireMesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uMap: { value: T.glow } }, vertexShader: 'attribute vec2 k; varying float a; void main(){ a=k.x; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(k.y*(.25+k.x)*900./max(.3,-m.z),0.,220.); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform sampler2D uMap; varying float a; void main(){ float t=texture2D(uMap,gl_PointCoord).a*(1.-a); gl_FragColor=vec4(mix(vec3(1.,.85,.45),vec3(.9,.16,.03),smoothstep(.05,.6,a))*1.3,t*.8); }' })); this.fireMesh.frustumCulled = false; scene.add(this.fireMesh);
  }
  get amount() { return settings.gore ? 0.3 : 1; }
  clear() { for (const d of [...this.drops, ...this.chunks]) d.on = false; this.jets = []; o.scale.setScalar(0); o.updateMatrix(); for (const [m, k] of [[this.splatMesh, SPLATS], [this.chunkMesh, CHUNKS]]) { for (let i = 0; i < k; i++) m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; } }
  #drop(pos, vel, size, colour, stain) { const i = this.dropAt = (this.dropAt + 1) % DROPS, d = this.drops[i]; d.on = true; d.t = 0; d.p.copy(pos); d.v.copy(vel); d.s = size; d.stain = stain; d.c = colour; }
  /** A burst of droplets from pos, mostly along dir. */
  blood(pos, dir, count = 12, speed = 2.5, colours = RED) { count = Math.ceil(count * this.amount); for (let i = 0; i < count; i++) { v.set(rnd(-1, 1), rnd(-0.4, 1.2), rnd(-1, 1)).multiplyScalar(0.75).addScaledVector(dir, 0.9).multiplyScalar(speed * rnd(0.3, 1.25)); this.#drop(pos, v, rnd(0.008, 0.022) * (speed > 4 ? 1.35 : 1), colours[i % colours.length], colours === RED ? rnd(0.12, 0.42) : colours === SLIME ? 0.25 : 0); } }
  slime(pos) { this.blood(pos, new THREE.Vector3(0, 1, 0), 14, 2, SLIME); }
  dirt(pos, size) { const c = Math.min(60, 5 + size * 14); for (let i = 0; i < c; i++) { v.set(rnd(-1, 1), rnd(1, 3.2), rnd(-1, 1)).multiplyScalar(0.7 + size * 0.45); n.copy(pos); n.x += rnd(-0.2, 0.2) * size; n.z += rnd(-0.2, 0.2) * size; n.y += 0.05; this.#drop(n, v, rnd(0.01, 0.026) * Math.min(1.5, 0.8 + size * 0.25), DIRT[i % 2], 0); } }
  spark(pos, dir) { for (let i = 0; i < 5; i++) { v.set(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).addScaledVector(dir, 1); this.#drop(pos, v, 0.008, DIRT[1], 0); } }
  /** Blood that keeps squirting from a wound. follow() returns { pos, dir } or null when gone. */
  squirt(follow, secs = 2.6, force = 3.4) { this.jets.push({ follow, t: 0, secs, force }); if (this.jets.length > 14) this.jets.shift(); }
  meat(pos, count, speed, size) { if (settings.gore) return; for (let i = 0; i < count; i++) { const k = this.chunkAt = (this.chunkAt + 1) % CHUNKS, c = this.chunks[k]; c.on = true; c.t = 0; c.p.copy(pos); c.v.set(rnd(-1, 1), rnd(0.3, 1.6), rnd(-1, 1)).multiplyScalar(speed); c.s = size * rnd(0.5, 1.2); c.r = rnd(0, 6); } }
  splat(p, size, colour = RED[0], normal) { this.world.dist(p.x, p.y, p.z); normal ??= this.world.normal(p, n); const i = this.splatAt = (this.splatAt + 1) % SPLATS; o.position.copy(p).addScaledVector(normal, 0.012 + (i % 9) * 0.0012); o.quaternion.setFromUnitVectors(Z, normal); o.rotateZ(rnd(0, 6.28)); o.scale.set(size * rnd(0.8, 1.3), size, 1); o.updateMatrix(); this.splatMesh.setMatrixAt(i, o.matrix); this.splatMesh.setColorAt(i, colour); this.splatMesh.instanceMatrix.needsUpdate = this.splatMesh.instanceColor.needsUpdate = true; }
  flame(pos, dir) { for (let i = 0; i < 3; i++) { const f = this.fire[this.fireAt = (this.fireAt + 1) % this.fire.length]; f.t = 0; f.life = rnd(0.35, 0.6); f.p.copy(pos).addScaledVector(dir, rnd(0, 0.15)); f.v.copy(dir).multiplyScalar(rnd(7.5, 10)).add(v.set(rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1)).multiplyScalar(0.8)); f.s = rnd(0.5, 1); } }
  boom(pos, radius) { for (let i = 0; i < 55; i++) { const f = this.fire[this.fireAt = (this.fireAt + 1) % this.fire.length]; f.t = 0; f.life = rnd(0.3, 0.75); f.p.copy(pos); f.v.set(rnd(-1, 1), rnd(-0.1, 1), rnd(-1, 1)).normalize().multiplyScalar(radius * rnd(1, 3)); f.s = rnd(1, 2.2); } this.dirt(pos, 2.4); }
  update(dt) {
    this.frame++; const W = this.world;
    this.jets = this.jets.filter((j) => { j.t += dt; const f = j.t < j.secs && j.follow(); if (!f) return false; const beat = Math.max(0, Math.sin(j.t * 11)) ** 0.6 * (1 - j.t / j.secs); j.acc = (j.acc || 0) + dt * 130 * beat * this.amount; while (j.acc > 1) { j.acc--; v.copy(f.dir).multiplyScalar(j.force * (0.55 + 0.6 * beat)).add(n.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(0.45)); this.#drop(f.pos, v, rnd(0.008, 0.019), RED[j.acc > 3 ? 1 : 0], rnd(0.1, 0.32)); } return true; });
    let live = 0; this.drops.forEach((d, i) => {
      if (!d.on) return; d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const floor = heightAt(d.p.x, d.p.z);
      if (d.p.y < floor + 0.01 || (i + this.frame) % 3 === 0 && W.dist(d.p.x, d.p.y, d.p.z) < 0.02 || d.t > 4) { d.on = false; if (d.stain && d.t < 4 && (Math.random() < 0.55)) { if (d.p.y < floor) d.p.y = floor; this.splat(d.p, d.stain, d.c); } return; }
      const sp = d.v.length(); o.position.copy(d.p); o.quaternion.setFromUnitVectors(Z, n.copy(d.v).divideScalar(sp || 1)); o.scale.set(d.s, d.s, d.s * (1 + Math.min(4, sp * (d.c === DIRT[0] || d.c === DIRT[1] ? 0.06 : 0.7)))); o.updateMatrix(); this.dropMesh.setMatrixAt(live, o.matrix); this.dropMesh.setColorAt(live++, d.c);
    }); this.dropMesh.count = live; this.dropMesh.visible = live > 0; this.dropMesh.instanceMatrix.needsUpdate = this.dropMesh.instanceColor.needsUpdate = true;
    this.chunks.forEach((c, i) => {
      if (!c.on) return; c.t += dt; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); const r = c.s * 0.6; if (W.dist(c.p.x, c.p.y, c.p.z) < r) W.pushOut(c.p, r, (N) => { const k = c.v.dot(N); if (k < -1.5) this.splat(c.p, c.s * 5, RED[2]); if (k < 0) c.v.addScaledVector(N, -k * 1.25); c.v.multiplyScalar(0.6); }); else c.r += dt * 9;
      const fade = Math.min(1, (9 - c.t) / 1.5); if (fade <= 0) c.on = false; o.position.copy(c.p); o.rotation.set(c.r, c.r * 0.7, i); o.scale.setScalar(Math.max(0, c.s * fade)); o.updateMatrix(); this.chunkMesh.setMatrixAt(i, o.matrix);
    }); this.chunkMesh.instanceMatrix.needsUpdate = true;
    const P = this.fireMesh.geometry.attributes.position, K = this.fireMesh.geometry.attributes.k; let any = false; this.fire.forEach((f, i) => { f.t += dt; const a = f.t / (f.life || 1); if (a < 1) { any = true; f.v.multiplyScalar(1 - 2.2 * dt); f.v.y += 1.5 * dt; f.p.addScaledVector(f.v, dt); } P.setXYZ(i, f.p.x, f.p.y, f.p.z); K.setXY(i, Math.min(1, a), a < 1 ? f.s : 0); }); this.fireMesh.visible = any; P.needsUpdate = K.needsUpdate = true;
  }
}
