// The pictures of the outfits on the shop's PACKS page:  node outfits.mjs <address of the running game> <out folder> [name ...]
// The game's own monkey, dressed and posed. Drawn once on black and once on white, so that finish.py can take the background away.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { PACKS, lasts } from '../../src/packs.js';
const { chromium } = createRequire(new URL('../../tests/util.mjs', import.meta.url))('playwright'), [at = 'http://localhost:8080/', out = '.', ...only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.addInitScript(() => localStorage.setItem('sworm.settings', JSON.stringify({ graphics: 2 }))); await p.goto(at); await p.waitForFunction(() => window.sworm && sworm.menu.page === 'main', null, { timeout: 90000 });
await p.evaluate(async () => {
  const T = await import('three'), { Monkey } = await import('/src/avatar.js'), R = sworm.renderer, V = (x, y, z) => new T.Vector3(x, y, z), Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')); R.setAnimationLoop(null); for (const i of ['ui', 'hint', 'dot', 'touch']) document.getElementById(i)?.remove();
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 4 / 3, 0.05, 20), lamp = (c, k, x, y, z) => { const l = new T.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); }; scene.add(new T.HemisphereLight('#aebfe0', '#5a3a28', 1.3)); lamp('#ffe2bd', 3.4, 1.2, 1.4, 2); lamp('#8fb4ff', 1.5, -2.2, 0.4, 1.1); lamp('#cfe0ff', 3.2, -0.5, 1.6, -2.4); lamp('#ff8f6a', 1.2, 2.2, -0.5, -1.2);
  // hands as the monkey sees them: x to its right, y up, z ahead, in metres from between its eyes; then how they are turned, and thumb, first finger and the rest
  const POSE = {
    outfit_wormking: { yaw: 0.30, nod: 0.02, hands: [[-0.185, -0.205, 0.20], [0.185, -0.150, 0.17]], turn: [[1.25, 0.25, 0.30], [1.35, -0.45, -0.15]], fingers: [[0.15, 0.1, 0.25], [0.05, 0.05, 0.12]], eye: [0, 0.02, 1.72], to: [0.0, -0.030, 0.02], fov: 14.6 },
    outfit_nighthunter: { yaw: -0.34, nod: -0.03, hands: [[-0.178, -0.150, 0.16], [0.160, -0.205, 0.21]], turn: [[1.45, 0.35, 0.10], [1.2, -0.3, -0.3]], fingers: [[0, 0, 0.05], [0.2, 0.15, 0.3]], eye: [0, 0.0, 1.72], to: [0, -0.056, 0.02], fov: 14.6 },
    outfit_gravemonkey: { yaw: 0.26, nod: -0.06, hands: [[-0.190, -0.200, 0.19], [0.200, -0.175, 0.17]], turn: [[1.35, 0.30, 0.25], [1.40, -0.40, -0.20]], fingers: [[0.2, 0.3, 0.42], [0.1, 0.2, 0.3]], eye: [0, 0.02, 1.72], to: [0, -0.045, 0.02], fov: 14.8 },
  };
  window.shoot = (id, look, back) => {
    const P = POSE[id], m = new Monkey(look), face = Q(0, Math.PI + P.yaw, 0), head = face.clone().multiply(Q(P.nod, 0, 0)), where = P.hands.map((h) => V(h[0], h[1], -h[2]).applyQuaternion(face)), turn = P.turn.map((t) => face.clone().multiply(Q(...t))); scene.add(m.group); m.mats.look.uShow.value = 1;
    for (let i = 0; i < 90; i++) m.update(V(0, 0, 0), head, where, turn, P.fingers, 1 / 60, { eye: V(...P.eye) }); m.blink = 3; Object.defineProperty(m, 'blink', { get: () => 3, set() {} }); m.update(V(0, 0, 0), head, where, turn, P.fingers, 1 / 60, { eye: V(...P.eye) });
    cam.position.set(...P.eye); cam.fov = P.fov; cam.lookAt(...P.to); cam.updateProjectionMatrix(); R.setSize(640, 480, false); R.setClearColor(back, 1); scene.background = new T.Color(back); const exposure = R.toneMappingExposure; R.toneMappingExposure = exposure * 1.05; R.setRenderTarget(null); R.render(scene, cam); R.toneMappingExposure = exposure; scene.remove(m.group); m.dispose();
  };
});
const plain = { fur: 'natural', hat: 'none', face: 'none', hands: 'leather' };
for (const id of Object.keys(PACKS).filter((id) => lasts(id) && (!only.length || only.includes(id)))) for (const [name, back] of [['black', '#000000'], ['white', '#ffffff']]) {
  const url = await p.evaluate(([id, look, back]) => { shoot(id, look, back); const c = document.createElement('canvas'), s = sworm.renderer.domElement; c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c.toDataURL('image/png'); }, [id, { ...plain, ...PACKS[id].wear }, back]); fs.writeFileSync(`${out}/${id}.${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log('PICTURE', id, name);
}
await b.close();
