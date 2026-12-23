// Every weapon, gadget and body upgrade: what it does, what it costs and how it handles. Level 1 is what you get; each
// further level is bought. Every array holds the value at levels 1 to 5. Prices are in worm money, and the best things
// also cost worm hearts, which cannot be earned any faster than a few a day (see jobs.js).
const nice = (n) => { const k = n < 500 ? 10 : n < 5000 ? 50 : n < 20000 ? 250 : 1000; return Math.round(n / k) * k; };
/** What the four steps up cost, from what the thing itself costs. */
const steps = (price) => (price > 5000 ? [0.2, 0.4, 0.7, 1.1] : [0.3, 0.6, 1.1, 1.8]).map((k) => nice(Math.max(price, 400) * k));
const make = (page, list) => Object.fromEntries(Object.entries(list).map(([id, o]) => [id, { page, hearts: 0, up: steps(o.price), last: Math.max(2, Math.round((o.hearts || 0) / 2)), ...o }]));      // last: hearts for the fifth level

/** long: rides on your back, not your hip. spread: how far shots stray. through: worms one bullet passes through. kick: how hard it jumps. wait: seconds to reload. */
export const GUNS = make('guns', {
  pistol:  { name: 'Pistol', price: 0, up: [150, 350, 800, 1800], blurb: 'Old army sidearm. It shoots.', spread: 0.004, kick: 0.35, wait: 1.25, stats: { damage: [13, 17, 22, 29, 38], mag: [8, 10, 12, 15, 20], rate: [4, 4.6, 5.2, 6, 7] } },
  uzi:     { name: 'Uzi', price: 800, blurb: 'Empties itself in two seconds. Aim roughly.', spread: 0.04, kick: 0.2, wait: 1.3, stats: { damage: [6, 8, 10.5, 14, 18], mag: [25, 30, 36, 44, 55], rate: [13, 14, 15, 16.5, 18] } },
  shotgun: { name: 'Shotgun', price: 2000, blurb: 'Eight pellets. Get close.', long: true, pellets: 8, spread: 0.055, kick: 0.75, wait: 1.5, how: 'blast', stats: { damage: [9, 12, 15, 19, 25], mag: [4, 5, 6, 7, 9], rate: [1.3, 1.45, 1.6, 1.8, 2.1] } },
  smg:     { name: 'SMG', price: 4500, blurb: 'Fast, and it hits what you point at.', long: true, spread: 0.015, kick: 0.16, wait: 1.3, stats: { damage: [11, 14, 18, 23, 30], mag: [30, 34, 38, 44, 52], rate: [9.5, 10.2, 11, 12, 13] } },
  flamer:  { name: 'Flamethrower', price: 10000, hearts: 4, blurb: 'Hold the trigger. Listen to them pop.', long: true, kick: 0, wait: 0, stats: { damage: [60, 80, 105, 140, 185], mag: [4, 5, 6, 7.5, 9.5] } },
  ak47:    { name: 'AK-47', price: 25000, hearts: 12, blurb: 'Every bullet goes through two worms.', long: true, spread: 0.018, kick: 0.3, wait: 1.6, through: 2, stats: { damage: [24, 31, 40, 51, 66], mag: [30, 32, 35, 40, 50], rate: [8.5, 9, 9.5, 10.2, 11] } },
  rpg:     { name: 'RPG', price: 75000, hearts: 30, blurb: 'One rocket. Where there was a swarm, a hole.', long: true, kick: 1.1, wait: 2.4, stats: { damage: [340, 460, 620, 820, 1100], mag: [1, 1, 2, 2, 3], radius: [4.2, 4.6, 5, 5.5, 6.2] } },
});
/** from, to: where the part that hurts begins and ends, in the hand's frame. fast: how quickly it must move (metres a second). again: seconds before the same worm can be hit again. heavy: how it lags behind your hand. */
export const MELEES = make('melees', {
  machete: { name: 'Machete', price: 0, up: [120, 300, 700, 1500], blurb: 'Swing hard. Cuts worms in half.', how: 'cut', from: [0, 0.12, -0.05], to: [0, 0.53, -0.24], fat: 0.05, fast: 2, again: 0.3, heavy: 0, pace: 2.6, stats: { damage: [20, 29, 40, 55, 76] } },
  crowbar: { name: 'Crowbar', price: 150, blurb: 'One crack and they see stars.', how: 'smash', daze: 0.9, from: [0, 0.2, -0.09], to: [0, 0.45, -0.24], fat: 0.07, fast: 2.2, again: 0.32, heavy: 0, pace: 2.6, stats: { damage: [27, 37, 50, 68, 92] } },
  bat:     { name: 'Baseball bat', price: 500, blurb: 'Send them flying into the trees.', how: 'smash', daze: 0.3, from: [0, 0.26, -0.11], to: [0, 0.71, -0.32], fat: 0.075, fast: 2.4, again: 0.4, heavy: 0.15, pace: 2.3, stats: { damage: [24, 33, 45, 62, 84], fling: [6, 7.2, 8.4, 9.6, 11] } },
  katana:  { name: 'Katana', price: 8000, hearts: 3, blurb: 'So sharp you hardly feel the worm.', how: 'cut', long: true, from: [0, 0.1, -0.045], to: [0, 0.735, -0.295], fat: 0.055, fast: 1.5, again: 0.2, heavy: 0, pace: 3.4, stats: { damage: [46, 64, 88, 120, 165] } },
  axe:     { name: 'Battle axe', price: 18000, hearts: 8, blurb: 'Heavy. Takes three at a time.', how: 'cut', long: true, from: [0, 0.31, -0.14], to: [0, 0.58, -0.26], fat: 0.15, fast: 2.6, again: 0.5, heavy: 0.4, pace: 1.8, stats: { damage: [85, 118, 160, 220, 300] } },
  hammer:  { name: 'Battle hammer', price: 45000, hearts: 18, blurb: 'Hit the ground and everything on it jumps.', how: 'smash', long: true, daze: 1.2, from: [0, 0.567, -0.078], to: [0, 0.433, -0.379], fat: 0.1, fast: 2.6, again: 0.6, heavy: 0.55, pace: 1.6, stats: { damage: [130, 180, 245, 330, 450], fling: [5, 6, 7, 8.5, 10], quake: [1.8, 2.1, 2.5, 3, 3.6] } },
});
/** toss: thrown or put down out of the hand that holds it. lasts: it stands there and works for that many seconds. */
export const GADGETS = make('gadgets', {
  bombs:   { name: 'Worm bombs', price: 400, blurb: 'Grab from your chest, throw, run.', toss: true, stats: { damage: [95, 135, 185, 250, 340], mag: [3, 4, 5, 6, 8], radius: [3, 3.3, 3.6, 4, 4.5] } },
  mines:   { name: 'Land mines', price: 1200, blurb: 'Leave one behind you. They always follow.', toss: true, lasts: true, stats: { damage: [130, 180, 240, 320, 430], mag: [2, 3, 4, 5, 6], radius: [2.4, 2.6, 2.9, 3.2, 3.6] } },
  frost:   { name: 'Frost bombs', price: 2500, blurb: 'Freezes them solid. Then break them.', toss: true, stats: { seconds: [3, 3.8, 4.6, 5.6, 7], mag: [2, 2, 3, 4, 5], radius: [2.6, 2.9, 3.2, 3.6, 4.2] } },
  bait:    { name: 'Worm bait', price: 3500, blurb: 'Smells so good they forget about you.', toss: true, lasts: true, stats: { seconds: [7, 9, 11, 13.5, 17], mag: [1, 2, 2, 3, 4], radius: [9, 11, 13, 15, 18] } },
  hook:    { name: 'Grappling hook', price: 6000, hearts: 2, blurb: 'Aim at a tree, hold the trigger, fly.', stats: { reach: [14, 17, 21, 26, 32], pull: [8, 9.5, 11, 13, 15] } },
  coil:    { name: 'Shock coil', price: 12000, hearts: 5, blurb: 'Lightning that jumps from worm to worm.', toss: true, lasts: true, stats: { damage: [16, 22, 30, 40, 54], seconds: [12, 15, 18, 22, 28], mag: [1, 1, 2, 2, 3], radius: [3, 3.4, 3.8, 4.3, 5] } },
  banana:  { name: 'Healing banana', price: 15000, hearts: 8, blurb: 'The only thing that heals. One a night.', stats: { heal: [20, 28, 36, 46, 60] } },
  turret:  { name: 'Auto turret', price: 22000, hearts: 10, blurb: 'Throw it down. It does the shooting.', toss: true, lasts: true, stats: { damage: [9, 12, 16, 21, 28], seconds: [16, 20, 25, 31, 40], mag: [1, 1, 1, 2, 2] } },
  dome:    { name: 'Shield dome', price: 32000, hearts: 14, blurb: 'No worm gets in. A charging boss breaks it.', toss: true, lasts: true, stats: { seconds: [6, 7.5, 9, 11, 14], mag: [1, 1, 2, 2, 3], radius: [1.7, 1.9, 2.1, 2.4, 2.8] } },
});
export const WEAPONS = { ...GUNS, ...MELEES, ...GADGETS };
export const PAGES = { guns: GUNS, melees: MELEES, gadgets: GADGETS };
export const PAGE_NAMES = { guns: 'GUNS', melees: 'MELEES', gadgets: 'GADGETS' };
export const CARRY = 2;                  // how many of each page you can take into the forest
export const BODY = make('body', {
  hide:  { name: 'Thick hide', price: 0, up: [300, 900, 2500, 6000], last: 3, blurb: 'More health.', stats: { health: [100, 130, 165, 205, 260] } },
  rip:   { name: 'Ripper hands', price: 0, up: [250, 700, 2000, 5000], last: 3, blurb: 'Tear bigger worms with less pull.', stats: { strength: [1, 1.35, 1.75, 2.3, 3] } },
  lamp:  { name: 'Headlamp', price: 0, up: [150, 400, 900, 2000], blurb: 'See them sooner.', stats: { light: [1, 1.3, 1.65, 2.1, 2.7] } },
});
export const GEAR = { ...WEAPONS, ...BODY };
export const MAX_LEVEL = 5;
export const STAT_NAMES = { damage: 'Damage', mag: 'Ammo', rate: 'Shots a second', radius: 'Reach', seconds: 'Seconds', fling: 'Fling', quake: 'Quake', reach: 'Rope', pull: 'Pull', heal: 'Heals', health: 'Health', strength: 'Strength', light: 'Brightness' };
export const stat = (id, name, level) => GEAR[id].stats[name][Math.min(MAX_LEVEL, Math.max(1, level)) - 1];
/** Cost of the next step up from `level` (0 means not owned yet); null at the top. */
export const nextCost = (id, level) => level >= MAX_LEVEL ? null : level < 1 ? GEAR[id].price : GEAR[id].up[level - 1];
/** Hearts it takes on top of the money. */
export const nextHearts = (id, level) => level >= MAX_LEVEL ? 0 : level < 1 ? GEAR[id].hearts : level === MAX_LEVEL - 1 ? GEAR[id].last : 0;
export const GOLD = 1000;                // kills with a weapon that turn it to gold
