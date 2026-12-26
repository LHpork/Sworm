// Carved wooden menus: real 3D buttons you can press with a finger or point at.
import { NOTICE, OWNER } from './owner.js';
import { LETTERS } from './lobby.js';
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { label, FONT, rich, money } from './textures.js';
import { EMPTY, Monkey } from './avatar.js';
import { armsMaterial, model, drawIcon } from './arms.js';
import { CATALOGUE, KINDS, TABS, find } from './cosmetics.js';
import { WEAPONS, PAGES, PAGE_NAMES, BODY, GEAR, CARRY, MAX_LEVEL, STAT_NAMES, GOLD, nextCost, nextHearts } from './arsenal.js';
import { owns, level, carried, carry, diary, rank, golden, hasPack, wearsPack, wearPack } from './shop.js';
import { PACKS, pack, lasts, STORE } from './packs.js';
import { jobText, jobDone, jobPart, JOBS, PAY, ALL_DONE, bossHearts } from './jobs.js';
import { BOSSES } from './phases.js';
import { settings, setSetting, OPTIONS, save } from './settings.js';
import { LEAF } from './foliage.js';
import { mulberry } from './rng.js';

const rounded = (w, h, r, depth, bevel = 0.008) => { const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9 + 0.5, uv.getY(i) * 1.8 + 0.5); return g; };
const DEPTH = 0.035;
/** The place in the drawing order where the paused menu begins: after everything solid in the forest, and the sky. Your own hands come after it. */
export const FRONT = 50;

// The pictures of the packs, three beside each other, in the order of packs.js.
let pictures = null;
export const loadPacks = (folder = 'assets/') => { const i = new Image(); i.src = folder + 'packs.webp'; return i.decode().then(() => { pictures = i; }, () => {}); };
function drawPack(g, id, x, y, w, h) { const i = Object.keys(PACKS).indexOf(id); if (!pictures || i < 0) return; const W = pictures.width / 3, H = pictures.height / 3, k = Math.min(w / W, h / H); g.drawImage(pictures, i % 3 * W, Math.floor(i / 3) * H, W, H, x + (w - W * k) / 2, y + (h - H * k) / 2, W * k, H * k); }
/** What is in a pack, in a few words. */
const PART = { fur: 'Fur', hat: 'Hat', face: 'Face', hands: 'Hands' };
/** Where the tabs of the shop are and how wide: as wide as the word on them needs, and together as wide as the board. */
const TAB_WIDTH = { weapons: 0.222, body: 0.156, fur: 0.136, hat: 0.156, face: 0.17, hands: 0.178, packs: 0.174 };
const tabsAt = (tabs) => { const k = (1.248 - 0.008 * tabs.length) / tabs.reduce((n, t) => n + TAB_WIDTH[t], 0); let x = -0.62; return tabs.map((t) => { const w = TAB_WIDTH[t] * k; x += w + 0.008; return [t, x - 0.008 - w / 2, w]; }); };
const inside = (p) => p.money ? `{c}${money(p.money)}` : p.hearts ? `{h}${p.hearts}` : 'Outfit';

class Button {
  constructor(o, T) {
    Object.assign(this, { w: 0.4, h: 0.1, colour: '#8a5a45', ink: '#fff0dc', size: 0.55, ...o }); this.hover = 0; this.press = 0; this.over = false; this.seen = [-9, -9]; this.armed = [false, false];   // a finger must back away before a new button can be pressed
    this.group = new THREE.Group(); this.group.position.set(o.x, o.y, 0.012);
    this.mat = new THREE.MeshLambertMaterial({ map: T.wood, color: this.colour }); this.base = new THREE.Color(this.colour);
    this.cap = new THREE.Mesh(rounded(this.w, this.h, Math.min(this.h * 0.35, 0.035), DEPTH), this.mat); this.group.add(this.cap);
    const H = this.paint ? 256 : 128, W = Math.round(H * this.w / this.h); this.tex = label(Math.min(2048, W), H, (g, w, h) => {
      const text = typeof this.text === 'function' ? this.text() : this.text; if (this.paint) this.paint(g, w, h);
      if (this.fill) { const f = this.fill(); g.fillStyle = 'rgba(40,22,10,.55)'; g.beginPath(); g.roundRect(20, h * 0.3, w - 40, h * 0.4, 24); g.fill(); g.fillStyle = '#d8362a'; g.beginPath(); g.roundRect(24, h * 0.34, Math.max(30, (w - 48) * f), h * 0.32, 20); g.fill(); }
      const note = this.note?.(), line = (str, px, y, ink) => rich(g, str, w / 2, y, px, { ink, most: w * 0.88 }); if (text) line(text, h * (note ? 0.38 : this.size), h * (note ? 0.33 : 0.53), this.ink); if (note) line(note.text, h * 0.3, h * 0.73, note.ink || '#ffe39a');
      if (this.mark?.()) { g.lineWidth = 9; g.strokeStyle = this.edge || '#fff3b8'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 36); g.stroke(); }
    });
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false })); this.face.position.z = DEPTH + 0.009; this.face.renderOrder = 3; this.group.add(this.face); this.tex.redraw();
  }
  refresh() { this.tex.redraw(); if (this.tint) this.base.set(this.tint()); }
  animate(dt) {
    this.hover += ((this.over ? 1 : 0) - this.hover) * Math.min(1, dt * 14); this.press = Math.max(0, this.press - dt * 5);
    this.group.position.z = 0.012 + this.hover * 0.012 - this.press * 0.028; this.group.scale.setScalar(1 + this.hover * 0.045 - this.press * 0.03 + (this.pulse ? Math.sin(performance.now() / 420) * 0.008 : 0));
    this.mat.color.copy(this.base).multiplyScalar(1.1 + this.hover * 0.5); this.mat.emissive.copy(this.base).multiplyScalar((this.pulse ? 0.3 : 0.16) + this.hover * 0.22);
  }
}
function text(str, w, h, { size = 0.6, ink = '#fff3d6', align = 'center', lines } = {}) {
  const px = 640; const t = label(Math.round(px * w), Math.round(px * h), (g, W, H) => { const rows = lines || [str], lh = H / rows.length; g.textAlign = align; g.fillStyle = ink; g.strokeStyle = 'rgba(26,8,6,.9)'; g.lineJoin = 'round'; rows.forEach((r, i) => { const T = r.text ?? r; let s = (r.size || size) * lh; g.font = FONT(s); s *= Math.min(1, (W - s * 0.2) / g.measureText(T).width); g.fillStyle = r.ink || ink; g.font = FONT(s); g.lineWidth = s * 0.15; const x = align === 'left' ? 8 : W / 2, y = lh * (i + 0.53); g.strokeText(T, x, y); g.fillText(T, x, y); }); });
  t.redraw(); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.position.z = 0.012; return m;
}

const SLIDERS = { volume: ['Sound volume', 0, 1], music: ['Music volume', 0, 1], voices: ['Volume of the others', 0, 1] };
/** Why nobody can hear us although we want them to. */
const SILENT = { denied: 'Blocked by your browser. Allow the microphone in its settings', none: 'There is no microphone here', busy: 'No answer from the microphone. Is another app using it?', ask: 'Switch it on here once more, then choose Allow' };
const CYCLES = { vignette: 'Comfort vignette', turn: 'Turning', graphics: 'Graphics', gore: 'Blood and guts' };

