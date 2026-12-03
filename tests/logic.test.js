import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../site/js/logic.js';
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
test('interleave keeps all items and alternates groups', () => {
  const items = [...Array(6).keys()].map(i => ({ i, g: 'a' })).concat([...Array(6).keys()].map(i => ({ i: i + 6, g: 'b' })), [...Array(3).keys()].map(i => ({ i: i + 12, g: 'c' })));
  const out = L.interleave(items, x => x.g, seeded());
  assert.equal(out.length, 15); assert.equal(new Set(out.map(x => x.i)).size, 15);
  for (let k = 0; k + 1 < 9; k++) assert.notEqual(out[k].g, out[k + 1].g); // first 9 = three full rounds
});
test('interleave with single group is a permutation', () => { const out = L.interleave([1, 2, 3, 4], () => 'x', seeded()); assert.deepEqual(out.slice().sort(), [1, 2, 3, 4]); });
test('calibration bookkeeping and summary', () => {
  const c = {}; for (let i = 0; i < 10; i++) L.recordCalib(c, 2, i < 9); L.recordCalib(c, 0, false);
  const s = L.calibSummary(c); assert.equal(s[0].label, 'Sicher'); assert.equal(s[0].pct, 90); assert.equal(s[2].n, 1); assert.equal(s[1].pct, null);
  assert.match(L.calibHint(c), /passt gut/);
});
test('calibration hint: too little data, overconfidence', () => {
  assert.match(L.calibHint({}), /zu wenig Daten/);
  const c = {}; for (let i = 0; i < 12; i++) L.recordCalib(c, 2, i < 7); assert.match(L.calibHint(c), /58 %/);
});
test('misses are unique per day and old days are pruned', () => {
  const m = {}; L.recordMiss(m, '2026-12-03', 5); L.recordMiss(m, '2026-12-03', 5); L.recordMiss(m, '2026-12-03', 6); assert.deepEqual(m['2026-12-03'], [5, 6]);
  for (let d = 1; d <= 20; d++) L.recordMiss(m, '2026-11-' + String(d).padStart(2, '0'), d); L.recordMiss(m, '2026-12-04', 1);
  assert.ok(Object.keys(m).length <= 15);
});
test('sameSentence checks exact order', () => { assert.ok(L.sameSentence(['我', '是', '学生'], ['我', '是', '学生'])); assert.ok(!L.sameSentence(['我', '是', '学生'], ['是', '我', '学生'])); assert.ok(!L.sameSentence(['我', '是'], ['我'])); });
test('shuffledTokens always differs from the solution', () => { for (let s = 1; s < 40; s++) { const t = ['我', '昨天', '看', '了', '电影']; assert.notEqual(L.shuffledTokens(t, seeded(s)).join(''), t.join('')); } });
test('pickDrills prefers unsolved and respects level', () => {
  const d = [1, 2, 3, 4, 5, 6].map(i => ({ id: i, lvl: i <= 3 ? 1 : 2 })); const out = L.pickDrills(d, 1, 2, { 1: 1 }, seeded());
  assert.equal(out.length, 2); assert.ok(out.every(x => x.lvl === 1)); assert.ok(!out.some(x => x.id === 1));
});
test('strokeCountOptions contains the answer, 4 unique options, positive', () => { for (const n of [1, 2, 5, 12, 20]) { const o = L.strokeCountOptions(n, seeded(n)); assert.ok(o.includes(n)); assert.equal(new Set(o).size, o.length); assert.equal(o.length, 4); assert.ok(o.every(x => x >= 1)); } });
