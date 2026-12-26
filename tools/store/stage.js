// A film set inside the running game, for the pictures in the store: puts monkeys, worms and lamps where a picture needs
// them and takes one big photo. art.mjs loads it into the page. Everything seen is the game's own.
import * as T from 'three';
const from = (f) => import(new URL(`src/${f}.js`, document.baseURI).href), [{ Monkey }, { become, model, armsMaterial }, { HOLD }, { heightAt }, { WORMS, BOSSES }, { FORE, both }, { REST, BODY, set }] = await Promise.all(['avatar', 'arms', 'gadgets', 'terrain', 'phases', 'armoury', 'limbs'].map(from));
const K = sworm, G = K.game, R = K.renderer, V = (x, y, z) => new T.Vector3(x, y, z), Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')), extra = new T.Group(), apes = []; K.scene.getObjectByName('stage')?.removeFromParent(); extra.name = 'stage'; K.scene.add(extra);
const cam = new T.PerspectiveCamera(40, 1, 0.05, 900); let sky = null; K.forest.root.traverse((o) => { if (o.material?.uniforms?.tClouds) sky = o; });
const SUN = sky.material.uniforms.uSun.value, still = sky.material.uniforms.uSun, PLAIN = sky.material.fragmentShader;

export const ground = heightAt;
/** Empties the set. */
export function clear() {
  R.setAnimationLoop(null); for (const id of ['ui', 'load']) document.getElementById(id).hidden = true; K.menu.hide(); K.me.group.visible = false; G.setVisible(false); for (const o of [G.hud, G.panel].filter(Boolean)) o.visible = false; for (const o of K.camera.children) o.visible = false;
  extra.clear(); while (apes.length) { const m = apes.pop(); K.scene.remove(m.group); m.dispose(); } G.swarm.clear(); G.gore.clear(); G.burrows.clear(); still.value = SUN; sky.material.fragmentShader = PLAIN; sky.material.needsUpdate = true; K.forest.root.visible = true;
}
/** at: [x, height of the eyes above the ground, z]. Hands are where the monkey itself sees them: x to its right, y up, z ahead, in metres from between its eyes. turn: how the hands are turned, fingers: thumb, first, others. hold: a weapon for each hand. wide: how far the eyes are torn open. */
export function monkey({ at, yaw = 0, nod = 0, tilt = 0, look = {}, hands, turn, fingers = [[0.1, 0.1, 0.2], [0.1, 0.1, 0.2]], hold = [], grip = [], eye = null, wide = 0, tail = true, name = '' }) {
  const m = new Monkey({ fur: 'natural', hat: 'none', face: 'none', hands: 'leather', ...look }, { name }), P = V(at[0], heightAt(at[0], at[2]) + at[1], at[2]), face = Q(0, yaw, 0), head = face.clone().multiply(Q(nod, 0, tilt)), where = hands.map((h) => V(h[0], h[1], -h[2]).applyQuaternion(face).add(P)), quats = turn.map((t) => face.clone().multiply(Q(...t))), holds = [null, null]; m.group.name = 'Monkey'; K.scene.add(m.group); m.mats.look.uShow.value = 1; m.detail(0); apes.push(m);
  hold.forEach((id, i) => { if (!id) return; const g = new T.Mesh(undefined, G.arms.mat), H = HOLD[id]; become(g, id); m.group.add(g); g.scale.setScalar(H?.[3] ?? 1); g.quaternion.copy(quats[i]); g.position.copy(where[i]); if (H) g.position.add(V(i ? H[0] : -H[0], H[1], H[2]).applyQuaternion(g.quaternion)); holds[i] = { id, p: g.position, q: g.quaternion };
    if (FORE[id] && !hold[1 - i]) { where[1 - i].copy(V(...FORE[id]).applyQuaternion(g.quaternion).add(g.position)); if (both(id, g.quaternion, where[i], where[1 - i])) holds[1 - i] = { id, p: g.position, q: g.quaternion, fore: true }; } });
  grip.forEach((yes, i) => { if (yes) holds[i] = G.swarm.wrapped(null, where[i]); });      // fingers round the worm that is there
  const o = { holds, eye: eye && V(...eye) }; for (let i = 0; i < 90; i++) m.update(P, head, where, quats, fingers, 1 / 60, o); Object.defineProperty(m, 'blink', { get: () => 3, set() {} }); m.gaze[4] = 9; m.gaze[5] = true; for (let i = 0; i < 20; i++) m.update(P, head, where, quats, fingers, 1 / 60, o);
  if (!tail) { const B = m.bones.boneMatrices, first = BODY.indexOf('tail0'), now = new T.Matrix4().fromArray(B, first * 16), q = new T.Quaternion().setFromRotationMatrix(now), root = REST.at.tail0.clone().applyMatrix4(now); for (let i = 0; i < 5; i++) set(B, first + i, q, REST.at['tail' + i], root); }      // folded up at the root: under a title it would look like a loose stick
  if (wide) for (const side of 'RL') for (const [lid, a] of [['lidU', 0.55], ['lidD', -0.3]]) { const r = REST.at['eye' + side]; set(m.bones.boneMatrices, BODY.indexOf(lid + side), head.clone().multiply(Q(a * wide, 0, 0)), r, r.clone().applyQuaternion(head).add(P)); } m.bones.moved = true; m.eyes = P; return m;
}
/** A worm along a line of points. y counts from the ground if `low`. big: its size, 1 as in the game. more: anything else about it that should be different. */
export function worm(type, points, { low = true, state = 'chase', big = 1, ...more } = {}) {
  const line = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y + (low ? heightAt(x, z) : 0), z)), false, 'catmullrom', 0.5), w = G.swarm.spawn(type, V(points[0][0], heightAt(points[0][0], points[0][2]), points[0][2])); w.set(state); w.state = state; w.reach = 1; w.t = 9; w.r *= big; w.spacing *= big; w.radii = w.radii.map((r) => r * big); w.seg.forEach((s, i) => { line.getPointAt(i / (w.seg.length - 1), s); w.prev[i].copy(s); }); w.drawn = null; w.raw = null; Object.assign(w, more); return w;
}
export function boss(n, points, { low = true, ...more } = {}) {
  const line = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y + (low ? heightAt(x, z) : 0), z)), false, 'catmullrom', 0.5), w = G.swarm.spawnBoss(BOSSES[n], V(points[0][0], heightAt(points[0][0], points[0][2]), points[0][2]), { hp: 1, speed: 1 }); w.seg.forEach((s, i) => { line.getPointAt(i / (w.seg.length - 1), s); w.prev[i].copy(s); }); w.drawn = null; Object.assign(w, more); return w;
}
/** kind: 'spot' or 'sun'. */
export function lamp(colour, power, at, to, wide = 0.6, soft = 0.8) { const l = new T.SpotLight(colour, power, 0, wide, soft, 1.2); l.position.set(...at); l.target.position.set(...to); extra.add(l, l.target); return l; }
export function sun(colour, power, at, to = [0, 0, 0]) { const l = new T.DirectionalLight(colour, power); l.position.set(...at); l.target.position.set(...to); extra.add(l, l.target); return l; }
/** Where the moon stands, seen from the lens, how big it looks (0.062 in the game), how bright the haze round it is (1 in the game) and its colour. */
export function moonAt(x, y, z, big = 0.062, haze = 1, tint = [1, 1, 1]) { still.value = V(x, y, z).normalize(); const f = PLAIN.replace('/.062', '/' + big.toFixed(4)).replace('s>.99)', `s>${(Math.cos(big * 1.1)).toFixed(5)})`).replace('*(1.-disc)*.8', `*(1.-disc)*${(0.8 * haze).toFixed(3)}`).replace('glow=exp(-(1.-s)*26.), wide=exp(-(1.-s)*4.5)', `glow=exp(-(1.-s)*26.)*${haze.toFixed(3)}, wide=exp(-(1.-s)*4.5)*${haze.toFixed(3)}`).replace('moon*1.15', `moon*1.15*vec3(${tint.map((q) => q.toFixed(3))})`); if (f !== sky.material.fragmentShader) { sky.material.fragmentShader = f; sky.material.needsUpdate = true; } }
/** Lays one photo over another, with a soft shadow under it. */
export function lay(under, over, shadow = 0.9) {
  const x = under.getContext('2d'), big = Math.max(under.width, under.height); x.globalCompositeOperation = 'source-over'; x.globalAlpha = shadow; x.filter = `brightness(0) blur(${big / 90}px)`; for (const k of [0.5, 1]) x.drawImage(over, 0, big / 160 * k); x.globalAlpha = 1; x.filter = 'none'; x.drawImage(over, 0, 0); return under;
}
/** The game's name with its worms, standing in front of the lens. x, y: where, -1 to 1. wide: how much of the picture's width it takes. */
export function title({ x = 0, y = 0, wide = 0.7, far = 1, at, to, fov, size: [w, h], turn = [0, 0, 0] }) {
  const t = K.menu.title.clone(); t.visible = true; const box = new T.Box3().setFromObject(t), s = box.getSize(V()), c = box.getCenter(V()), g = new T.Group(), half = Math.tan(fov * Math.PI / 360) * far; t.position.sub(c); g.add(t); const eye = new T.Object3D(); eye.position.set(...at); eye.lookAt(...to); eye.rotateY(Math.PI); g.scale.setScalar(wide * 2 * half * w / h / s.x); g.position.set(x * half * w / h, y * half, -far); g.rotation.set(...turn); eye.add(g); extra.add(eye); return g;
}
export const add = (o) => (extra.add(o), o);
/**
 * Takes the photo and answers a canvas. at, to, fov: the lens. bright: exposure. fog: where it begins and ends.
 * fine: drawn this many times larger and shrunk again, for soft edges. clear: nothing but what was put on the set, on a see-through ground.
 */
