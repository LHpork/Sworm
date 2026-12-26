// The composer, played on a pretend sound card: every note exists, comes on time, and nothing that buzzes gets onto a menu.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Score, CUTS, MARCH, near } from '../src/score.js';
const D = 36.708, hz = (n) => D * 2 ** (n / 12);
/** A sound card that only writes down what it is told. */
function card() {
  const notes = [], c = { currentTime: 0, notes }; const param = () => ({ value: 0, all: [], setValueAtTime(v, t) { assert.ok(Number.isFinite(v) && Number.isFinite(t)); this.value = v; this.all.push([v, t]); }, linearRampToValueAtTime(v, t) { assert.ok(Number.isFinite(v) && Number.isFinite(t)); this.all.push([v, t]); }, setTargetAtTime(v, t) { this.value = v; this.all.push([v, t]); } });
  const node = (o = {}) => ({ to: [], connect(n) { this.to.push(n); return n; }, disconnect() { this.gone = true; }, ...o });
  c.createGain = () => node({ gain: param() }); c.createBiquadFilter = () => { const f = node({ frequency: { value: 0 }, Q: { value: 0 }, filter: true }); c.lastFilter = f; return f; }; c.createStereoPanner = () => node({ pan: { value: 0 } });
  c.createBufferSource = () => { c.lastFilter = null; const s = node({ playbackRate: param(), start(t, at) { s.t = t; s.at = at; s.dark = c.lastFilter?.frequency.value ?? 0; s.now = c.currentTime; notes.push(s); }, stop(t) { s.end = t; } }); return s; }; return c;
}
const tape = { sampleRate: 1000, length: 400, getChannelData: () => { const x = new Float32Array(400); x[100] = 0.9; return x; } }, which = (at) => Object.keys(CUTS).find((k) => at >= CUTS[k][0] - 1e-6 && at < CUTS[k][0] + CUTS[k][1]);
const band = () => { const c = card(), way = () => c.createGain(), S = new Score(c, { dry: way(), wet: way() }, { dry: way(), wet: way() }); S.load(tape); return [c, S]; };
const run = (c, S, secs, scene, how = {}) => { const end = c.currentTime + secs; let most = 0; while (c.currentTime < end) { const n = c.notes.length; S.tick(scene, how); most = Math.max(most, c.notes.length - n); c.currentTime += 1 / 72; } return most; };

