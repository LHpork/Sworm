// Talking: who calls whom, muting, and nobody left hanging on the line. Pretend telephones, a pretend internet that loses messages, no browser.
import test, { mock } from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 } from 'three';
import { Voice, Mic, carries } from '../src/voice.js'; import { mulberry } from '../src/rng.js';
mock.timers.enable({ apis: ['setTimeout'] }); const settle = () => new Promise((r) => setImmediate(r));

const phones = new Map(); let blocked = () => false, made = 0;
/** As much of a browser's telephone as we use. */
class Phone {
  constructor() { this.me = 'p' + ++made; phones.set(this.me, this); this.lines = []; this.connectionState = 'new'; this.signalingState = 'stable'; this.known = new Set(); }
  addTransceiver(kind) { assert.equal(kind, 'audio'); const l = { direction: 'sendrecv', sender: { track: null, replaceTrack: async (t) => { l.sender.track = t; } } }; this.lines.push(l); return l; }
  getTransceivers() { return this.lines; }
  async setLocalDescription() { if (this.gone) throw new Error('closed'); this.localDescription = { sdp: `v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=ice-ufrag:${this.me}\r\na=fmtp:111 minptime=10;useinbandfec=1\r\na=sendrecv\r\n` }; this.signalingState = this.remote ? 'stable' : 'have-local-offer'; queueMicrotask(() => { this.onicecandidate?.({ candidate: { candidate: 'candidate:' + this.me, sdpMid: '0', sdpMLineIndex: 0 } }); this.onicecandidate?.({ candidate: null }); }); this.#meet(); }
  async setRemoteDescription({ type, sdp }) { if (this.gone) throw new Error('closed'); assert.match(sdp, /useinbandfec=1;usedtx=1;maxaveragebitrate=28000\r\n/); this.remote = sdp.match(/ufrag:(\w+)/)[1]; if (type === 'offer') this.addTransceiver('audio'); this.signalingState = type === 'offer' ? 'have-remote-offer' : 'stable'; this.ontrack?.({ track: { from: this.remote } }); this.#meet(); }
  async addIceCandidate({ candidate }) { assert.ok(this.remote, 'a way to somebody we do not know yet'); this.known.add(candidate.split(':')[1]); this.#meet(); }
  /** Two telephones that know each other's address are connected a moment later. */
  #meet() { const o = phones.get(this.remote); if (!o || o.remote !== this.me || !this.known.has(o.me) && !o.known.has(this.me) || !this.localDescription || !o.localDescription) return; setTimeout(() => { if (!this.gone && !o.gone && !blocked(this, o)) for (const q of [this, o]) if (q.connectionState !== 'connected') q.turn('connected'); }, 300); }
  turn(s) { this.connectionState = s; this.onconnectionstatechange?.(); }
  close() { this.gone = true; this.connectionState = 'closed'; const o = phones.get(this.remote); if (o && !o.gone && o.connectionState === 'connected') setTimeout(() => { if (!o.gone) o.turn('disconnected'); }, 1000); }
}
/** Players in one lobby. The host passes messages on, with delay, and some never arrive. */
class Room {
  constructor(n, { loss = 0, seed = 5, mics = true, size = 30 } = {}) { this.t = 0; this.loss = loss; this.rand = mulberry(seed); this.mail = []; this.all = []; this.names = 0; for (let i = 0; i < n; i++) this.add(i, mics, size); for (const a of this.all) for (const b of this.all) if (a !== b) a.voice.enter(b.slot); }
  add(slot, mic, size = 30) {
    const m = { slot, here: true, head: new Vector3(this.rand() * size, 1, this.rand() * size), ears: 0, track: { name: 'mic' + this.names++ } }; m.voice = new Voice({ Phone, now: () => this.t, ear: (track) => { m.ears++; return { track, level: () => 0.4, at: (p, k) => { m.last = [p, k]; }, stop: () => { m.ears--; } }; }, send: (to, d) => { if (m.here && this.rand() >= this.loss) this.mail.push([this.t + 0.12, m.slot, to, JSON.stringify(d)]); } });
    if (mic) m.voice.speak(m.track); this.all.push(m); return m;
  }
  at(slot) { return this.all.find((m) => m.slot === slot && m.here); }
  async run(secs, dt = 0.1) {
    for (const end = this.t + secs; this.t < end;) { this.t += dt; const now = this.mail.filter((q) => q[0] <= this.t); this.mail = this.mail.filter((q) => q[0] > this.t); for (const [, from, to, d] of now) this.at(to)?.voice.hear(from, JSON.parse(d)); const here = this.all.filter((m) => m.here); for (const m of here) m.voice.tick(dt, () => [m, ...here.filter((o) => o !== m)].map((o) => [o.slot, o.head])); mock.timers.tick(dt * 1000); await settle(); }
  }
  linked(a, b) { return a.voice.linked(b.slot) && b.voice.linked(a.slot); }
}
const lines = (m) => [...m.voice.calls.values()], pairs = (l) => l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b]));

