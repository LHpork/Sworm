// Every worm, every boss and how the phases ramp up. Tune the difficulty here.
export const WORMS = {
  grub:     { name: 'Grub', hp: 16, r: 0.05, segs: 9, speed: 2.3, bite: 6, pay: 1, cost: 1, colour: '#a8685c', from: 1 },
  crawler:  { name: 'Crawler', hp: 42, r: 0.08, segs: 12, speed: 2.0, bite: 11, pay: 2, cost: 2, colour: '#87463f', from: 1 },
  flyer:    { name: 'Skyworm', hp: 24, r: 0.055, segs: 11, speed: 3.4, bite: 7, pay: 3, cost: 2, colour: '#8a5a4c', from: 2, fly: true },
  spitter:  { name: 'Spitter', hp: 36, r: 0.085, segs: 11, speed: 1.6, bite: 8, pay: 3, cost: 3, colour: '#7c7538', from: 3, spit: 9 },
  burrower: { name: 'Burrower', hp: 62, r: 0.095, segs: 13, speed: 3.5, bite: 15, pay: 4, cost: 3, colour: '#75493a', from: 4, burrow: true },
  brute:    { name: 'Brute', hp: 220, r: 0.17, segs: 13, speed: 1.45, bite: 24, pay: 9, cost: 7, colour: '#7a383c', from: 6, tough: true },
};
export const BOSSES = [
  { name: 'THE WRITHER', hp: 1100, r: 0.6, segs: 20, bite: 28, pay: 60, colour: '#b05a50', charges: 2, attack: 'spit', brood: 2 },
  { name: 'BROOD MOTHER', hp: 2200, r: 0.78, segs: 18, bite: 32, pay: 100, colour: '#b98a6a', charges: 1, attack: 'birth', brood: 5 },
  { name: 'OLD ROT', hp: 3600, r: 0.92, segs: 24, bite: 40, pay: 160, colour: '#6f3a40', charges: 3, attack: 'both', brood: 4 },
];
/** For clearing phase n, for tearing an egg sac off a boss, and for shooting one. Money is meant to be slow: see tests/economy.test.mjs before making any of this bigger. */
export const bonusFor = (n) => 2 + n, SAC = { rip: 8, other: 4 };
export const BOSS_EVERY = 5;
/** The three modes. worms: how many come. crowd: how many are out at once, at first and more with every phase, up to `most`. pack: how many come up together. fangs: how many may bite you at the same moment. */
export const MODES = {
  easy:   { name: 'EASY', worms: 1, crowd: [3, 1, 14], pack: 1, fangs: 3, escort: 0 },
  medium: { name: 'MEDIUM', worms: 2.2, crowd: [7, 2, 30], pack: 3, fangs: 4, escort: 0.25 },
  hard:   { name: 'HARD', worms: 5.5, crowd: [18, 5, 60], pack: 6, fangs: 6, escort: 0.45 },
};
export const LOBBY = 20;             // the most players in one lobby
/** What phase n throws at you. After the third boss they come round again, tougher. More players bring more worms. */
export function phasePlan(n, team = 1, mode = 'easy') {
  const more = Math.min(LOBBY, team) - 1, M = MODES[mode] || MODES.medium;
  const boss = n % BOSS_EVERY === 0 ? BOSSES[(n / BOSS_EVERY - 1) % BOSSES.length] : null, lap = Math.floor((n - 1) / (BOSS_EVERY * BOSSES.length));
  const list = []; let budget = (5 + n * 3.2) * M.worms * (1 + 0.7 * more) * (boss ? M.escort : 1), k = n * 7;
  const types = Object.keys(WORMS).filter((t) => WORMS[t].from <= n);
  while (budget >= 1 && list.length < 600) {              // newest kinds appear most, but never more than half the budget at once
    const pick = types[types.length - 1 - (k++ * 5 % (types.length * 2)) % types.length], t = WORMS[pick].cost <= Math.max(1, budget / 2) ? pick : WORMS.crawler.cost <= budget && k % 2 ? 'crawler' : 'grub';
    list.push(t); budget -= WORMS[t].cost;
  }
  const hp = (1 + 0.09 * (n - 1)) * (1 + lap * 0.5);
  return { n, boss, list, atOnce: Math.min(60, Math.min(M.crowd[0] + M.crowd[1] * (n - 1), M.crowd[2]) + Math.round(more * 1.3)), pack: M.pack + Math.floor(more / 4), hp, bossHp: hp * (1 + 0.55 * more), speed: Math.min(1.45, 1 + 0.03 * (n - 1)), gap: Math.max(0.5, 2.2 - n * 0.12) / (1 + 0.5 * more) };
}
export const BREAK = 20;             // seconds of quiet between phases

/** How much of the crowd a device can take, from 0.4 to 1. slow: seconds a picture takes, on average. A headset has to show at least 60 a second all the time (Meta's rule for every game), so there the crowd gets smaller sooner than on a screen. */
export const bearable = (ease, slow, dt, headset) => Math.min(1, Math.max(0.4, ease + (slow > 1 / (headset ? 61 : 48) ? -0.06 : slow < 1 / (headset ? 68 : 57) ? 0.04 : 0) * dt));
