// Two sources, one shape: { head, headQuat, turn, menu, reload, talk,
// hands:[{ pos, quat, aim, squeeze, trigger, grip }] }. grip means "take hold": squeeze or trigger.
// XRInput reads the headset. FlatInput fakes a pair of arms so the very same
// locomotion code can be tried on a screen.
import * as THREE from 'three';
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const blank = () => ({ head: new THREE.Vector3(0, 1.5, 0), headQuat: new THREE.Quaternion(), turn: 0, menu: false, reload: false, talk: false, hands: [0, 1].map((i) => ({ pos: new THREE.Vector3(i ? 0.25 : -0.25, 1.05, -0.3), quat: new THREE.Quaternion(), aim: new THREE.Vector3(), aimQuat: new THREE.Quaternion(), grip: false, squeeze: false, trigger: false, active: false, fingers: [0.2, 0.2, 0.2] })) });

/** Which way a head looks, as a turn to the left from straight ahead. */
export const heading = (q) => { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); return Math.atan2(-f.x, -f.z); };

/** Notices when somebody holds the Meta button to look straight ahead again. The headset then puts its own middle, and its own "ahead", where the head is at that moment.
 *  It should say so, but not every browser does, or not in the very same picture. So the jump itself counts too: quicker than any head, and right into the middle. */
export class Recentre {
  constructor() { this.space = this.was = null; this.said = false; }
  /** Once a picture. at: where the head is (an XRRigidTransform), if that is known. now: in milliseconds. */
  seen(at, space, now = performance.now()) {
    if (space !== this.space) { this.space = space; this.was = null; this.said = false; space?.addEventListener?.('reset', () => { if (space === this.space) this.said = true; }); } if (!at) return false;
    const was = this.was, { x, z } = at.position, yaw = heading(at.orientation); this.was = { x, z, yaw, now }; if (this.said) { this.said = false; return true; } if (!was || Math.hypot(x, z) > 0.12 || Math.abs(yaw) > 0.15) return false;
    const dt = Math.max(1 / 72, (now - was.now) / 1000), turned = Math.abs(Math.atan2(Math.sin(yaw - was.yaw), Math.cos(yaw - was.yaw))); return turned > 15 * dt + 0.05 || Math.hypot(x - was.x, z - was.z) > 4 * dt + 0.03;
  }
}

export class XRInput {
  constructor() { this.state = blank(); this.sources = [null, null]; this.pinch = new Set(); this.centre = new Recentre(); }
  bind(session) { this.pinch.clear(); session.addEventListener('selectstart', (e) => this.pinch.add(e.inputSource)); session.addEventListener('selectend', (e) => this.pinch.delete(e.inputSource)); }
  read(frame, space) {
    const s = this.state, v = frame.getViewerPose(space); if (v) { s.head.copy(v.transform.position); s.headQuat.copy(v.transform.orientation); }
    s.turn = 0; s.menu = s.reload = s.talk = false; this.tracked = !!v; this.moved = this.centre.seen(v?.transform, space); const seen = [false, false], look = frame.session.visibilityState;
    this.away = look === 'visible-blurred' || look === 'hidden';      // the headset's own menu is open, or the headset is off: whatever the hands do now is not meant for us
    for (const src of this.away ? [] : frame.session.inputSources) {
      const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0 || seen[i]) continue;
      const h = s.hands[i], grip = src.gripSpace && frame.getPose(src.gripSpace, space), ray = frame.getPose(src.targetRaySpace, space); if (!grip && !ray) continue;
      seen[i] = true; this.sources[i] = src; const g = grip || ray, r = ray || grip;
      h.quat.copy(r.transform.orientation); h.pos.set(0, 0, -0.03).applyQuaternion(h.quat).add(g.transform.position); h.aim.copy(r.transform.position); h.aimQuat.copy(h.quat); h.active = true;
      const p = src.gamepad, b = p?.buttons, pinch = this.pinch.has(src);
      h.trigger = b?.[0] ? b[0].value > 0.5 : pinch; h.squeeze = b?.[1] ? b[1].value > 0.4 : pinch; h.grip = h.squeeze || h.trigger;
      // Fingers follow the buttons: thumb rests on the stick or face buttons, index on the trigger, the rest on the grip.
      const f = h.fingers; if (b?.length) { f[0] = [3, 4, 5].some((n) => b[n]?.touched || b[n]?.pressed) || b[1]?.value > 0.9 && b[0]?.value > 0.9 ? 1 : 0.05; f[1] = Math.max(b[0]?.value || 0, b[0]?.touched ? 0.18 : 0); f[2] = b[1]?.value || 0; } else { f[0] = f[1] = pinch ? 0.75 : 0.1; f[2] = pinch ? 0.4 : 0.1; }
      if (b?.[4]?.pressed && i === 0 || b?.[5]?.pressed || (i === 0 && b?.[3]?.pressed)) s.menu = true;
      if (i === 1 && b?.[4]?.pressed) s.reload = true; if (i === 1 && b?.[3]?.pressed) s.talk = true;
      if (i === 1 && p) s.turn = p.axes.length > 3 ? p.axes[2] : p.axes[0] || 0;
    }
    for (const i of [0, 1]) if (!seen[i]) { s.hands[i].active = s.hands[i].grip = s.hands[i].squeeze = s.hands[i].trigger = false; this.sources[i] = null; }
    return s;
  }
  haptic(i, k, ms) { try { const a = this.sources[i]?.gamepad?.hapticActuators?.[0]; a?.pulse ? a.pulse(k, ms)?.catch?.(() => {}) : a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k }); } catch { /* optional hardware */ } }
}

