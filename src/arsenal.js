// Weapons and body upgrades. Level 1 is what you get; each further level is bought
// with worm money. Every array holds the value at levels 1 to 5.
export const WEAPONS = {
  machete: { name: 'Machete', price: 0, up: [60, 150, 320, 600], blurb: 'Swing hard. Cuts worms in half.', stats: { damage: [20, 29, 40, 55, 76] } },
  pistol:  { name: 'Pistol', price: 0, up: [70, 170, 350, 650], blurb: 'Rusty, but it shoots.', stats: { damage: [13, 17, 22, 29, 38], mag: [8, 10, 12, 15, 20], rate: [4, 4.6, 5.2, 6, 7] } },
  bombs:   { name: 'Worm bombs', price: 200, up: [120, 240, 420, 700], blurb: 'Grab from your chest, throw, run.', stats: { damage: [95, 135, 185, 250, 340], mag: [3, 4, 5, 6, 8], radius: [3, 3.3, 3.6, 4, 4.5] } },
  shotgun: { name: 'Shotgun', price: 280, up: [160, 320, 560, 900], blurb: 'Eight pellets. Get close.', stats: { damage: [9, 12, 15, 19, 25], mag: [4, 5, 6, 7, 9], rate: [1.3, 1.45, 1.6, 1.8, 2.1] } },
  flamer:  { name: 'Flamethrower', price: 650, up: [260, 450, 750, 1200], blurb: 'Hold the trigger. Listen to them pop.', stats: { damage: [60, 80, 105, 140, 185], mag: [4, 5, 6, 7.5, 9.5] } },
};
export const BODY = {
  hide:  { name: 'Thick hide', price: 0, up: [100, 220, 420, 700], blurb: 'More health.', stats: { health: [100, 130, 165, 205, 260] } },
  rip:   { name: 'Ripper hands', price: 0, up: [80, 200, 400, 700], blurb: 'Tear bigger worms with less pull.', stats: { strength: [1, 1.35, 1.75, 2.3, 3] } },
  lamp:  { name: 'Headlamp', price: 0, up: [50, 110, 200, 320], blurb: 'See them sooner.', stats: { light: [1, 1.3, 1.65, 2.1, 2.7] } },
};
export const GEAR = { ...WEAPONS, ...BODY };
export const MAX_LEVEL = 5;
export const STAT_NAMES = { damage: 'Damage', mag: 'Ammo', rate: 'Shots a second', radius: 'Blast size', health: 'Health', strength: 'Strength', light: 'Brightness' };
export const stat = (id, name, level) => GEAR[id].stats[name][Math.min(MAX_LEVEL, Math.max(1, level)) - 1];
/** Cost of the next step up from `level` (0 means not owned yet); null at the top. */
export const nextCost = (id, level) => level >= MAX_LEVEL ? null : level < 1 ? GEAR[id].price : GEAR[id].up[level - 1];
