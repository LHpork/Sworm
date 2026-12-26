import * as THREE from 'three';
import { buildLayout } from './layout.js';
import { buildForest } from './forest.js';
import { makeTextures, loadPictures } from './textures.js';
import { Locomotion } from './locomotion.js';
import { Monkey } from './avatar.js';
import { loadArms } from './arms.js';
import { loadApe } from './ape.js';
import { save, choose, upgrade, lookFor, onPurse } from './shop.js';
import { XRInput, FlatInput, heading } from './input.js';
import { Menu, FRONT, loadPacks } from './menu.js';
import { Till } from './till.js';
import { Waiting } from './waiting.js';
import { Game } from './game.js';
import { Audio } from './audio.js';
import { Net } from './net.js';
import { BOSS_EVERY } from './phases.js';
import { cleanCode, CODE } from './lobby.js';
import { settings, onSetting, setSetting, OPTIONS } from './settings.js';
import { heightAt } from './terrain.js';

const note = document.getElementById('note'), $ = (id) => document.getElementById(id), Y = new THREE.Vector3(0, 1, 0);
const DOWN = 8;            // seconds out of a shared fight after dying
const APP = new URLSearchParams(location.search).get('app');      // how Sworm was started: 'quest' from the icon of the store's app, '' from the icon of the installed website, null from the website itself
const paint = () => new Promise((r) => setTimeout(r, 20)); let steps = 0, waiting = null; const stage = async (t) => { $('stage').textContent = t; waiting?.say(t, ++steps / 6); await paint(); };