export function shoot({ at, to, fov = 40, size: [w, h], bright = 1, seconds = 3, roll = 0, fog = null, fine = 1, clear = false }) {
  const c = document.createElement('canvas'), mood = K.scene.fog, was = [mood.near, mood.far, R.toneMappingExposure, R.getClearAlpha()]; c.width = w; c.height = h; if (fog) [mood.near, mood.far] = fog;
  cam.fov = fov; cam.aspect = w / h; cam.position.set(...at); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(...to); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); K.forest.update(seconds, cam.position); G.view.update(G.swarm, seconds, cam.position);
  K.forest.root.visible = !clear; if (clear) R.setClearAlpha(0); R.toneMappingExposure *= bright; R.setPixelRatio(1); R.setSize(w * fine, h * fine, false); R.shadowMap.needsUpdate = true; R.setRenderTarget(null); R.render(K.scene, cam);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, w, h); [mood.near, mood.far, R.toneMappingExposure] = was; R.setClearAlpha(was[3]); K.forest.root.visible = true; return c;
}
/** Finishes a photo: glow round what is bright, corners that go dark, stronger lights and darks. foot: how much darker the ground gets, for a title to stand on. */
export function grade(c, { glow = 0.22, dark = 0.55, punch = 1.08, foot = 0 } = {}) {
  const w = c.width, h = c.height, o = document.createElement('canvas'), x = o.getContext('2d'), big = Math.max(w, h); o.width = w; o.height = h; x.filter = `contrast(${punch}) saturate(1.06)`; x.drawImage(c, 0, 0);
  if (glow) { x.globalCompositeOperation = 'screen'; x.globalAlpha = glow; x.filter = `blur(${big / 70}px) brightness(1.1) contrast(1.6)`; x.drawImage(c, 0, 0); x.globalAlpha = 1; }
  x.filter = 'none'; x.globalCompositeOperation = 'multiply'; const v = x.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.hypot(w, h) * 0.56); v.addColorStop(0, '#fff'); v.addColorStop(1, `rgb(${[1, 0.93, 0.95].map((k) => Math.round(255 * (1 - dark) * k))})`); x.fillStyle = v; x.fillRect(0, 0, w, h);
  if (foot) { const f = x.createLinearGradient(0, h * 0.52, 0, h); f.addColorStop(0, '#fff'); f.addColorStop(0.5, `rgb(${Array(3).fill(Math.round(255 * (1 - foot)))})`); f.addColorStop(1, `rgb(${Array(3).fill(Math.round(255 * (1 - foot)))})`); x.fillStyle = f; x.fillRect(0, 0, w, h); }
  return o;
}
export { T, V, Q, K, G, cam, heightAt, WORMS, model, armsMaterial };
