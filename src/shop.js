// The player's purse, weapons and wardrobe: earn, buy, upgrade, wear, save.
import { save, writeSave } from './settings.js';
import { cleanLook, find, KINDS, STARTER, DEFAULT_FURS } from './cosmetics.js';
import { GEAR, MAX_LEVEL, nextCost } from './arsenal.js';

if (!Number.isFinite(save.money) || save.money < 0) save.money = 0;
save.owned = Array.isArray(save.owned) ? save.owned.filter((s) => typeof s === 'string') : [];
save.levels = Object.fromEntries(Object.keys(GEAR).map((id) => [id, Math.min(MAX_LEVEL, Math.max(GEAR[id].price ? 0 : 1, Math.floor(+save.levels?.[id] || 0)))]));
save.checkpoint = Math.max(1, Math.floor(+save.checkpoint || 1)); save.best = Math.max(0, Math.floor(+save.best || 0));
save.look = cleanLook(save.look); for (const k of KINDS) if (!owns(k, save.look[k])) save.look[k] = STARTER[k];

const listeners = [];
export const onPurse = (f) => listeners.push(f);
const changed = () => { writeSave(); for (const f of listeners) f(save); };
export const level = (id) => save.levels[id] || 0;
export function owns(kind, id) { const i = find(kind, id); return !!i && (i.price === 0 || save.owned.includes(`${kind}:${id}`)); }
export function earn(n) { if (n > 0) { save.money += Math.round(n); changed(); } }
export function reached(phase, checkpoint) { save.best = Math.max(save.best, phase); if (checkpoint) save.checkpoint = Math.max(save.checkpoint, checkpoint); changed(); }
/** Buys a weapon or its next level. Returns 'bought', 'poor' or 'max'. */
export function upgrade(id) { const cost = Object.hasOwn(GEAR, id) ? nextCost(id, level(id)) : null; if (cost === null) return 'max'; if (save.money < cost) return 'poor'; save.money -= cost; save.levels[id] = level(id) + 1; changed(); return 'bought'; }
/** Wears something, buying it first if needed. Returns 'worn', 'bought' or 'poor'. */
export function choose(kind, id) {
  const item = find(kind, id); if (!item) return 'poor'; let result = 'worn';
  if (!owns(kind, id)) { if (save.money < item.price) return 'poor'; save.money -= item.price; save.owned.push(`${kind}:${id}`); result = 'bought'; }
  save.look[kind] = id; save.dressed = true; changed(); return result;
}
/** Online, players who never picked a fur get different ones so they can be told apart. */
export const lookFor = (slot = 0) => save.dressed ? { ...save.look } : { ...save.look, fur: DEFAULT_FURS[slot % DEFAULT_FURS.length] };
export { save };
