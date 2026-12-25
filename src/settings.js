const KEY = 'sworm.settings', SAVE = 'sworm.save', OLD = 'knucklewood.';
export const DEFAULTS = { volume: 0.8, music: 0.5, voices: 0.8, mic: -1, vignette: 1, turn: 1, graphics: 1, gore: 0, mode: 1 };      // mic: 1 on, 0 off, -1 nobody has asked the player yet
export const OPTIONS = {
  vignette: ['Off', 'Soft', 'Strong'], turn: ['Snap 30°', 'Snap 45°', 'Smooth', 'Off'], graphics: ['Low', 'Medium', 'High'], gore: ['Full', 'Reduced'], mode: ['easy', 'medium', 'hard'],
};
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; /* private mode: play on without saving */ } };
export const settings = { ...DEFAULTS };
{ const s = { ...load(OLD + 'settings'), ...load(KEY) }; for (const k in DEFAULTS) if (Number.isFinite(s[k])) settings[k] = s[k]; }
const listeners = [];
export const onSetting = (f) => { listeners.push(f); for (const k in settings) f(k, settings[k]); };
export function setSetting(k, v) { settings[k] = v; store(KEY, settings); for (const f of listeners) f(k, v); }
// Progress from Knucklewood, this game's peaceful first version, carries over as money.
const old = load(OLD + 'save'), seeds = Array.isArray(old.seeds) ? old.seeds.length : 0;
export const save = { money: Number.isFinite(old.acorns) ? old.acorns : seeds * 50, owned: old.owned, ...load(SAVE) };
/** Says whether it worked. */
export const writeSave = () => store(SAVE, save);
