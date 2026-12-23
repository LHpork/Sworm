// Carved wooden menus: real 3D buttons you can press with a finger or point at.
import { NOTICE } from './owner.js';
import { LETTERS } from './lobby.js';
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { label, FONT, drawCoin } from './textures.js';
import { Monkey } from './avatar.js';
import { MODELS } from './armoury.js';
import { CATALOGUE, KINDS, TABS, find } from './cosmetics.js';
import { WEAPONS, BODY, GEAR, MAX_LEVEL, STAT_NAMES, nextCost } from './arsenal.js';
import { owns, level } from './shop.js';
import { settings, setSetting, OPTIONS, save } from './settings.js';
import { LEAF } from './foliage.js';
import { mulberry } from './rng.js';

const rounded = (w, h, r, depth, bevel = 0.008) => { const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9 + 0.5, uv.getY(i) * 1.8 + 0.5); return g; };
const DEPTH = 0.035;

class Button {
  constructor(o, T) {
    Object.assign(this, { w: 0.4, h: 0.1, colour: '#8a5a45', ink: '#fff0dc', size: 0.55, ...o }); this.hover = 0; this.press = 0; this.over = false; this.armed = [false, false];   // a finger must back away before a new button can be pressed
    this.group = new THREE.Group(); this.group.position.set(o.x, o.y, 0.012);
    this.mat = new THREE.MeshLambertMaterial({ map: T.wood, color: this.colour }); this.base = new THREE.Color(this.colour);
    this.cap = new THREE.Mesh(rounded(this.w, this.h, Math.min(this.h * 0.35, 0.035), DEPTH), this.mat); this.group.add(this.cap);
    const H = 128, W = Math.round(H * this.w / this.h); this.tex = label(Math.min(2048, W), H, (g, w, h) => {
      const text = typeof this.text === 'function' ? this.text() : this.text;
      if (this.fill) { const f = this.fill(); g.fillStyle = 'rgba(40,22,10,.55)'; g.beginPath(); g.roundRect(20, h * 0.3, w - 40, h * 0.4, 24); g.fill(); g.fillStyle = '#d8362a'; g.beginPath(); g.roundRect(24, h * 0.34, Math.max(30, (w - 48) * f), h * 0.32, 20); g.fill(); }
      const line = (str, px, y, ink, coin) => { g.font = FONT(px); const pad = coin ? px * 1.05 : 0, m = g.measureText(str).width + pad; if (m > w * 0.88) { px *= w * 0.88 / m; g.font = FONT(px); } const width = g.measureText(str).width, x = w / 2 + (coin ? px * 0.52 : 0);
        g.lineJoin = 'round'; g.lineWidth = px * 0.16; g.strokeStyle = 'rgba(26,8,6,.9)'; g.strokeText(str, x, y); g.fillStyle = ink; g.fillText(str, x, y); if (coin) drawCoin(g, x - width / 2 - px * 0.55, y - px * 0.04, px * 0.46); };
      const note = this.note?.(); line(text, h * (note ? 0.38 : this.size), h * (note ? 0.33 : 0.53), this.ink, this.coin?.()); if (note) line(note.text, h * 0.3, h * 0.73, note.ink || '#ffe39a', note.coin);
      if (this.mark?.()) { g.lineWidth = 9; g.strokeStyle = '#fff3b8'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 36); g.stroke(); }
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
  const px = 640; const t = label(Math.round(px * w), Math.round(px * h), (g, W, H) => { const rows = lines || [str], lh = H / rows.length; g.textAlign = align; g.fillStyle = ink; g.strokeStyle = 'rgba(26,8,6,.9)'; g.lineJoin = 'round'; rows.forEach((r, i) => { const s = (r.size || size) * lh; g.font = FONT(s); g.lineWidth = s * 0.15; const x = align === 'left' ? 8 : W / 2, y = lh * (i + 0.53), T = r.text ?? r; g.strokeText(T, x, y); g.fillText(T, x, y); }); });
  t.redraw(); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.position.z = 0.012; return m;
}

const SLIDERS = { reach: ['Movement sensitivity', 0.8, 1.4], speed: ['Speed multiplier', 0.6, 1.6], volume: ['Sound volume', 0, 1], music: ['Music volume', 0, 1] };
const CYCLES = { vignette: 'Comfort vignette', turn: 'Turning', graphics: 'Graphics', gore: 'Blood and guts' };

export class Menu {
  /** actions: play, resume, leave, quit, recentre, skip, startAt...; status(): string; inXR(): bool */
  constructor(scene, T, titleFont, actions, audio) {
    this.T = T; this.actions = actions; this.audio = audio; this.buttons = []; this.root = new THREE.Group(); this.panel = new THREE.Group(); this.root.add(this.panel); scene.add(this.root);
    this.dress = this.#dress(titleFont); this.root.add(this.dress); this.page = null; this.root.visible = false; this.context = 'main'; this.tab = 'weapons'; this.pick = null; this.model = null; this.stand = new THREE.Group(); this.root.add(this.stand); this.clock = 0;
    this.lasers = [0, 1].map(() => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.55 })); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c0', toneMapped: false })); l.visible = dot.visible = false; l.frustumCulled = false; scene.add(l, dot); return { l, dot, down: false, over: null }; });
  }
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
    this.context = context; this.page = page; this.root.visible = true; this.dress.visible = context === 'main'; this.title.visible = page !== 'settings' && page !== 'shop' && page !== 'over'; this.stand.visible = page === 'shop';
    this.panel.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.isCanvasTexture && !Object.values(this.T).includes(o.material.map) && o.material.map.dispose(); o.material.dispose(); } }); this.panel.clear(); this.buttons = []; this.live = [];
    this[page](); for (const l of this.lasers) { l.over = null; l.down = true; }
  }
  hide() { this.page = null; this.root.visible = false; for (const l of this.lasers) l.l.visible = l.dot.visible = false; }
  place(pos, yaw) { this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0); this.root.updateMatrixWorld(true); }
  board(w, h, y = 0) { const m = new THREE.Mesh(rounded(w, h, 0.05, 0.05, 0.014), new THREE.MeshLambertMaterial({ map: this.T.wood, color: '#6e4638', emissive: '#1a0d09' })); m.position.set(0, y, -0.056); this.panel.add(m); }
  button(o) { const b = new Button(o, this.T); this.buttons.push(b); this.panel.add(b.group); return b; }
  /** Like text(), but redrawn whenever something in the shop changes. draw(g, w, h) */
  panelText(x, y, w, h, draw) { const t = label(Math.round(900 * w), Math.round(900 * h), draw), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); t.redraw(); m.renderOrder = 3; m.position.set(x, y, 0.012); this.panel.add(m); this.live.push(t); }
  text(s, x, y, w, h, o) { const m = text(s, w, h, o); m.position.x = x; m.position.y = y; this.panel.add(m); }

  /** Easy, medium or hard: the one you picked is lit. */
  #modes(y) {
    const A = this.actions, lit = { easy: '#3f7d3a', medium: '#b5792a', hard: '#a3201c' }, row = Object.keys(lit).map((m, i) => this.button({ id: m, text: m.toUpperCase(), x: (i - 1) * 0.275, y, w: 0.265, h: 0.095, size: 0.56, tint: () => A.mode() === m ? lit[m] : '#4a3029', colour: '#4a3029', act: () => { A.setMode(m); for (const b of row) b.refresh(); } })); for (const b of row) b.refresh();
  }
  main() {
    const A = this.actions, xr = A.inXR(), late = A.starts().length > 1; this.board(1.02, xr ? 1.02 : 0.9, xr ? -0.16 : -0.1);
    this.button({ text: 'PLAY', x: 0, y: 0.225, w: 0.82, h: 0.155, size: 0.8, colour: '#c2281c', ink: '#fff2e0', pulse: true, act: () => A.play() }); this.#modes(0.085);
    this.button({ text: 'PLAY ONLINE', x: 0, y: -0.045, w: 0.82, h: 0.12, size: 0.7, colour: '#8c2f63', ink: '#fff2e0', act: () => this.show('online') });
    this.button({ text: 'SHOP', x: late ? -0.21 : 0, y: -0.18, w: late ? 0.4 : 0.82, h: 0.11, size: 0.62, colour: '#b5792a', act: () => this.show('shop') });
    if (late) this.button({ id: 'start', text: () => `START AT ${A.startAt()}`, x: 0.21, y: -0.18, w: 0.4, h: 0.11, size: 0.5, act: () => { A.nextStart(); this.refresh(); } });
    this.button({ text: 'SETTINGS', x: -0.21, y: -0.305, w: 0.4, h: 0.11, act: () => this.show('settings') });
    this.button({ text: 'CREDITS', x: 0.21, y: -0.305, w: 0.4, h: 0.11, act: () => this.show('credits') });
    if (xr) this.button({ text: 'QUIT', x: 0, y: -0.425, w: 0.82, h: 0.1, colour: '#5f3a34', act: A.quit });
    this.text(NOTICE, 0, xr ? -0.53 : -0.42, 0.9, 0.05, { size: 0.62, ink: '#c79a80' });
  }
  online() {
    const A = this.actions, late = A.starts().length > 1; this.board(1.02, 1.0, -0.06); this.text('', 0, 0.35, 0.92, 0.12, { lines: ['Up to 20 players fight the same worms', { text: A.problem() || 'No chat, no names. Just monkeys', size: 0.6 }], size: 0.68, ink: A.problem() ? '#ff8a6a' : '#ffe1c4' });
    this.#modes(0.215);
    this.button({ text: 'JOIN ANY LOBBY', x: 0, y: 0.075, w: 0.82, h: 0.14, size: 0.7, colour: '#c2281c', ink: '#fff2e0', pulse: true, act: A.online('match') });
    this.button({ text: 'NEW PRIVATE LOBBY', x: 0, y: -0.075, w: 0.82, h: 0.12, size: 0.6, colour: '#8c2f63', act: A.online('create') });
    this.button({ text: 'ENTER A FRIEND’S CODE', x: 0, y: -0.215, w: 0.82, h: 0.12, act: () => this.show('code') });
    if (late) this.button({ id: 'start', text: () => `PRIVATE STARTS AT ${A.startAt()}`, x: -0.21, y: -0.35, w: 0.4, h: 0.11, size: 0.46, act: () => { A.nextStart(); this.refresh(); } });
    this.button({ text: 'BACK', x: late ? 0.21 : 0, y: -0.35, w: late ? 0.4 : 0.82, h: 0.11, colour: '#5f3a34', act: () => this.show('main') });
  }
  code() {
    const A = this.actions; this.board(1.02, 0.98, -0.08); this.panelText(0, 0.28, 0.9, 0.17, (g, W, H) => { g.fillStyle = A.problem() ? '#ff8a6a' : '#ffe1c4'; g.font = FONT(H * 0.24); g.fillText(A.problem() || 'Type your friend’s lobby code', W / 2, H * 0.15); g.font = FONT(H * 0.6); for (let i = 0; i < 4; i++) { const x = W / 2 + (i - 1.5) * H * 0.75; g.fillStyle = 'rgba(30,14,10,.8)'; g.beginPath(); g.roundRect(x - H * 0.33, H * 0.32, H * 0.66, H * 0.66, 14); g.fill(); g.fillStyle = '#ffd35a'; g.fillText(A.code()[i] || '', x, H * 0.68); } });
    const tap = (c) => () => { A.type(c); for (const t of this.live) t.redraw(); go.base.set(A.full() ? '#c2281c' : '#4a3029'); }; [...LETTERS].forEach((c, i) => this.button({ text: c, x: (i % 5 - 2) * 0.165, y: 0.115 - Math.floor(i / 5) * 0.115, w: 0.15, h: 0.1, size: 0.72, act: tap(c) }));
    const go = this.button({ text: 'JOIN', x: 0.0, y: -0.37, w: 0.32, h: 0.12, size: 0.66, colour: A.full() ? '#c2281c' : '#4a3029', act: () => { if (A.full()) A.online('enter')(); } });
    this.button({ text: 'BACK', x: -0.29, y: -0.37, w: 0.22, h: 0.12, colour: '#5f3a34', act: () => this.show('online') }); this.button({ text: 'DELETE', x: 0.29, y: -0.37, w: 0.22, h: 0.12, act: tap('') });
  }
  wait() { this.board(0.94, 0.5, 0.0); this.text('Looking for other monkeys', 0, 0.12, 0.86, 0.12, { size: 0.62 }); this.text('This can take a few seconds', 0, 0.01, 0.8, 0.07, { size: 0.6, ink: '#e9c3a0' }); this.button({ text: 'CANCEL', x: 0, y: -0.13, w: 0.5, h: 0.12, colour: '#5f3a34', act: this.actions.stopLooking }); }
  pause() {
    const A = this.actions, lobby = A.lobby(); this.board(0.8, 1.14, -0.08); if (lobby) { this.panelText(0, 0.39, 0.74, 0.12, (g, W, H) => { g.fillStyle = '#ffe1c4'; g.font = FONT(H * 0.4); g.fillText(A.lobby(), W / 2, H * 0.3, W * 0.96); g.fillStyle = '#e9b9a4'; g.font = FONT(H * 0.28); g.fillText('The worms leave you alone in here', W / 2, H * 0.76); }); } else this.text('Paused', 0, 0.38, 0.6, 0.11, { size: 0.75 });
    const rows = [['RESUME', A.resume, '#c2281c'], ['SHOP', () => this.show('shop'), '#b5792a'], ['SETTINGS', () => this.show('settings')], ['RE-CENTRE', A.recentre], A.waiting() ? lobby && A.votes()[1] > 1 ? [() => `READY FOR MORE  ${A.votes().join('/')}`, A.vote] : ['START NEXT PHASE', lobby ? A.vote : A.skip] : null, ['RETURN TO GLADE', A.respawn], [lobby ? 'LEAVE LOBBY' : 'MAIN MENU', A.leave, '#5f3a34']].filter(Boolean);
    rows.forEach(([t, act, colour = '#8a5a45'], i) => this.button({ text: t, x: 0, y: 0.25 - i * 0.125, w: 0.62, h: 0.105, colour, act }));
  }
  /** After dying. */
  over() {
    const A = this.actions, r = A.result(); this.board(1.02, 1.0, -0.06);
    this.text('The worms got you', 0, 0.3, 0.92, 0.15, { size: 0.72, ink: '#ff6a50' });
    this.text('', 0, 0.08, 0.92, 0.26, { lines: [`You reached phase ${r.phase}${r.best ? '. Your best yet!' : ''}`, `${r.kills} worms killed, ${r.rips} ripped apart`, `${r.earned} worm money earned`], size: 0.66 });
    this.button({ text: 'TRY AGAIN', x: 0, y: -0.16, w: 0.82, h: 0.17, size: 0.66, colour: '#c2281c', pulse: true, act: A.play });
    this.button({ text: 'UPGRADE', x: -0.21, y: -0.34, w: 0.4, h: 0.13, colour: '#b5792a', act: () => { this.tab = 'weapons'; this.show('shop'); } });
    this.button({ text: 'MAIN MENU', x: 0.21, y: -0.34, w: 0.4, h: 0.13, colour: '#5f3a34', act: () => this.show('main', 'main') });
  }
  settings() {
    this.board(1.16, 1.14, -0.06); this.text('Settings', 0, 0.43, 0.6, 0.1, { size: 0.78 }); let y = 0.33;
    for (const k in SLIDERS) {
      const [name, lo, hi] = SLIDERS[k], put = (v) => { setSetting(k, Math.round(Math.min(hi, Math.max(lo, v)) * 20) / 20); bar.tex.redraw(); };
      this.text(name, -0.28, y, 0.52, 0.075, { size: 0.55, align: 'left' });
      this.button({ text: '−', x: 0.05, y, w: 0.08, h: 0.08, size: 0.8, act: () => put(settings[k] - (hi - lo) / 8 - 0.001) });
      const bar = this.button({ id: k, text: () => Math.round(settings[k] * 100) + '%', x: 0.28, y, w: 0.34, h: 0.08, colour: '#5a3a30', size: 0.42, fill: () => (settings[k] - lo) / (hi - lo), act: (u) => put(lo + (hi - lo) * Math.min(1, Math.max(0, (u - 0.06) / 0.88))) });
      this.button({ text: '+', x: 0.51, y, w: 0.08, h: 0.08, size: 0.8, act: () => put(settings[k] + (hi - lo) / 8 + 0.001) }); y -= 0.098;
    }
    for (const k in CYCLES) { this.text(CYCLES[k], -0.28, y, 0.52, 0.075, { size: 0.55, align: 'left' }); const b = this.button({ id: k, text: () => OPTIONS[k][settings[k]], x: 0.28, y, w: 0.54, h: 0.08, size: 0.52, act: () => { setSetting(k, (settings[k] + 1) % OPTIONS[k].length); b.tex.redraw(); } }); y -= 0.098; }
    y -= 0.03; const main = this.context === 'main';
    this.button({ text: 'RE-CENTRE HEADSET', x: main ? -0.27 : -0.37, y, w: main ? 0.5 : 0.34, h: 0.1, act: this.actions.recentre });
    this.button({ text: 'BACK', x: main ? 0.27 : 0, y, w: main ? 0.5 : 0.34, h: 0.1, colour: '#c2281c', act: () => this.show(main ? 'main' : 'pause') });
    if (!main) this.button({ text: 'MAIN MENU', x: 0.37, y, w: 0.34, h: 0.1, colour: '#5f3a34', act: this.actions.leave });
  }
  /** Tap something to look at it; nothing is spent until the big button is pressed. */
  shop() {
    const A = this.actions, look = A.look(), gear = this.tab === 'weapons' || this.tab === 'body', money = () => A.money(); this.board(1.3, 1.08, -0.03);
    this.button({ id: 'purse', text: () => String(money()), coin: () => true, x: -0.055, y: -0.44, w: 0.33, h: 0.11, size: 0.6, colour: '#3c221d', act: () => {} });
    Object.keys(TABS).forEach((k, i) => this.button({ text: TABS[k], x: -0.52 + i * 0.208, y: 0.42, w: 0.2, h: 0.1, size: 0.48, colour: k === this.tab ? '#c2281c' : '#5a3a30', act: () => { this.tab = k; this.pick = null; this.show('shop'); } }));
    this.button({ text: 'BACK', x: 0.36, y: -0.44, w: 0.44, h: 0.11, act: () => this.show(this.context === 'pause' ? 'pause' : 'main') }); gear ? this.#gear(money) : this.#clothes(look, money);
    this.model ??= (() => { const m = new Monkey(look); this.stand.add(m.group); this.stand.position.set(-0.42, 0.1, 0.2); this.stand.scale.setScalar(0.6); m.pose = { head: new THREE.Vector3(), q: new THREE.Quaternion(), hands: [new THREE.Vector3(), new THREE.Vector3()], quats: [new THREE.Quaternion(), new THREE.Quaternion()], fingers: [[0, 0, 0], [0, 0, 0]] }; this.rack = new THREE.Mesh(undefined, new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#8a8a90', shininess: 40, emissive: '#15100e' })); this.stand.add(this.rack); return m; })();
    this.refresh();
  }
  #gear(money) {
    const list = Object.keys(this.tab === 'weapons' ? WEAPONS : BODY); if (!list.includes(this.pick)) this.pick = list[0]; const cost = () => nextCost(this.pick, level(this.pick));
    list.forEach((id, i) => this.button({ id, text: GEAR[id].name, x: -0.052 + (i % 3) * 0.256, y: 0.29 - Math.floor(i / 3) * 0.128, w: 0.245, h: 0.117, note: () => level(id) ? { text: level(id) >= MAX_LEVEL ? 'Top level' : `Level ${level(id)}` } : { text: String(GEAR[id].price), coin: true }, mark: () => this.pick === id, act: () => { this.pick = id; this.refresh(); } }));
    this.panelText(0.204, -0.04, 0.757, 0.27, (g, W, H) => {
      const it = GEAR[this.pick], lv = Math.max(1, level(this.pick)), more = level(this.pick) > 0 && lv < MAX_LEVEL, rows = Object.entries(it.stats), px = 40; g.fillStyle = 'rgba(20,9,7,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill(); g.textAlign = 'left'; g.fillStyle = '#ffd9b8'; let p = 38; g.font = FONT(p); const m = g.measureText(it.blurb).width; if (m > W - 48) g.font = FONT(p * (W - 48) / m); g.fillText(it.blurb, 24, 40);
      rows.forEach(([k, a], i) => { const y = 98 + i * 52, top = a[MAX_LEVEL - 1]; g.font = FONT(px); g.fillStyle = '#f0c8a8'; g.textAlign = 'left'; g.fillText(STAT_NAMES[k], 24, y); const x = W * 0.42, w = W * 0.3; g.fillStyle = '#3a1a14'; g.fillRect(x, y - 13, w, 24); if (more) { g.fillStyle = '#ffd35a'; g.fillRect(x, y - 13, w * a[lv] / top, 24); } g.fillStyle = '#d8362a'; g.fillRect(x, y - 13, w * a[lv - 1] / top, 24); const now = String(a[lv - 1]); g.fillStyle = '#fff0dc'; g.fillText(now, x + w + 18, y); if (more) { g.font = FONT(px * 0.85); g.fillStyle = '#ffd35a'; const n = g.measureText(now).width * 1.18; g.fillText(`+${+(a[lv] - a[lv - 1]).toFixed(2)}`, x + w + 26 + n, y); } });
    });
    this.button({ id: 'buy', text: () => cost() === null ? 'TOP LEVEL' : cost() > money() ? `${cost() - money()} MORE NEEDED` : level(this.pick) ? `UPGRADE FOR ${cost()}` : `BUY FOR ${cost()}`, coin: () => cost() !== null, tint: () => cost() === null || cost() > money() ? '#4d3a36' : '#c2281c', x: 0.204, y: -0.28, w: 0.757, h: 0.14, size: 0.56, act: () => { const r = this.actions.upgrade(this.pick); r === 'bought' ? this.audio.fanfare() : this.audio.deny(); this.refresh(); } });
  }
  #clothes(look, money) {
    this.pick ??= look[this.tab];
    CATALOGUE[this.tab].forEach((item, i) => this.button({ id: item.id, text: item.name, x: -0.052 + (i % 3) * 0.256, y: 0.29 - Math.floor(i / 3) * 0.128, w: 0.245, h: 0.117, colour: item.c || (item.pad && item.skin) || '#8a5a45',
      note: () => this.actions.look()[this.tab] === item.id ? { text: 'wearing' } : owns(this.tab, item.id) ? { text: 'yours', ink: '#fff3d6' } : { text: String(item.price), coin: true }, mark: () => this.pick === item.id, act: () => { this.pick = item.id; this.refresh(); } }));
    const it = () => find(this.tab, this.pick), worn = () => this.actions.look()[this.tab] === this.pick, mine = () => owns(this.tab, this.pick), short = () => it().price - money();
    this.button({ id: 'buy', text: () => worn() ? 'WEARING IT' : mine() ? 'WEAR IT' : short() > 0 ? `${short()} MORE NEEDED` : `BUY FOR ${it().price}`, coin: () => !worn() && !mine(), tint: () => worn() || !mine() && short() > 0 ? '#4d3a36' : '#c2281c', x: 0.204, y: -0.28, w: 0.757, h: 0.14, size: 0.56, act: () => { if (worn()) return; const r = this.actions.choose(this.tab, this.pick); r === 'poor' ? this.audio.deny() : r === 'bought' ? this.audio.fanfare() : this.audio.chime(2); this.refresh(); } });
  }
  refresh() {
    for (const b of this.buttons) b.refresh(); for (const t of this.live) t.redraw(); if (this.page !== 'shop' || !this.model) return; const arms = this.tab === 'weapons', look = this.actions.look(); this.model.group.visible = !arms; this.rack.visible = arms; this.model.setLook(KINDS.includes(this.tab) ? { ...look, [this.tab]: this.pick } : look);
    if (arms && this.shown !== this.pick) { this.shown = this.pick; this.models ??= {}; const g = this.models[this.pick] ??= MODELS[this.pick]().center(); g.computeBoundingSphere(); this.rack.geometry = g; this.rack.scale.setScalar(0.33 / g.boundingSphere.radius); }
  }
  #turntable(dt) {            // the little model shows off whichever part is being shopped for
    const m = this.model, P = m.pose, t = this.clock += dt, tab = this.tab, k = Math.min(1, dt * 6); if (tab === 'weapons') { this.stand.scale.setScalar(0.6); this.stand.position.y = 0.0; this.rack.rotation.set(Math.sin(t * 0.7) * 0.15, Math.PI / 2 + Math.sin(t * 0.6) * 0.9, 0.35, 'YXZ'); return; }
    const size = { fur: 0.6, hat: 0.7, face: 0.84, hands: 0.72, body: 0.62 }[tab], up = { fur: 0.12, hat: 0.02, face: 0.08, hands: 0.16, body: 0.14 }[tab];
    this.stand.scale.setScalar(this.stand.scale.x + (size - this.stand.scale.x) * k); this.stand.position.y += (up - this.stand.position.y) * k;
    const yaw = Math.PI + Math.sin(t * 0.8) * { fur: 0.9, hat: 0.9, face: 0.75, hands: 0.15, body: 0.5 }[tab], X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0); P.q.setFromAxisAngle(Y, yaw); P.head.set(0, Math.sin(t * 1.7) * 0.008, 0);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, show = tab === 'hands' || tab === 'body' && this.pick === 'rip', beat = tab === 'body' && this.pick === 'hide', goal = show ? new THREE.Vector3(s * 0.2, -0.27 + Math.sin(t * 1.3 + i) * 0.015, -0.3) : beat ? new THREE.Vector3(s * 0.07, -0.27, -0.2 - 0.12 * Math.max(0, Math.sin(t * 9 + i * Math.PI))) : new THREE.Vector3(s * 0.23, -0.44 + Math.sin(t * 1.7 + i) * 0.01, -0.1); goal.applyAxisAngle(Y, yaw); P.hands[i].lerp(goal, m.ready ? Math.min(1, dt * (beat ? 20 : 6)) : 1);
      P.quats[i].copy(P.q).multiply(new THREE.Quaternion().setFromAxisAngle(X, show ? 1.25 : beat ? 0.5 : -0.9)); const f = P.fingers[i]; for (const n of [0, 1, 2]) f[n] = beat ? 1 : show ? Math.min(1, Math.max(0, Math.sin(t * 1.6 - n * 0.55 + i * 1.6) * 0.9 + 0.35)) : 0.2;
    }
    m.ready = true; m.update(P.head, P.q, P.hands, P.quats, P.fingers, dt);
  }
  credits() {
    this.board(1.06, 0.86, -0.06);
    this.text('', 0, 0.02, 0.98, 0.6, { lines: [{ text: 'Sworm', size: 0.95 }, 'Design, code, worms and sound', 'built with Claude', 'Arm movement inspired by Gorilla Tag', 'three.js, PeerJS (MIT)  ·  Lilita One (SIL OFL)', 'Forest scans by Poly Haven (CC0)', 'Splatters by Dino0040, ExileGL and cron (CC0)', save.best ? `Best phase so far: ${save.best}` : 'No worms were harmed. Yet.', `${NOTICE}. All rights reserved.`], size: 0.55 });
    this.button({ text: 'BACK', x: 0, y: -0.38, w: 0.5, h: 0.11, colour: '#c2281c', act: () => this.show('main') });
  }

  /** pointers: [{ origin, dir, tip, down, haptic, poke }] in world space */
  update(dt, pointers) {
    if (!this.page) return; const inv = this.root.matrixWorld.clone().invert(), o = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3(); let fire = null;
    for (const b of this.buttons) b.over = false;
    this.lasers.forEach((L, i) => {
      const k = pointers[i]; L.l.visible = L.dot.visible = false; if (!k) { L.over = null; return; } let over = null, u = 0;
      if (k.poke) { p.copy(k.tip).applyMatrix4(inv); for (const b of this.buttons) { const x = p.x - b.x, y = p.y - b.y; if (Math.abs(x) < b.w / 2 && Math.abs(y) < b.h / 2 && p.z < 0.16 && p.z > -0.12) { over = b; u = x / b.w + 0.5; if (p.z > 0.075) b.armed[i] = true; else if (b.armed[i] && p.z < 0.058) { b.armed[i] = false; fire = [b, u, k]; } } else if (p.z > 0.09) b.armed[i] = true; else if (p.z < 0.058) b.armed[i] = false; } }
      if (!over) {
        o.copy(k.origin).applyMatrix4(inv); d.copy(k.dir).transformDirection(inv);
        if (d.z < -1e-3 && o.z > 0.06) { const t = (0.055 - o.z) / d.z; p.copy(o).addScaledVector(d, t); if (t < 6) { for (const b of this.buttons) if (Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.y - b.y) < b.h / 2) { over = b; u = (p.x - b.x) / b.w + 0.5; }
          if (k.poke && (over || Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8)) { p.applyMatrix4(this.root.matrixWorld); L.l.geometry.setFromPoints([k.origin, p]); L.dot.position.copy(p); L.l.visible = L.dot.visible = true; } } }
        if (over && k.down && !L.down) fire = [over, u, k];
      }
      L.down = k.down; if (over) over.over = true; if (over !== L.over) { L.over = over; if (over) { this.audio.hover(); k.haptic?.(0.15, 12); } }
    });
    for (const b of this.buttons) b.animate(dt); if (this.page === 'shop') this.#turntable(dt);
    if (fire) { const [b, u, k] = fire; b.press = 1; this.audio.click(); k.haptic?.(0.6, 35); b.act(u); }
  }
}
