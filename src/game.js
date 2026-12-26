// One night in the forest. Joins the worms, the weapons, the blood, the sound and
// the heads-up display; the rules themselves live in swarm.js.
import * as THREE from 'three';
import { Swarm, Fight } from './swarm.js';
import { WormView } from './wormview.js';
import { Gore } from './gore.js';
import { Burrows } from './burrows.js';
import { Armoury, FORE } from './armoury.js';
import { WEAPONS, stat } from './arsenal.js';
import { label, FONT, drawCoin, drawMic, rich } from './textures.js';
import { save, earn, level, reached, onPurse, note, loadout } from './shop.js';
import { MODES, BOSSES, SAC, bonusFor, bearable } from './phases.js';
import { settings } from './settings.js';

// Said once a night, when you first take one in your hand: in the headset, then on a screen.
const TIPS = {
  bombs: ['Throw it. It goes off when it hits a worm', 'Click to throw. It goes off when it hits a worm'], mines: ['Let go to leave it behind. Worms set it off, you do not', 'Click to put it down. Worms set it off, you do not'], frost: ['Throw it. Frozen worms take double damage', 'Click to throw. Frozen worms take double damage'], bait: ['Throw it far away. They will all go there', 'Click to throw it. They will all go there'], hook: ['Aim at a tree and hold the trigger', 'Look at a tree and hold the left mouse button'],
  coil: ['Drop it on the ground and stay close', 'Click to put it down and stay close'], banana: ['Bring it to your mouth to eat it. One a night', 'Click to eat it. One a night'], turret: ['Drop it on the ground. It aims by itself', 'Click to put it down. It aims by itself'], dome: ['Drop it at your feet. No worm gets in', 'Look at your feet and click. No worm gets in'],
  rpg: ['Not at your own feet', 'Not at your own feet'], hammer: ['Hit the ground with it', 'Look down and hit the ground with it'], long: ['Your other hand can hold the front to keep it steady', null],
};
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion();
const outline = (g, s, x, y, px, ink) => { g.font = FONT(px); g.lineJoin = 'round'; g.lineWidth = px * 0.2; g.strokeStyle = 'rgba(18,4,4,.92)'; g.strokeText(s, x, y); g.fillStyle = ink; g.fillText(s, x, y); };

export class Game {
  constructor(L, T, scene, audio, haptic) {
    Object.assign(this, { audio, haptic, scene }); this.on = this.#handlers(); const emit = (n, d) => { this.on[n]?.(d); this.net?.event(n, d); }; this.glow = T.glow; this.net = null; this.away = false;
    this.swarm = new Swarm(L.world, L.trees, emit); this.fight = new Fight(this.swarm, emit); this.gore = new Gore(scene, L.world, T); this.view = new WormView(scene, T); this.burrows = new Burrows(scene, T, this.gore); this.arms = new Armoury(scene, T, this.swarm, this.gore, audio, haptic);
    this.arms.tell = (n, d) => this.net?.act(n, d); this.arms.light = (p, power) => this.#flash(p, power, '#ffbf6a'); this.arms.say = (t) => this.toast(t, 2.2); this.arms.shook = (k) => { this.shake = Math.max(this.shake, k); }; this.arms.heal = (n) => this.#heal(n); this.waiting = []; this.vel = [new THREE.Vector3(), new THREE.Vector3()]; this.last = [new THREE.Vector3(), new THREE.Vector3()]; this.fresh = [0, 0]; this.was = [false, false]; this.pain = 0; this.blood = 0; this.beat = 0; this.shake = 0; this.flashFade = 14; this.wait = 0; this.tips = new Set(); this.message = ['', 0]; this.onDead = () => {};
    this.player = { head: null, vel: null, yaw: 0, alive: true, strength: 1, hands: [{ pos: new THREE.Vector3() }, { pos: new THREE.Vector3() }] };
    // One spotlight on your forehead, one lamp that is lent to muzzle flashes, fire and menus.
    this.lamp = new THREE.SpotLight('#ffe9c8', 0, 30, 0.62, 0.65, 0.6); this.flash = new THREE.PointLight('#ffb35c', 0, 12, 1.6); scene.add(this.lamp, this.lamp.target, this.flash);
    this.#hud(scene); this.player.strength = stat('rip', 'strength', level('rip')); let had = { ...save.levels }; onPurse(() => { for (const id in had) if (had[id] !== save.levels[id]) { if (WEAPONS[id] && !(id === 'banana' && had[id])) this.arms.fill(id); if (id === 'rip') this.player.strength = stat('rip', 'strength', level('rip')); if (id === 'hide') this.fight.toughen(stat('hide', 'health', level('hide'))); had[id] = save.levels[id]; } this.key = ''; });      // what you buy comes loaded this.setVisible(false);
  }

