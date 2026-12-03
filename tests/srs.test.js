import test from 'node:test'; import assert from 'node:assert/strict';
import * as S from '../site/js/srs.js';
import * as store from '../site/js/store.js';
const { GRADE: G, DAY, MIN } = S; const T0 = new Date(2026, 11, 3, 10, 0, 0).getTime();

test('new card starts due, state new, ease 2.5', () => { const c = S.newCard('1:rec', T0); assert.equal(c.state, 'new'); assert.equal(c.ease, 2.5); assert.equal(S.isDue(c, T0), false); });
test('learning: AGAIN stays at step 0 and is due in 1 min', () => { const c = S.review(S.newCard('x', T0), G.AGAIN, T0); assert.equal(c.state, 'learn'); assert.equal(c.due, T0 + MIN); });
test('learning: GOOD, GOOD graduates to 1 day', () => {
  let c = S.review(S.newCard('x', T0), G.GOOD, T0); assert.equal(c.state, 'learn'); assert.equal(c.due, T0 + 10 * MIN);
  c = S.review(c, G.GOOD, T0 + 10 * MIN); assert.equal(c.state, 'review'); assert.equal(c.interval, 1); assert.equal(c.due, T0 + 10 * MIN + DAY);
});
test('learning: EASY graduates immediately with 4 days', () => { const c = S.review(S.newCard('x', T0), G.EASY, T0); assert.equal(c.state, 'review'); assert.equal(c.interval, 4); });
test('learning: HARD repeats the step (1.5x)', () => { const c = S.review(S.newCard('x', T0), G.HARD, T0); assert.equal(c.step, 0); assert.equal(c.due, T0 + 1.5 * MIN); });
const rev = (interval = 10, ease = 2.5) => ({ id: 'x', state: 'review', step: 0, ease, interval, reps: 5, lapses: 0, due: T0 });
test('review GOOD multiplies by ease', () => { const c = S.review(rev(10), G.GOOD, T0); assert.equal(c.interval, 25); assert.equal(c.ease, 2.5); assert.equal(c.due, T0 + 25 * DAY); });
test('review HARD: x1.2, ease -0.15, at least +1 day', () => { const c = S.review(rev(10), G.HARD, T0); assert.equal(c.interval, 12); assert.ok(Math.abs(c.ease - 2.35) < 1e-9); assert.equal(S.review(rev(1), G.HARD, T0).interval, 2); });
test('review EASY: bonus 1.3 and ease +0.15', () => { const c = S.review(rev(10), G.EASY, T0); assert.ok(Math.abs(c.ease - 2.65) < 1e-9); assert.equal(c.interval, Math.round(10 * 2.65 * 1.3)); });
test('lapse: AGAIN -> relearn, ease -0.2, interval halved, lapses+1', () => { const c = S.review(rev(10), G.AGAIN, T0); assert.equal(c.state, 'relearn'); assert.equal(c.lapses, 1); assert.equal(c.interval, 5); assert.ok(Math.abs(c.ease - 2.3) < 1e-9); assert.equal(c.due, T0 + 10 * MIN); });
test('relearn: GOOD returns to review with reduced interval', () => { const l = S.review(rev(10), G.AGAIN, T0); const c = S.review(l, G.GOOD, T0 + 10 * MIN); assert.equal(c.state, 'review'); assert.equal(c.interval, 5); });
test('ease never drops below 1.3', () => { let c = rev(10, 1.35); for (let i = 0; i < 5; i++) c = S.review({ ...c, state: 'review' }, G.AGAIN, T0); assert.equal(c.ease, 1.3); });
test('interval is capped at 365 days', () => { assert.equal(S.review(rev(300, 2.5), G.EASY, T0).interval, 365); });
test('intervals grow monotonically with repeated GOOD', () => { let c = S.review(S.review(S.newCard('x', T0), G.GOOD, T0), G.GOOD, T0), prev = 0, t = T0; for (let i = 0; i < 8; i++) { assert.ok(c.interval > prev); prev = c.interval; t = c.due; c = S.review(c, G.GOOD, t); } });
test('review() does not mutate its input', () => { const c = rev(); const copy = JSON.stringify(c); S.review(c, G.GOOD, T0); assert.equal(JSON.stringify(c), copy); });
test('isDue: review cards are due all day on their due date, not before', () => {
  const c = { ...rev(), due: T0 + 5 * 3600e3 }; assert.equal(S.isDue(c, T0), true);              // later today
  assert.equal(S.isDue({ ...c, due: T0 + DAY }, T0), false); assert.equal(S.isDue({ ...c, state: 'learn', due: T0 + MIN }, T0), false);
  assert.equal(S.isDue({ ...c, state: 'learn', due: T0 - MIN }, T0), true);
});
test('fmtInterval', () => { assert.equal(S.fmtInterval(30e3), '<1 Min'); assert.equal(S.fmtInterval(10 * MIN), '10 Min'); assert.equal(S.fmtInterval(3 * 3600e3), '3 Std'); assert.equal(S.fmtInterval(5 * DAY), '5 T'); assert.equal(S.fmtInterval(90 * DAY), '3 Mon'); });
test('streak counts consecutive days, tolerates empty today', () => {
  const log = {}; for (let i = 1; i <= 3; i++) log[S.dayKey(T0 - i * DAY)] = { n: 4 };
  assert.equal(S.streak(log, T0), 3); log[S.dayKey(T0)] = { n: 1 }; assert.equal(S.streak(log, T0), 4);
  delete log[S.dayKey(T0 - 2 * DAY)]; assert.equal(S.streak(log, T0), 2); assert.equal(S.streak({}, T0), 0);
});
test('simulation: 30 days of GOOD reviews keep load bounded', () => {
  let c = S.newCard('x', T0), t = T0, n = 0; c = S.review(c, G.GOOD, t); while (t < T0 + 120 * DAY) { t = c.due; c = S.review(c, G.GOOD, t); n++; }
  assert.ok(n < 12, 'reviews in 120 days: ' + n);
});

// ---- store / import-export ----
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
test('store: defaults, save, load roundtrip', () => { const m = mem(); const s = store.load(m); s.cards['1:rec'] = S.newCard('1:rec', T0); store.save(m); const s2 = store.load(m); assert.ok(s2.cards['1:rec']); assert.equal(s2.settings.newPerDay, 10); });
test('store: export -> import roundtrip', () => { const m = mem(); store.load(m); store.get().log['2026-12-01'] = { n: 5, c: 4 }; const json = store.exportJSON(); store.reset(); assert.equal(Object.keys(store.get().log).length, 0); globalThis.localStorage = m; store.importJSON(json); assert.equal(store.get().log['2026-12-01'].n, 5); delete globalThis.localStorage; });
test('store: import rejects garbage', () => { assert.throws(() => store.validateImport('nope'), /JSON/); assert.throws(() => store.validateImport('{"app":"other"}'), /nicht aus dieser App/); assert.throws(() => store.validateImport(JSON.stringify({ app: 'hanyu-lernen', data: { cards: { a: { due: 'x' } }, log: {} } })), /Beschädigte/); });
test('store: rec direction cannot be disabled by imported data', () => { const s = store.validateImport(JSON.stringify({ app: 'hanyu-lernen', data: { cards: {}, log: {}, settings: { dirs: { rec: false } } } })); assert.equal(s.settings.dirs.rec, true); });
