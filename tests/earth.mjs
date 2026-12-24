// Is the earth broken open wherever a worm goes through the ground? For the tests of one player and of a lobby.
import assert from 'node:assert/strict'; import { heightAt } from '../src/terrain.js'; import { Burrows } from '../src/burrows.js';
export const up = (p) => p.y - heightAt(p.x, p.z), tally = () => ({ all: 0, good: 0, worst: 0, ridge: 0 });
/** The real thing without a screen. thrown: how often dirt flew. */
export const earth = () => { const B = new Burrows({ add() {} }, {}, { dirt: () => { B.thrown = (B.thrown || 0) + 1; } }); return B; };
/** For every place where a body goes through the ground: how far from the middle of the nearest opening it is, 1 being the edge. */
export function broken(B, S, T) {
  for (const w of [...S.live, ...S.corpses]) {
    if (w.def?.fly || w.wings || w.life && w.t > w.life - 1.1 || w.state === 'warn' || w.state === 'rise') continue; if (w.state === 'under') { if (!w.boss && w.t > 0.1) { const q = w.run?.at(-1); T.ridge = Math.max(T.ridge, q ? Math.hypot(q.x - w.head.x, q.z - w.head.z) : 9); } continue; }
    for (let i = 1; i < w.seg.length; i++) { const a = w.seg[i - 1], b = w.seg[i], ua = up(a), ub = up(b); if (ua > 0 === ub > 0) continue; const k = ua / (ua - ub), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, d = Math.min(9, ...B.holes.filter((h) => h.broken).map((h) => Math.hypot(h.x - x, h.z - z) / (h.r * 1.25))); T.all++; if (d <= 1) T.good++; T.worst = Math.max(T.worst, d); }
  }
}
export function judge(T, who) { console.log(`    ${who}: through the ground`, T.all, 'times,', (T.good / T.all * 100).toFixed(1) + '% inside the opening, the rest at most', T.worst.toFixed(2), 'times as far out | ridge within', T.ridge.toFixed(2), 'm of the digger'); assert.ok(T.all > 150); assert.ok(T.good / T.all > 0.94); assert.ok(T.worst < 1.8, 'always inside the heap of broken earth'); assert.ok(T.ridge < 0.15); }
