// Every worm, every boss and how the phases ramp up. Tune the difficulty here.
export const WORMS = {
  grub:     { name: 'Grub', hp: 16, r: 0.05, segs: 9, speed: 2.3, bite: 6, pay: 5, cost: 1, colour: '#a8685c', from: 1 },
  crawler:  { name: 'Crawler', hp: 42, r: 0.08, segs: 12, speed: 2.0, bite: 11, pay: 10, cost: 2, colour: '#87463f', from: 1 },
  spitter:  { name: 'Spitter', hp: 36, r: 0.085, segs: 11, speed: 1.6, bite: 8, pay: 15, cost: 3, colour: '#7c7538', from: 3, spit: 9 },
  burrower: { name: 'Burrower', hp: 62, r: 0.095, segs: 13, speed: 3.5, bite: 15, pay: 18, cost: 3, colour: '#75493a', from: 4, burrow: true },
  brute:    { name: 'Brute', hp: 220, r: 0.17, segs: 13, speed: 1.45, bite: 24, pay: 45, cost: 7, colour: '#7a383c', from: 6, tough: true },
};
export const BOSSES = [
  { name: 'THE WRITHER', hp: 1100, r: 0.6, segs: 20, bite: 28, pay: 300, colour: '#b05a50', charges: 2, attack: 'spit', brood: 2 },
  { name: 'BROOD MOTHER', hp: 2200, r: 0.78, segs: 18, bite: 32, pay: 500, colour: '#b98a6a', charges: 1, attack: 'birth', brood: 5 },
  { name: 'OLD ROT', hp: 3600, r: 0.92, segs: 24, bite: 40, pay: 900, colour: '#6f3a40', charges: 3, attack: 'both', brood: 4 },
];
export const BOSS_EVERY = 5;
export const LOBBY = 20;             // the most players in one lobby
/** What phase n throws at you. After the third boss they come round again, tougher. More players bring more worms. */
export function phasePlan(n, team = 1) {
  const more = Math.min(LOBBY, team) - 1;
  const boss = n % BOSS_EVERY === 0 ? BOSSES[(n / BOSS_EVERY - 1) % BOSSES.length] : null, lap = Math.floor((n - 1) / (BOSS_EVERY * BOSSES.length));
  const list = []; let budget = boss ? 0 : (5 + n * 3.2) * (1 + 0.7 * more), k = n * 7;
  const types = Object.keys(WORMS).filter((t) => WORMS[t].from <= n);
  while (budget >= 1) {              // newest kinds appear most, but never more than half the budget at once
    const pick = types[types.length - 1 - (k++ * 5 % (types.length * 2)) % types.length], t = WORMS[pick].cost <= Math.max(1, budget / 2) ? pick : WORMS.crawler.cost <= budget && k % 2 ? 'crawler' : 'grub';
    list.push(t); budget -= WORMS[t].cost;
  }
  const hp = (1 + 0.09 * (n - 1)) * (1 + lap * 0.5);
  return { n, boss, list, atOnce: Math.min(30, Math.min(2 + n, 13) + Math.round(more * 1.3)), hp, bossHp: hp * (1 + 0.55 * more), speed: Math.min(1.45, 1 + 0.03 * (n - 1)), gap: Math.max(0.5, 2.2 - n * 0.12) / (1 + 0.5 * more) };
}
export const BREAK = 20;             // seconds of quiet between phases