const SLOTS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit0: -1, KeyH: -1 };      // two guns, two melees, two gadgets, bare hands
export class FlatInput {
  constructor(el) {
    this.state = blank(); this.keys = new Set(); this.yaw = 0; this.pitch = 0; this.mouse = new THREE.Vector2(9, 9); this.click = false; this.hold = [false, false]; this.fire = false; this.pad = null; this.playing = false; this.jump = 0; this.phase = 0; this.menuTap = false; this.pull = [0, 0];
    this.weapon = undefined; this.held = null; this.melee = null; this.fore = null; this.slot = null; this.cycle = 0; this.grab = [false, false]; this.wormIn = [false, false]; this.seek = () => null; this.swing = 0; this.tear = 0; this.reloadTap = false;
    addEventListener('keydown', (e) => { if (e.code === 'Space') e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); if (e.code === 'KeyM' || e.code === 'Escape') this.menuTap = true; if (e.code in SLOTS) this.slot = SLOTS[e.code]; if (e.code === 'KeyR') this.reloadTap = true; } });      // V is read as it is: see talk
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.hold = [false, false]; this.fire = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('wheel', (e) => { if (this.playing && Math.abs(e.deltaY) > 4 && performance.now() - (this.wheelAt || 0) > 160) { this.wheelAt = performance.now(); this.cycle = Math.sign(e.deltaY); } }, { passive: true });
    const at = (e) => { const r = el.getBoundingClientRect(); this.mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
    let drag = null, last = null; const button = (e, on) => { if (e.button === 2) this.hold[0] = on; else this.fire = on; };
    el.addEventListener('pointerdown', (e) => { at(e); if (!this.playing) { this.click = true; return; } if (e.pointerType === 'mouse') { if (document.pointerLockElement !== el) { try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* drag still works */ } } button(e, true); } drag = e.pointerId; last = [e.clientX, e.clientY]; });
    // Pressing a second mouse button arrives as a move, not a press, so read the buttons directly.
    addEventListener('pointermove', (e) => {
      if (e.target === el) at(e); if (!this.playing) return; const locked = document.pointerLockElement === el; if (e.pointerType === 'mouse' && e.button >= 0) { this.fire = !!(e.buttons & 1); this.hold[0] = !!(e.buttons & 2); }
      if (locked) this.look(e.movementX * 0.0024, e.movementY * 0.0024); else if (drag === e.pointerId && last) { this.look((e.clientX - last[0]) * 0.006, (e.clientY - last[1]) * 0.006); last = [e.clientX, e.clientY]; }
    });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { this.fire = false; this.hold[0] = false; } if (drag === e.pointerId) drag = null; });
    addEventListener('pointercancel', (e) => { if (drag === e.pointerId) drag = null; });
  }
  /** True once per press, so even a tap shorter than a frame counts. */
  takeClick() { const c = this.click; this.click = false; return c; }
  look(x, y) { this.yaw -= x; this.pitch = Math.min(1.45, Math.max(-1.45, this.pitch - y)); }
  read(dt, loco, playing, paused = false) {
    const s = this.state, K = this.keys; this.playing = playing; const pitch = playing ? this.pitch : 0, yaw = playing || paused ? this.yaw : 0, tilt = new THREE.Quaternion().setFromAxisAngle(X, pitch), spin = new THREE.Quaternion().setFromAxisAngle(Y, yaw);
    s.headQuat.copy(spin).multiply(tilt); s.menu = this.menuTap; s.reload = this.reloadTap; s.talk = K.has('KeyV'); this.menuTap = this.reloadTap = false;
    let mx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), mz = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
    if (this.pad) { mx = this.pad[0]; mz = -this.pad[1]; } const run = playing && Math.hypot(mx, mz) > 0.25; if (run) this.phase = (this.phase + dt * 1.9) % 1;
    if (playing && K.has('Space') && this.jump <= 0) this.jump = 1; if (this.jump > 0) this.jump = Math.max(K.has('Space') && this.jump < 0.35 ? 0.01 : 0, this.jump - dt * 2.4);
    // Fire uses the weapon; with a worm in the left hand, or no weapon, the right hand grabs instead.
    const fire = playing && this.fire, both = this.wormIn[0] && this.wormIn[1]; this.grab = [playing && (this.hold[0] || K.has('KeyQ')), playing && (this.hold[1] || K.has('KeyE') || fire && (this.wormIn[0] || !this.weapon || this.grab[1] && !this.held))];
    if (fire && this.melee && this.swing <= 0) this.swing = 1; this.swing = Math.max(0, this.swing - dt * (this.melee?.pace || 2.6)); this.tear = both ? Math.min(1, this.tear + dt * 1.7) : 0;
    const t = new THREE.Vector3(), dir = new THREE.Vector3(mx, 0, -mz).normalize();
    for (const i of [0, 1]) {
      const h = s.hands[i], side = i ? 1 : -1, held = loco.hands[i].holding, grab = this.grab[i], armed = i === 1 && !!this.held && !grab; h.active = true; h.trigger = armed && fire && !this.melee; h.grip = h.squeeze = grab; let snap = 14, local = true, bend = grab ? 0.5 : run || this.jump ? -0.5 : -0.1;
      const spot = grab && !held && !this.wormIn[i] ? this.seek(i) : null;
      if (spot) { t.copy(spot).sub(loco.rig).applyAxisAngle(Y, -loco.yaw); local = false; snap = 26; }
      else if (this.wormIn[i]) { const k = this.tear; t.set(side * (0.14 + 0.62 * k * k), -0.2, -0.52).applyQuaternion(tilt); snap = 18; }
      else if (grab) {                           // reach where you look, then haul yourself in
        this.pull[i] = held ? Math.min(1, this.pull[i] + dt * 2) : 0; const k = this.pull[i]; t.set(side * 0.12, -0.05, -1.02).lerp(new THREE.Vector3(side * 0.2, -0.62, -0.42), k * k * (3 - 2 * k)).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(X, pitch * (1 - k * 0.8))); snap = held ? 30 : 11;
      } else if (this.jump > 0) { const d = 1 - this.jump; t.set(side * 0.3, d < 0.35 ? -0.4 - d * 2.1 : -0.35, -0.12); snap = 40; }
      else if (armed && this.swing > 0) { const k = 1 - this.swing, e = k < 0.25 ? 0 : Math.min(1, (k - 0.25) / 0.4), z = e * e * (3 - 2 * e); t.set(0.42 - 0.72 * z, 0.12 - 0.5 * z, -0.5 - 0.32 * Math.sin(z * 3.14)).applyQuaternion(tilt); snap = 34; bend = pitch + 0.55 - 1.95 * z; }
      else if (i === 0 && this.fore && this.held && !this.grab[1] && (!run || fire)) { const o = s.hands[1]; t.copy(this.fore).applyQuaternion(o.quat).add(o.pos).sub(s.head).applyAxisAngle(Y, -yaw); snap = 60; bend = pitch; }      // the other hand on the far end of a long gun
      else if (armed && !run) { t.set(0.2, this.melee ? -0.26 : -0.2, -0.44).applyQuaternion(tilt); bend = pitch; snap = 26; }
      else if (run && !(armed && fire)) { const p = (this.phase + i * 0.5) % 1; const z = p < 0.5 ? 0.55 - p * 2 : -0.45 + (p - 0.5) * 2, y = p < 0.5 ? -0.95 : -0.95 + 0.52 * Math.sin((p - 0.5) * 2 * Math.PI); t.copy(dir).multiplyScalar(z); t.y = y; t.addScaledVector(X, side * 0.28); snap = 45; }
      else if (armed) { t.set(0.2, -0.2, -0.44).applyQuaternion(tilt); bend = pitch; snap = 26; }
      else t.set(side * 0.27, -0.4 + Math.sin(performance.now() / 900 + i) * 0.01, -0.42);
      h.fingers.fill(grab ? (held || this.wormIn[i] ? 0.8 : 0.1) : run || this.jump > 0 ? 0.05 : 0.22);
      if (local) t.applyAxisAngle(Y, yaw).add(s.head); h.pos.lerp(t, Math.min(1, dt * snap)); h.quat.copy(spin).multiply(new THREE.Quaternion().setFromAxisAngle(X, bend)); if (armed && this.swing > 0) h.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.7));
    }
    return s;
  }
  haptic() {}
}