export class Menu {
  /** actions: play, resume, leave, quit, recentre, skip, startAt...; status(): string; inXR(): bool */
  constructor(scene, T, titleFont, actions, audio) {
    this.T = T; this.actions = actions; this.audio = audio; this.buttons = []; this.root = new THREE.Group(); this.panel = new THREE.Group(); this.root.add(this.panel); scene.add(this.root);
    this.dress = this.#dress(titleFont); this.root.add(this.dress); this.page = null; this.root.visible = false; this.context = 'main'; this.tab = 'weapons'; this.sort = 'guns'; this.pick = null; this.model = null; this.gifts = []; this.stand = new THREE.Group(); this.root.add(this.stand); this.clock = 0; this.models = {};
    this.lasers = [0, 1].map(() => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.55 })); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c0', toneMapped: false })); l.visible = dot.visible = false; l.frustumCulled = false; dot.renderOrder = FRONT + 2; scene.add(l, dot); return { l, dot, down: false, over: null }; });
    // Paused, the menu stands in the middle of the forest. These windows are drawn after the forest and before the boards, and push all they cover back to the horizon, so that no trunk and no branch hides a button.
    const far = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' });
    this.holes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), far); m.renderOrder = FRONT; m.visible = false; this.root.add(m); return m; }); this.holes[1].position.set(-0.98, -0.12, 0); this.holes[1].scale.set(0.8, 1.76, 1);
  }
  /** Whatever belongs to the menu is drawn after those windows. */
  #front() { const on = this.context === 'pause', [board, side] = this.holes; board.visible = on; side.visible = on && this.stand.visible; this.root.traverse((o) => { if (o.isMesh && !o.material.transparent && !this.holes.includes(o)) o.renderOrder = on ? FRONT + 1 : 0; }); }
  #dress(titleFont) {           // the title and living frame around the main menu
    const g = new THREE.Group(), rng = mulberry(5), font = new Font(titleFont), wood = new THREE.MeshLambertMaterial({ vertexColors: true }); wood.color.setScalar(1.5); wood.emissive.set('#3a0806'); this.title = new THREE.Group(); g.add(this.title);
    const row = (str, size, y, a, b) => {
      let x = 0; const letters = new THREE.Group();
      for (const ch of str) { const t = new TextGeometry(ch, { font, size, depth: size * 0.24, bevelEnabled: true, bevelSize: size * 0.035, bevelThickness: size * 0.05, bevelSegments: 2, curveSegments: 5 }); t.computeBoundingBox(); const { min, max } = t.boundingBox, p = t.attributes.position, c = new Float32Array(p.count * 3), n = t.attributes.normal, k = new THREE.Color(), A = new THREE.Color(a), B = new THREE.Color(b), dark = new THREE.Color('#2a0605');
        for (let i = 0; i < p.count; i++) { k.lerpColors(A, B, (p.getY(i) - min.y) / (max.y - min.y)); if (Math.abs(n.getZ(i)) < 0.5) k.lerp(dark, 0.6); c.set([k.r, k.g, k.b], i * 3); } t.setAttribute('color', new THREE.BufferAttribute(c, 3));
        const m = new THREE.Mesh(t, wood); m.position.set(x - min.x, rng.range(-0.012, 0.012), 0); m.rotation.z = rng.range(-0.035, 0.035); letters.add(m); x += max.x - min.x + size * 0.09; }
      letters.position.set(-x / 2, y, 0.02); this.title.add(letters);
    };
    row('SWORM', 0.27, 0.45, '#8d0c0c', '#ff5a3c'); this.#titleWorm();
    const bark = new THREE.MeshLambertMaterial({ map: this.T.oak, color: '#c9b49c' }), tube = (pts, r, seg = 18) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8), bark); g.add(m); };
    for (const s of [-1, 1]) { tube([[s * 0.62, -1.7, -0.06], [s * 0.58, -0.8, -0.05], [s * 0.63, 0, -0.05], [s * 0.57, 0.6, -0.06], [s * 0.42, 0.93, -0.08]], 0.045); tube([[s * 0.6, 0.35, -0.05], [s * 0.78, 0.52, -0.1], [s * 0.86, 0.75, -0.12]], 0.02); }
    tube([[-0.46, 0.9, -0.08], [-0.2, 0.96, -0.07], [0.2, 0.93, -0.07], [0.46, 0.9, -0.08]], 0.035);
    const leaf = new THREE.PlaneGeometry(0.3, 0.3), sheet = LEAF.oak[1]; { const u = leaf.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, sheet.u + u.getX(i) * sheet.w, sheet.v + u.getY(i) * sheet.h); } const lm = new THREE.MeshLambertMaterial({ map: this.T.leaves, alphaTest: 0.45, side: THREE.DoubleSide }), spots = [];
    for (let i = 0; i < 74; i++) { const s = i % 2 ? 1 : -1, t = rng(); if (i < 46) spots.push([s * (0.62 + rng.range(-0.05, 0.06)), 0.95 - t * 1.75, rng.range(-0.08, 0)]); else if (i < 62) spots.push([rng.range(-0.55, 0.55), 0.94 + rng.range(-0.04, 0.07), rng.range(-0.1, -0.02)]); else spots.push([s * (0.8 + rng.range(-0.09, 0.09)), rng.range(0.5, 0.82), -0.1]); }
    const im = new THREE.InstancedMesh(leaf, lm, spots.length), o = new THREE.Object3D(), c = new THREE.Color(); spots.forEach((p, i) => { o.position.set(...p); o.rotation.set(rng.range(-0.6, 0.4), rng.range(-0.7, 0.7), rng() * 6.28); o.scale.setScalar(rng.range(0.6, 1.15)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(rng() < 0.75 ? '#b3a888' : '#c0705a').multiplyScalar(rng.range(0.7, 1.1))); }); g.add(im);
    return g;
  }
  /** A worm threading itself through the letters. */
  #titleWorm() {
    const curve = new THREE.CatmullRomCurve3([[-0.58, 0.44, 0.1], [-0.47, 0.74, 0.13], [-0.3, 0.8, 0.06], [-0.2, 0.62, -0.05], [-0.19, 0.5, 0.02], [-0.1, 0.42, 0.15], [0.05, 0.4, 0.17], [0.16, 0.5, 0.1], [0.2, 0.68, -0.04], [0.32, 0.8, 0.02], [0.47, 0.76, 0.13], [0.6, 0.62, 0.16]].map((p) => new THREE.Vector3(...p))), geo = new THREE.TubeGeometry(curve, 230, 0.034, 12), p = geo.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(), o = new THREE.Vector3(), a = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 13) / 230, ring = 0.5 + 0.5 * Math.cos(Math.floor(i / 13) * Math.PI), end = Math.min(u * 9, (1 - u) * 7, 1), saddle = u > 0.24 && u < 0.33 ? 1 : 0, fat = Math.sqrt(1 - (1 - end) ** 2) * (1 - 0.035 * ring * (1 - saddle) + 0.12 * saddle); curve.getPointAt(u, o); a.fromBufferAttribute(p, i).sub(o).multiplyScalar(fat).add(o); p.setXYZ(i, a.x, a.y, a.z); k.set(saddle ? '#d08a6c' : '#bd6f66').multiplyScalar(1 - 0.2 * ring * (1 - saddle)); c.set([k.r, k.g, k.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); const skin = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#6b5450', shininess: 38, emissive: '#1c0806' }); this.title.add(new THREE.Mesh(geo, skin));
  }
  show(page, context = this.context) {
    if (this.gifts.length && page !== 'thanks' && page !== 'wait') { this.after = page; page = 'thanks'; }      // something that was paid for is waiting to be seen
    if (page === 'online' && settings.mic < 0 && this.actions.canTalk()) page = 'talk';      // asked once, before you meet anybody
    if (page === 'shop' && this.page !== 'shop') this.actions.till.open();      // whenever you walk into the shop, it asks the store what is on sale
    this.context = context; this.page = page; this.root.visible = true; this.dress.visible = context === 'main'; this.title.visible = !['settings', 'voices', 'shop', 'jobs', 'over'].includes(page); this.stand.visible = page === 'shop'; this.onShow?.(page);
    this.panel.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.isCanvasTexture && !Object.values(this.T).includes(o.material.map) && o.material.map.dispose(); o.material.dispose(); } }); this.panel.clear(); this.buttons = []; this.live = [];
    this[page](); this.#front(); for (const l of this.lasers) { l.over = null; l.down = true; }
  }
  hide() { this.page = null; this.root.visible = false; this.onShow?.(null); for (const l of this.lasers) l.l.visible = l.dot.visible = false; }
  place(pos, yaw, size = 1) { this.root.scale.setScalar(size); this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0); this.root.updateMatrixWorld(true); }
  board(w, h, y = 0) { const m = new THREE.Mesh(rounded(w, h, 0.05, 0.05, 0.014), new THREE.MeshLambertMaterial({ map: this.T.wood, color: '#6e4638', emissive: '#1a0d09' })); m.position.set(0, y, -0.056); this.panel.add(m); this.holes[0].position.y = y; this.holes[0].scale.set(w + 0.04, h + 0.04, 1); }
  button(o) { const b = new Button(o, this.T); this.buttons.push(b); this.panel.add(b.group); return b; }
  /** Like text(), but redrawn whenever something in the shop changes. draw(g, w, h) */
  panelText(x, y, w, h, draw) { const t = label(Math.round(900 * w), Math.round(900 * h), draw), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); t.redraw(); m.renderOrder = 3; m.position.set(x, y, 0.012); this.panel.add(m); this.live.push(t); }
  text(s, x, y, w, h, o) { const m = text(s, w, h, o); m.position.x = x; m.position.y = y; this.panel.add(m); }

  /** Easy, medium or hard: the one you picked is lit. */
  #modes(y) {
    const A = this.actions, lit = { easy: '#3f7d3a', medium: '#b5792a', hard: '#a3201c' }, row = Object.keys(lit).map((m, i) => this.button({ id: m, text: m.toUpperCase(), x: (i - 1) * 0.275, y, w: 0.265, h: 0.095, size: 0.56, tint: () => A.mode() === m ? lit[m] : '#4a3029', colour: '#4a3029', act: () => { A.setMode(m); for (const b of row) b.refresh(); } })); for (const b of row) b.refresh();
  }
  main() {
    const A = this.actions, xr = A.inXR(), late = A.starts().length > 1, low = -0.305 - (late ? 0.125 : 0), end = low - (xr ? 0.225 : 0.115), done = () => diary().jobs.filter(jobDone).length; this.board(1.02, 0.4 - end, (0.35 + end - 0.05) / 2);
    this.button({ text: 'PLAY', x: 0, y: 0.225, w: 0.82, h: 0.155, size: 0.8, colour: '#c2281c', ink: '#fff2e0', pulse: true, act: () => A.play() }); this.#modes(0.085);
    this.button({ text: 'PLAY ONLINE', x: 0, y: -0.045, w: 0.82, h: 0.12, size: 0.7, colour: '#8c2f63', ink: '#fff2e0', act: () => this.#meet() });
    this.button({ text: 'SHOP', x: -0.21, y: -0.18, w: 0.4, h: 0.11, size: 0.62, colour: '#b5792a', act: () => this.show('shop') });
    this.button({ id: 'jobs', text: () => `JOBS  ${done()}/${PAY.length}`, x: 0.21, y: -0.18, w: 0.4, h: 0.11, size: 0.56, colour: '#3f7d3a', act: () => this.show('jobs') });
    if (late) this.button({ id: 'start', text: () => `START AT PHASE ${A.startAt()}`, x: 0, y: -0.305, w: 0.82, h: 0.11, size: 0.5, act: () => { A.nextStart(); this.refresh(); } });
    this.button({ text: 'SETTINGS', x: 0, y: low, w: 0.82, h: 0.11, act: () => this.show('settings') });
    if (xr) this.button({ text: 'QUIT', x: 0, y: low - 0.12, w: 0.82, h: 0.1, colour: '#5f3a34', act: A.quit });
    this.text(NOTICE, 0, end, 0.9, 0.05, { size: 0.62, ink: '#c79a80' });
  }
  /** Today's three jobs, what the bosses still owe you, and your rank. */
  jobs() {
    this.board(1.14, 1.08, -0.05); this.panelText(0, 0.045, 1.06, 0.85, (g, W, H) => {
      const D = diary(), R = rank(), soft = '#e9c3a0', box = (y, h) => { g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(8, y, W - 16, h, 24); g.fill(); }, bar = (x, y, w, k, ink) => { g.fillStyle = '#3a1a14'; g.beginPath(); g.roundRect(x, y, w, 24, 12); g.fill(); if (k > 0.01) { g.fillStyle = ink; g.beginPath(); g.roundRect(x, y, Math.max(24, w * k), 24, 12); g.fill(); } };
      rich(g, 'Jobs for today', W / 2, 38, 64, { ink: '#ffe1c4' });
      D.jobs.forEach((j, i) => { const y = 84 + i * 112, ok = jobDone(j), n = JOBS[j.id].n; box(y, 102); rich(g, jobText(j), 34, y + 33, 42, { align: 'left', ink: ok ? '#b9e39a' : '#fff0dc', most: W * 0.66, edge: 0 }); bar(34, y + 62, W * 0.52, jobPart(j), ok ? '#6fae4c' : '#d8362a'); rich(g, `${Math.min(n, j.have)}/${n}`, 52 + W * 0.52, y + 75, 36, { align: 'left', ink: soft, edge: 0 }); rich(g, ok ? 'DONE' : `{c}${PAY[i]} {h}1`, W - 34, y + 52, 46, { align: 'right', ink: ok ? '#b9e39a' : '#ffe39a' }); });
      rich(g, `All three done: {h}${ALL_DONE} more`, W / 2, 446, 34, { ink: D.jobs.every(jobDone) ? '#b9e39a' : soft, edge: 0 });
      box(476, 96); rich(g, 'First kill of each boss today', W / 2, 502, 30, { ink: soft, edge: 0 }); BOSSES.forEach((b, i) => { const got = D.bosses.includes(i); rich(g, got ? `${b.name}: done` : `${b.name} {h}${bossHearts(this.actions.mode())}`, W * (i + 0.5) / BOSSES.length, 543, 34, { ink: got ? '#b9e39a' : '#fff0dc', most: W / BOSSES.length - 24, edge: 0 }); });
      box(586, 128); rich(g, `Rank ${R.n}`, 34, 624, 50, { align: 'left', ink: '#ffd35a' }); rich(g, R.title, W - 34, 624, 50, { align: 'right', ink: '#ffe1c4' }); const have = this.actions.total(); bar(34, 660, W * 0.5, R.to ? (have - R.from) / (R.to - R.from) : 1, '#ffc23a'); rich(g, R.to ? `{c}${money(have)} of ${money(R.to)}` : `{c}${money(have)} earned in all`, W - 34, 674, 32, { align: 'right', ink: soft, edge: 0, most: W * 0.4 });
      rich(g, 'New jobs every day. Nothing you have ever goes away', W / 2, 742, 28, { ink: soft, edge: 0 });
    });
    this.button({ text: 'SHOP', x: -0.27, y: -0.47, w: 0.5, h: 0.11, colour: '#b5792a', act: () => this.show('shop') }); this.button({ text: 'BACK', x: 0.27, y: -0.47, w: 0.5, h: 0.11, colour: '#5f3a34', act: () => this.show(this.context) });
  }
  online() {
    const A = this.actions, late = A.starts().length > 1; this.board(1.02, 1.0, -0.06); this.text('', 0, 0.338, 0.92, 0.12, { lines: ['Up to 20 players fight the same worms', { text: A.problem() || 'You hear the monkeys around you talk', size: 0.6 }], size: 0.68, ink: A.problem() ? '#ff8a6a' : '#ffe1c4' });
    this.#modes(0.215);
    this.button({ text: 'JOIN ANY LOBBY', x: 0, y: 0.075, w: 0.82, h: 0.14, size: 0.7, colour: '#c2281c', ink: '#fff2e0', pulse: true, act: A.online('match') });
    this.button({ text: 'NEW PRIVATE LOBBY', x: 0, y: -0.075, w: 0.82, h: 0.12, size: 0.6, colour: '#8c2f63', act: A.online('create') });
    this.button({ text: 'ENTER A FRIEND’S CODE', x: 0, y: -0.215, w: 0.82, h: 0.12, act: () => this.show('code') });
    this.#mic({ x: late ? -0.21 : 0, y: -0.345, w: late ? 0.4 : 0.82, h: 0.11, size: late ? 0.5 : 0.55 }, 'online'); if (late) this.button({ id: 'start', text: () => `PRIVATE STARTS AT ${A.startAt()}`, x: 0.21, y: -0.345, w: 0.4, h: 0.11, size: 0.46, act: () => { A.nextStart(); this.refresh(); } });
    this.button({ text: 'BACK', x: 0, y: -0.47, w: 0.82, h: 0.1, colour: '#5f3a34', act: () => this.show('main') });
  }
  code() {
    const A = this.actions; this.board(1.02, 0.98, -0.08); this.panelText(0, 0.28, 0.9, 0.17, (g, W, H) => { g.fillStyle = A.problem() ? '#ff8a6a' : '#ffe1c4'; g.font = FONT(H * 0.24); g.fillText(A.problem() || 'Type your friend’s lobby code', W / 2, H * 0.15, W * 0.96); g.font = FONT(H * 0.6); for (let i = 0; i < 4; i++) { const x = W / 2 + (i - 1.5) * H * 0.75; g.fillStyle = 'rgba(30,14,10,.8)'; g.beginPath(); g.roundRect(x - H * 0.33, H * 0.32, H * 0.66, H * 0.66, 14); g.fill(); g.fillStyle = '#ffd35a'; g.fillText(A.code()[i] || '', x, H * 0.68); } });
    const tap = (c) => () => { A.type(c); for (const t of this.live) t.redraw(); go.base.set(A.full() ? '#c2281c' : '#4a3029'); }; [...LETTERS].forEach((c, i) => this.button({ text: c, x: (i % 5 - 2) * 0.165, y: 0.115 - Math.floor(i / 5) * 0.115, w: 0.15, h: 0.1, size: 0.72, act: tap(c) }));
    const go = this.button({ text: 'JOIN', x: 0.0, y: -0.37, w: 0.32, h: 0.12, size: 0.66, colour: A.full() ? '#c2281c' : '#4a3029', act: () => { if (A.full()) A.online('enter')(); } });
    this.button({ text: 'BACK', x: -0.29, y: -0.37, w: 0.22, h: 0.12, colour: '#5f3a34', act: () => this.show('online') }); this.button({ text: 'DELETE', x: 0.29, y: -0.37, w: 0.22, h: 0.12, act: tap('') });
  }
  // ---- talking to each other ----
  /** The button that switches your microphone on and off, with the state it is in. */
  #mic(o, page) { const A = this.actions, b = this.button({ id: 'mic', text: () => A.heard() ? '{m} MICROPHONE ON' : '{n} MICROPHONE OFF', tint: () => A.heard() ? '#3f7d3a' : '#4a3029', act: () => A.heard() ? A.mic(false).then(() => this.page === page && this.refresh()) : this.#speak(page), ...o }); b.refresh(); return b; }
  /** On to the lobbies. Some browsers forget after a while that we may use the microphone: then it has to be asked for again. */
  async #meet() { if (settings.mic > 0 && await this.actions.unseen()) { this.next = 'online'; this.show('allow'); } else this.show('online'); }
  /** Switches it on. If the browser has to ask the player first, the page in between says so. page: where to go on afterwards. */
  async #speak(page) { const A = this.actions; this.next = page; if (await A.unseen()) { this.show('allow'); return; } this.#ask(); }
  async #ask() { const A = this.actions, go = this.next; this.asked = true; this.show('allow'); await A.mic(true); this.asked = false; if (this.page !== 'allow') return; if (!A.silent()) { this.show(go); return; } if (go !== 'voices') this.from = go; this.show('voices'); }
  /** Before you meet anybody for the first time. */
  talk() {
    const A = this.actions; this.board(1.02, 1.0, -0.06); this.text('Do you want to talk?', 0, 0.345, 0.92, 0.12, { size: 0.78 });
    this.text('', 0, 0.155, 0.94, 0.24, { lines: ['Monkeys near you will hear your voice.', 'You can mute anybody. Nothing is recorded.', { text: 'Never tell strangers your name or address.', ink: '#ffd35a' }], size: 0.58, ink: '#ffe1c4' });
    this.button({ text: '{m} YES, SWITCH MY MICROPHONE ON', x: 0, y: -0.06, w: 0.88, h: 0.15, size: 0.55, colour: '#c2281c', pulse: true, act: () => this.#speak('online') });
    this.button({ text: '{s} NO, I JUST WANT TO LISTEN', x: 0, y: -0.225, w: 0.88, h: 0.13, size: 0.55, colour: '#8a5a45', act: () => { A.mic(false); this.show('online'); } });
    this.text('You can change this at any time', 0, -0.335, 0.8, 0.055, { size: 0.62, ink: '#e9c3a0' }); this.button({ text: 'BACK', x: 0, y: -0.46, w: 0.5, h: 0.1, colour: '#5f3a34', act: () => this.show('main') });
  }
  /** The browser wants to ask the player something. In VR its question cannot be seen, so say what is about to happen. */
  allow() {
    const no = () => { this.actions.mic(false); this.show(this.next); }; this.board(1.02, 0.86, 0.0); if (this.asked) { this.text('', 0, 0.12, 0.94, 0.36, { lines: [{ text: 'Choose Allow', size: 0.95 }, 'Your browser is asking if Sworm', 'may use your microphone'], size: 0.5, ink: '#ffe1c4' }); this.button({ text: 'NOT NOW', x: 0, y: -0.25, w: 0.5, h: 0.12, colour: '#5f3a34', act: no }); return; }
    this.text('', 0, 0.13, 0.94, 0.44, { lines: [{ text: 'Your browser has to ask you first', size: 0.6 }, 'VR closes for a moment, because', 'its question cannot be seen in here.', { text: 'Choose Allow, then press Enter VR.', ink: '#ffd35a' }], size: 0.5, ink: '#ffe1c4' });
    this.button({ text: 'OK, ASK ME', x: -0.21, y: -0.25, w: 0.4, h: 0.13, colour: '#c2281c', act: () => this.#ask() }); this.button({ text: 'NOT NOW', x: 0.21, y: -0.25, w: 0.4, h: 0.13, colour: '#5f3a34', act: no });
  }
  /** Your microphone, how loud the others are, and who of them you would rather not hear. */
  voices() {
    const A = this.actions, all = this.crowd = A.crowd(), why = SILENT[A.silent()], step = all.length > 12 ? 0.066 : 0.094; this.board(1.16, 1.09, -0.03); this.text('Voice chat', 0, 0.435, 0.6, 0.1, { size: 0.78 });
    this.#mic({ x: -0.25, y: 0.325, w: 0.54, h: 0.09, size: 0.52 }, 'voices'); this.panelText(0.28, 0.325, 0.5, 0.075, (g, W, H) => { const k = A.heard() ? Math.min(1, A.voice() * 1.6) : 0; g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 20); g.fill(); if (k > 0.02) { g.fillStyle = '#6fae4c'; g.beginPath(); g.roundRect(8, 8, Math.max(24, (W - 16) * k), H - 16, 14); g.fill(); } if (k < 0.2) rich(g, A.heard() ? 'Say something' : 'Nobody can hear you', W / 2, H * 0.53, 32, { ink: '#e9c3a0', edge: 0 }); });
    this.#slider('voices', 0.222); const line = (t, y, ink) => this.text(t, 0, y, 1.06, 0.05, { size: 0.62, ink: ink || '#e9c3a0' }); if (why || all.length) line(why || 'Tap on a monkey to mute it. Then it cannot hear you either', 0.143, why && '#ff8a6a');
    if (!all.length) this.text('', 0, -0.1, 1.06, 0.16, { lines: A.lobby() ? ['Nobody else is in this lobby yet', 'You can mute monkeys here when they come'] : ['In a lobby you see here who is with you,', 'and you can mute anybody'], size: 0.52, ink: '#e9c3a0' });
    all.forEach((p, i) => { const b = this.button({ id: 'monkey' + p.slot, text: () => `${['', '{s} ', '{x} '][p.sign]}${p.name}`, tint: () => p.sign === 2 ? '#3c2822' : p.sign ? '#3f7d3a' : '#8a5a45', x: (i % 3 - 1) * 0.365, y: 0.07 - Math.floor(i / 3) * step, w: 0.35, h: step - 0.01, size: 0.55, act: () => { A.mute(p.slot, p.sign !== 2); this.#talkers(); this.refresh(); } }); b.refresh(); });
    const quiet = () => all.length > 0 && all.every((p) => p.sign === 2); if (all.length) this.button({ id: 'all', text: () => quiet() ? '{s} HEAR ALL' : '{x} MUTE ALL', x: -0.27, y: -0.42, w: 0.5, h: 0.1, colour: '#5a3a30', act: () => { const on = !quiet(); for (const p of all) A.mute(p.slot, on); this.#talkers(); this.refresh(); } });
    this.button({ text: 'BACK', x: all.length ? 0.27 : 0, y: -0.42, w: 0.5, h: 0.1, colour: '#c2281c', act: () => this.show(this.from || this.context) }); this.text(A.inStore ? 'Somebody was cruel? Press the Meta button, then Report' : 'Voices go straight from player to player. Nothing is recorded', 0, -0.515, 1.06, 0.045, { size: 0.66, ink: '#c79a80' }); this.beat = 0;
  }
  /** Who is talking, who is muted? Says whether anything is different from a moment ago. */
  #talkers() { let news = false; const now = this.actions.crowd(); for (const p of this.crowd) { const q = now.find((o) => o.slot === p.slot); if (q && q.sign !== p.sign) { p.sign = q.sign; news = true; } } return news; }
  wait() { this.board(0.94, 0.5, 0.0); this.text('Looking for other monkeys', 0, 0.12, 0.86, 0.12, { size: 0.62 }); this.text('This can take a few seconds', 0, 0.01, 0.8, 0.07, { size: 0.6, ink: '#e9c3a0' }); this.button({ text: 'CANCEL', x: 0, y: -0.13, w: 0.5, h: 0.12, colour: '#5f3a34', act: this.actions.stopLooking }); }
  pause() {
    const A = this.actions, lobby = A.lobby(); this.board(0.8, 1.14, -0.08); if (lobby) { this.panelText(0, 0.39, 0.74, 0.12, (g, W, H) => { g.fillStyle = '#ffe1c4'; g.font = FONT(H * 0.4); g.fillText(A.lobby(), W / 2, H * 0.3, W * 0.96); g.fillStyle = '#e9b9a4'; g.font = FONT(H * 0.28); g.fillText('The worms leave you alone in here', W / 2, H * 0.76); }); } else this.text('Paused', 0, 0.38, 0.6, 0.11, { size: 0.75 });
    const rows = [['RESUME', A.resume, '#c2281c'], ['SHOP', () => this.show('shop'), '#b5792a', ['JOBS', () => this.show('jobs'), '#3f7d3a']], ['SETTINGS', () => this.show('settings'), undefined, lobby && ['VOICES', () => { this.from = 'pause'; this.show('voices'); }, '#8c2f63']], ['RE-CENTRE', A.recentre, undefined, lobby && ['mic']], A.waiting() ? lobby && A.votes()[1] > 1 ? [() => `READY FOR MORE  ${A.votes().join('/')}`, A.vote] : ['START NEXT PHASE', lobby ? A.vote : A.skip] : null, ['RETURN TO GLADE', A.respawn], [lobby ? 'LEAVE LOBBY' : 'MAIN MENU', A.leave, '#5f3a34']].filter(Boolean);
    rows.forEach(([t, act, colour = '#8a5a45', two], i) => { const y = 0.25 - i * 0.125; this.button({ text: t, x: two ? -0.1575 : 0, y, w: two ? 0.305 : 0.62, h: 0.105, colour, act }); if (two?.[0] === 'mic') this.#mic({ text: () => A.heard() ? '{m} MIC ON' : '{n} MIC OFF', x: 0.1575, y, w: 0.305, h: 0.105 }, 'pause'); else if (two) this.button({ text: two[0], x: 0.1575, y, w: 0.305, h: 0.105, colour: two[2], act: two[1] }); });
  }
  /** After dying. */
  over() {
    const A = this.actions, r = A.result(); this.board(1.02, 1.0, -0.06);
    this.text('The worms got you', 0, 0.3, 0.92, 0.15, { size: 0.72, ink: '#ff6a50' });
    this.text('', 0, 0.08, 0.92, 0.3, { lines: [`You reached phase ${r.phase}${r.best ? '. Your best yet!' : ''}`, `${r.kills} worms killed, ${r.rips} ripped apart`, `${money(r.earned)} worm money earned`, `Rank ${rank().n}: ${rank().title}`], size: 0.7 });
    this.button({ text: 'TRY AGAIN', x: 0, y: -0.16, w: 0.82, h: 0.17, size: 0.66, colour: '#c2281c', pulse: true, act: A.play });
    this.button({ text: 'UPGRADE', x: -0.21, y: -0.34, w: 0.4, h: 0.13, colour: '#b5792a', act: () => { this.tab = 'weapons'; this.pick = null; this.show('shop'); } });
    this.button({ text: 'MAIN MENU', x: 0.21, y: -0.34, w: 0.4, h: 0.13, colour: '#5f3a34', act: () => this.show('main', 'main') });
  }
  settings() {
    const row = 0.1, A = this.actions; this.board(1.16, 1.09, -0.03); this.text('Settings', 0, 0.435, 0.6, 0.1, { size: 0.78 }); let y = 0.33;
    for (const k of ['volume', 'music']) { this.#slider(k, y); y -= row; } this.text('Voice chat', -0.28, y, 0.52, 0.075, { size: 0.55, align: 'left' }); this.button({ id: 'talk', text: () => A.heard() ? '{m} Microphone on' : '{n} Microphone off', x: 0.28, y, w: 0.54, h: 0.08, size: 0.52, act: () => { this.from = 'settings'; this.show('voices'); } }); y -= row;
    for (const k in CYCLES) { this.text(CYCLES[k], -0.28, y, 0.52, 0.075, { size: 0.55, align: 'left' }); const b = this.button({ id: k, text: () => OPTIONS[k][settings[k]], x: 0.28, y, w: 0.54, h: 0.08, size: 0.52, act: () => { setSetting(k, (settings[k] + 1) % OPTIONS[k].length); b.tex.redraw(); } }); y -= row; }
    y -= 0.02; const main = this.context === 'main';
    this.button({ text: 'RE-CENTRE HEADSET', x: main ? -0.27 : -0.37, y, w: main ? 0.5 : 0.34, h: 0.1, act: this.actions.recentre });
    this.button({ text: 'BACK', x: main ? 0.27 : 0, y, w: main ? 0.5 : 0.34, h: 0.1, colour: '#c2281c', act: () => this.show(main ? 'main' : 'pause') });
    if (!main) this.button({ text: 'MAIN MENU', x: 0.37, y, w: 0.34, h: 0.1, colour: '#5f3a34', act: this.actions.leave });
    this.button({ text: 'credits', x: 0, y: y - 0.11, w: 0.2, h: 0.06, size: 0.55, colour: '#4a2a21', ink: '#c79a80', act: () => this.show('credits') });      // tucked away on purpose
  }
  /** One setting between a little and a lot. */
  #slider(k, y) {
    const [name, lo, hi] = SLIDERS[k], put = (v) => { setSetting(k, Math.round(Math.min(hi, Math.max(lo, v)) * 20) / 20); bar.tex.redraw(); }; this.text(name, -0.28, y, 0.52, 0.075, { size: 0.55, align: 'left' });
    this.button({ text: '−', x: 0.05, y, w: 0.08, h: 0.08, size: 0.8, act: () => put(settings[k] - (hi - lo) / 8 - 0.001) });
    const bar = this.button({ id: k, text: () => Math.round(settings[k] * 100) + '%', x: 0.28, y, w: 0.34, h: 0.08, colour: '#5a3a30', size: 0.42, fill: () => (settings[k] - lo) / (hi - lo), act: (u) => put(lo + (hi - lo) * Math.min(1, Math.max(0, (u - 0.06) / 0.88))) });
    this.button({ text: '+', x: 0.51, y, w: 0.08, h: 0.08, size: 0.8, act: () => put(settings[k] + (hi - lo) / 8 + 0.001) });
  }
  /** Tap something to look at it; nothing is spent until the big button is pressed. */
  shop() {
    const A = this.actions, sale = this.sale = A.till.stocked; if (this.tab === 'packs' && !sale) this.tab = 'weapons'; const look = A.look(), arms = this.tab === 'weapons', packs = this.tab === 'packs'; this.board(1.3, 1.08, -0.03); if (arms && !Object.hasOwn(WEAPONS, this.pick) || packs && !pack(this.pick)) this.pick = null; const deep = (arms || packs) && this.pick; if (arms && deep) this.sort = WEAPONS[this.pick].page; this.stand.visible = packs ? lasts(this.pick) : !arms || !!deep;
    const have = () => `{c}${money(A.money())}  {h}${money(A.hearts())}`; if (sale) this.button({ id: 'purse', text: () => `${have()}  +`, x: -0.055, y: -0.44, w: 0.35, h: 0.11, size: 0.5, colour: '#3c221d', act: () => { this.tab = 'packs'; this.pick = null; this.show('shop'); } });
    else this.panelText(-0.055, -0.44, 0.35, 0.11, (g, W, H) => { g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 34); g.fill(); rich(g, have(), W / 2, H * 0.53, 50, { most: W * 0.9 }); });      // nothing to buy, so nothing to press
    for (const [k, x, w] of tabsAt(Object.keys(TABS).filter((t) => t !== 'packs' || sale))) this.button({ text: TABS[k], x, y: 0.42, w, h: 0.1, size: 0.44, colour: k === this.tab ? '#c2281c' : k === 'packs' ? '#7d5a1c' : '#5a3a30', act: () => { this.tab = k; this.pick = null; this.show('shop'); } });
    this.button({ text: 'BACK', x: 0.36, y: -0.44, w: 0.44, h: 0.11, act: () => { if (deep) { this.pick = null; this.show('shop'); } else this.show(this.context); } });
    if (arms) { Object.keys(PAGES).forEach((p, i) => this.button({ id: p, text: PAGE_NAMES[p], x: (i - 1) * 0.413, y: 0.308, w: 0.4, h: 0.095, size: 0.62, colour: p === this.sort ? '#b5792a' : '#4a3029', act: () => { this.sort = p; this.pick = null; this.show('shop'); } })); deep ? this.#weapon() : this.#shelf(); } else if (packs) deep ? this.#pack() : this.#packs(); else this.tab === 'body' ? this.#gear() : this.#clothes(look, () => A.money());
    this.model ??= (() => { const m = new Monkey(look); this.stand.add(m.group); this.stand.position.set(-0.42, 0.1, 0.28); this.stand.scale.setScalar(0.6); m.pose = { head: new THREE.Vector3(), q: new THREE.Quaternion(), hands: [new THREE.Vector3(), new THREE.Vector3()], quats: [new THREE.Quaternion(), new THREE.Quaternion()], fingers: [[0, 0, 0], [0, 0, 0]] }; this.rack = new THREE.Group(); this.stand.add(this.rack); return m; })();
    this.refresh();
  }
  /** One of the three pages: everything on it, with its picture. */
  #shelf() {
    const ids = Object.keys(PAGES[this.sort]), rows = Math.ceil(ids.length / 3), step = 0.62 / rows, top = 0.25 - step / 2;
    ids.forEach((id, i) => { const it = WEAPONS[id], b = this.button({ id, x: (i % 3 - 1) * 0.413, y: top - Math.floor(i / 3) * step, w: 0.4, h: step - 0.012, tint: () => carried(id) ? '#8f5c2c' : level(id) ? '#7a4c3b' : '#432b25', edge: '#ffcf6a', mark: () => carried(id), act: () => { this.pick = id; this.show('shop'); },
      paint: (g, w, h) => { const lv = level(id), cost = nextCost(id, 0), can = this.actions.money() >= cost && this.actions.hearts() >= it.hearts; g.globalAlpha = lv || can ? 1 : 0.72; drawIcon(g, id, 14, 8, w - 28, h * 0.57); g.globalAlpha = 1; rich(g, it.name, w / 2, h * 0.665, 50, { ink: golden(id) ? '#ffd35a' : '#fff0dc', most: w * 0.92 });
        rich(g, lv ? `${carried(id) ? 'Carrying   ' : ''}${lv >= MAX_LEVEL ? 'Top level' : `Level ${lv}`}` : `{c}${money(cost)}${it.hearts ? `  {h}${it.hearts}` : ''}`, w / 2, h * 0.855, 42, { ink: lv ? '#ffd9a0' : can ? '#ffe39a' : '#c9ab98', most: w * 0.9 }); } }); b.refresh(); });
    this.text('', -0.43, -0.44, 0.37, 0.1, { lines: [`You can carry ${CARRY} guns,`, `${CARRY} melees, ${CARRY} gadgets`], size: 0.66, ink: '#e9c3a0' });
  }
  /** What it does now, and in yellow what the next level adds. */
  #stats(y, h, name) {
    this.panelText(0.204, y, 0.757, h, (g, W, H) => {
      const it = GEAR[this.pick], own = level(this.pick), lv = Math.max(1, own), more = own > 0 && lv < MAX_LEVEL, rows = Object.entries(it.stats), from = name ? 106 : 40, gap = Math.min(52, (H - from - 46) / rows.length), px = Math.min(40, gap * 0.8); g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill();
      if (name) { rich(g, it.name, 24, 44, 58, { align: 'left', ink: golden(this.pick) ? '#ffd35a' : '#fff0dc', most: W * 0.62 }); rich(g, own ? own >= MAX_LEVEL ? 'Top level' : `Level ${own}` : 'Not yours yet', W - 24, 46, 36, { align: 'right', ink: '#e9b98a', edge: 0 }); } rich(g, it.blurb, 24, from, 36, { align: 'left', ink: '#ffd9b8', most: W - 48, edge: 0 });
      rows.forEach(([k, a], i) => { const yy = from + 34 + gap * (i + 0.5), all = a[MAX_LEVEL - 1], x = W * 0.42, w = W * 0.3, t = gap * 0.45, now = String(a[lv - 1]); rich(g, STAT_NAMES[k], 24, yy, px, { align: 'left', ink: '#f0c8a8', edge: 0 }); g.fillStyle = '#3a1a14'; g.fillRect(x, yy - t / 2, w, t); if (more) { g.fillStyle = '#ffd35a'; g.fillRect(x, yy - t / 2, w * a[lv] / all, t); } g.fillStyle = '#d8362a'; g.fillRect(x, yy - t / 2, w * a[lv - 1] / all, t); const n = rich(g, now, x + w + 18, yy, px, { align: 'left', edge: 0 }); if (more && a[lv] !== a[lv - 1]) rich(g, `+${+(a[lv] - a[lv - 1]).toFixed(2)}`, x + w + 30 + n, yy, px * 0.85, { align: 'left', ink: '#ffd35a', edge: 0 }); });
    });
  }
  #buy(y, h) {
    const A = this.actions, lv = () => level(this.pick), cost = () => nextCost(this.pick, lv()), hearts = () => nextHearts(this.pick, lv()), need = () => [Math.max(0, cost() - A.money()), Math.max(0, hearts() - A.hearts())], poor = () => cost() !== null && need().some((n) => n > 0);
    this.button({ id: 'buy', text: () => { if (cost() === null) return 'TOP LEVEL'; const [m, k] = need(); return poor() ? `${m ? `{c}${money(m)} ` : ''}${k ? `{h}${k} ` : ''}MORE NEEDED` : `${lv() ? 'UPGRADE' : 'BUY'} FOR {c}${money(cost())}${hearts() ? ` {h}${hearts()}` : ''}`; }, tint: () => cost() === null || poor() ? '#4d3a36' : '#c2281c', x: 0.204, y, w: 0.757, h, size: 0.56, act: () => { const r = A.upgrade(this.pick); r === 'bought' ? this.audio.fanfare() : this.audio.deny(); this.refresh(); } });
  }
  /** One weapon, up close. */
  #weapon() {
    const it = WEAPONS[this.pick], ids = Object.keys(PAGES[it.page]), one = { guns: 'GUN', melees: 'MELEE', gadgets: 'GADGET' }[it.page], full = () => this.actions.carrying()[it.page]; this.#stats(0.098, 0.305, true); this.#buy(-0.135, 0.13);
    this.button({ id: 'carry', text: () => !level(this.pick) ? `YOU CAN CARRY ${CARRY}` : carried(this.pick) ? 'PUT IT AWAY' : full().length < CARRY ? 'CARRY IT' : `CARRY IT, LEAVE THE ${WEAPONS[full()[0]].name.toUpperCase()}`, tint: () => !level(this.pick) ? '#3c2822' : carried(this.pick) ? '#5f3a34' : '#3f7d3a', x: 0.204, y: -0.275, w: 0.757, h: 0.115, size: 0.5, act: () => { const r = carry(this.pick); r === 'no' ? this.audio.deny() : this.audio.chime(r === 'taken' ? 2 : 0); this.refresh(); } });
    if (this.pick !== 'banana' && this.pick !== 'bait' && this.pick !== 'dome') this.panelText(-0.42, -0.3, 0.42, 0.11, (g, W, H) => { const n = Math.min(GOLD, this.actions.used(this.pick)), done = golden(this.pick); rich(g, done ? 'Solid gold' : `${money(n)} of ${money(GOLD)} kills to gold`, W / 2, H * 0.3, 32, { ink: '#ffd9a0', most: W * 0.96, edge: 0 }); g.fillStyle = '#3a1a14'; g.beginPath(); g.roundRect(20, H * 0.58, W - 40, 20, 10); g.fill(); if (n) { g.fillStyle = '#ffc23a'; g.beginPath(); g.roundRect(20, H * 0.58, Math.max(20, (W - 40) * n / GOLD), 20, 10); g.fill(); } });
    this.button({ text: `NEXT ${one}`, x: -0.43, y: -0.44, w: 0.37, h: 0.11, size: 0.5, act: () => { this.pick = ids[(ids.indexOf(this.pick) + 1) % ids.length]; this.show('shop'); } });
  }
  #gear() {
    const list = Object.keys(BODY); if (!list.includes(this.pick)) this.pick = list[0];
    list.forEach((id, i) => this.button({ id, text: GEAR[id].name, x: -0.052 + (i % 3) * 0.256, y: 0.27, w: 0.245, h: 0.125, note: () => ({ text: level(id) >= MAX_LEVEL ? 'Top level' : `Level ${level(id)}` }), mark: () => this.pick === id, act: () => { this.pick = id; this.refresh(); } })); this.#stats(0.05, 0.25, false); this.#buy(-0.2, 0.14);
  }
  #clothes(look, purse) {
    const all = CATALOGUE[this.tab].filter((i) => !i.pack || this.sale || owns(this.tab, i.id)), step = Math.min(0.128, 0.52 / Math.ceil(all.length / 3)); if (!all.some((i) => i.id === this.pick)) this.pick = look[this.tab];
    all.forEach((item, i) => this.button({ id: item.id, text: item.name, x: -0.052 + (i % 3) * 0.256, y: 0.354 - (Math.floor(i / 3) + 0.5) * step, w: 0.245, h: step - 0.011, colour: item.c || (item.pad && item.skin) || '#8a5a45',
      note: () => this.actions.look()[this.tab] === item.id ? { text: 'wearing' } : owns(this.tab, item.id) ? { text: 'yours', ink: '#fff3d6' } : item.pack ? { text: 'in a pack', ink: '#ffc9ec' } : { text: `{c}${item.price}` }, mark: () => this.pick === item.id, act: () => { this.pick = item.id; this.refresh(); } }));
    const it = () => find(this.tab, this.pick), worn = () => this.actions.look()[this.tab] === this.pick, mine = () => owns(this.tab, this.pick), only = () => !mine() && it().pack, short = () => it().price - purse();
    this.button({ id: 'buy', text: () => worn() ? 'WEARING IT' : mine() ? 'WEAR IT' : only() ? `SEE THE ${PACKS[only()].name.toUpperCase()} PACK` : short() > 0 ? `{c}${money(short())} MORE NEEDED` : `BUY FOR {c}${money(it().price)}`, tint: () => only() ? '#7d5a1c' : worn() || !mine() && short() > 0 ? '#4d3a36' : '#c2281c', x: 0.204, y: -0.28, w: 0.757, h: 0.14, size: 0.56, act: () => { if (worn()) return; if (only()) { this.pick = only(); this.tab = 'packs'; this.show('shop'); return; } const r = this.actions.choose(this.tab, this.pick); r === 'poor' ? this.audio.deny() : r === 'bought' ? this.audio.fanfare() : this.audio.chime(2); this.refresh(); } });
  }
  /** What costs real money. Nothing here is hidden, on a timer or left to luck: you see exactly what you get. */
  #packs() {
    const till = this.actions.till, step = 0.2067; till.open(); this.text('', 0, 0.306, 1.2, 0.1, { lines: ['These cost real money', { text: till.state === 'away' ? STORE.open ? 'Sold in the free Sworm app from the Meta Horizon Store' : 'They go on sale when Sworm is in the Meta Horizon Store' : 'You can earn coins and hearts by playing, too', size: 0.62, ink: '#e9c3a0' }], size: 0.74, ink: '#ffe1c4' });
    Object.keys(PACKS).forEach((id, i) => { const p = PACKS[id], b = this.button({ id, x: (i % 3 - 1) * 0.413, y: 0.25 - (Math.floor(i / 3) + 0.5) * step, w: 0.4, h: step - 0.012, colour: p.wear ? '#5a3357' : p.hearts ? '#6e2b2b' : '#6d4a22', act: () => { this.pick = id; this.show('shop'); },
      paint: (g, w, h) => { const x = w * 0.75, most = w * 0.42, price = hasPack(id) ? 'yours' : till.price(id); drawPack(g, id, 4, 8, w * 0.54, h - 16); (p.name.includes(' of ') ? p.name.split(/ (?=of )/) : p.name.split(' ')).forEach((t, k) => rich(g, t, x, h * (0.17 + k * 0.165), 40, { most })); rich(g, inside(p), x, h * (price ? 0.57 : 0.66), p.wear ? 40 : 54, { most, ink: '#ffe39a' }); if (price) rich(g, price, x, h * 0.82, 46, { most }); } }); b.refresh(); });
  }
  /** One pack, up close, with what it costs and what you get. A press of the button only opens the store's own window, which asks once more. */
  #pack() {
    const A = this.actions, till = A.till, id = this.pick, p = PACKS[id], ids = Object.keys(PACKS), here = () => this.page === 'shop' && this.tab === 'packs' && this.pick === id; if (till.state === 'asking') till.open(); this.said = ''; this.aim = false;
    if (!lasts(id)) this.panelText(-0.425, 0.03, 0.42, 0.4, (g, W, H) => { drawPack(g, id, 0, 0, W, H * 0.8); rich(g, inside(p), W / 2, H * 0.9, 62, { ink: '#ffe39a', most: W * 0.9 }); });
    this.panelText(0.204, 0.13, 0.757, 0.44, (g, W, H) => {
      const small = (t, y) => rich(g, t, 24, y, 32, { align: 'left', ink: '#e9b98a', most: W - 48, edge: 0 }), line = (t, y) => rich(g, t, 24, y, 42, { align: 'left', ink: '#fff0dc', most: W - 48 }); g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill();
      rich(g, p.name, 24, 46, 60, { align: 'left', most: W * 0.66 }); rich(g, hasPack(id) ? 'yours' : till.price(id), W - 62, 48, 50, { align: 'right', ink: '#ffd35a', most: W * 0.28 }); rich(g, p.blurb, 24, 106, 36, { align: 'left', ink: '#ffd9b8', most: W - 48, edge: 0 });
      if (lasts(id)) { Object.entries(p.wear).forEach(([k, v], i) => line(`${PART[k]}: ${find(k, v).name}`, 158 + i * 44)); small('It looks different and fights the same', 336); small('Yours for good, on every headset with your Meta account', 372); }
      else { line(p.money ? `${money(p.money)} worm money for the shop` : `${p.hearts} hearts for the best weapons`, 172); line('You can earn these by playing, too', 222); small('They go straight into your purse on this headset', 336); small('Your purse is not shared with other headsets', 372); }
    });
    const say = () => hasPack(id) ? wearsPack(id) ? ['WEARING IT', 0] : ['PUT IT ON', 1] : till.state === 'away' ? [STORE.open ? 'IN THE META STORE VERSION' : 'NOT ON SALE YET', 0] : till.paying ? ['WAITING FOR THE STORE', 0] : this.aim ? ['NOW PULL THE TRIGGER', 1] : till.state === 'asking' ? ['ASKING THE STORE', 0] : till.state === 'failed' ? ['NO ANSWER. ASK AGAIN', 1] : !till.sells(id) ? ['NOT ON SALE NOW', 0] : [till.price(id) ? `BUY FOR ${till.price(id)}` : 'BUY WITH REAL MONEY', 1];
    this.button({ id: 'buy', text: () => say()[0], tint: () => say()[1] ? '#c2281c' : '#4d3a36', x: 0.204, y: -0.17, w: 0.757, h: 0.14, size: 0.56, act: async (u, poked) => {
      if (hasPack(id)) { if (!wearsPack(id)) { wearPack(id); this.audio.chime(2); } this.refresh(); return; } if (!say()[1]) { this.audio.deny(); return; } if (till.state === 'failed') { till.open(); return; }
      this.said = ''; this.aim = poked; this.refresh(); const how = await A.pay(id, here); this.aim = false; this.said = { cancelled: 'Cancelled. Nothing was bought', failed: 'That did not work. If you did pay, it will still arrive' }[how] || ''; if (this.said) this.audio.deny(); if (here()) this.refresh(); } });
    this.panelText(0.204, -0.3, 0.757, 0.1, (g, W, H) => rich(g, this.said || (hasPack(id) ? 'Thank you for helping Sworm grow' : till.state === 'away' ? STORE.open ? 'Sworm is free in the Meta Horizon Store' : 'Real money needs the Meta Horizon Store version of Sworm' : 'The store asks once more before you pay. Not your account? Ask first'), W / 2, H / 2, 36, { ink: this.said ? '#ffd35a' : '#e9c3a0', most: W * 0.97, edge: 0 }));
    this.button({ text: 'NEXT PACK', x: -0.43, y: -0.44, w: 0.37, h: 0.11, size: 0.5, act: () => { this.pick = ids[(ids.indexOf(id) + 1) % ids.length]; this.show('shop'); } });
  }
  /** The store has said something new. Packs that have just come on sale get their page. */
  news() { if (this.page !== 'shop') return; if (this.sale !== this.actions.till.stocked) this.show('shop'); else if (this.tab === 'packs') this.refresh(); }
  /** Something that was paid for has arrived: now, or late because the game was closed too early. */
  gift(id, late) { this.gifts.push([id, late]); if (this.page && this.page !== 'thanks') { this.show(this.page); this.audio.fanfare(); } }
  thanks() {
    const [id, late] = this.gifts[0], p = PACKS[id], next = () => { this.gifts.shift(); this.show(this.gifts.length ? 'thanks' : this.after || 'main'); }; this.board(1.02, 1.0, -0.06); this.text(late ? 'Your pack has arrived' : 'Thank you!', 0, 0.35, 0.92, 0.13, { size: late ? 0.72 : 0.85, ink: '#ffd45e' });
    this.panelText(0, 0.05, 0.92, 0.46, (g, W, H) => { drawPack(g, id, 0, 0, W, H * 0.76); rich(g, lasts(id) ? `The ${p.name} is yours` : `${p.name}: ${inside(p)}`, W / 2, H * 0.885, 58, { most: W * 0.96 }); });
    if (lasts(id)) this.button({ text: 'PUT IT ON', x: -0.21, y: -0.33, w: 0.4, h: 0.14, colour: '#c2281c', act: () => { wearPack(id); next(); } }); this.button({ text: lasts(id) ? 'LATER' : 'GREAT', x: lasts(id) ? 0.21 : 0, y: -0.33, w: lasts(id) ? 0.4 : 0.82, h: 0.14, colour: lasts(id) ? '#5f3a34' : '#c2281c', act: next });
  }
  refresh() {
    for (const b of this.buttons) b.refresh(); for (const t of this.live) t.redraw(); if (this.page !== 'shop' || !this.model) return; const arms = this.tab === 'weapons', look = this.actions.look(); this.model.group.visible = !arms; this.rack.visible = arms; this.model.setLook(KINDS.includes(this.tab) ? { ...look, [this.tab]: this.pick } : this.tab === 'packs' && lasts(this.pick) ? { ...look, ...PACKS[this.pick].wear } : look);
    if (arms && this.pick && this.shown !== this.pick) { this.shown = this.pick; this.rack.clear(); const plain = this.pick === 'bat' || this.pick === 'banana', m = this.models[this.pick] ??= (() => { const mat = armsMaterial(plain); mat.look.uShow.value = 1; const o = model(this.pick, mat), box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()); o.position.sub(c); const g = new THREE.Group(); g.add(o); g.scale.setScalar(0.58 / box.getSize(new THREE.Vector3()).length()); g.mat = mat; return g; })(); this.rack.add(m); this.#front(); }
    if (arms && this.pick) this.models[this.pick].mat.look.uGold.value = golden(this.pick) ? 1 : 0;
  }
  #turntable(dt) {            // the little model shows off whichever part is being shopped for
    const m = this.model, P = m.pose, t = this.clock += dt, tab = this.tab, k = Math.min(1, dt * 6); if (tab === 'weapons') { this.stand.scale.setScalar(0.66); this.stand.position.x = -0.42; this.stand.position.y = 0.0; this.rack.rotation.set(Math.sin(t * 0.7) * 0.15, Math.PI / 2 + Math.sin(t * 0.6) * 0.9, 0.35, 'YXZ'); return; }
    const [size, side, up] = { fur: [0.56, -0.44, 0.15], hat: [0.64, -0.475, 0.04], face: [0.74, -0.49, 0.12], hands: [0.68, -0.43, 0.15], body: [0.6, -0.43, 0.14], packs: [0.53, -0.425, 0.185] }[tab];
    this.stand.scale.setScalar(this.stand.scale.x + (size - this.stand.scale.x) * k); this.stand.position.x += (side - this.stand.position.x) * k; this.stand.position.y += (up - this.stand.position.y) * k;
    const yaw = Math.PI + Math.sin(t * 0.8) * { fur: 0.9, hat: 0.9, face: 0.75, hands: 0.15, body: 0.5, packs: 0.6 }[tab], X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0); P.q.setFromAxisAngle(Y, yaw); P.head.set(0, Math.sin(t * 1.7) * 0.008, 0);
    // it shows its hands, beats its chest, lets its arms hang, or folds its hands on its belly
    const how = tab === 'hands' || tab === 'packs' || tab === 'body' && this.pick === 'rip' ? 'show' : tab === 'body' && this.pick === 'hide' ? 'beat' : tab === 'fur' ? 'hang' : 'fold', beat = how === 'beat', V = (x, y, z) => new THREE.Vector3(x, y, z); for (const i of [0, 1]) {
      const s = i ? 1 : -1, goal = { show: () => V(s * 0.16, -0.30 + Math.sin(t * 1.3 + i) * 0.015, -0.32), beat: () => V(s * 0.07, -0.27, -0.2 - 0.12 * Math.max(0, Math.sin(t * 9 + i * Math.PI))), hang: () => V(s * 0.235, -0.79 + Math.sin(t * 1.7 + i) * 0.006, -0.07), fold: () => V(s * 0.146, -0.445 - i * 0.012 + Math.sin(t * 1.7) * 0.004, -0.032) }[how]();
      P.hands[i].lerp(goal.applyAxisAngle(Y, yaw), m.ready ? Math.min(1, dt * (beat ? 20 : 6)) : 1); const turn = new THREE.Quaternion();
      if (how === 'fold') { const z = V(s * 0.81, 0.12, 0.575).normalize(), x = V(s * 0.58, -0.083, -0.815).cross(z).normalize(); turn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)).multiply(EMPTY[i].clone().invert()); } else turn.setFromAxisAngle(X, { show: 1.25, beat: 0.35, hang: -1.35 }[how]).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), s * { show: Math.sin(t * 0.7) * 1.5, beat: 0.5, hang: 0.25 }[how])); P.quats[i].slerp(turn.premultiply(P.q), m.ready ? Math.min(1, dt * 9) : 1);
      const f = P.fingers[i]; for (const n of [0, 1, 2]) f[n] = beat ? 1 : how === 'show' ? Math.min(1, Math.max(0, Math.sin(t * 1.6 - n * 0.55 + i * 1.6) * 0.9 + 0.35)) : how === 'fold' ? 0.02 : 0.25;
    }
    m.ready = true; m.update(P.head, P.q, P.hands, P.quats, P.fingers, dt, { elbow: { show: V(0.4, -0.9, 0.2), beat: V(0.7, -0.6, 0.2), hang: V(0.5, -0.2, 0.8), fold: V(-0.25, -0.7, 0.8) }[how] });
  }
  credits() {
    this.board(1.06, 0.93, -0.095);
    this.text('', 0, 0.0, 0.98, 0.67, { lines: [{ text: 'Sworm', size: 0.95 }, { text: `Created by ${OWNER}`, size: 0.86, ink: '#ffd45e' }, 'Code, worms and sound built with Claude', 'Runs, jumps and climbs on arms alone', 'three.js, PeerJS (MIT)  ·  Lilita One (SIL OFL)', 'Forest and weapon scans by Poly Haven (CC0)', 'Monkey shaped from a MakeHuman body (CC0)', 'Splatters by Dino0040, ExileGL and cron (CC0)', 'Music played on recordings by Versilian Studios (CC0)', save.best ? `Best phase so far: ${save.best}` : 'No worms were harmed. Yet.', `${NOTICE}. All rights reserved.`], size: 0.55 });
    this.button({ text: 'BACK', x: 0, y: -0.45, w: 0.5, h: 0.11, colour: '#c2281c', act: () => this.show('settings') });
  }

  /** pointers: [{ origin, dir, tip, down, haptic, poke }] in world space */
  update(dt, pointers) {
    if (!this.page) return; const inv = this.root.matrixWorld.clone().invert(), o = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3(); let fire = null;
    for (const b of this.buttons) b.over = false; this.clock = (this.clock || 0) + dt;
    this.lasers.forEach((L, i) => {
      const k = pointers[i]; L.l.visible = L.dot.visible = false; if (!k) { L.over = null; return; } let over = null, u = 0; const stay = (x, y, z = 0) => { const b = L.over; if (b && Math.abs(x - b.x) < b.w / 2 + 0.014 && Math.abs(y - b.y) < b.h / 2 + 0.014 && z < 0.18) { over = b; u = Math.min(1, Math.max(0, (x - b.x) / b.w + 0.5)); } };      // a button holds on to its pointer a little beyond its edge: no hand is so steady that it would not tremble in and out, and every time makes a tick
      if (k.poke) { p.copy(k.tip).applyMatrix4(inv); for (const b of this.buttons) { const x = p.x - b.x, y = p.y - b.y; if (Math.abs(x) < b.w / 2 && Math.abs(y) < b.h / 2 && p.z < 0.16 && p.z > -0.12) { over = b; u = x / b.w + 0.5; if (p.z > 0.075) b.armed[i] = true; else if (b.armed[i] && p.z < 0.058) { b.armed[i] = false; fire = [b, u, k, true]; } } else if (p.z > 0.09) b.armed[i] = true; else if (p.z < 0.058) b.armed[i] = false; } if (!over && L.near && p.z > -0.12) stay(p.x, p.y, p.z); L.near = !!over; }
      if (!over) {
        o.copy(k.origin).applyMatrix4(inv); d.copy(k.dir).transformDirection(inv);
        if (d.z < -1e-3 && o.z > 0.06) { const t = (0.055 - o.z) / d.z; p.copy(o).addScaledVector(d, t); if (t < 6) { for (const b of this.buttons) if (Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.y - b.y) < b.h / 2) { over = b; u = (p.x - b.x) / b.w + 0.5; } stay(p.x, p.y);
          if (k.poke && (over || Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8)) { p.applyMatrix4(this.root.matrixWorld); L.l.geometry.setFromPoints([k.origin, p]); L.dot.position.copy(p); L.l.visible = L.dot.visible = true; } } }
        if (over && k.down && !L.down) fire = [over, u, k];
      }
      L.down = k.down; if (over) over.over = true; if (over && over !== L.over && this.clock - over.seen[i] > 0.4) { this.audio.hover(); k.haptic?.(0.15, 12); } L.over = over; if (over) over.seen[i] = this.clock;
    });
    for (const b of this.buttons) b.animate(dt); if (this.page === 'shop') this.#turntable(dt); else if (this.page === 'voices' && (this.beat += dt) > 0.08) { this.beat = 0; for (const t of this.live) t.redraw(); if (this.#talkers()) this.refresh(); }
    if (fire) { const [b, u, k, poked] = fire; b.press = 1; this.audio.click(); k.haptic?.(0.6, 35); b.act(u, !!poked); }
  }
}
