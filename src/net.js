// Playing together: brings the lobby (who is connected), the shared swarm (coop.js), the voices (voice.js) and the other monkeys on screen together.
import * as THREE from 'three';
import { Monkey } from './avatar.js';
import { Lobby } from './lobby.js';
import { Coop } from './coop.js';
import { Voice, Mic, carries } from './voice.js';
import { settings, onSetting } from './settings.js';
import { LOBBY } from './phases.js';
import { MUZZLE, FORE, both } from './armoury.js';
import { become } from './arms.js';
import { HOLD } from './gadgets.js';
const v = new THREE.Vector3(), w = new THREE.Vector3(), FAR = 34;
const WHY = { full: 'That lobby is full (20 players)', none: 'No lobby has that code', down: 'Cannot reach the online service', barred: 'Blocked in here. Play online at the game’s own address', blocked: 'Could not connect. Your Wi-Fi may be blocking it', gone: '' };
export const nameOf = (slot) => `Monkey ${slot + 1}`;

export class Net {
  constructor(scene) {
    this.scene = scene; this.apes = new Map(); this.lobby = null; this.coop = null; this.look = null; this.onChange = () => {}; this.problem = ''; this.busy = false; addEventListener('pagehide', () => this.lobby?.leave());
    const ear = (track, own) => this.game.audio.ear(track, own); this.inVR = () => false; this.trying = this.asking = false;
    this.voice = new Voice({ ear, send: (to, d) => { const L = this.lobby; if (L?.role === 'host') L.send(to, { t: 'k', s: L.slot, d }); else L?.send(0, { t: 'k', to, d }); } });
    this.mic = new Mic({ ear, changed: () => { this.voice.speak(this.mic.track); this.onChange(); } }); onSetting((k) => { if (k === 'mic') this.talk(); });
  }
  attach(game) { this.game = game; game.net = this; }
  get on() { return !!this.coop; }
  get slot() { return this.on ? this.coop.link.slot : 0; }
  get size() { return this.on ? this.coop.size : 1; }
  get host() { return this.on && this.coop.host; }

