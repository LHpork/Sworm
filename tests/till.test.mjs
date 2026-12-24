// Real money: nothing paid for may ever get lost, and nothing may be handed over twice. No browser and no real store needed.
import test from 'node:test'; import assert from 'node:assert/strict';
const shelf = new Map(); let full = false; globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); shelf.set(k, String(v)); }, removeItem: (k) => shelf.delete(k) };
const { PACKS, pack, lasts } = await import('../src/packs.js'), { save, deliver, hasPack, wearPack, wearsPack, choose, rank, earn } = await import('../src/shop.js'), { Till } = await import('../src/till.js'), { fakeStore } = await import('./fakestore.mjs'), { CATALOGUE, KINDS, find } = await import('../src/cosmetics.js'), { GEAR } = await import('../src/arsenal.js');

const PRICES = Object.fromEntries(Object.entries(PACKS).map(([id, p]) => [id, p.price])), written = () => JSON.parse(shelf.get('sworm.save'));
/** Switches the headset off and on again: only what was written down is left. */
const restart = () => { const s = written(); for (const k in save) delete save[k]; Object.assign(save, structuredClone(s)); };
const fresh = (o = {}) => { full = false; save.money = 0; save.hearts = 0; save.receipts = []; save.owned = []; save.look = { fur: 'natural', hat: 'none', face: 'none', hands: 'leather' }; const win = {}, store = fakeStore({ win, prices: PRICES, ...o }), told = []; return { win, store, told, till: (more = {}) => new Till({ win, wait: 200, told: (id, late) => told.push(late ? id + ' late' : id), ...more }) }; };

