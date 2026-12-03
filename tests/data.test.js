import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs';
import { DRILLS } from '../site/data/drills.js'; import { COMPS } from '../site/data/comps.js';
import { VOCAB, CHARS } from '../site/data/vocab.js'; import { GRAMMAR } from '../site/data/grammar.js'; import { RADICALS, TONE_SETS } from '../site/js/extra.js';
const strokes = JSON.parse(fs.readFileSync(new URL('../site/data/strokes.json', import.meta.url)));
test('vocab counts: HSK 1/2/3 match the published HSK 2.0 list (extras flagged separately)', () => { const n = l => VOCAB.filter(w => w.lvl === l && !w.extra).length; assert.equal(n(1), 150); assert.equal(n(2), 147); assert.equal(n(3), 298); assert.equal(VOCAB.filter(w => w.extra).length, 12); assert.equal(VOCAB.filter(w => w.lvl === 4).length, 594); assert.equal(VOCAB.length, 1201); });
test('vocab: unique ids and unique headwords', () => { assert.equal(new Set(VOCAB.map(w => w.id)).size, VOCAB.length); const hs = VOCAB.map(w => w.h); assert.equal(new Set(hs).size, hs.length); });
test('vocab: every entry has all fields, syllables match characters, tones valid', () => { for (const w of VOCAB) { assert.ok(w.h && w.de && w.ex && w.exDe, w.h); assert.equal([...w.h].length, w.s.length, w.h); w.s.forEach(x => { assert.ok(x.tone >= 1 && x.tone <= 5); assert.ok(/^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/.test(x.py), w.h + x.py); if (x.tone < 5) assert.ok(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(x.py), 'mark missing ' + w.h + ' ' + x.py); }); assert.equal(w.exPy.length, [...w.ex].length, w.ex); } });
test('vocab: example sentence contains the word (erhua/phrase aside)', () => { for (const w of VOCAB) assert.ok(w.ex.includes(w.h.replace(/儿$/, '')) || w.h === '打电话', w.h); });
test('vocab: all characters are simplified (stroke data exists for every char)', () => { for (const c of CHARS) assert.ok(strokes[c] && strokes[c].strokes.length > 0, c); assert.equal(Object.keys(strokes).length, CHARS.length); });
test('known pinyin spot-checks', () => { const g = h => VOCAB.find(w => w.h === h).s.map(x => x.py).join(' '); assert.equal(g('女儿'), 'nǚ ér'); assert.equal(g('不客气'), 'bú kè qi'); assert.equal(g('旅游'), 'lǚ yóu'); assert.equal(g('谢谢'), 'xiè xie'); assert.equal(g('学校'), 'xué xiào'); assert.equal(g('漂亮'), 'piào liang'); assert.equal(g('喜欢'), 'xǐ huan'); });
test('grammar: 49 lessons (HSK 1-4) with examples', () => { assert.equal(GRAMMAR.length, 49); assert.equal(GRAMMAR.filter(g => g.lvl === 3).length, 9); assert.equal(GRAMMAR.filter(g => g.lvl === 4).length, 20); for (const g of GRAMMAR) { assert.ok(g.ex.length >= 3 && g.rule); g.ex.forEach(e => assert.equal(e.py.length, [...e.zh].length)); } });
test('radical example chars exist in the HSK1-2 set', () => { for (const [, , , ex] of RADICALS) for (const c of ex) assert.ok(CHARS.includes(c), 'missing ' + c); });
test('tone sets: 4 tones each', () => { for (const s of TONE_SETS) assert.equal(s.items.length, 4); });