test('everybody hears everybody in a small lobby, even if one message in five gets lost', async () => {
  const R = new Room(8, { loss: 0.2 }); await R.run(60); for (const [a, b] of pairs(R.all)) assert.ok(R.linked(a, b), `${a.slot} and ${b.slot}`); for (const m of R.all) { assert.equal(m.voice.calls.size, 7); assert.equal(m.ears, 7); for (const c of lines(m)) { assert.equal(c.line.sender.track, m.track, 'our own voice goes out'); const o = R.all.find((q) => lines(q).some((k) => k.pc.me === c.pc.remote)); assert.ok(o && o !== m, 'and theirs comes in'); } }
  const live = [...phones.values()].filter((p) => !p.gone).length; assert.equal(live, 56, 'and no telephone is left lying about');
});
test('whatever gets lost at the start is made up for within seconds', async () => {
  phones.clear(); const R = new Room(2, { loss: 1 }), [a, b] = R.all; await R.run(8); assert.ok(!R.linked(a, b)); R.loss = 0; await R.run(7); assert.ok(R.linked(a, b), 'they did not know who the other was');
  phones.clear(); const Q = new Room(2), [c, d] = Q.all; for (const m of Q.all) { const send = m.voice.send; m.voice.send = (to, q) => { if (q.k !== 'ice' || Q.t > 3) send(to, q); }; } await Q.run(3); assert.ok(!Q.linked(c, d)); await Q.run(5); assert.ok(Q.linked(c, d), 'they did not know how to reach each other');
});
test('in a full lobby you hear those around you, and it follows you when you move', async () => {
  phones.clear(); const R = new Room(20, { size: 80 }), me = R.all[3], around = (m) => R.all.filter((o) => o !== m).sort((a, b) => a.head.distanceTo(m.head) - b.head.distanceTo(m.head)); await R.run(40);
  for (const m of R.all) { assert.ok(m.voice.calls.size <= 12, `${m.voice.calls.size} calls at once`); for (const o of around(m).slice(0, 4)) assert.ok(R.linked(m, o) || [m, o].some((q) => q.voice.calls.size > 10 && around(q).slice(0, 12).filter((z) => R.linked(q, z)).length > 9), `${m.slot} hears ${o.slot}, who is beside them`); } const old = around(me).slice(0, 4); let far = R.all.filter((o) => o !== me).sort((a, b) => b.head.distanceTo(me.head) - a.head.distanceTo(me.head))[0]; assert.ok(!R.linked(me, far), 'but not the one at the other end of the forest');
  me.head.copy(far.head).x += 1; await R.run(20); assert.ok(R.linked(me, far), 'until you go there'); assert.ok(old.some((o) => !R.linked(me, o)), 'and those you left behind fade away'); assert.ok([...phones.values()].filter((p) => !p.gone).length % 2 === 0);
});
test('nobody is on the line for nothing, and a microphone can be switched at any time', async () => {
  phones.clear(); const R = new Room(3, { mics: false }), [a, b, c] = R.all; await R.run(10); assert.equal(phones.size, 0, 'no microphone, no calls');
  a.voice.speak(a.track); await R.run(5); assert.ok(R.linked(a, b) && R.linked(a, c) && !R.linked(b, c)); const n = phones.size; b.voice.speak(b.track); await R.run(5); assert.ok(R.linked(b, c)); assert.equal(phones.size, n + 2, 'the line that is there already is used again'); assert.ok(lines(b).every((k) => k.line.sender.track === b.track));
  a.voice.speak(null); await R.run(1); assert.ok(lines(a).every((k) => k.line.sender.track === null), 'off means that nothing goes out'); assert.equal(R.all.reduce((k, m) => k + m.voice.calls.size, 0), 6);
});
test('muting works both ways and outlives the host, and it can be undone', async () => {
  phones.clear(); const R = new Room(4), [a, b, c] = R.all; await R.run(6); assert.equal(a.voice.sign(1), 1, 'talking'); assert.ok(a.voice.loud(1) > 0.3);
  a.voice.mute(1, true); assert.equal(a.voice.calls.size, 2, 'silent at once'); await R.run(3); assert.ok(!a.voice.linked(1) && !b.voice.linked(0) && R.linked(b, c)); assert.equal(a.voice.sign(1), 2); assert.equal(b.voice.sign(0), 0, 'the other one is not told'); await R.run(60); assert.equal(b.voice.calls.size, 2, 'and does not get through later either');
  for (const m of R.all) for (const o of R.all) if (o !== m) m.voice.exit(o.slot, true); await R.run(2); for (const m of R.all) for (const o of R.all) if (o !== m) m.voice.enter(o.slot); await R.run(5); assert.ok(!a.voice.linked(1) && a.voice.silenced(1), 'also with a new host');
  a.voice.mute(1, false); await R.run(4); assert.ok(R.linked(a, b)); assert.equal(a.voice.sign(1), 1); const d = R.add(9, true); a.voice.enter(9); a.voice.mute(9, true); d.voice.enter(0); await R.run(6); assert.ok(a.voice.silenced(9) && !a.voice.linked(9), 'somebody who has only just come in');
});
test('a new host does not cut the line, not even when places change', async () => {
  phones.clear(); const R = new Room(5); await R.run(6); const n = phones.size, gone = R.all[0]; gone.here = false; gone.voice.leave(); const rest = R.all.slice(1); for (const m of rest) for (const o of R.all) if (o !== m) m.voice.exit(o.slot, true); await R.run(4); for (const [a] of pairs(rest)) assert.ok(lines(a).filter((k) => k.live).length >= 3, 'they talk on while the lobby looks for a host');
  rest[0].slot = 12; for (const m of rest) for (const o of rest) if (o !== m) m.voice.enter(o.slot); await R.run(30); for (const [a, b] of pairs(rest)) assert.ok(R.linked(a, b)); assert.equal(phones.size, n, 'nobody had to call again'); for (const m of rest) assert.equal(m.voice.calls.size, 3, 'and the old host is off the line');
});
test('whoever leaves is off the line at once, and nobody inherits their place', async () => {
  phones.clear(); const R = new Room(3), [a, b] = R.all; await R.run(5); a.voice.mute(1, true); await R.run(1); b.here = false; b.voice.leave(); for (const m of R.all) if (m !== b) m.voice.exit(1, false); assert.equal(a.voice.calls.size, 1); const d = R.add(1, true); for (const o of [R.all[0], R.all[2]]) { o.voice.enter(1); d.voice.enter(o.slot); } await R.run(6); assert.ok(R.linked(a, d) && !a.voice.silenced(1), 'a stranger in the same place is not muted');
  a.voice.leave(); assert.equal(a.voice.calls.size, 0); assert.equal(a.ears, 0); b.here = false; await R.run(1); a.voice.hear(17, { k: 'hi', id: 'ab'.repeat(8), on: 1 }); assert.ok(a.voice.folk.has(17)); await R.run(12); assert.ok(!a.voice.folk.has(17), 'a last word from somebody who is gone is forgotten');
});
test('if there is no way through it is tried again, but not all the time', async () => {
  phones.clear(); blocked = () => true; const R = new Room(2), [a, b] = R.all; await R.run(100); const n = phones.size; assert.ok(n >= 6 && n <= 14, `${n / 2} calls in 100 seconds`); assert.ok([...phones.values()].filter((p) => !p.gone).length <= 2); blocked = () => false; await R.run(40); assert.ok(R.linked(a, b));
  const c = lines(a)[0].pc; c.turn('disconnected'); await R.run(4); c.turn('connected'); await R.run(8); assert.equal(lines(a)[0].pc, c, 'a short break is waited out'); c.turn('failed'); await R.run(12); assert.ok(R.linked(a, b) && lines(a)[0].pc !== c, 'a broken line is replaced');
});
test('nonsense from another player is refused', async () => {
  phones.clear(); const R = new Room(2, { mics: false }), [a] = R.all; await R.run(2); const v = a.voice, low = '0'.repeat(16), good = 'v=0\r\nm=audio 9 X 111\r\na=ice-ufrag:x\r\na=fmtp:111 useinbandfec=1\r\n'; v.hear(5, { k: 'hi', id: low, on: 1 }); const other = v.folk.get(1).id;
  for (const d of [null, 7, 'hi', [], {}, { k: 'hi' }, { k: 'hi', id: 5 }, { k: 'hi', id: 'x'.repeat(16) }, { k: 'hi', id: other }, { k: 'hi', id: v.id }, { k: 'offer', n: 1 }, { k: 'offer', n: 'a', s: good }, { k: 'offer', n: 1, s: good + 'm=video 9 X 96\r\n' }, { k: 'offer', n: 1, s: good.replace('m=audio', 'm=application') }, { k: 'offer', n: 1, s: good + 'x'.repeat(13000) }, { k: 'answer', n: 1, s: good }, { k: 'ice', n: 1, c: 5 }, { k: 'ice', n: 1, c: [5, null, [5], ['x'.repeat(900)]] }, { k: 'bye', n: 1 }, { k: 'bye' }]) assert.doesNotThrow(() => v.hear(5, d));
  assert.equal(phones.size, 0); assert.equal(v.folk.get(5).id, low); assert.equal(v.folk.get(1).id, other, 'nobody gets to be somebody else'); v.hear(5, { k: 'offer', n: 3, s: good }); v.hear(5, { k: 'ice', n: 3, c: [5, null, [5], ['x'.repeat(900)], ...Array(200).fill(['candidate:x', '0', 0])] }); await settle(); assert.equal(v.calls.size, 1); assert.ok(lines(a)[0].early.length <= 60); for (let n = 4; n < 200; n++) v.hear(5, { k: 'offer', n, s: good }); await settle(); assert.equal(lines(a)[0].n, 3); assert.ok(phones.size <= 2, 'whoever rings without end is not put through every time'); assert.doesNotThrow(() => new Voice({ Phone: undefined, send() {}, ear() {} }).hear(1, { k: 'hi', id: low }));
});
test('voices carry through the forest, and among friends everywhere', () => {
  for (const least of [0.1, 0.35]) { let was = 2; for (let d = 0; d < 120; d += 0.5) { const k = carries(d, least); assert.ok(k <= was && k >= least && k <= 1); was = k; } } assert.equal(carries(1, 0.1), 1); assert.ok(carries(10, 0.1) > 0.4 && carries(10, 0.1) < 0.6); assert.equal(carries(100, 0.35), 0.35);
});
test('the microphone is open only while it is wanted, and says why if it is not', async () => {
  let open = 0, wait = null, fail = null; const track = () => { const t = { enabled: true, stop() { if (!t.over) open--; t.over = true; } }; open++; return t; }, media = { getUserMedia: async (c) => { assert.ok(c.audio.echoCancellation && !c.video); if (wait) await wait; if (fail) throw Object.assign(new Error('no'), { name: fail }); const t = track(); return { getAudioTracks: () => [t] }; } }; let news = 0, state = 'granted';
  const M = new Mic({ media, rights: { query: async () => ({ state }) }, ear: () => ({ level: () => 0.5, stop() {} }), changed: () => news++ }); assert.equal(await M.may(), 'granted'); assert.ok(await M.open()); assert.equal(open, 1); assert.equal(news, 1); assert.ok(await M.open()); assert.equal(open, 1, 'only once'); for (let i = 0; i < 20; i++) M.tick(0.05); assert.ok(M.level > 0.45); M.still(true); assert.equal(M.track.enabled, false, 'a headset on the table is silent'); for (let i = 0; i < 40; i++) M.tick(0.05); assert.ok(M.level < 0.05); M.still(false); assert.ok(M.track.enabled);
  M.close(); assert.equal(open, 0); assert.equal(M.track, null); M.still(true); await M.open(); assert.equal(M.track.enabled, false); M.close(); M.still(false); let go; wait = new Promise((r) => { go = r; }); const p = M.open(), p2 = M.open(); M.close(); go(); assert.equal(await p, false); assert.equal(await p2, false); assert.equal(open, 0, 'changed your mind while the browser was asking'); wait = null;
  for (const [e, why] of [['NotAllowedError', 'denied'], ['NotFoundError', 'none'], ['NotReadableError', 'busy']]) { fail = e; assert.equal(await M.open(), false); assert.equal(M.why, why); } fail = null; assert.ok(await M.open()); assert.equal(M.why, ''); M.track.onended(); assert.equal(M.track, null); assert.equal(M.why, 'busy'); assert.equal(await new Mic({ media: undefined, rights: undefined, ear() {} }).open(), false); assert.equal(await new Mic({ media, rights: undefined, ear() {} }).may(), 'prompt');
  assert.ok(M.able); globalThis.document = { featurePolicy: { allowsFeature: (f) => f !== 'microphone' } }; assert.equal(M.able, false, 'a page inside another page that does not allow it'); delete globalThis.document;
});