  // ---- what happens when ------------------------------------------------------
  #handlers() {
    const A = this.audio, at = (p) => p.clone();
    const wound = (c) => () => { if (c.t > c.life - 1.2 || !this.swarm.corpses.includes(c)) return null; const s = c.seg, k = c.bleed, o = k === 0 ? 1 : k - 1; return { pos: s[k], dir: v.copy(s[k]).sub(s[o]).normalize().addScaledVector(UP, 0.35) }; };
    return {
      dirt: ({ pos, size }) => { this.gore.dirt(pos, size); if (size > 1) A.rumble(pos, size); }, trail: ({ pos }) => this.gore.dirt(pos, 0.12), rumble: ({ pos, size }) => { A.rumble(pos, size); this.shake = Math.max(this.shake, size * 0.12); },
      emerge: ({ pos }) => A.burrow(pos), screech: ({ pos, w }) => A.screech(pos, w.r), grabbed: ({ pos, w }) => { A.squelch(pos, 0.6); A.screech(pos, w.r); }, spit: ({ pos }) => A.spit(pos), thud: ({ pos }) => A.thud(pos),
      splat: ({ pos, blocked }) => { this.gore.slime(pos); A.squelch(pos, 0.7); if (blocked) this.float('blocked', pos); },
      blood: ({ pos, dir, count, speed }) => { this.gore.blood(pos, dir, count, speed); if (count > 9) A.squelch(pos, 0.35); }, strain: ({ pos }) => { A.strain(pos); this.#soak(0.02); for (const i of [0, 1]) this.haptic(i, 0.35, 30); },
      gore: ({ pos, size }) => { this.gore.blood(pos, UP, 40, 5); this.gore.meat(pos, 5, 3.2, size * 0.22); A.squelch(pos, 1.4); this.shake = 0.3; },
      sac: ({ pos, how, by }) => { this.gore.blood(pos, UP, 45, 4.5); this.gore.meat(pos, 6, 2.6, 0.06); A.rip(pos, 0.3); if ((by ?? this.swarm.by ?? this.swarm.slot) !== this.swarm.slot) return; this.pay(how === 'rip' ? SAC.rip : SAC.other, pos); if (how === 'rip') this.#soak(0.4); },
      boss: ({ w }) => { this.toast(w.def.name, 4); A.sting(); }, roar: ({ pos }) => { A.roar(pos); this.shake = 0.4; }, bossdown: ({ w }) => A.roar(w.head), explode: ({ pos, radius }) => { this.boom(pos, radius); this.net?.act('boom', { pos: pos.toArray(), radius }); },
      chip: ({ pos }) => { this.gore.chip(pos); A.chip(pos); }, thaw: ({ pos }) => { this.gore.chip(pos); A.chip(pos); }, press: ({ pos, at }) => { A.press(pos); this.arms.gadgets.press(pos, at); }, crack: ({ pos, r }) => { this.arms.gadgets.crack(pos, r); this.shake = 0.5; },
      wiped: ({ n }) => { this.toast(`Everyone is down. Back to phase ${n}`, 4); A.horn(); this.key = ''; },
      bite: (b) => {
        this.bitten = true; this.fight.hurt(b.damage); this.pain = Math.min(1, this.pain + 0.35 + b.damage * 0.02); A.bite(b.pos); A.honk(); this.haptic(0, 0.9, 110); this.haptic(1, 0.9, 110); if (b.knock) this.player.vel.add(b.knock); this.net?.act('bite', { pos: b.pos.toArray() }); if (b.slime) this.gore.slime(b.pos); else this.gore.blood(b.pos, UP, 6, 1.6);
      },
      kill: (k) => {
        if (k.how === 'rip' && this.message[0].includes('rip it apart')) this.message[1] = Math.min(this.message[1], 0.3);   // you worked it out
        if (k.how === 'lost') return; const { w, how, pos } = k, cs = this.swarm.corpses, me = this.swarm.slot, mine = k.by === undefined || k.by === me;
        const pay = Math.round(k.pay * (mine || how === 'boss' ? 1 : k.helped?.has(me) ? 0.5 : 0));       // the kill pays in full, helping pays half, a boss pays everybody
        if (mine) this.fight.killed(k); else this.fight.earned += pay; if (pay) this.pay(pay, pos, !mine ? how === 'boss' ? '' : 'HELPED' : how === 'rip' ? 'RIPPED' : '');
        if (how === 'boss') this.#wrote({ boss: BOSSES.indexOf(w.def), mode: this.fight.mode }); else if (mine) { const id = how === 'rip' || how === 'punch' || how === 'squeeze' || !WEAPONS[w.tool] ? null : w.tool; this.#wrote({ kill: 1, how, page: id && WEAPONS[id].page, worm: w.type, id }); }
        if (k.ice) { this.gore.shatter(w.seg, w.r); A.shatter(pos); return; }
        if (how === 'burn' || how === 'zap') { A.pop(pos); this.gore.blood(pos, UP, 6, 1.5); return; }
        const big = Math.min(2.4, 0.7 + w.r * 6); this.gore.blood(pos, UP, 22 * big, 3 + big); this.gore.meat(pos, how === 'boss' ? 26 : Math.round(3 * big), how === 'boss' ? 5 : 2.2, Math.max(0.02, w.r * 0.32));
        if (how === 'rip') { A.rip(pos, w.r); if (mine) { this.#soak(0.4); for (const i of [0, 1]) this.haptic(i, 1, 160); } for (const c of cs.slice(-2)) this.gore.squirt(wound(c), 3.2, 3 + w.r * 9); if (k.dir) for (const s of [-1, 1]) this.gore.blood(pos, w_.copy(k.dir).multiplyScalar(s), 14, 3.4); }
        else { A.squelch(pos, big); if (k.cut) for (const c of cs.slice(-2)) this.gore.squirt(wound(c), 1.6, 2.2); if (how === 'squeeze' && mine) this.#soak(0.3); if (how === 'boss') { A.roar(pos); A.fanfare(); this.toast(`${w.def.name} IS DEAD`, 5); } }
      },
      phase: ({ n, boss }) => { this.bitten = false; reached(n); this.arms.refill(); if (!boss) { this.toast(`PHASE ${n}`, 3); A.horn(); } this.key = ''; },
      cleared: ({ n, boss }) => { reached(n, boss ? n + 1 : 0); const bonus = bonusFor(n); earn(bonus); this.fight.earned += bonus; this.arms.refill(); A.fanfare(); this.toast(`Phase ${n} cleared  {c}${bonus}`, 3.5); this.#wrote({ phase: n, mode: this.fight.mode, clean: !this.bitten }); this.tell(this.flat ? 'Quiet for a moment. Press M for the shop' : 'Quiet for a moment. Press B or Y for the shop', 4); },
      dead: () => { A.death(); if (this.player.head) this.net?.act('dead', { pos: this.player.head.toArray() }); this.onDead(); },
    };
  }
  /** The nearest wings are the loudest. */
  #buzz(ear) { let k = 0, rush = 0; for (const w of this.swarm.live) if (w.def.fly && !w.boss) { const d = w.head.distanceTo(ear); k += 1 / (1 + d * d * 0.7); if (d < 4 && w.state === 'swoop') rush = 1; } this.audio.buzz(Math.min(1, k), rush); }
  /** If this machine cannot draw a swarm this big smoothly, fewer come out at once. The same number come in all. */
  #pace(dt) { const F = this.fight; this.slow = (this.slow ?? 0.014) + (Math.min(0.1, dt) - (this.slow ?? 0.014)) * Math.min(1, dt * 0.6); F.ease = bearable(F.ease, this.slow, dt, !this.flat); }
  boom(pos, radius) { this.gore.boom(pos, radius); const far = this.player.head ? this.player.head.distanceTo(pos) : 9; this.#flash(v.copy(pos).setY(pos.y + 0.9), Math.min(70, 8 + 8 * far), '#ff9a4a', 26, 3.6); this.shake = Math.max(this.shake, 0.5); }
  #soak(k) { this.blood = Math.min(1, this.blood + k); }
  #flash(pos, power, colour, reach = 12, fade = 14) { if (this.flash.intensity > power * 2) return; this.flash.distance = reach; this.flashFade = fade; this.flash.position.copy(pos); this.flash.color.set(colour); this.flash.intensity = power; }
  /** For the diary: today's jobs, hearts, and weapons that turn to gold. */
  #wrote(e) { for (const w of note(e)) { this.fight.earned += w.money; this.tell(`${w.text}${w.money ? `  {c}${w.money}` : ''}${w.hearts ? ` {h}${w.hearts}` : ''}`, 3.5); w.gold || w.hearts > 1 ? this.audio.fanfare() : this.audio.chime(3); this.key = ''; } }
  #heal(n) { const F = this.fight, got = Math.min(n, F.maxHp - F.hp); if (got < 1 || !F.alive) return 0; F.hp += got; this.pain = 0; this.key = ''; return Math.round(got); }
  pay(n, pos, word = '') { earn(n); this.audio.coin(); this.float(`+${n}`, pos, word); this.key = ''; }

  // ---- starting and stopping ----------------------------------------------------
  /** lobby: { shared, guest } when playing with others. */
  begin(phase, lobby) { this.away = this.bitten = false; this.gore.clear(); this.burrows.clear(); this.arms.begin(); this.fight.begin(phase, stat('hide', 'health', level('hide')), lobby); this.pain = this.blood = 0; this.wait = 0; this.message = ['', 0]; this.waiting = []; for (const id in TIPS) this.tips.delete(id); this.setVisible(true); }
  /** Back on your feet after a fall. Only in a lobby. */
  revive() { this.fight.revive(); this.pain = 0; this.arms.refill(); this.arms.stowAll(); this.key = ''; }
  end() { this.away = false; this.fight.state = 'off'; this.swarm.clear(); this.gore.clear(); this.burrows.clear(); this.audio.buzz(0); this.arms.stowAll(); this.arms.gadgets.clear(); this.waiting = []; this.setVisible(false); this.view.update(this.swarm, 0); this.gore.update(0.001); this.pain = 0; this.shake = 0; }
  /** Nothing hangs in the air in front of a menu; the next update() brings back what is still due. */
  quiet() { this.arms.tuck(); this.toastMesh.visible = false; for (const f of this.floats) f.m.visible = false; }
  setVisible(on) { this.arms.root.visible = this.panel.visible = on; this.audio.flame(false); if (!on) { this.toastMesh.visible = this.bar.visible = false; for (const f of this.floats) f.m.visible = false; } }

  // ---- hands: weapon, worm or tree? ------------------------------------------------
  /** Runs before locomotion. A hand that has hold of a weapon or a worm no longer grabs scenery. */
  claim(s, loco, dt, flat, bodyYaw) {
    this.flat = flat; this.wait -= dt; if (s.reload) { this.arms.reload(0); this.arms.reload(1); }
    if (flat) this.#wield(flat, s, loco);
    s.hands.forEach((h, i) => {
      const H = loco.hands[i], it = this.arms.held(i), want = h.grip, worm = this.swarm.inHand(i); if (want && !this.was[i]) this.fresh[i] = flat ? 1.2 : 0.25; this.was[i] = want;
      if (it) { if (!flat && !h.squeeze) this.arms.stow(it, this.vel[i]); h.grip = false; H.blockGrip = true; return; }
      const both = this.arms.braced(i); if (both) { if (!h.squeeze) both.fore = null; h.grip = false; H.blockGrip = true; return; }
      if (worm) { if (!want) this.swarm.release(i, this.vel[i], this.player.strength); h.grip = false; H.blockGrip = true; return; }
      if (!want || H.holding || this.fresh[i] <= 0) return; this.fresh[i] -= dt; const got = this.swarm.grab(i, H.pos, this.player.strength);
      if (got === 'ice') { this.fresh[i] = 0; this.haptic(i, 0.8, 50); } else if (got === 'tough') { this.fresh[i] = 0; this.audio.deny(); this.haptic(i, 0.6, 60); this.toast('Too strong to rip. Hurt it first', 2.5); } else if (got) { this.fresh[i] = 0; this.haptic(i, 0.7, 60); this.audio.squelch(H.pos, 0.5); this.tip('rip', flat ? 'Now hold the other hand on it to rip it apart' : 'Grab it with your other hand too, then rip it apart'); }
      else if (!flat && h.squeeze && this.arms.draw(i, H.pos, loco.head, bodyYaw)) { this.fresh[i] = 0; const d = this.arms.held(i); if (d) this.#taught(d); } else if (!flat?.seek(i)) return;   // still reaching for a worm: leave the scenery alone
      h.grip = false; H.blockGrip = true;
    });
  }
  /** On a screen the right hand simply holds whichever weapon is picked. */
  #wield(flat, s, loco) {
    const A = this.arms, own = loadout(); if (flat.weapon === undefined || flat.weapon && !own.includes(flat.weapon)) flat.weapon = own[0] || null; const pick = (id) => { flat.weapon = id; this.toast(!id ? 'Bare hands' : A.has(id) ? WEAPONS[id].name : `${WEAPONS[id].name}: all used`, 1.2); };
    if (flat.cycle) { const l = [...own, null]; pick(l[(l.indexOf(flat.weapon) + flat.cycle + l.length) % l.length]); flat.cycle = 0; } if (flat.slot !== null) { const n = flat.slot, id = n < 0 ? null : save.carry[['guns', 'melees', 'gadgets'][n >> 1]][n & 1]; flat.slot = null; if (id !== undefined) pick(id); else this.toast('Nothing there yet. Look in the shop', 2); }
    const id = flat.weapon, cur = A.held(1), fire = s.hands[1].trigger, ok = id && !flat.grab[1] && !this.swarm.inHand(1) && this.wait <= 0 && A.has(id); if (!fire) this.cocked = true;
    if (cur && (!ok || cur.id !== id)) A.stow(cur, null); else if (ok && !cur) { A.take(A.items[id], 1); this.#taught(A.items[id]); } else if (cur?.def.toss && fire && this.cocked) { this.cocked = false; const far = !cur.def.lasts ? 11.5 : id === 'bait' ? 10 : 5; A.stow(cur, v.set(0, 0.22, -1).applyQuaternion(this.eyeQuat).multiplyScalar(far).add(loco.vel)); this.wait = 0.55; }
    flat.melee = cur?.def.page === 'melees' ? cur.def : null; flat.fore = cur && cur.id !== 'rpg' && FORE[cur.id] ? w.set(...FORE[cur.id]).clone() : null; flat.wormIn = [0, 1].map((i) => !!this.swarm.inHand(i) && !this.swarm.inHand(i).life); flat.held = cur?.id || null;
    flat.seek = (i) => { const W = this.swarm, other = W.live.find((o) => o.grabs[1 - i] !== null); if (other) { const k = other.grabs[1 - i], j = k + 2 < other.seg.length ? k + 2 : k - 2; return other.seg[Math.max(0, j)]; } let best = null, bd = 1.45; const f = w.set(0, 0, -1).applyQuaternion(this.eyeQuat); for (const o of W.live) { if (o.boss) { for (const c of o.sacs) if (c.alive) { const d = c.pos.distanceTo(loco.head); if (d < bd) { bd = d; best = c.pos; } } continue; } if (o.state === 'under') continue; for (const p of o.seg) { v.copy(p).sub(loco.head); const d = v.length(); if (d < bd && v.dot(f) / d > 0.55) { bd = d; best = p; } } } return best; };
  }

  /** The hands are suddenly somewhere else, though nobody moved them: after a snap turn, or when the player looks straight ahead again. So nothing was swung or thrown. drop: a worm in the hand stays behind. */
  jumped(loco, drop = false) { loco.hands.forEach((H, i) => { this.last[i].copy(H.pos); const it = this.arms.held(i); if (it) it.fresh = true; if (drop && this.swarm.inHand(i)) this.swarm.release(i, this.vel[i].set(0, 0, 0), 1); }); }

  // ---- every frame of play ------------------------------------------------------------
  /** ctx: { loco, s, quats(world), headQuat, bodyYaw, away }. away: you are in a menu while the others play on, and worms leave you alone. */
  update(dt, t, { loco, s, quats, headQuat, bodyYaw, away = false }) {
    const P = this.player, flat = this.flat, others = this.net?.others() || []; if (away && !this.away) { for (const i of [0, 1]) if (this.swarm.inHand(i)) this.swarm.release(i, this.vel[i].set(0, 0, 0), 1); this.arms.stowAll(); } this.away = away; this.panel.visible = !away; P.head = loco.head; P.vel = loco.vel; P.yaw = bodyYaw; P.alive = this.fight.alive && !away; P.down = this.fight.down; this.eyeQuat = headQuat;
    loco.hands.forEach((H, i) => { P.hands[i].pos.copy(H.pos); P.hands[i].squeeze = !away && s.hands[i].squeeze && s.hands[i].trigger && !this.arms.held(i); this.vel[i].lerp(v.copy(H.pos).sub(this.last[i]).divideScalar(dt), 0.45).clampLength(0, 18); this.last[i].copy(H.pos); });
    this.net?.before(); this.swarm.carry(P.hands); this.swarm.update(dt, P, others); this.fight.update(dt, P, others); if (this.fight.state === 'off') return;
    const hands = loco.hands.map((H, i) => ({ pos: H.pos, aim: quats[i], trigger: s.hands[i].trigger && P.alive, vel: this.vel[i].clone().sub(loco.vel), planted: H.touching || H.holding, busy: !P.alive || H.touching || H.holding || !!this.arms.held(i) || !!this.swarm.inHand(i), auto: !!flat }));
    this.arms.update(dt, t, { head: loco.head, yaw: bodyYaw, bodyVel: loco.vel, hands, eye: flat ? { pos: loco.head.clone(), dir: new THREE.Vector3(0, 0, -1).applyQuaternion(headQuat), fat: 0.06 } : null, push: (d, k) => loco.vel.addScaledVector(d, k),
      tow: (to, speed) => { if (!to) { loco.vel.clampLength(0, 9); return; } const d = v.copy(to).sub(loco.head).length(); if (d > 1.25) loco.vel.lerp(v.multiplyScalar(speed / d), 1 - Math.exp(-dt * 5)); else loco.vel.multiplyScalar(Math.exp(-dt * 10)); loco.vel.y += 9.8 * dt; } });       // the hook hauls you in, then lets you hang there
    if (this.arms.burning) { const m = this.arms.items.flamer.mesh; this.#flash(m.localToWorld(v.set(0, 0.06, -1.6)), 14 + Math.random() * 8, '#ff7a2a'); }
    for (const g of this.swarm.globs) if (Math.random() < dt * 28) this.gore.drip(g.p, g.v); this.view.update(this.swarm, t, loco.head); this.burrows.update(dt, this.swarm, loco.head); this.#buzz(loco.head); this.#pace(dt); this.flash.intensity *= Math.exp(-dt * this.flashFade); this.gore.update(dt, { eye: loco.head, lamp: this.lamp, flash: this.flash });
    const live = this.swarm.live, near = live.reduce((m, o) => o.state === 'under' ? m : Math.min(m, o.head.distanceTo(loco.head)), 99); if (near < 4) this.tip('grab', flat ? 'Close enough? Hold right mouse to grab a worm' : 'Shoot it, slice it, or grab it with your hands');
    this.audio.boss = !!this.swarm.boss; this.audio.soon = this.fight.state === 'break' ? this.fight.timer : 99; this.audio.heat = this.fight.state === 'fight' ? Math.min(1, 0.35 + live.length * 0.05 + (this.swarm.boss ? 0.5 : 0)) : 0;
    const hp = this.fight.hp / this.fight.maxHp; this.pain = Math.max(hp < 0.35 ? 0.3 + 0.18 * Math.sin(t * 6) : 0, this.pain - dt * 1.1); this.blood = Math.max(0, this.blood - dt * 0.012); this.shake = Math.max(0, this.shake - dt * 1.4);
    if (hp < 0.35 && (this.beat -= dt) < 0) { this.beat = 0.62 + hp; this.audio.heart(); this.haptic(0, 0.3, 40); }
    this.lamp.intensity = 4.6 * stat('lamp', 'light', level('lamp')); this.lamp.distance = 22 + 8 * stat('lamp', 'light', level('lamp'));
    this.#draw(dt, loco, quats, headQuat);
  }
  /** The headlamp follows the eyes in every state. */
  light(eye, quat) { this.lamp.position.copy(v.set(0.08, 0.1, 0).applyQuaternion(quat).add(eye)); this.lamp.target.position.copy(v.set(0, -0.06, -4).applyQuaternion(quat).add(eye)); this.lamp.target.updateMatrixWorld(); }
  /** While a menu is up: a steady warm glow on the boards, and no headlamp glare. */
  menuLight(root) { const near = root.scale.x ** 2; this.lamp.intensity = 1.6 * near; this.flash.color.set('#ffc58a'); this.flash.intensity = 1.5 * near; this.flash.distance = 12; this.flash.position.copy(root.localToWorld(v.set(0, 0.35, 0.85))); }

  // ---- heads-up display -------------------------------------------------------------------
  #hud(scene) {
    const plane = (w_, h, map, over) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w_, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthTest: !over, side: THREE.DoubleSide, fog: false })); if (over) m.renderOrder = 20; m.frustumCulled = false; scene.add(m); return m; };
    this.tex = label(512, 256, (g, W, H) => {
      const F = this.fight, k = Math.max(0, F.hp / F.maxHp); g.fillStyle = 'rgba(16,8,8,.86)'; g.beginPath(); g.roundRect(5, 5, W - 10, H - 10, 40); g.fill(); g.lineWidth = 7; g.strokeStyle = '#7a1f1a'; g.stroke();
      const wide = W - (this.net?.on ? 132 : 60); if (this.net?.on) { if (this.spoke) { g.fillStyle = 'rgba(120,200,80,.35)'; g.beginPath(); g.arc(W - 62, 62, 36, 0, 7); g.fill(); } drawMic(g, W - 62, 62, 27, !this.net.heard); }      // can the others hear you, and are you talking?
      g.fillStyle = '#3a1210'; g.beginPath(); g.roundRect(30, 30, wide, 64, 26); g.fill(); if (k > 0) { g.fillStyle = k < 0.35 ? '#ff3b26' : '#d8362a'; g.beginPath(); g.roundRect(35, 35, Math.max(46, (wide - 10) * k), 54, 22); g.fill(); }
      outline(g, `${Math.ceil(F.hp)} HP`, 30 + wide / 2, 64, 44, '#fff0dc'); g.textAlign = 'left'; outline(g, F.state === 'break' ? `Phase ${F.phase + 1} in ${Math.ceil(F.timer)}` : `Phase ${F.phase}`, 34, 138, 50, '#ffd9a0'); g.textAlign = 'right'; outline(g, MODES[F.mode].name, W - 34, 138, 34, { easy: '#a9d98a', medium: '#ffc46a', hard: '#ff6a55' }[F.mode]); g.textAlign = 'left'; outline(g, F.state === 'break' ? 'Get ready' : F.plan?.boss ? 'Boss' : `${F.left} worms left`, 34, 204, 42, '#e9b9a4');
      let px = 54; const money = String(save.money); g.font = FONT(px); const m = g.measureText(money).width; if (m > 120) px *= 120 / m; g.textAlign = 'right'; outline(g, money, W - 34, 204, px, '#ffd35a'); g.font = FONT(px); drawCoin(g, W - 34 - g.measureText(money).width - 34, 202, 25);
    });
    this.panel = plane(0.13, 0.065, this.tex); this.barTex = label(1024, 150, (g, W, H) => { const b = this.swarm.boss; if (!b) return; outline(g, b.def.name, W / 2, 42, 62, '#ffd9c8'); g.fillStyle = 'rgba(20,4,4,.9)'; g.beginPath(); g.roundRect(20, 88, W - 40, 48, 22); g.fill(); g.fillStyle = '#c51f18'; g.beginPath(); g.roundRect(27, 95, Math.max(30, (W - 54) * Math.max(0, b.hp / b.maxHp)), 34, 16); g.fill(); });
    this.bar = plane(1.5, 0.22, this.barTex, true); this.toastTex = label(1024, 192, (g, W, H) => { rich(g, this.message[0], W / 2, H / 2, this.message[0].length < 16 ? 118 : 74, { ink: '#ffe1c4', most: W - 60, edge: 0.2 }); });
    this.toastMesh = plane(1.2, 0.225, this.toastTex, true); this.toastMesh.visible = this.bar.visible = false;
    this.floats = Array.from({ length: 7 }, () => { const f = { t: 9, text: '', word: '' }; f.tex = label(256, 128, (g, W, H) => { if (f.word) outline(g, f.word, W / 2, 34, 40, '#ff5a44'); outline(g, f.text, W / 2 + (f.text[0] === '+' ? 18 : 0), f.word ? 88 : 64, f.text[0] === '+' ? 62 : 44, '#ffd35a'); if (f.text[0] === '+') { g.font = FONT(62); drawCoin(g, W / 2 - g.measureText(f.text).width / 2 - 20, f.word ? 86 : 62, 25); } }); f.m = new THREE.Sprite(new THREE.SpriteMaterial({ map: f.tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); f.m.visible = false; f.m.renderOrder = 19; scene.add(f.m); return f; }); this.floatAt = 0; this.fwd = null;
  }
  toast(text, secs = 3) { this.message = [text, secs]; this.toastTex.redraw(); }
  /** Like toast, but it waits its turn. */
  tell(text, secs = 3) { this.waiting.push([text, secs]); if (this.waiting.length > 6) this.waiting.shift(); }
  #taught(it) { const k = this.flat ? 1 : 0, t = TIPS[it.id]?.[k]; if (t) this.tip(it.id, t); else if (FORE[it.id] && TIPS.long[k]) this.tip('long', TIPS.long[k]); }
  tip(id, text) { if (this.tips.has(id)) return; this.tips.add(id); this.toast(text, 4.5); }
  float(text, pos, word = '') { const f = this.floats[this.floatAt = (this.floatAt + 1) % this.floats.length]; f.t = 0; f.text = text; f.word = word; f.p = pos.clone(); f.tex.redraw(); }
  #draw(dt, loco, quats, headQuat) {
    const F = this.fight, N = this.net; this.spoke = !!N?.on && N.mic.level > 0.16; const key = [N?.on ? N.heard : '', this.spoke, Math.ceil(F.hp), F.maxHp, F.state, F.phase, F.state === 'break' ? Math.ceil(F.timer) : F.left, save.money].join(); if (key !== this.key) { this.key = key; this.tex.redraw(); }
    if (this.flat) { const a = this.flat.aspect || 1.6, tall = Math.tan((this.flat.fov || 72) * Math.PI / 360), W = Math.min(0.27, tall * a * 0.8); this.panel.material.depthTest = false; this.panel.renderOrder = 20; this.panel.scale.setScalar(W / 0.13); this.panel.quaternion.copy(headQuat); this.panel.position.set(-tall * a * 0.6 + W / 2 + 0.02, tall * 0.6 - W / 4 - 0.02, -0.6).applyQuaternion(headQuat).add(loco.head); }
    else { this.panel.material.depthTest = true; this.panel.renderOrder = 0; this.panel.scale.setScalar(1); this.panel.quaternion.copy(quats[0]).multiply(q.setFromAxisAngle(X, -Math.PI / 2 + 0.5)); this.panel.position.set(0, 0.085, 0.115).applyQuaternion(quats[0]).add(loco.hands[0].pos); }
    v.set(0, 0, -1).applyQuaternion(headQuat).setY(0); if (v.lengthSq() < 0.01) v.set(0, 0, -1); v.normalize(); this.fwd ??= v.clone(); this.fwd.lerp(v, Math.min(1, dt * (this.flat ? 30 : 3))).normalize();
    const b = this.swarm.boss; this.bar.visible = !!b; if (b) { const h = Math.ceil(b.hp / b.maxHp * 200); if (h !== this.barAt) { this.barAt = h; this.barTex.redraw(); } if (this.flat) { this.bar.position.set(0, 1.3, -2.4).applyQuaternion(headQuat).add(loco.head); this.bar.quaternion.copy(headQuat); const a = this.flat.aspect || 1.6; this.bar.scale.setScalar(Math.min(1, a * 1.1)); this.bar.position.addScaledVector(v.set(0, a < 1 ? 0.5 : 0, 0).applyQuaternion(headQuat), 1); } else { this.bar.position.copy(this.fwd).multiplyScalar(2.6).add(loco.head); this.bar.position.y += 0.75; this.bar.lookAt(loco.head); this.bar.scale.setScalar(1); } } else this.barAt = null;
    this.message[1] -= dt; const on = this.message[1] > 0; if (!on && this.waiting.length) this.toast(...this.waiting.shift()); this.toastMesh.visible = on && !this.away; if (on) { this.toastMesh.position.set(0, 0.2, -1.5).applyQuaternion(headQuat).add(loco.head); this.toastMesh.quaternion.copy(headQuat); this.toastMesh.scale.setScalar(this.flat ? Math.min(1, (this.flat.aspect || 1.6) * 1.35) : 1); this.toastMesh.material.opacity = Math.min(1, this.message[1] * 2); }
    for (const f of this.floats) { f.t += dt; f.m.visible = f.t < 1.1 && !this.away; if (!f.m.visible) continue; const d = Math.max(0.6, f.p.distanceTo(loco.head)); f.m.position.copy(f.p); f.m.position.y += 0.15 + f.t * 0.45; f.m.scale.set(0.13, 0.065, 1).multiplyScalar(0.9 + d * 0.75); f.m.material.opacity = Math.min(1, (1.1 - f.t) * 3); }
  }
}
const w_ = new THREE.Vector3();
