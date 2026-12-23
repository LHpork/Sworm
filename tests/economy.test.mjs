// Money is meant to be slow, and the best weapons are meant to take days. These numbers prove it, so that nobody makes the game too generous by accident.
import test from 'node:test'; import assert from 'node:assert/strict';
import { phasePlan, WORMS, BOSSES, bonusFor, BREAK, BOSS_EVERY } from '../src/phases.js';
import { GEAR, WEAPONS } from '../src/arsenal.js';
import { MOST_HEARTS, PAY, jobsFor, today, happened, dayOf, JOBS, rankAt, rankOf, RANKS } from '../src/jobs.js';

/** What one phase pays somebody who kills everything in it, and how long it takes them. rate: worms killed a second, once they are there. */
const phase = (n, mode, rate, rips = 0) => { const p = phasePlan(n, 1, mode), pay = p.list.reduce((m, k) => m + WORMS[k].pay * (1 + rips), 0) + bonusFor(n) + (p.boss ? p.boss.pay : 0); return { pay, secs: BREAK + 6 + p.list.length / rate + (p.boss ? 60 : 0) }; };
/** An hour of play: starting from the first phase again after dying in phase `dies`. */
const hour = (mode, rate, dies, rips) => { let pay = 0, t = 0, n = 1; while (t < 3600) { const p = phase(n, mode, rate, rips); pay += p.pay; t += p.secs; n = n >= dies ? 1 : n + 1; } return Math.round(pay * 3600 / t); };
const all = (list) => Object.values(list).reduce((t, g) => ({ money: t.money + g.price + g.up.reduce((a, b) => a + b), hearts: t.hearts + g.hearts + g.last }), { money: 0, hearts: 0 });
const RATES = { 'first evening, easy': ['easy', 0.35, 5, 0.1], 'getting good, medium': ['medium', 0.6, 9, 0.1], 'very good, hard': ['hard', 1.2, 14, 0.1] };

test('money comes slowly', () => {
  for (const [who, how] of Object.entries(RATES)) console.log('   ', who.padEnd(22), String(hour(...how)).padStart(6), 'an hour');
  const [easy, medium, hard] = Object.values(RATES).map((r) => hour(...r)); assert.ok(easy > 400 && easy < 2500, `${easy}`); assert.ok(easy < medium && medium < hard, 'harder modes pay better'); assert.ok(hard < 11000, `${hard}`);
  assert.ok(GEAR.crowbar.price / easy * 60 < 15, 'the first thing to buy comes within a quarter of an hour'); assert.ok(GEAR.uzi.price / easy > 0.3, 'but not everything at once'); assert.ok(WORMS.grub.pay === 1 && WORMS.brute.pay < 10);
});
test('the best weapons take days, however long you play', () => {
  const best = Object.entries(WEAPONS).filter(([, g]) => g.price >= 15000); assert.ok(best.length >= 5); const hard = hour(...RATES['very good, hard']), medium = hour(...RATES['getting good, medium']);
  for (const [id, g] of best.sort((a, b) => a[1].price - b[1].price)) console.log('   ', g.name.padEnd(16), String(g.price).padStart(6), 'money', String(g.hearts).padStart(3), 'hearts |', (g.price / medium).toFixed(1).padStart(5), 'hours on medium,', (g.price / hard).toFixed(1).padStart(4), 'on hard, and never sooner than day', Math.ceil(g.hearts / MOST_HEARTS));
  assert.ok(WEAPONS.rpg.hearts > 2 * MOST_HEARTS, 'the RPG cannot be had in two days'); assert.ok(WEAPONS.rpg.price / medium > 15); for (const [id, g] of best) assert.ok(g.hearts >= 8, id);
});
test('the game cannot be finished in a day, or in a fortnight', () => {
  const { money, hearts } = all(GEAR), hard = hour(...RATES['very good, hard']), days = Math.ceil(hearts / MOST_HEARTS); console.log('    everything costs', money, 'money and', hearts, 'hearts:', Math.round(money / hard), 'hours for a very good player,', days, 'days at the very least'); assert.ok(days > 14); assert.ok(money > hard * 24 * 2, 'two whole days without sleep are not enough');
  assert.equal(MOST_HEARTS, 3 + 1 + BOSSES.length * 2); assert.ok(rankAt(RANKS) / hard > 24, 'the last rank is far away too');
});
test('jobs: three a day, new ones tomorrow, and never one you cannot do', () => {
  const none = () => false, start = new Date(2027, 0, 1); let same = 0; for (let i = 0; i < 400; i++) { const d = new Date(start); d.setDate(d.getDate() + i); const day = dayOf(d), a = jobsFor(day), b = jobsFor(day), c = jobsFor(day, none); assert.deepEqual(a, b); assert.equal(a.length, 3); assert.equal(new Set(a.map((j) => j.id)).size, 3); for (const j of c) assert.ok(!JOBS[j.id].can, j.id); const n = new Date(d); n.setDate(n.getDate() + 1); if (JSON.stringify(jobsFor(dayOf(n))) === JSON.stringify(a)) same++; } assert.ok(same < 8, `${same} days like the day before`);
});
test('a day’s work pays once, and a boss gives its heart once a day', () => {
  const d = today(null, '2027-03-04'), day = { easy: 0, hearts: 0, money: 0 }, does = (e) => { for (const w of happened(d, e)) { day.hearts += w.hearts; day.money += w.money; } };
  // Somebody who does everything there is to do, three times over.
  for (let r = 0; r < 3; r++) { for (const worm in WORMS) for (const [page, how] of [['guns', 'shot'], ['melees', 'cut'], ['gadgets', 'blast'], ['hands', 'rip'], ['hands', 'punch']]) for (let i = 0; i < 60; i++) does({ kill: 1, how, page, worm }); for (let i = 0; i < 20; i++) does({ phase: i + 1, mode: 'hard', clean: true }); for (const boss of BOSSES.keys()) for (let i = 0; i < 4; i++) does({ boss, mode: 'hard' }); }
  assert.equal(day.hearts, MOST_HEARTS); assert.equal(day.money, PAY.reduce((a, b) => a + b)); const again = today(JSON.parse(JSON.stringify(d)), '2027-03-04'); assert.deepEqual(again, d, 'kept until midnight'); assert.equal(happened(again, { boss: 0, mode: 'hard' }).length, 0);
  const next = today(d, '2027-03-05'); assert.equal(next.bosses.length, 0); assert.ok(next.jobs.every((j) => j.have === 0)); assert.equal(happened(next, { boss: 0, mode: 'easy' }).find((w) => /First/.test(w.text)).hearts, 1); for (const bad of [5, {}, { day: '2027-03-05', jobs: [1, 2, 3] }, { day: '2027-03-05', jobs: [{ id: '__proto__', have: 1 }, { id: 'rips', have: NaN }, null] }]) assert.equal(today(bad, '2027-03-05').jobs.length, 3);
});
test('ranks only go up', () => { let last = 0; for (let t = 0; t < 4e5; t += 500) { const r = rankOf(t); assert.ok(r.n >= last && r.title && r.from <= t && (r.to === null || r.to > t)); last = r.n; } assert.equal(last, RANKS); });