test('the packs make sense', () => {
  const money = Object.values(PACKS).filter((p) => p.money), rate = money.map((p) => p.money / p.price); assert.ok(rate.every((r, i) => !i || r > rate[i - 1]), 'a bigger pack gives more for the same money'); const all = Object.values(GEAR).reduce((n, g) => n + g.price + g.up.reduce((a, b) => a + b), 0); assert.ok(Math.max(...money.map((p) => p.money)) < all * 0.1, 'no pack buys the whole game');
  for (const [id, p] of Object.entries(PACKS)) { assert.match(id, /^[a-z_]{3,40}$/); assert.ok(p.price >= 0.99 && p.name.length < 24 && p.blurb); assert.equal([p.money, p.hearts, p.wear].filter(Boolean).length, 1, `${id} gives one thing`); assert.equal(lasts(id), !!p.wear); for (const k in p.wear || {}) assert.equal(find(k, p.wear[k])?.pack, id, `${id} ${k}`); }
  for (const k of KINDS) for (const i of CATALOGUE[k]) assert.ok(i.pack ? i.price === null && pack(i.pack).wear[k] === i.id : i.price >= 0, `${k} ${i.id}`);
});
test('what comes in a pack cannot be had for worm money', () => { fresh(); save.money = 1e9; assert.equal(choose('hat', 'wormcrown'), 'pack'); assert.equal(save.money, 1e9); assert.equal(save.look.hat, 'none'); assert.equal(wearPack('outfit_wormking'), false); });
test('on the website there is no till', async () => { fresh(); const t = new Till({ win: {} }); assert.equal(t.state, 'away'); await t.open(); assert.equal(t.state, 'away'); assert.equal(await t.buy('coins_small'), 'failed'); assert.equal(save.money, 0); });
test('buying: you get it once, it is reported as used, and you can buy it again', async () => {
  const { store, told, till } = fresh(), t = till(); assert.equal(t.state, 'asking'); await t.open(); assert.equal(t.state, 'ready'); assert.match(t.price('coins_small'), /0\.99/); assert.equal(await t.buy('coins_small'), 'bought'); assert.equal(store.completed, 'success'); assert.equal(save.money, 2500); assert.deepEqual(save.receipts, []); assert.equal(store.bought.length, 0); assert.equal(store.used.length, 1);
  assert.equal(await t.buy('coins_small'), 'bought'); assert.equal(save.money, 5000); assert.equal(await t.buy('hearts_large'), 'bought'); assert.equal(save.hearts, 20); assert.deepEqual(told, ['coins_small', 'coins_small', 'hearts_large']); assert.equal(written().money, 5000); assert.equal(t.paying, null);
});
test('changing your mind, or a store that says no, changes nothing', async () => {
  const { store, told, till } = fresh(), t = till(); await t.open(); store.next = 'cancel'; assert.equal(await t.buy('coins_huge'), 'cancelled'); store.next = 'refuse'; assert.equal(await t.buy('coins_huge'), 'failed'); assert.equal(store.completed, 'fail'); assert.equal(await t.buy('coins_nonsense'), 'failed'); assert.equal(await t.buy('__proto__'), 'failed'); assert.equal(save.money, 0); assert.deepEqual(told, []);
  store.next = 'pay'; let go; store.hold = new Promise((ok) => { go = ok; }); const first = t.buy('coins_small'); assert.equal(await t.buy('coins_small'), 'busy', 'one at a time'); go(); assert.equal(await first, 'bought'); assert.equal(save.money, 2500);
});
test('paid, and the game was gone before it heard: it is there the next time, once', async () => {
  const { store, told, till } = fresh(), t = till(); await t.open(); store.next = 'die'; const r = t.buy('coins_medium'); assert.equal(await r, 'failed'); await new Promise((ok) => setTimeout(ok, 30)); assert.equal(save.money, 15000, 'asked again straight away'); assert.deepEqual(told, ['coins_medium late']);
  const b = fresh(); b.store.pay('hearts_small'); const next = b.till(); await next.open(); assert.equal(save.hearts, 5); assert.deepEqual(b.told, ['hearts_small late']); await next.open(); await b.till().open(); assert.equal(save.hearts, 5); assert.equal(b.store.used.length, 1);
});
test('handed over, and the headset went off before the store knew: not handed over again', async () => {
  for (const perItem of [false, true]) {
    const { store, told, till } = fresh({ perItem }), t = till(); await t.open(); store.noConsume = true; assert.equal(await t.buy('coins_small'), 'bought'); assert.equal(save.money, 2500); assert.equal(save.receipts.length, 1); await new Promise((ok) => setTimeout(ok, 20)); restart(); assert.equal(save.money, 2500); await till().open(); assert.equal(save.money, 2500, 'still once');
    store.noConsume = false; restart(); await till().open(); assert.equal(save.money, 2500); assert.deepEqual(save.receipts, []); assert.equal(store.used.length, 1); const again = till(); await again.open(); assert.equal(await again.buy('coins_small'), 'bought'); assert.equal(save.money, 5000, 'and the next one counts, also when the store gives the same receipt number again'); assert.deepEqual(told, ['coins_small', 'coins_small']);
  }
});
test('never reported as used before it is written down', async () => {
  const { store, till } = fresh(); shelf.set('sworm.save', JSON.stringify({ money: 0, hearts: 0, owned: [], receipts: [], levels: {}, look: {} })); const t = till(); await t.open(); full = true; assert.equal(await t.buy('coins_large'), 'bought'); assert.equal(save.money, 35000, 'you have it now'); await new Promise((ok) => setTimeout(ok, 20)); assert.equal(store.used.length, 0); assert.equal(store.bought.length, 1);
  full = false; restart(); assert.equal(save.money, 0, 'it was never written down'); await till().open(); assert.equal(save.money, 35000, 'but the store remembers'); assert.equal(store.used.length, 1);
});
test('an outfit is bought once, stays, and comes back on another headset', async () => {
  const { store, told, till } = fresh(), t = till(); await t.open(); assert.equal(await t.buy('outfit_wormking'), 'bought'); assert.ok(hasPack('outfit_wormking') && !hasPack('outfit_gravemonkey')); assert.equal(store.used.length, 0, 'never used up'); assert.equal(await t.buy('outfit_wormking'), 'failed', 'the store does not sell it twice'); assert.ok(wearPack('outfit_wormking') && wearsPack('outfit_wormking')); assert.equal(save.look.hat, 'wormcrown'); assert.equal(choose('hat', 'none'), 'worn'); assert.equal(choose('hat', 'wormcrown'), 'worn');
  save.owned = []; save.receipts = []; save.look = { fur: 'natural', hat: 'none', face: 'none', hands: 'leather' }; await till().open(); assert.ok(hasPack('outfit_wormking')); assert.equal(save.owned.length, 3); await till().open(); assert.equal(save.owned.length, 3); assert.deepEqual(told, ['outfit_wormking', 'outfit_wormking late']); assert.equal(save.money, 0);
});
test('a list from before the last payment is thrown away', async () => {
  const { store, told, till } = fresh(), t = till(); await t.open(); store.slow = 20; const list = t.collect(); store.noConsume = true; assert.equal(await t.buy('coins_small'), 'bought'); await list; await t.collect(); await new Promise((ok) => setTimeout(ok, 120)); assert.equal(save.money, 2500); assert.deepEqual(told, ['coins_small']); assert.equal(save.receipts.length, 1); store.noConsume = false; await t.collect(); assert.deepEqual(save.receipts, []); assert.equal(save.money, 2500);
});
test('a store that does not answer, or not with everything', async () => {
  const a = fresh(); a.store.closed = true; const t = a.till(); await t.open(); assert.equal(t.state, 'failed'); assert.equal(await t.buy('coins_small'), 'failed'); a.store.closed = false; await t.open(); assert.equal(t.state, 'ready'); assert.equal(await t.buy('coins_small'), 'bought');
  const b = fresh(); b.store.noDetails = true; b.store.noList = true; const u = b.till(); await u.open(); assert.equal(u.state, 'ready'); assert.equal(u.price('coins_small'), ''); assert.ok(u.sells('coins_small')); assert.equal(await u.buy('coins_small'), 'bought'); assert.equal(save.money, 2500);
  const c = fresh({ prices: { coins_small: 0.99 } }), v = c.till(); c.store.pay('from_another_game'); await v.open(); assert.ok(v.sells('coins_small') && !v.sells('coins_huge'), 'not on sale'); assert.equal(save.money, 0); assert.equal(c.store.used.length, 0, 'what we do not know we leave alone');
  const d = fresh(), w = d.till({ wait: 15 }); d.store.slow = 60; await w.open(); assert.equal(w.state, 'ready', 'it does not wait for ever');
});
test('in the app the packs stay out of sight until the store sells at least one', async () => {
  assert.ok(new Till({ win: {}, app: false }).stocked, 'the website says where they are sold'); assert.equal(new Till({ win: {} }).stocked, false, 'an app that cannot reach a till');
  const prices = {}, a = fresh({ prices }), t = a.till(); assert.equal(t.stocked, false, 'not asked yet'); await t.open(); assert.equal(t.state, 'ready'); assert.equal(t.stocked, false, 'nothing to sell'); prices.hearts_small = 1.99; await t.open(); assert.ok(t.stocked, 'and there they are, without a new version of the game'); assert.ok(t.sells('hearts_small') && !t.sells('coins_small'));
  const b = fresh(); b.store.closed = true; const u = b.till(); await u.open(); assert.equal(u.stocked, false, 'no answer'); b.store.closed = false; await u.open(); assert.ok(u.stocked);
});
test('a rank is not for sale', () => { fresh(); const n = rank().n, total = save.total; deliver('coins_huge', 'x'); assert.equal(save.money, 80000); assert.equal(save.total, total); assert.equal(rank().n, n); earn(100); assert.equal(save.total, total + 100); });
test('the store page and the game say the same, and the words fit', async () => {
  const { list, tsv } = await import('../tools/store/packs.mjs'), fs = await import('node:fs'), text = fs.readFileSync(new URL('../tools/store/texts.md', import.meta.url), 'utf8'), part = (h) => text.split(`## ${h}\n\n`)[1].split('\n\n## ')[0].trim();
  assert.equal(list.length, 9); assert.ok(tsv.trim().split('\n').every((l) => l.split('\t').length === 6)); for (const [h, most] of [['Name', 40], ['Short description', 500], ['Long description', 1500]]) assert.ok(part(h).length > 3 && part(h).length <= most, `${h}: ${part(h).length} of ${most}`); assert.ok(part('Long description').length >= 500);
});