async function boot() {
  const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
  const scene = new THREE.Scene(), rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(72, 1, 0.06, 500); rig.add(camera); scene.add(rig);
  // Started from an icon: VR is already beginning (see index.html), and the forest is made while the player waits in the dark.
  let made = false, over = false; const scale = () => renderer.xr.setFramebufferScaleFactor([0.8, 1, 1.2][settings.graphics]);
  const early = window.early?.then(async (s) => { if (!s) return null; s.addEventListener('end', () => { over = true; }); scale(); await renderer.xr.setSession(s); if (!made) { waiting = new Waiting(renderer); renderer.setAnimationLoop(waiting.frame); } return s; }).catch(() => null);
  await stage('Carving the signs');
  try { const f = new FontFace('Lilita One', 'url(assets/lilita-one.woff2)'); document.fonts.add(await f.load()); } catch { /* falls back to a system font */ }
  const titleFont = await (await fetch('assets/title-font.json')).json(), weapons = loadArms().catch((e) => console.warn('The weapons could not load:', e)), ape = loadApe().catch((e) => console.warn('The monkey could not load:', e)), T = await loadPictures(makeTextures());
  await stage('Sharpening the machete'); await weapons; await stage('Waking the monkeys'); await ape; await stage('Growing dead trees'); const L = buildLayout();
  await stage('Putting out the sun'); const forest = buildForest(L, T, scene); renderer.xr.enabled = false; forest.bake(renderer); renderer.xr.enabled = true;

  const world = L.world, loco = new Locomotion(world), audio = new Audio(), net = new Net(scene), me = new Monkey(lookFor(), { local: true }); scene.add(me.group);
  const xrIn = new XRInput(), flatIn = new FlatInput(canvas), game = new Game(L, T, scene, audio, (i, k, ms) => input.haptic(i, k, ms)); net.attach(game); let input = flatIn, session = null, state = 'menu', busy = false, turned = false, menuHeld = false, lag = 0, start = save.checkpoint, bestBefore = save.best;

  // Darkness around and in front of the eyes: fades and the comfort vignette.
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { fade: { value: 1 }, ring: { value: 0 }, pain: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; uniform float fade,ring,pain; void main(){ float a=acos(clamp(-normalize(d).z,-1.,1.)); float v=ring*smoothstep(1.15-ring*.65,1.4-ring*.62,a); float r=pain*smoothstep(.25,1.05,a); gl_FragColor=vec4(mix(vec3(.015,.008,.01),vec3(.5,.0,.0),r*(1.-max(fade,v))),max(max(fade,v),r*.85)); }' }));
  veil.renderOrder = 100; veil.frustumCulled = false; camera.add(veil); const uni = veil.material.uniforms;
  let fadeTo = 0; const fade = (to) => new Promise((res) => { fadeTo = to; const w = () => Math.abs(uni.fade.value - to) < 0.02 ? res() : setTimeout(w, 16); w(); });

  const SEAT = new THREE.Vector3(0, heightAt(0, 34) + 1.55, 34), MENU_AT = new THREE.Vector3(0, SEAT.y - 0.12, 34 - 1.12);
  const seat = () => { const s = input.state; SEAT.z = 34 + (input === flatIn && innerWidth < innerHeight ? 0.75 : 0); loco.headLocal.copy(s.head); loco.teleport(SEAT, input === xrIn ? -heading(s.headQuat) : 0); };
  function sitDown(page = 'main') { state = 'menu'; net.leave(); game.end(); seat(); menu.place(MENU_AT, 0); menu.show(page, page); $('touch').hidden = true; document.exitPointerLock?.(); hint(); }
  function drop(index = 0) { const s = L.spawns[(index || 0) % L.spawns.length], st = input.state; flatIn.yaw = s.yaw; flatIn.pitch = 0; if (input === flatIn) st.headQuat.identity(); put(s.p, s.yaw); }
  /** Puts the player down at a place, looking along yaw, wherever the real head and hands are just now. ahead: from then on this counts as straight ahead, together with every turn of the stick. */
  let ahead = 0; function put(at, yaw) { const st = input.state; ahead = yaw; loco.headLocal.copy(st.head); st.hands.forEach((h, i) => { loco.hands[i].local.copy(h.pos); loco.hands[i].grip = h.grip; }); loco.teleport(at, yaw - heading(st.headQuat)); }
  /** Somebody held the Meta button to look straight ahead again. On a menu that is where the menu is; in the forest you stay where you are and look the way you came in. */
  function straight() { if (state === 'menu') { seat(); return; } put(loco.head.clone(), ahead); game.jumped(loco, true); if (state === 'pause') placePause(); }
  const once = (f) => async (...a) => { if (busy) return; busy = true; try { await f(...a); } finally { busy = false; } };
  const starts = () => { const l = [1]; for (let n = BOSS_EVERY + 1; n <= save.checkpoint; n += BOSS_EVERY) l.push(n); return l; };
  /** Out of a shared fight for a moment, then back in the glade while the others hold on. */
  async function fallen() {
    state = 'dead'; $('touch').hidden = true; for (let n = DOWN; n > 0; n--) { game.toast(`You are down. Back in ${n}`, 1.2); await new Promise((r) => setTimeout(r, 1000)); if (state !== 'dead' || !net.on) return; }
    await fade(1); if (state !== 'dead' || !net.on) return; drop(net.slot); game.revive(); net.act('back', { pos: loco.head.toArray() }); state = 'play'; $('touch').hidden = !(input === flatIn && matchMedia('(pointer: coarse)').matches); hint(); fadeTo = 0;
  }
  let code = '';
  const online = (kind) => async () => {           // find or make a lobby, then play in it
    if (busy) return; menu.show('wait'); const ok = await net.go(kind, kind === 'match' ? 'EMH'[settings.mode] : code); if (!ok) { if (state === 'menu' && menu.page === 'wait') menu.show(kind === 'enter' ? 'code' : 'online'); return; } if (state !== 'menu') { net.leave(); return; }
    await actions.play({ shared: true, guest: !net.host, start: kind === 'create' ? start : 1 });
  };
  // ---- real money ----------------------------------------------------------
  const till = new Till({ app: APP === 'quest', told: (id, late) => menu.gift(id, late), changed: () => menu.news() });
  /** A browser only lets a store open its window straight after a real press: a click, or a trigger that is let go. So wait for one, ten seconds at most. still(): is the player still looking at it? */
  let ready = null, keep = false; const press = (real) => { const w = ready; ready = null; w?.(real); }; addEventListener('pointerup', () => press(true));
  const pay = (id, still) => new Promise((done) => { const go = async (real) => { if (!real || !still()) { done('left'); return; } const how = await till.buy(id); if (keep) enterVR(); done(how); }; press(false); if (navigator.userActivation?.isActive) go(true); else { ready = go; setTimeout(() => { if (ready === go) press(false); }, 10000); } });      // keep: the store's window put an end to VR, so go back in, to where we were

  // ---- talking -------------------------------------------------------------
  let thumb = 0, outside = false; net.inVR = () => !!session;
  /** Can the browser only open the microphone after a question that nobody would see in VR? */
  const unseen = async () => !!session && await net.mic.may() === 'prompt';
  /** We came out of VR for the browser's question. Now it is answered, or not wanted any more. */
  const goBack = () => { if (!outside) return; outside = false; vr.hidden = false; enterVR(); };
  /** Switches our microphone on or off, and says whether it is on. The first time the browser asks for it in a window of its own. For that moment we come out of VR, and then go back in to where we were. */
  async function mic(on) {
    if (!on) { net.mic.why = ''; net.mic.close(); setSetting('mic', 0); goBack(); return false; } const out = await unseen(); net.asking = true; if (out) { outside = vr.hidden = true; await session.end().catch(() => {}); note.textContent = 'Choose Allow, so that the others can hear you'; note.hidden = false; }
    const ok = await net.mic.open(); net.asking = false; setSetting('mic', ok ? 1 : 0); goBack(); return ok;
  }
  /** Without a menu: hold the right stick in for half a second, or press V. */
  async function flick() { const on = !net.heard; if (on && await unseen()) { game.toast('Open the menu to switch your microphone on', 3); return; } const ok = await mic(on); game.toast(ok ? '{m} The others can hear you' : on ? '{n} No microphone' : '{n} Nobody can hear you', 2); }

  const actions = {
    till, pay, mic, unseen, heard: () => net.heard, voice: () => net.mic.level, silent: () => net.mic.why, canTalk: () => net.mic.able, crowd: () => net.crowd(), mute: (slot, yes) => net.voice.mute(slot, yes), inStore: APP === 'quest',
    online, code: () => code, type: (c) => { code = c ? cleanCode(code + c) : code.slice(0, -1); net.problem = ''; }, full: () => code.length === CODE, problem: () => net.problem, stopLooking: () => { net.leave(); menu.show('online'); }, lobby: () => net.on ? net.text() : '', votes: () => net.votes(), vote: () => { net.vote(); actions.resume(); },
    play: once(async (lobby) => { if (!lobby?.shared) { lobby = undefined; net.leave(); } await fade(1); if (lobby && !net.on) { fadeTo = 0; menu.show('online'); return; } menu.hide(); state = 'play'; bestBefore = save.best; drop(net.slot); game.flat = input === flatIn ? flatIn : null; game.begin(lobby?.start ?? start, { ...(lobby && { shared: true, guest: !net.host }), mode: OPTIONS.mode[settings.mode] }); net.playing = !!lobby; $('touch').hidden = !(input === flatIn && matchMedia('(pointer: coarse)').matches); hint(); fadeTo = 0; game.toast(lobby ? (net.size > 1 ? `${net.size} players in this lobby` : net.lobby?.open ? 'You are first here. Others can join any time' : `Lobby code  ${net.lobby?.code}`) : input === xrIn ? 'Something is moving. Grab a weapon from your hips' : 'Something is moving in the dark', 4.5); if (lobby && settings.mic >= 0) { game.tell(net.heard ? '{m} The others can hear you' : '{n} Your microphone is off', 2.5); if (net.heard && (session || !matchMedia('(pointer: coarse)').matches)) game.tell(session ? 'Hold the right stick in to go silent' : 'Press V to go silent', 2.5); } }),
    resume: () => { menu.hide(); state = 'play'; $('touch').hidden = !(input === flatIn && matchMedia('(pointer: coarse)').matches); hint(); },
    leave: once(async () => { await fade(1); sitDown(); fadeTo = 0; }),
    respawn: once(async () => { await fade(1); drop(net.slot); actions.resume(); fadeTo = 0; }),
    mode: () => OPTIONS.mode[settings.mode], setMode: (m) => setSetting('mode', OPTIONS.mode.indexOf(m)),
    quit: async () => { await session?.end(); if (APP !== null) close(); },
    recentre: () => { if (menu.context === 'main') seat(); else { flatIn.pitch = 0; placePause(); } },
    look: () => lookFor(net.slot), money: () => save.money, hearts: () => save.hearts, total: () => save.total, used: (id) => save.used[id] || 0, carrying: () => save.carry, upgrade, starts, startAt: () => start, nextStart: () => { const l = starts(); start = l[(l.indexOf(start) + 1) % l.length]; },
    waiting: () => game.fight.state === 'break', skip: () => { game.fight.skip(); actions.resume(); }, result: () => ({ ...game.fight, best: game.fight.phase > bestBefore }),
    choose: (kind, id) => { Object.assign(save.look, lookFor(net.slot)); return choose(kind, id); },
    inXR: () => !!session,
  };
  game.onDead = async () => { if (net.on) { fallen(); return; } state = 'dead'; $('touch').hidden = true; await new Promise((r) => setTimeout(r, 900)); if (state !== 'dead') return; await fade(1); start = Math.max(...starts()); sitDown('over'); fadeTo = 0; };
  const menu = new Menu(scene, T, titleFont, actions, audio); /* on a wide screen the line at the bottom would lie over the longer pages; but whoever came out of VR for a question needs the button to go back in */ menu.onShow = (page) => { $('top').classList.toggle('away', !!page && page !== 'main' && !keep); if (net.trying !== (page === 'voices')) { net.trying = page === 'voices'; net.talk(); } const paused = page && state === 'pause'; for (const o of [me.skin, me.fur]) o.renderOrder = paused ? FRONT + 2 : 0; if (paused && !session) placePause(); };
  net.onChange = () => { if (menu.page === 'pause' && net.on || menu.page === 'online') menu.refresh(); else if (menu.page === 'voices') menu.show('voices'); };
  /** At arm's length, or as close as the tree in front of you makes it: smaller then, so that it looks the same. On a screen it is made small enough to fit: the short pause page needs less room than the wide ones. */
  function room(f) { const p = new THREE.Vector3(); for (const d of [0.72, 0.63, 0.54]) if ([[0, 0], [-0.4, 0.3], [0.4, 0.3], [-0.4, -0.4], [0.4, -0.4], [0, 0.45], [0, -0.6]].every(([x, y]) => world.dist(...p.copy(f).multiplyScalar(d).add(loco.head).add({ x: -f.z * x * d / 0.72, y: (y - 0.06) * d / 0.72, z: f.x * x * d / 0.72 }).toArray()) > 0.03)) return d; return 0.45; }
  function placePause() { const q = input.state.headQuat, a = loco.yaw + heading(q), f = new THREE.Vector3(0, 0, -1).applyAxisAngle(Y, a), away = session ? room(f) : 0.72, tall = 0.72 * Math.tan(camera.fov * Math.PI / 360), size = session ? away / 0.72 : Math.min(1, tall / 0.72, tall * camera.aspect / (menu.page && menu.page !== 'pause' ? 0.82 : 0.5)); menu.place(f.multiplyScalar(away).add(loco.head).add(new THREE.Vector3(0, -0.06 * size, 0)), a, size); }
  function pause() { state = 'pause'; loco.vel.set(0, 0, 0); placePause(); menu.show('pause', 'pause'); game.quiet(); document.exitPointerLock?.(); $('touch').hidden = true; hint(); }
  let hintTimer = 0;
  function hint() { const el = $('hint'); el.hidden = !!session || state !== 'play'; note.hidden = state !== 'menu'; clearTimeout(hintTimer); hintTimer = setTimeout(() => { el.hidden = true; }, 14000); const coarse = matchMedia('(pointer: coarse)').matches; el.textContent = state === 'play' ? (coarse ? 'Pad swings your arms, drag to look. Hold Grab near a worm, then hold Attack to rip it apart.' : 'WASD swings your arms · Space jumps · left mouse attacks · 1 to 6 or wheel changes weapon · hold right mouse to grab a worm, then left mouse to rip it · R reloads · M for menu') : ''; }

  const ratio = () => Math.min(devicePixelRatio, [1, 1.5, 2][settings.graphics]);
  onSetting((k, v) => { if (k === 'graphics') { forest.quality(v); renderer.shadowMap.needsUpdate = v > 0; if (!renderer.xr.isPresenting) renderer.setPixelRatio(ratio()); renderer.xr.setFoveation([1, 0.8, 0.4][v]); } });

  loco.onEvent = (e, h) => {
    const i = loco.hands.indexOf(h);
    if (e === 'touch') { const s = Math.min(9, h.speed); audio.surface(h.surface.mat.name, h.pos, s); input.haptic(i, Math.min(1, 0.15 + s * 0.12), 18 + s * 5); }
    if (e === 'grab') { audio.grab(h.pos); input.haptic(i, 0.5, 30); }
    if (e === 'bounce') { audio.bounce(h.pos); input.haptic(0, 0.8, 90); input.haptic(1, 0.8, 90); }
  };
  const dress = () => { const look = lookFor(net.slot), key = JSON.stringify(look); if (key !== me.key) { me.key = key; me.setLook(look); } net.wear(look); };
  let worn = ''; onPurse(() => { const k = JSON.stringify(save.look); if (k !== worn) { worn = k; dress(); } }); net.onOnline = dress; dress();

  // ---- entering VR -------------------------------------------------------
  const vr = $('vr');
  /** Puts the game into a VR session that has begun: just now, or long before, when Sworm was started from its icon. */
  function adopt(s) {
    s.addEventListener('end', () => { session = null; input = flatIn; $('ui').hidden = false; camera.position.set(0, 0, 0); camera.quaternion.identity(); if (till.paying || net.asking) { keep = true; $('top').classList.remove('away'); } else sitDown(); setTimeout(resize, 0); });
    s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible' && state === 'play') pause(); audio.still(s.visibilityState === 'hidden'); net.mic.still(s.visibilityState === 'hidden'); });   // headset menu opened, or headset taken off
    s.addEventListener('select', () => { audio.start(); press(true); }); xrIn.bind(s); if (s.supportedFrameRates?.includes(72)) s.updateTargetFrameRate(72).catch(() => {});      // steady is better than quick: with 90 a second there is a third less time for each picture, and one that comes too late halves it to 45
    session = s; input = xrIn; xrIn.fresh = true; $('ui').hidden = true; uni.fade.value = 1; fadeTo = 0;
  }
  async function enterVR() {
    audio.start(); try { scale(); const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: APP === null ? ['hand-tracking'] : [] }); await renderer.xr.setSession(s); adopt(s); }
    catch (e) { note.textContent = keep ? 'Press Enter VR to go on where you were' : APP !== null ? 'Press Enter VR to play' : 'VR could not start: ' + e.message; }
  }
  vr.onclick = enterVR;
  const check = async () => { let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-vr'); } catch { /* blocked by the host page */ } vr.hidden = !ok; note.textContent = ok ? '' : 'Screen preview. Open this page in your headset’s browser to play in VR.'; };
  navigator.xr?.addEventListener?.('devicechange', check); await check();
  document.addEventListener('visibilitychange', () => { if (session) return; if (document.hidden && state === 'play') pause(); audio.still(document.hidden); net.mic.still(document.hidden); }); addEventListener('pointerdown', () => audio.start()); addEventListener('keydown', () => audio.start());
  for (const [id, f] of [['gl', (v) => { flatIn.hold[0] = v; }], ['gr', (v) => { flatIn.fire = v; }]]) { const b = $(id); b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); f(true); }; b.onpointerup = b.onpointercancel = () => f(false); }
  { const b = $('jump'); b.onpointerdown = (e) => { e.preventDefault(); flatIn.keys.add('Space'); setTimeout(() => flatIn.keys.delete('Space'), 60); }; $('pause').onclick = () => { flatIn.menuTap = true; }; $('swap').onclick = () => { flatIn.cycle = 1; };
    const p = $('pad'), move = (e) => { const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; flatIn.pad = [x, y]; p.style.setProperty('--x', Math.max(-1, Math.min(1, x))); p.style.setProperty('--y', Math.max(-1, Math.min(1, y))); };
    p.onpointerdown = (e) => { p.setPointerCapture(e.pointerId); move(e); }; p.onpointermove = (e) => { if (flatIn.pad) move(e); }; p.onpointerup = p.onpointercancel = () => { flatIn.pad = null; p.style.setProperty('--x', 0); p.style.setProperty('--y', 0); }; }
  function resize() { const w = innerWidth, h = innerHeight; if (session) return; if (!renderer.xr.isPresenting) { renderer.setPixelRatio(ratio()); renderer.setSize(w, h, false); } camera.aspect = w / h; camera.fov = w < h ? 88 : 72; camera.updateProjectionMatrix(); flatIn.aspect = camera.aspect; flatIn.fov = camera.fov; if (state === 'menu' && menu.page) seat(); else if (state === 'pause') placePause(); } addEventListener('resize', resize); resize();

  // ---- the frame -----------------------------------------------------------
  const headQ = new THREE.Quaternion(), rq = new THREE.Quaternion(), eye = new THREE.Vector3(), hp = [new THREE.Vector3(), new THREE.Vector3()], hq = [new THREE.Quaternion(), new THREE.Quaternion()], fingers = [[0, 0, 0], [0, 0, 0]], lastPos = [new THREE.Vector3(), new THREE.Vector3()], fwd = new THREE.Vector3(), up = new THREE.Vector3(), ray = new THREE.Raycaster();
  let last = performance.now(), t = 0, eased = 0;
  function frame(now, xf) {
    const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now; t += dt;
    let s; if (session) { if (!xf) return; s = xrIn.read(xf, renderer.xr.getReferenceSpace()); if (!xrIn.tracked) return; if (xrIn.fresh) { xrIn.fresh = false; if (!keep || state === 'play' || state === 'dead') sitDown(); else if (state === 'pause') placePause(); else { seat(); menu.place(MENU_AT, 0); } keep = false; menuHeld = true; } else if (xrIn.moved) { straight(); s.hands.forEach((h, i) => lastPos[i].copy(h.pos)); } } else s = flatIn.read(dt, loco, state === 'play' || state === 'dead', state === 'pause');

    if (s.menu && !menuHeld && !busy) { if (state === 'play') pause(); else if (state === 'pause') actions.resume(); } menuHeld = s.menu; if (!s.talk || !net.on) thumb = 0; else if (thumb >= 0 && (thumb += dt) > (session ? 0.5 : 0)) { thumb = -1; flick(); }
    const alive = state === 'play' || state === 'dead', flat = session ? null : flatIn;
    if (alive) {
      if (session) { const m = settings.turn, x = Math.abs(s.turn) > 0.6 ? Math.sign(s.turn) : 0; const by = m === 2 ? -x * dt * 2 : m < 2 && x && !turned ? -x * (m ? Math.PI / 4 : Math.PI / 6) : 0; if (by) { loco.turn(by); ahead += by; if (m < 2) game.jumped(loco); } turned = !!x; }
      s.hands.forEach((h, i) => { loco.hands[i].speed = h.pos.distanceTo(lastPos[i]) / dt + loco.vel.length() * 0.5; lastPos[i].copy(h.pos); });
      if (state === 'dead') for (const h of s.hands) h.grip = false; else game.claim(s, loco, dt, flat, me.yaw ?? loco.yaw); loco.update(dt, s);
    } else {                      // seated at a menu: head and hands are free, the body stays put
      loco.headLocal.copy(s.head); loco.toWorld(s.head, loco.head); s.hands.forEach((h, i) => { const H = loco.hands[i]; H.local.copy(h.pos); H.holding = H.touching = false; H.blockGrip = true; H.grip = h.grip; loco.toWorld(h.pos, H.pos); });
    }
    rig.position.copy(loco.rig); rig.rotation.y = loco.yaw; rq.setFromAxisAngle(Y, loco.yaw); headQ.copy(rq).multiply(s.headQuat); eye.copy(loco.head);
    if (!session) { camera.position.copy(s.head); camera.quaternion.copy(s.headQuat); } rig.updateMatrixWorld(true);
    for (const i of [0, 1]) { hp[i].copy(loco.hands[i].pos); hq[i].copy(rq).multiply(s.hands[i].quat); const gun = alive && game.arms.held(i), full = gun || alive && game.swarm.inHand(i); for (const f of [0, 1, 2]) fingers[i][f] = !full ? s.hands[i].fingers[f] : f === 1 && gun ? 0.35 + 0.45 * (s.hands[i].trigger ? 1 : session ? s.hands[i].fingers[1] : 0) : gun ? 0.85 : 0.7; }
    const flatMenu = !session && !alive; me.group.visible = !flatMenu && !(session && xrIn.away);      // no hands of ours behind the headset's own menu
    me.bloody(alive ? game.blood * (settings.gore ? 0.25 : 1) : 0);

    if (alive || state === 'pause' && net.on) game.update(dt, t, { loco, s, quats: hq, headQuat: headQ, bodyYaw: me.yaw ?? loco.yaw, away: !alive });       // in a lobby the fight goes on while you look at a menu
    me.update(eye, headQ, hp, hq, fingers, dt, { world: L.world, holds: alive ? game.arms.holds(session ? null : loco.hands).map((h, i) => h || game.swarm.wrapped(i)) : undefined });      // after the weapons, because the hands go where they are
    if (menu.page) {
      if (session) menu.update(dt, s.hands.map((h, i) => h.active && { origin: loco.toWorld(h.aim, new THREE.Vector3()), dir: new THREE.Vector3(0, 0, -1).applyQuaternion(h.aimQuat).applyQuaternion(rq), tip: me.tip(i), down: h.trigger, poke: true, haptic: (k, ms) => xrIn.haptic(i, k, ms) }));
      else { ray.setFromCamera(flatIn.mouse, camera); menu.update(dt, [{ origin: ray.ray.origin, dir: ray.ray.direction, down: flatIn.takeClick() }]); canvas.style.cursor = menu.buttons.some((b) => b.over) ? 'pointer' : 'default'; }
    }
    if (alive) { game.light(eye, headQ); const d = forest.ease(game.slow, dt, session ? 72 : 60); if (d !== eased) { eased = d; renderer.xr.setFoveation(Math.max([1, 0.8, 0.4][settings.graphics], [0, 0.7, 1, 1][d])); }
      if ((lag += dt) > 0.12) for (const i of [0, 1]) if (loco.hands[i].speed > 1.2 && forest.puffs.some((p) => p.p.distanceTo(hp[i]) < p.r * 0.85)) { audio.rustle(hp[i], Math.min(1, loco.hands[i].speed / 5)); lag = 0; }
    } else { game.light(eye, headQ); game.menuLight(menu.root); }
    net.update(dt, state === 'menu' ? null : { head: eye, hq: headQ, hands: hp, quats: hq, fingers, held: [0, 1].map((i) => game.arms.held(i)?.id || ''), up: game.player.alive, down: game.fight.down, flame: !!game.arms.burning, hp: game.fight.hp / game.fight.maxHp });
    const speed = alive ? loco.vel.length() : 0; audio.setMode(alive ? 'fight' : state); audio.update(eye, fwd.set(0, 0, -1).applyQuaternion(headQ), up.set(0, 1, 0).applyQuaternion(headQ), speed, t);
    uni.fade.value += Math.sign(fadeTo - uni.fade.value) * Math.min(Math.abs(fadeTo - uni.fade.value), dt * 3);
    const ring = session ? [0, 0.6, 1][settings.vignette] * Math.min(1, Math.max(0, speed - 1.2) / 4) : 0; uni.ring.value += (ring - uni.ring.value) * Math.min(1, dt * 7); uni.pain.value = alive ? (state === 'dead' ? 1 : game.pain) : 0; veil.visible = uni.fade.value > 0.005 || uni.ring.value > 0.02 || uni.pain.value > 0.01;
    if (!session && alive && game.shake > 0) { camera.rotateZ(Math.sin(t * 61) * game.shake * 0.018); camera.rotateX(Math.sin(t * 53) * game.shake * 0.014); }   // never in VR, where it would make you sick
    $('dot').hidden = !!session || state !== 'play';
    forest.update(t, eye); renderer.render(scene, camera);
  }
  sitDown(); await stage('Nearly there'); renderer.compile(scene, camera); made = true; renderer.setAnimationLoop(frame); waiting?.done();
  if (APP !== null && !vr.hidden) (early || Promise.resolve()).then((s) => s && !over ? adopt(s) : enterVR());
  requestAnimationFrame(() => { $('load').classList.add('gone'); $('ui').hidden = !!session; });
  loadPacks().then(() => { if (menu.page === 'shop') menu.refresh(); }); till.open(); navigator.storage?.persist?.().catch(() => {});      // what was paid for while we were away, and please keep our saved game
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  // A window for tests and curious developers.
  window.sworm = { save, loco, menu, till, net, game, forest, renderer, scene, camera, L, settings, flatIn, get state() { return state; }, get inXR() { return !!session; }, me };
}
boot().catch((e) => { console.error(e); $('stage').textContent = 'The forest could not load: ' + e.message; });
