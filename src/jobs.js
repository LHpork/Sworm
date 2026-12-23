// Reasons to come back tomorrow: three small jobs a day, a heart from the first of each boss a day, and a rank for life.
// Nothing here punishes a missed day. There is no streak to lose and nothing runs out; what you have, you keep.
import { mulberry } from './rng.js';
import { BOSSES, WORMS } from './phases.js';

const MEAN = { easy: 0, medium: 1, hard: 2 };
/** What can be asked for. test: does this happening count, and for how much? can: only asked of players who are able to. */
const EASY = {
  kills:   { n: 80, text: (n) => `Kill ${n} worms`, test: (e) => e.kill ? 1 : 0 },
  clear:   { n: 6, text: (n) => `Clear ${n} phases`, test: (e) => e.phase ? 1 : 0 },
  grubs:   { n: 45, text: (n) => `Squash ${n} grubs`, test: (e) => e.kill && e.worm === 'grub' ? 1 : 0 },
  crawl:   { n: 40, text: (n) => `Kill ${n} crawlers`, test: (e) => e.kill && e.worm === 'crawler' ? 1 : 0 },
};
const STYLE = {
  rips:    { n: 10, text: (n) => `Rip ${n} worms apart`, test: (e) => e.kill && e.how === 'rip' ? 1 : 0 },
  melee:   { n: 30, text: (n) => `Kill ${n} worms with melees`, test: (e) => e.kill && e.page === 'melees' ? 1 : 0 },
  guns:    { n: 60, text: (n) => `Kill ${n} worms with guns`, test: (e) => e.kill && e.page === 'guns' ? 1 : 0 },
  gadgets: { n: 20, text: (n) => `Kill ${n} worms with gadgets`, test: (e) => e.kill && e.page === 'gadgets' ? 1 : 0, can: (has) => has('bombs') || has('mines') || has('coil') || has('turret') },
  fists:   { n: 5, text: (n) => `Punch or crush ${n} worms to death`, test: (e) => e.kill && (e.how === 'punch' || e.how === 'squeeze') ? 1 : 0 },
  sky:     { n: 12, text: (n) => `Bring down ${n} skyworms`, test: (e) => e.kill && WORMS[e.worm]?.fly ? 1 : 0 },
};
const TOUGH = {
  boss:    { n: 1, text: () => 'Kill a boss', test: (e) => e.boss !== undefined ? 1 : 0 },
  spit:    { n: 15, text: (n) => `Kill ${n} spitters`, test: (e) => e.kill && e.worm === 'spitter' ? 1 : 0 },
  burrow:  { n: 12, text: (n) => `Kill ${n} burrowers`, test: (e) => e.kill && e.worm === 'burrower' ? 1 : 0 },
  clean:   { n: 2, text: (n) => `Clear ${n} phases without a bite`, test: (e) => e.phase && e.clean ? 1 : 0 },
  medium:  { n: 4, text: (n) => `Clear ${n} phases on MEDIUM or HARD`, test: (e) => e.phase && MEAN[e.mode] > 0 ? 1 : 0 },
  hard:    { n: 2, text: (n) => `Clear ${n} phases on HARD`, test: (e) => e.phase && e.mode === 'hard' ? 1 : 0 },
};
const POOLS = [EASY, STYLE, TOUGH];
export const JOBS = { ...EASY, ...STYLE, ...TOUGH };
export const PAY = [50, 80, 130];        // worm money for each; every one of them also gives a heart
export const ALL_DONE = 1;               // one more heart for finishing all three
/** Hearts a boss drops the first time you kill it in a day. */
export const bossHearts = (mode) => mode === 'hard' ? 2 : 1;
/** The most hearts anybody can earn in one day, however long they play. */
export const MOST_HEARTS = POOLS.length + ALL_DONE + BOSSES.length * bossHearts('hard');

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** The day's three jobs: the same for everybody, except for those a player cannot do yet. has(id): do they own it? */
export function jobsFor(day, has = () => true) {
  let seed = 7; for (const c of day) seed = (seed * 31 + c.charCodeAt(0)) >>> 0; const rng = mulberry(seed); for (let i = 0; i < 4; i++) rng();
  return POOLS.map((pool) => { const ids = Object.keys(pool), from = Math.floor(rng() * ids.length); for (let i = 0; i < ids.length; i++) { const id = ids[(from + i) % ids.length]; if (!pool[id].can || pool[id].can(has)) return { id, have: 0 }; } });
}
export const jobText = (j) => JOBS[j.id].text(JOBS[j.id].n), jobDone = (j) => j.have >= JOBS[j.id].n, jobPart = (j) => Math.min(1, j.have / JOBS[j.id].n);
/** Today's page of the diary. Whatever is stored may be old, or nonsense. */
export function today(stored, day = dayOf(), has) {
  const good = stored?.day === day && Array.isArray(stored.jobs) && stored.jobs.length === POOLS.length && stored.jobs.every((j, i) => j && Object.hasOwn(POOLS[i], j.id) && Number.isFinite(j.have) && j.have >= 0);
  return good ? { day, jobs: stored.jobs.map((j) => ({ id: j.id, have: j.have })), bosses: Array.isArray(stored.bosses) ? stored.bosses.filter((i) => BOSSES[i]) : [] } : { day, jobs: jobsFor(day, has), bosses: [] };
}
/** Something happened. e: { kill, how, page, worm } or { phase, mode, clean } or { boss, mode }. Changes the diary and answers what it earned: [{ text, money, hearts }]. */
export function happened(diary, e) {
  const won = [], before = diary.jobs.every(jobDone);
  diary.jobs.forEach((j, i) => { if (jobDone(j)) return; const k = JOBS[j.id].test(e); if (!k) return; j.have += k; if (jobDone(j)) won.push({ text: `Job done: ${jobText(j)}`, money: PAY[i], hearts: 1 }); });
  if (!before && diary.jobs.every(jobDone)) won.push({ text: 'All of today’s jobs done', money: 0, hearts: ALL_DONE });
  if (e.boss !== undefined && !diary.bosses.includes(e.boss)) { diary.bosses.push(e.boss); won.push({ text: 'First kill of the day', money: 0, hearts: bossHearts(e.mode) }); }
  return won;
}

// ---- rank: everything you ever earned -------------------------------------------------------
const TITLES = ['Worm food', 'Mud crawler', 'Twig snapper', 'Grub squasher', 'Night walker', 'Worm hunter', 'Skin ripper', 'Branch runner', 'Swarm breaker', 'Wing clipper', 'Heart taker', 'Butcher', 'Boss killer', 'Forest ghost', 'Blood moon', 'Exterminator', 'Nightmare', 'Worm king', 'Swarm lord', 'Sworm legend'];
export const RANKS = TITLES.length;
/** Money it takes in all to reach rank n (the first is rank 1). */
export const rankAt = (n) => Math.round(60 * (n - 1) ** 2.9 / 10) * 10;
export function rankOf(total) { let n = 1; while (n < RANKS && total >= rankAt(n + 1)) n++; return { n, title: TITLES[n - 1], from: rankAt(n), to: n < RANKS ? rankAt(n + 1) : null }; }
export const titleOf = (n) => TITLES[Math.min(RANKS, Math.max(1, Math.floor(n) || 1)) - 1];
