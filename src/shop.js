// The player's purse, weapons, wardrobe and diary: earn, buy, upgrade, carry, wear, save.
import { save, writeSave } from './settings.js';
import { cleanLook, find, KINDS, STARTER, DEFAULT_FURS } from './cosmetics.js';
import { GEAR, WEAPONS, PAGES, CARRY, MAX_LEVEL, GOLD, nextCost, nextHearts } from './arsenal.js';
import { today, happened, rankOf, dayOf } from './jobs.js';
import { pack, lasts } from './packs.js';

const count = (n) => Number.isFinite(n) && n > 0 ? Math.floor(n) : 0, fresh = save.carry === undefined;
if (!Number.isFinite(save.money) || save.money < 0) save.money = 0;
save.hearts = count(save.hearts); save.total = count(save.total ?? save.money);          // total: everything ever earned. What was bought does not count: a rank is not for sale
save.owned = Array.isArray(save.owned) ? save.owned.filter((s) => typeof s === 'string') : []; save.receipts = Array.isArray(save.receipts) ? save.receipts.filter((s) => typeof s === 'string') : [];
save.levels = Object.fromEntries(Object.keys(GEAR).map((id) => [id, Math.min(MAX_LEVEL, Math.max(GEAR[id].price ? 0 : 1, Math.floor(+save.levels?.[id] || 0)))]));
save.used = Object.fromEntries(Object.keys(WEAPONS).map((id) => [id, count(save.used?.[id])]));  // kills with each weapon
/** What goes into the forest with you: up to two of each page, and only what is yours. Before there was a choice you carried everything, so then it is the best of what you own. */
save.carry = Object.fromEntries(Object.keys(PAGES).map((p) => { const own = Object.keys(PAGES[p]).filter((id) => save.levels[id]); return [p, fresh ? own.slice(-CARRY) : [...new Set(Array.isArray(save.carry[p]) ? save.carry[p] : [])].filter((id) => own.includes(id)).slice(-CARRY)]; }));
save.checkpoint = Math.max(1, Math.floor(+save.checkpoint || 1)); save.best = Math.max(0, Math.floor(+save.best || 0));
save.look = cleanLook(save.look); for (const k of KINDS) if (!owns(k, save.look[k])) save.look[k] = STARTER[k];

const listeners = [];
export const onPurse = (f) => listeners.push(f);
const changed = () => { const kept = writeSave(); for (const f of listeners) f(save); return kept; };
export const level = (id) => save.levels[id] || 0;
export function owns(kind, id) { const i = find(kind, id); return !!i && (i.price === 0 || save.owned.includes(`${kind}:${id}`)); }
export function earn(n, hearts = 0) { n = Math.round(n); if (!(n > 0) && !(hearts > 0)) return; if (n > 0) { save.money += n; save.total += n; } if (hearts > 0) save.hearts += hearts; changed(); }
export function reached(phase, checkpoint) { save.best = Math.max(save.best, phase); if (checkpoint) save.checkpoint = Math.max(save.checkpoint, checkpoint); changed(); }
/** Buys a weapon or its next level. What you buy you carry. Returns 'bought', 'poor', 'heartless' (not enough hearts) or 'max'. */
export function upgrade(id) {
  const lv = level(id), cost = Object.hasOwn(GEAR, id) ? nextCost(id, lv) : null; if (cost === null) return 'max'; const hearts = nextHearts(id, lv); if (save.money < cost) return 'poor'; if (save.hearts < hearts) return 'heartless';
  save.money -= cost; save.hearts -= hearts; save.levels[id] = lv + 1; if (!lv && WEAPONS[id]) take(id); changed(); return 'bought';
}
const take = (id) => { const l = save.carry[WEAPONS[id].page]; if (!l.includes(id)) l.push(id); while (l.length > CARRY) l.shift(); };
export const carried = (id) => !!WEAPONS[id] && save.carry[WEAPONS[id].page].includes(id);
/** Everything you carry, in the order of the pages. */
export const loadout = () => Object.keys(PAGES).flatMap((p) => save.carry[p]);
/** Takes something along, instead of whichever you picked longest ago if your hands are full, or leaves it at home. Returns 'taken', 'left' or 'no'. */
export function carry(id) { if (!Object.hasOwn(WEAPONS, id) || !level(id)) return 'no'; if (carried(id)) { const p = WEAPONS[id].page; save.carry[p] = save.carry[p].filter((o) => o !== id); changed(); return 'left'; } take(id); changed(); return 'taken'; }
/** Wears something, buying it first if needed. Returns 'worn', 'bought', 'poor' or 'pack' (it only comes in a pack). */
export function choose(kind, id) {
  const item = find(kind, id); if (!item) return 'poor'; let result = 'worn';
  if (!owns(kind, id)) { if (item.pack) return 'pack'; if (save.money < item.price) return 'poor'; save.money -= item.price; save.owned.push(`${kind}:${id}`); result = 'bought'; }
  save.look[kind] = id; save.dressed = true; changed(); return result;
}
/** Something was paid for with real money (see till.js). It becomes yours and is written down together with its receipt, in one go, so that it cannot be handed over twice or get lost halfway. Says whether it could be written down. */
export function deliver(id, receipt) {
  const p = pack(id); if (!p) return false;
  if (lasts(id)) { for (const k in p.wear) if (!owns(k, p.wear[k])) save.owned.push(`${k}:${p.wear[k]}`); } else { save.money += p.money || 0; save.hearts += p.hearts || 0; if (!holds(receipt)) save.receipts.push(receipt); }
  return changed();
}
/** The receipts of coins and hearts that you have, while the store does not yet know that you have them. */
export const holds = (receipt) => save.receipts.includes(receipt);
export const forget = (receipt) => { save.receipts = save.receipts.filter((r) => r !== receipt); writeSave(); };
export const keepReceipts = (list) => { const n = save.receipts.length; save.receipts = save.receipts.filter((r) => list.includes(r)); if (save.receipts.length < n) writeSave(); };
export const hasPack = (id) => lasts(id) && Object.entries(pack(id).wear).every(([k, v]) => owns(k, v));
/** Puts on everything that belongs to an outfit. */
export function wearPack(id) { if (!hasPack(id)) return false; Object.assign(save.look, pack(id).wear); save.dressed = true; changed(); return true; }
export const wearsPack = (id) => lasts(id) && Object.entries(pack(id).wear).every(([k, v]) => save.look[k] === v);

/** Online, players who never picked a fur get different ones so they can be told apart. */
export const lookFor = (slot = 0) => save.dressed ? { ...save.look } : { ...save.look, fur: DEFAULT_FURS[slot % DEFAULT_FURS.length] };

/** Today's jobs. A new day starts a new page. */
export function diary(day = dayOf()) { if (save.day?.day !== day) { save.day = today(save.day, day, (id) => level(id) > 0); writeSave(); } return save.day; }
save.day = today(save.day, dayOf(), (id) => level(id) > 0);
/** Tells the diary what happened, pays what it earned and answers with it, to be shown. */
export function note(e) { const won = happened(diary(), e); if (e.kill && Object.hasOwn(save.used, e.id)) { save.used[e.id]++; if (save.used[e.id] === GOLD) won.push({ text: `Golden ${WEAPONS[e.id].name}! ${GOLD} kills`, money: 0, hearts: 0, gold: e.id }); } for (const w of won) earn(w.money, w.hearts); if (won.length) changed(); return won; }
export const golden = (id) => (save.used[id] || 0) >= GOLD;
export const rank = () => rankOf(save.total);
export { save, writeSave };