test('the table of recordings fits the file', () => {
  const all = Object.values(CUTS).sort((a, b) => a[0] - b[0]); assert.ok(all.length > 40); let end = 0.3; for (const [at, long, tone] of all) { assert.ok(at >= end, 'no two overlap'); assert.ok(long > 0.4 && tone >= 0); end = at + long; }
  const size = fs.statSync(new URL('../assets/music.mp3', import.meta.url)).size; assert.ok(Math.abs(size / 8000 - end) < 3, `64 kbit a second: ${size / 8000} s against ${end}`); assert.ok(size < 2.5e6);
});
test('each note is played on a recording close to it', () => { for (const [who, from, to, off] of [['bass', 7, 13, 2.1], ['cello', 15, 32, 4.1], ['horn', 20, 32, 4.1], ['key', 12, 32, 9], ['dig', 7, 24, 7], ['brass', 8, 28, 5.1]]) for (let n = from; n <= to; n++) { const cut = near(who, n), away = 12 * Math.log2(hz(n) / CUTS[cut][2]); assert.ok(Math.abs(away) <= off, `${who} ${n}: ${cut} is ${away.toFixed(1)} semitones away`); } });
for (const [scene, how, secs] of [['menu', {}, 320], ['rest', {}, 200], ['calm', {}, 120], ['fight', { heat: 0.35 }, 60], ['fight', { heat: 0.7 }, 60], ['fight', { heat: 1 }, 60], ['fight', { heat: 0.9, boss: true }, 60]]) test(`${scene} ${JSON.stringify(how)}: whole notes, on time, a few in every picture`, () => {
  const [c, S] = band(), most = run(c, S, secs, scene, how); assert.ok(c.notes.length > secs * 0.4, `${c.notes.length} notes`); assert.ok(most <= 12, `${most} at once`); assert.ok(S.todo.length < 80);
  for (const s of c.notes) {
    const cut = which(s.at); assert.ok(cut, `something starts at ${s.at}`); const [r0, r1] = [s.playbackRate.all[0][0], s.playbackRate.all.at(-1)[0]], used = (s.end - 0.02 - s.t) * (r0 + r1) / 2; assert.ok(s.at + used <= CUTS[cut][0] + CUTS[cut][1] + 0.01, `${cut} runs into the next recording`); assert.ok(s.t >= s.now - 1e-9 && s.end > s.t, 'not in the past');
    if (scene === 'menu' || scene === 'rest') { assert.ok(!/^(trem|shiver|roll|wail|key_low|iron|stick|dig)/.test(cut), `${cut} buzzes, and this is a menu`); if (/^(bass|pedal)/.test(cut)) assert.ok(s.dark > 0 && s.dark <= 300, `${cut} without its overtones`); }
  }
  const late = c.notes.filter((s) => s.t - s.now < 0.05 && s.now > 0.5); assert.equal(late.length, 0, 'everything is written well ahead');
});
test('the chant is played in the menu, and over a boss', () => {
  for (const M of MARCH) for (const n of [M.low, ...M.pad, ...(M.tune || [])]) assert.ok(n >= 7 && n <= 32); assert.equal(MARCH.filter((M) => M.tune).length, 4);
  const [c, S] = band(); run(c, S, 30, 'fight', { heat: 0.9, boss: true }); const brass = c.notes.filter((s) => /^(blare|bone|tuba)/.test(which(s.at))).map((s) => Math.round(12 * Math.log2(CUTS[which(s.at)][2] * s.playbackRate.all[0][0] / D))).filter((n) => n > 20); assert.deepEqual(brass.slice(0, 8), [27, 26, 27, 24, 26, 22, 24, 24]);
});
test('a new scene drops what was planned, and waits for the horn', () => {
  const [c, S] = band(); run(c, S, 5, 'calm'); const old = S.bus; assert.ok(S.horn()); const t = c.currentTime; S.tick('fight', { heat: 0.5 }); assert.notEqual(S.bus, old); assert.equal(old.dry.gain.value, 0); const n = c.notes.length; run(c, S, 4, 'fight', { heat: 0.5 }); const first = Math.min(...c.notes.slice(n).map((s) => s.t)); assert.ok(first > t + 2.3 && first < t + 2.8, `the drums start ${first - t} s after the horn`);
});
test('the build-up ends when the phase begins', () => { const [c, S] = band(); run(c, S, 6, 'calm'); const t = c.currentTime; let soon = 7.39; while (soon > 0.02) { S.tick('calm', { soon }); c.currentTime += 1 / 72; soon -= 1 / 72; } const up = c.notes.filter((s) => /^(roll|swell)/.test(which(s.at)) || /^(shiver|trem)/.test(which(s.at)) && s.playbackRate.all.length > 1); assert.equal(up.filter((s) => which(s.at) === 'roll').length, 4); assert.ok(up.length >= 8); for (const s of up) assert.ok(Math.abs(s.end - (t + 7.39)) < 0.25, `${which(s.at)} ends ${(s.end - t - 7.39).toFixed(2)} s from the horn`); });
test('a hiccup does not play everything it missed in one heap', () => { const [c, S] = band(); run(c, S, 10, 'fight', { heat: 1 }); c.currentTime += 3; const n = c.notes.length; S.tick('fight', { heat: 1 }); assert.ok(c.notes.length - n < 16, `${c.notes.length - n} at once`); run(c, S, 5, 'fight', { heat: 1 }); for (const s of c.notes.slice(n)) assert.ok(s.t >= s.now - 1e-9); });
test('without the recordings it stays silent and says so', () => { const c = card(), S = new Score(c, {}, {}); S.tick('menu'); assert.equal(S.horn(), false); assert.equal(S.sting(), false); assert.equal(S.death(), false); assert.equal(c.notes.length, 0); });
test('it finds out how late the browser starts the file', () => { const [, S] = band(); assert.ok(Math.abs(S.shift) < 1e-9); const x = new Float32Array(400); x[126] = 0.9; S.load({ sampleRate: 1000, length: 400, getChannelData: () => x }); assert.ok(Math.abs(S.shift - 0.026) < 1e-9); });
