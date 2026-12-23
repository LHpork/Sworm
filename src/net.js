// Multiplayer client. Talks to server.mjs when the page is served by it; on a
// plain static host there is nobody to talk to, and the menu says so.
import * as THREE from 'three';
import { Monkey } from './avatar.js';
const DELAY = 0.12, RATE = 1 / 20;

export class Net {
  constructor(scene) { this.scene = scene; this.peers = new Map(); this.looks = new Map(); this.look = null; this.id = 0; this.acc = 0; this.status = 'solo'; this.onChange = () => {}; this.#connect(); }
  async #connect() {
    try { const r = await fetch('./api/info'); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return; if ((await r.json()).game !== 'sworm') return; } catch { return; }
    const room = new URLSearchParams(location.search).get('room') || 'forest';
    const open = () => {
      const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(room)}`);
      ws.onmessage = (e) => { try { this.#message(JSON.parse(e.data)); } catch { /* ignore malformed */ } };
      ws.onclose = () => { this.status = 'lost'; this.id = 0; for (const id of [...this.peers.keys()]) this.#drop(id); this.onChange(); setTimeout(open, 3000); };
    }; open();
  }
  #message(m) {
    if (m.t === 'hi') { this.id = m.id; this.slot = m.slot; this.status = 'online'; this.onOnline?.(); this.onChange(); }
    else if (m.t === 'l') { this.looks.set(m.id, m.look); this.peers.get(m.id)?.a.setLook(m.look); }
    else if (m.t === 'bye') { this.#drop(m.id); this.onChange(); }
    else if (m.t === 'p' && m.id !== this.id && Array.isArray(m.d) && m.d.length === 27) {
      let p = this.peers.get(m.id); if (!p) { const a = new Monkey(this.looks.get(m.id), { name: `Monkey ${m.id}` }); a.group.visible = false; this.scene.add(a.group); this.peers.set(m.id, p = { a, q: [], head: new THREE.Vector3(), hq: new THREE.Quaternion(), hp: [new THREE.Vector3(), new THREE.Vector3()], hh: [new THREE.Quaternion(), new THREE.Quaternion()], fingers: [[0, 0, 0], [0, 0, 0]] }); this.onChange(); }
      p.q.push({ at: performance.now() / 1000, d: m.d }); if (p.q.length > 30) p.q.shift();
    }
  }
  #drop(id) { const p = this.peers.get(id); if (p) { this.scene.remove(p.a.group); p.a.dispose(); this.peers.delete(id); } this.looks.delete(id); }
  text() { const n = this.peers.size + 1; return this.status === 'online' ? `Online: ${n} ${n === 1 ? 'player' : 'players'} here` : this.status === 'lost' ? 'Reconnecting to other players' : 'Solo'; }
  /** Tell everyone what we are wearing. */
  wear(look) { if (this.status === 'online' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'l', look })); }
  update(dt, pose) {
    this.acc += dt; if (pose && this.status === 'online' && this.ws.readyState === 1 && this.acc >= RATE) { this.acc = 0; const r = (n) => Math.round(n * 1000) / 1000, d = [...pose.head.toArray(), ...pose.headQuat.toArray()]; for (const i of [0, 1]) d.push(...pose.hands[i].toArray(), ...pose.quats[i].toArray()); d.push(...pose.fingers[0], ...pose.fingers[1]); this.ws.send(JSON.stringify({ t: 'p', d: d.map(r) })); }
    const now = performance.now() / 1000 - DELAY, q = new THREE.Quaternion();
    for (const p of this.peers.values()) {
      const Q = p.q; while (Q.length > 2 && Q[1].at < now) Q.shift(); if (!Q.length) continue; const A = Q[0], B = Q[1] || A, k = B === A ? 0 : Math.min(1, Math.max(0, (now - A.at) / (B.at - A.at || 1)));
      const pos = (o, out) => out.set(A.d[o], A.d[o + 1], A.d[o + 2]).lerp(new THREE.Vector3(B.d[o], B.d[o + 1], B.d[o + 2]), k), rot = (o, out) => out.set(...A.d.slice(o, o + 4)).slerp(q.set(...B.d.slice(o, o + 4)), k).normalize();
      pos(0, p.head); rot(3, p.hq); for (const i of [0, 1]) { pos(7 + i * 7, p.hp[i]); rot(10 + i * 7, p.hh[i]); for (const f of [0, 1, 2]) p.fingers[i][f] = B.d[21 + i * 3 + f]; }
      p.a.group.visible = true; p.a.update(p.head, p.hq, p.hp, p.hh, p.fingers, dt);
    }
  }
}
