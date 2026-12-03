// localStorage persistence + JSON export/import. No backend.
export const KEY = 'hanyu-lernen.v1';
export const defaults = () => ({
  version: 1,
  settings: { newPerDay: 10, goal: 20, theme: 'auto', dirs: { rec: true, prod: true, aud: false }, autoplay: true, rate: 0.8, predict: true, interleave: true },
  cards: {}, log: {}, tones: { n: 0, c: 0 }, writing: {}, grammarDone: {}, introduced: {},
  calib: {}, misses: {}, mnemo: {}, listen: { n: 0, c: 0, modes: {} }, drills: { n: 0, c: 0, done: {} }, strokeStats: { chars: 0, mistakes: 0, guessN: 0, guessC: 0 }
});

let state = null;
export function load(storage = globalThis.localStorage) {
  try { const raw = storage.getItem(KEY); state = raw ? merge(defaults(), JSON.parse(raw)) : defaults(); }
  catch { state = defaults(); }
  return state;
}
function merge(base, got) {
  const out = { ...base, ...got, settings: { ...base.settings, ...(got.settings || {}) } };
  for (const k of ['drills', 'strokeStats', 'listen']) out[k] = { ...base[k], ...(got[k] || {}) };
  for (const k of ['calib', 'misses', 'mnemo']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
  out.settings.dirs = { ...base.settings.dirs, ...((got.settings || {}).dirs || {}), rec: true };
  return out;
}
export function get() { return state || load(); }
export function save(storage = globalThis.localStorage) { try { storage.setItem(KEY, JSON.stringify(get())); } catch (e) { console.warn('save failed', e); } }

export function exportJSON() { return JSON.stringify({ app: 'hanyu-lernen', exported: new Date().toISOString(), data: get() }, null, 1); }
export function validateImport(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('Keine gültige JSON-Datei.'); }
  const d = o && o.app === 'hanyu-lernen' ? o.data : null;
  if (!d || typeof d !== 'object' || typeof d.cards !== 'object' || typeof d.log !== 'object') throw new Error('Datei stammt nicht aus dieser App.');
  for (const c of Object.values(d.cards)) if (typeof c.due !== 'number' || typeof c.interval !== 'number') throw new Error('Beschädigte Kartendaten.');
  return merge(defaults(), d);
}
export function importJSON(text) { state = validateImport(text); save(); return state; }
export function reset() { state = defaults(); save(); }