  /** kind: 'match', 'create' or 'enter'. Resolves true once we are in a lobby. */
  async go(kind, code) {
    this.leave(); this.busy = true; this.problem = ''; const L = this.lobby = new Lobby({
      role: () => { if (this.lobby !== L) return; const link = this.#link(L); if (this.coop) this.coop.relink(link); else this.coop = new Coop(this.game.swarm, this.game.fight, link, this.#hooks()); if (this.look) this.coop.wear(this.look); if (this.playing && this.moving) this.game.toast(L.role === 'host' ? 'You are the new host. The phase starts again' : 'Connected again', 3); this.moving = false; this.onOnline?.(); this.onChange(); },
      joined: (s) => this.coop?.join(s), left: (s) => this.coop?.left(s), message: (s, m) => { if (m.t === 'k') this.#introduce(s, m); else this.coop?.message(s, m); }, bytes: (s, b) => this.coop?.bytes(s, b), others: () => [...(this.coop?.peers.keys() || [])], resting: () => this.game.fight.state === 'break',
      lost: () => { this.moving = true; if (this.playing) this.game.toast('The host left. Finding a new one', 6); }, gone: () => { this.moving = false; if (!this.coop) return; this.voice.leave(); this.mic.close(); this.coop.relink({ role: 'host', slot: this.coop.link.slot, send() {}, all() {}, quick() {} }); this.game.toast('Lost the others. You play on alone', 4); this.onChange(); },
    });
    let r; try { r = await L[kind](code); } catch { r = 'blocked'; } if (this.lobby !== L) return false; this.busy = false; if (r === 'in') { this.talk(); return true; } this.problem = WHY[r] ?? WHY.blocked; L.leave(); this.lobby = null; this.#clear(); return false;
  }
  #link(L) { return { get role() { return L.role; }, get slot() { return L.slot; }, send: (s, m) => L.send(s, m), all: (m, but) => L.all(m, but), quick: (b) => L.quick(b) }; }
  leave() { this.busy = this.playing = this.moving = false; const L = this.lobby; this.lobby = null; L?.leave(); this.#clear(); }
  #clear() { this.voice.leave(); this.coop?.stop(); this.coop = null; this.talk(); for (const s of [...this.apes.keys()]) this.#remove(s); }

  #hooks() {
    const say = (t) => { const G = this.game; if (this.playing && G.message[1] <= 0) G.toast(t, 1.8); };
    return {
      event: (n, d) => { if (this.playing) this.game.on[n]?.(d); }, act: (s, n, d) => { if (this.playing) this.#act(s, n, d); }, look: (s, look) => this.apes.get(s)?.a.setLook(look), drop: () => this.game.haptic(0, 0.3, 40),
      joined: (s) => { this.add(s); this.voice.enter(s); if (!this.moving) say(`${nameOf(s)} joined`); this.onChange(); }, left: (s, quiet) => { this.#remove(s); this.voice.exit(s, quiet); if (!quiet && !this.moving) say(`${nameOf(s)} left`); this.onChange(); },
    };
  }
  add(slot) {
    if (this.apes.has(slot)) return; const a = new Monkey(this.coop?.looks.get(slot), { name: nameOf(slot) }), guns = [0, 1].map(() => { const m = new THREE.Mesh(undefined, this.game.arms.mat); m.visible = false; a.group.add(m); return m; }); a.group.visible = false;
    const lamp = new THREE.Sprite(this.lampMat ??= new THREE.SpriteMaterial({ map: this.game.glow, color: '#ffe2b0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); lamp.scale.setScalar(0.22); lamp.position.set(0, 0.055, -0.03); a.head.add(lamp); this.scene.add(a.group); this.apes.set(slot, { a, guns });
  }
  #remove(slot) { const p = this.apes.get(slot); if (!p) return; this.scene.remove(p.a.group); p.a.dispose(); this.apes.delete(slot); this.game.arms.gadgets.leave(slot); }
  #act(slot, name, d) {
    const G = this.game, A = G.audio, D = G.arms.gadgets; if (name === 'shot') { A.shot(d.id, d.from); for (const to of d.to) G.arms.trace(d.from, to); } else if (name === 'toss' || name === 'set' || name === 'gone') { D.ghost(slot, name, d); if (name === 'set') A.clank(d.p); }
    else if (name === 'rocket') { A.launch(d.p); if (G.arms.rockets.length < 12) G.arms.rockets.push({ p: d.p, v: d.v, t: 0 }); } else if (name === 'boom') { G.boom(d.pos, d.radius); A.explode(d.pos); } else if (name === 'chill') D.frost(d.pos, d.radius); else if (name === 'quake') G.arms.quake(d.pos, d.radius); else if (name === 'zap') { if (d.at.length > 1) D.bolt(d.at); } else if (name === 'hook') { if (d.p) { D.ropes.set(slot, d.p); A.hook(d.p); } else D.ropes.delete(slot); }
    else if (name === 'dead') { G.gore.blood(d.pos, v.set(0, 1, 0), 30, 3.5); A.squelch(d.pos, 1.3); this.game.toast(`${nameOf(slot)} is down`, 1.8); } else if (name === 'bite') { A.bite(d.pos); G.gore.blood(d.pos, v.set(0, 1, 0), 6, 1.6); }
  }

  // ---- talking ---------------------------------------------------------------------------
  /** Two players want to be introduced, so that they can hear each other. The host passes it on and writes down who it came from, so nobody can pretend to be somebody else. */
  #introduce(from, m) {
    const L = this.lobby, host = L.role === 'host'; if (host && m.to !== L.slot) { if (m.to !== from && this.coop?.peers.has(m.to) && JSON.stringify(m.d ?? 0).length < 16000) L.send(m.to, { t: 'k', s: from, d: m.d }); return; }
    const s = host ? from : m.s; if (Number.isInteger(s) && s >= 0 && s < LOBBY && s !== L.slot) this.voice.hear(s, m.d);
  }
  /** Our microphone is only open while there is a use for it: in a lobby, or on the menu page where you can try it, and only if we want it. In VR nobody could see the browser's question, so there it stays shut if the browser would ask. */
  async talk() {
    if (this.asking) return false;      // the player is looking at the browser's question right now
    const M = this.mic, want = () => settings.mic > 0 && (this.on || this.trying); if (!want()) { M.close(); return false; }
    if (!M.track && this.inVR() && await M.may() !== 'granted') { M.why = 'ask'; this.onChange(); return false; } const ok = await M.open(); if (!want()) M.close(); return ok;
  }
  /** Can the others hear us, or could they if there were any? */
  get heard() { return settings.mic > 0 && !this.mic.why; }
  /** Everybody else in the lobby, for the list where you mute them. sign: 0 none, 1 talking, 2 muted. */
  crowd() { return this.on ? [...this.coop.peers.keys()].sort((a, b) => a - b).map((slot) => ({ slot, name: nameOf(slot), sign: this.voice.sign(slot) })) : []; }

  // ---- for the game and the menus ------------------------------------------------------
  event(n, d) { this.coop?.event(n, d); }
  act(n, d) { if (this.on && this.playing) this.coop.act(n, d); }
  vote() { this.coop?.vote(); }
  votes() { return this.coop ? [this.coop.votes[0], this.coop.size] : null; }
  others() { return this.on ? this.coop.others() : []; }
  before() { this.coop?.before(); }
  text() { return !this.on ? '' : this.moving ? 'Finding the others' : `${this.lobby?.open ? 'Open lobby' : `Lobby code  ${this.lobby?.code}`}   ${this.size}/20 players`; }
  wear(look) { this.look = look; this.coop?.wear(look); }
  /** Once a frame. pose: our own body, or null while sitting at the main menu. */
  update(dt, pose) {
    this.mic.tick(dt); if (!this.on) return; this.lobby?.tick(); this.coop?.after(dt, pose); const G = this.game, eye = pose?.head, least = this.lobby?.open ? 0.1 : 0.35;      // friends in a lobby of their own hear each other everywhere
    this.voice.tick(dt, () => eye && [[this.slot, eye], ...[...this.coop.peers.values()].filter((p) => p.pose).map((p) => [p.slot, p.body.head])]);
    const near = [];
    if (this.coop) for (const [slot, { a, guns }] of this.apes) {
      const p = this.coop.peers.get(slot), s = p && this.coop.shown(p), loud = this.voice.loud(slot); if (s) this.voice.place(slot, s.head, eye ? carries(eye.distanceTo(s.head), least) : 1); a.speak(Math.min(1, Math.max(0, loud - 0.1) * 2), this.voice.sign(slot)); a.group.visible = !!s && !s.down && this.playing && !(eye && eye.distanceTo(s.head) > FAR); if (!a.group.visible) continue;
      const far = eye ? eye.distanceTo(s.head) : 4; near.push(far); a.detail(far <= (this.fourth ?? 99) && far < (a.level ? 3 : 3.5) ? 0 : far < (a.level > 1 ? 9 : 10.5) ? 1 : 2);        // every hair on the four nearest, less and less further away
      const holds = [null, null];
      guns.forEach((m, i) => {
        const id = s.held[i], H = HOLD[id]; m.visible = !!id; if (!id) return; become(m, id); m.scale.setScalar(H?.[3] ?? 1); m.quaternion.copy(s.quats[i]); m.position.copy(s.hands[i]); if (H) m.position.add(v.set(i ? H[0] : -H[0], H[1], H[2]).applyQuaternion(m.quaternion)); holds[i] = { id, p: m.position, q: m.quaternion };
        if (FORE[id] && !s.held[1 - i] && v.set(...FORE[id]).applyQuaternion(m.quaternion).add(m.position).distanceTo(s.hands[1 - i]) < 0.17 && both(id, m.quaternion, s.hands[i], s.hands[1 - i])) holds[1 - i] = { id, p: m.position, q: m.quaternion, fore: true };
        const rope = id === 'hook' && G.arms.gadgets.ropes.get(slot); if (m.part && id === 'hook') m.part.visible = !rope; if (rope) { m.updateMatrixWorld(); G.arms.gadgets.line(slot, v.set(...MUZZLE.hook).applyMatrix4(m.matrixWorld).clone(), rope); } if (id === 'flamer' && s.flame) { m.updateMatrixWorld(); G.gore.flame(v.set(...MUZZLE.flamer).applyMatrix4(m.matrixWorld).clone(), w.set(0, 0, -1).applyQuaternion(m.quaternion).clone()); }
      });
      if (far < 14) for (const i of [0, 1]) if (!holds[i] && s.fingers[i][2] > 0.5) holds[i] = G.swarm.wrapped(null, s.hands[i]);
      a.update(s.head, s.hq, s.hands, s.quats, s.fingers, dt, { holds, eye, world: far < 8 ? G.swarm.world : null });
    }
    this.fourth = near.sort((x, y) => x - y)[3] ?? 99;
  }
}
