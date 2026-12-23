import test from 'node:test'; import assert from 'node:assert/strict';
import { save, earn, choose, owns, lookFor, upgrade, level, reached } from '../src/shop.js';
import { CATALOGUE, KINDS, cleanLook, STARTER, find } from '../src/cosmetics.js';
import { hatGeometry, faceGeometry, handGeometry } from '../src/wardrobe.js';
import { GEAR, WEAPONS, MAX_LEVEL } from '../src/arsenal.js';
import { MODELS, HOLSTERS } from '../src/armoury.js';

test('cannot buy without enough worm money, and nothing is taken', () => { save.money = 59; assert.equal(choose('hat', 'acorncap'), 'poor'); assert.equal(save.money, 59); assert.equal(save.look.hat, 'none'); });
test('buying charges once, wears it, and stays owned', () => {
  earn(41); assert.equal(choose('hat', 'acorncap'), 'bought'); assert.equal(save.money, 40); assert.equal(save.look.hat, 'acorncap');
  assert.equal(choose('hat', 'none'), 'worn'); assert.equal(choose('hat', 'acorncap'), 'worn'); assert.equal(save.money, 40); assert.ok(owns('hat', 'acorncap')); assert.ok(!owns('hat', 'crown'));
});
test('nonsense is refused', () => { assert.equal(choose('hat', 'jetpack'), 'poor'); assert.equal(choose('legs', 'long'), 'poor'); assert.deepEqual(cleanLook({ fur: '__proto__', hat: 5 }), STARTER); assert.deepEqual(cleanLook(null), STARTER); assert.equal(lookFor(2).hat, 'acorncap'); });
test('every item in the shop has a model', () => {
  for (const k of KINDS) { assert.equal(CATALOGUE[k][0].price, 0); assert.equal(new Set(CATALOGUE[k].map((i) => i.id)).size, CATALOGUE[k].length); assert.ok(CATALOGUE[k].length <= 12, 'fits the page'); }
  for (const i of CATALOGUE.hat) if (i.id !== 'none') assert.ok(hatGeometry(i.id).attributes.position.count > 50, i.id);
  for (const i of CATALOGUE.face) if (i.id !== 'none') assert.ok(faceGeometry(i.id).attributes.position.count > 50, i.id);
  for (const i of CATALOGUE.hands) for (const s of [0, 1]) { const g = handGeometry(s, 'natural', i.id); assert.equal(g.morphAttributes.position.length, 6); assert.ok(g.attributes.position.count < 2600, `${g.attributes.position.count} vertices`); assert.ok(g.attributes.position.array.every(Number.isFinite)); }
  assert.ok(find('fur', 'gold'));
});
test('you start with the basics and pay for every step up', () => {
  assert.deepEqual(Object.keys(WEAPONS).filter((id) => level(id)), ['machete', 'pistol']); save.money = 0; assert.equal(upgrade('pistol'), 'poor'); assert.equal(level('pistol'), 1);
  save.money = 1000; assert.equal(upgrade('pistol'), 'bought'); assert.equal(level('pistol'), 2); assert.equal(save.money, 1000 - GEAR.pistol.up[0]); assert.equal(upgrade('shotgun'), 'bought'); assert.equal(level('shotgun'), 1); assert.equal(save.money, 1000 - GEAR.pistol.up[0] - GEAR.shotgun.price);
  save.money = 1e6; for (let i = 0; i < 3; i++) assert.equal(upgrade('pistol'), 'bought'); assert.equal(level('pistol'), MAX_LEVEL); const left = save.money; assert.equal(upgrade('pistol'), 'max'); assert.equal(upgrade('nuke'), 'max'); assert.equal(upgrade('__proto__'), 'max'); assert.equal(save.money, left);
});
test('every weapon has a model and a holster within reach', () => { for (const id in WEAPONS) { assert.ok(MODELS[id]().attributes.position.count > 40); assert.ok(Math.hypot(...HOLSTERS[id]) < 0.6); } });
test('checkpoints only move forward', () => { reached(5, 6); reached(3, 0); assert.equal(save.checkpoint, 6); assert.equal(save.best, 5); });