const REF = JSON.parse(fs.readFileSync(new URL('../tools/hsk-ref.json', import.meta.url)));
const strip = s => s.toLowerCase().replace(/[āáǎà]/g, 'a').replace(/[ēéěè]/g, 'e').replace(/[īíǐì]/g, 'i').replace(/[ōóǒò]/g, 'o').replace(/[ūúǔù]/g, 'u').replace(/[ǖǘǚǜü]/g, 'v').replace(/\s+/g, '');
test('integrity: every word of the reference lists (HSK 1-3) is in the app at the same level', () => {
  for (const r of REF.words) { const w = VOCAB.find(x => x.h === r.h); assert.ok(w, 'missing ' + r.h); assert.equal(w.lvl, r.lvl, 'level ' + r.h); assert.ok(!w.extra, r.h); }
});
test('integrity: second reference (complete-hsk-vocabulary old-1..3) agrees on level', () => {
  for (const e of REF.drk) { const [h, l] = e.split(':'); const w = VOCAB.find(x => x.h === h); assert.ok(w, 'missing ' + h); assert.equal(w.lvl, +l.slice(4), 'level ' + h); }
});
test('integrity: pinyin agrees with reference list except known polyphone choices', () => {
  const allowed = new Set(['得', '还', '长']); // Referenzliste nennt eine andere Lesung desselben Zeichens
  for (const r of REF.words) { const w = VOCAB.find(x => x.h === r.h); if (allowed.has(r.h)) continue; assert.equal(strip(w.s.map(x => x.py).join('')), strip(r.py), r.h); }
});
test('integrity: extras (HSK 1-3) are not on the list and are documented', () => { const hs = new Set(REF.words.map(w => w.h)); for (const w of VOCAB.filter(x => x.lvl < 4)) assert.equal(!!w.extra, !hs.has(w.h), w.h); });
test('integrity: HSK 3 entries have German meaning, example and translation', () => { for (const w of VOCAB.filter(x => x.lvl === 3)) { assert.ok(w.de.length >= 2 && w.exDe.length >= 5, w.h); assert.ok(/[。？！”]$/.test(w.ex), w.h); assert.ok(!/[a-z]{4,} [a-z]{4,}.*\bthe\b/.test(w.de), w.h); } });
test('integrity: polyphone fixes in example sentences', () => { const g = h => VOCAB.find(w => w.h === h).exPy.join(' '); assert.match(g('教'), /jiāo/); assert.match(g('地'), /gāo xìng de shuō/); assert.match(g('校长'), /zhǎng/); });
test('drills: ≥ 20 sentences per level, tokens join to the sentence, pinyin per character', () => {
  for (const l of [1, 2, 3, 4]) assert.ok(DRILLS.filter(d => d.lvl === l).length >= 20, 'level ' + l);
  assert.equal(new Set(DRILLS.map(d => d.id)).size, DRILLS.length);
  for (const d of DRILLS) { assert.ok(d.t.length >= 3 && d.t.length <= 9, d.zh); assert.equal(d.t.join(''), d.zh); assert.equal(d.py.length, [...d.zh].length, d.zh); assert.ok(d.de && d.tag, d.zh); assert.ok(!/\s/.test(d.zh)); }
  assert.equal(new Set(DRILLS.map(d => d.zh)).size, DRILLS.length, 'duplicate sentences');
});
test('drills: every drill word-order is not trivially ambiguous (≥ 2 different tokens)', () => { for (const d of DRILLS) assert.ok(new Set(d.t).size >= 2, d.zh); });
test('components: every character has a decomposition entry; components are strings', () => { for (const c of CHARS) { assert.ok(COMPS[c], 'no comps ' + c); for (const [x, p] of COMPS[c].c) { assert.equal(typeof x, 'string'); assert.equal(typeof p, 'string'); } } });
test('strokes: medians and strokes have equal length for every character', () => { for (const c of CHARS) assert.equal(strokes[c].strokes.length, strokes[c].medians.length, c); });
test('licenses: notices are shipped with the app and cached by the service worker', () => {
  for (const f of ['hanzi-writer-data-ARPHICPL.txt', 'hanzi-writer-LICENSE.txt', 'makemeahanzi-COPYING.txt']) assert.ok(fs.statSync(new URL('../site/vendor/' + f, import.meta.url)).size > 500, f);
  const sw = fs.readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8'); for (const f of ['js/logic.js', 'js/more.js', 'data/drills.js', 'data/comps.js', 'vendor/hanzi-writer-data-ARPHICPL.txt']) assert.ok(sw.includes(f), f);
  assert.ok(fs.readFileSync(new URL('../NOTICE.md', import.meta.url), 'utf8').includes('Arphic'));
});

test('icons use SVG (no PNG) and service worker cache is bumped', () => {
  const man = fs.readFileSync(new URL('../site/manifest.webmanifest', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8');
  assert.match(man, /icons\/icon\.svg/);
  assert.doesNotMatch(man, /\.png/);
  assert.match(html, /apple-touch-icon" href="icons\/icon\.svg"/);
  assert.doesNotMatch(html, /apple-touch-icon\.png/);
  assert.match(sw, /hanyu-v4/); assert.doesNotMatch(sw, /hanyu-v3/); assert.ok(sw.includes('js/listen.js'));
  assert.doesNotMatch(sw, /hanyu-v2/);
  assert.match(sw, /icons\/icon\.svg/);
  assert.doesNotMatch(sw, /icon-192\.png|icon-512\.png|apple-touch-icon\.png/);
});

const H4 = JSON.parse(fs.readFileSync(new URL('../tools/hsk4-ref.json', import.meta.url)));
test('HSK 4: every word of the reference list (clem109 + drkameleon) is in the app, each with pinyin, German, example and strokes', () => {
  const lower = new Set(VOCAB.filter(w => w.lvl < 4).map(w => w.h)); const have = new Set(VOCAB.map(w => w.h));
  for (const h of H4.words) assert.ok(have.has(h), 'missing ' + h);
  const four = VOCAB.filter(w => w.lvl === 4);
  assert.equal(four.length, new Set(H4.words).size - 4, 'HSK4 minus 4 headwords that already exist at lower levels (等 对 过 往)');
  for (const w of four) { assert.ok(!lower.has(w.h)); assert.equal(w.s.length, [...w.h].length, w.h); assert.ok(w.de.length >= 2, w.h); assert.ok(w.ex.includes(w.h.replace(/儿$/, '')), w.h); assert.ok(w.exDe.length > 3, w.h); assert.equal(w.exPy.length, [...w.ex].length, w.h); for (const c of w.h) assert.ok(strokes[c], 'no strokes ' + c); }
});
test('progress compat: ids 1..607 unchanged (first/last of the old list), new ids follow', () => {
  assert.equal(VOCAB[0].h, '爱'); assert.equal(VOCAB[606].id, 607); assert.ok(VOCAB.slice(0, 607).every(w => w.lvl <= 3)); assert.ok(VOCAB.slice(607).every(w => w.lvl === 4)); assert.equal(VOCAB[607].id, 608);
});
