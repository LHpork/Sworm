import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { save, earn, choose, owns, lookFor, upgrade, level, reached, carry, carried, loadout, note, golden } from '../src/shop.js';
import { CATALOGUE, KINDS, cleanLook, STARTER, find } from '../src/cosmetics.js';
import { hatGeometry, faceGeometry, handGeometry } from '../src/wardrobe.js';
import { GEAR, WEAPONS, PAGES, MAX_LEVEL, CARRY, GOLD } from '../src/arsenal.js';
import { holsters, MUZZLE, FORE } from '../src/armoury.js';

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
  assert.deepEqual(Object.keys(WEAPONS).filter((id) => level(id)).sort(), ['machete', 'pistol']); assert.deepEqual(loadout(), ['pistol', 'machete']); save.money = 0; assert.equal(upgrade('pistol'), 'poor'); assert.equal(level('pistol'), 1);
  save.money = 1000; assert.equal(upgrade('pistol'), 'bought'); assert.equal(level('pistol'), 2); assert.equal(save.money, 1000 - GEAR.pistol.up[0]); assert.equal(upgrade('uzi'), 'bought'); assert.equal(level('uzi'), 1); assert.equal(save.money, 1000 - GEAR.pistol.up[0] - GEAR.uzi.price);
  save.money = 1e6; save.hearts = GEAR.pistol.last; for (let i = 0; i < 3; i++) assert.equal(upgrade('pistol'), 'bought'); assert.equal(level('pistol'), MAX_LEVEL); assert.equal(save.hearts, 0, 'the last level takes hearts'); const left = save.money; assert.equal(upgrade('pistol'), 'max'); assert.equal(upgrade('nuke'), 'max'); assert.equal(upgrade('__proto__'), 'max'); assert.equal(save.money, left);
});
test('the best things take worm hearts as well, and nothing is taken if you are short of either', () => {
  save.money = 1e6; save.hearts = GEAR.rpg.hearts - 1; assert.equal(upgrade('rpg'), 'heartless'); assert.equal(save.money, 1e6); assert.equal(save.hearts, GEAR.rpg.hearts - 1); assert.equal(level('rpg'), 0); earn(0, 1); assert.equal(upgrade('rpg'), 'bought'); assert.equal(save.hearts, 0); assert.equal(save.money, 1e6 - GEAR.rpg.price);
  for (const id of ['flamer', 'ak47', 'rpg', 'katana', 'axe', 'hammer', 'hook', 'coil', 'banana', 'turret', 'dome']) assert.ok(WEAPONS[id].hearts > 0, id);
});
test('three pages, and everything that was asked for is on them', () => {
  assert.deepEqual(Object.keys(PAGES), ['guns', 'melees', 'gadgets']); for (const id of ['uzi', 'smg', 'ak47', 'rpg']) assert.equal(WEAPONS[id].page, 'guns'); for (const id of ['katana', 'axe', 'hammer', 'crowbar', 'bat']) assert.equal(WEAPONS[id].page, 'melees'); assert.ok(Object.keys(PAGES.gadgets).length >= 6); for (const p in PAGES) assert.ok(Object.keys(PAGES[p]).length <= 9, 'fits the page');
});
test('you carry two of each page: a third takes the place of the first', () => {
  save.carry = { guns: [], melees: [], gadgets: [] }; for (const id of ['smg', 'bombs']) save.levels[id] = 1; assert.equal(carry('pistol'), 'taken'); assert.equal(carry('uzi'), 'taken'); assert.equal(carry('smg'), 'taken'); assert.deepEqual(save.carry.guns, ['uzi', 'smg']); assert.equal(save.carry.guns.length, CARRY); assert.equal(carry('uzi'), 'left'); assert.deepEqual(save.carry.guns, ['smg']); assert.equal(carry('ak47'), 'no', 'not yours yet'); assert.equal(carry('__proto__'), 'no'); assert.equal(carry('machete'), 'taken'); assert.equal(carry('bombs'), 'taken'); assert.deepEqual(loadout(), ['smg', 'machete', 'bombs']); assert.ok(carried('smg') && !carried('pistol') && !carried('hide'));
});
test('a thousand kills turn a weapon to gold, once', () => { const e = { kill: 1, how: 'cut', page: 'melees', worm: 'grub', id: 'machete' }; let gold = 0; for (let i = 0; i < GOLD + 50; i++) gold += note(e).filter((w) => w.gold === 'machete').length; assert.equal(gold, 1); assert.ok(golden('machete') && !golden('pistol')); });
test('every weapon has its shapes in the file, a place on your body within reach, and none on top of another', () => {
  const bin = fs.readFileSync('assets/arms.bin'), index = JSON.parse(bin.subarray(4, 4 + bin.readUInt32LE(0)).toString()); for (const id in WEAPONS) { assert.ok(index[id].points > 100 && index[id].count > 300, id); if (id !== 'turret') assert.ok(index[id + '_far'].count < index[id].count, id + ' has a rough copy'); } for (const id of ['shotgun_pump', 'rocket', 'hook_head', 'turret_head', 'casing', 'hull']) assert.ok(index[id], id);
  const pairs = (page) => { const l = Object.keys(PAGES[page]); return l.flatMap((a) => l.map((b) => a === b ? [a] : [a, b])); }; for (const guns of pairs('guns')) for (const melees of pairs('melees')) for (const gadgets of pairs('gadgets')) { const at = Object.values(holsters({ guns, melees, gadgets })).map((h) => h.at); assert.equal(at.length, guns.length + melees.length + gadgets.length); at.forEach((p, i) => { assert.ok(Math.hypot(...p) < 0.6); for (let j = 0; j < i; j++) assert.ok(Math.hypot(...p.map((n, k) => n - at[j][k])) > 0.2, `${guns} ${melees} ${gadgets}`); }); }
  for (const id in PAGES.guns) assert.ok(MUZZLE[id], id); for (const id in FORE) assert.ok(PAGES.guns[id].long, id);
});
test('checkpoints only move forward', () => { reached(5, 6); reached(3, 0); assert.equal(save.checkpoint, 6); assert.equal(save.best, 5); });
