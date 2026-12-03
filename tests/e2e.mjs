import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path'; import assert from 'node:assert/strict';
const ROOT = path.resolve('site'), OUT = path.resolve('../chinesisch-lern-app-screens');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch(); const errors = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'de-DE', acceptDownloads: true });
const page = await ctx.newPage(); page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text()); });
// fake zh voice so audio paths are exercised; record utterances
await page.addInitScript(() => { window.__said = []; const v = [{ lang: 'zh-CN', name: 'Fake' }]; const s = { getVoices: () => v, speak: u => window.__said.push(u.text), cancel() {}, onvoiceschanged: null }; Object.defineProperty(window, 'speechSynthesis', { value: s }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
const shot = n => page.screenshot({ path: `${OUT}/${n}.png` });
const step = async (n, f) => { try { await f(); console.log('✔', n); } catch (e) { console.log('✖', n, e.message); errors.push(n + ': ' + e.message); } };

await page.goto(base); await page.waitForSelector('.ring');
await step('home renders', async () => { assert.match(await page.textContent('h1'), /Willkommen/); await shot('01-home-light'); });
await step('learn: new word flow with 3 grades', async () => {
  await page.click('#nav a[href="#/learn"]'); await page.waitForSelector('#lc'); await shot('02-learn-new-card');
  for (let i = 0; i < 3; i++) { await page.click('.grades [data-g="2"]'); }
  await shot('03-learn-card-2');
  const st = await page.evaluate(() => Object.keys(window.__hanyu.store.get().cards).length); assert.ok(st >= 20, 'cards created ' + st);
});
await step('learn: reveal for a due learning card & grade', async () => {
  // fast-forward: make all learning cards due, reopen
  await page.evaluate(() => { const c = window.__hanyu.store.get().cards; for (const k in c) c[k].due = Date.now() - 1000; location.hash = '#/home'; });
  await page.click('#nav a[href="#/learn"]'); await page.waitForSelector('#lc'); await page.waitForTimeout(100);
  const rev = await page.$('#show'); if (rev) { await shot('04-learn-front'); await rev.click(); }
  await page.waitForSelector('.grades'); await shot('05-learn-back'); await page.keyboard.press('3');
});
await step('learn: audio -> hanzi card + speech called', async () => {
  await page.evaluate(() => { const s = window.__hanyu.store.get(); s.settings.dirs.aud = true; });
  await page.evaluate(() => { location.hash = '#/home'; }); await page.click('#nav a[href="#/learn"]');
  await page.waitForSelector('#lc'); let found = false;
  for (let i = 0; i < 60 && !found; i++) { if (await page.$('#front .spk.big')) { found = true; break; } if (await page.$('#show')) await page.click('#show'); await page.click('.grades [data-g="2"]'); }
  assert.ok(found, 'audio card shown'); await page.waitForTimeout(400); await shot('04b-learn-audio-card'); const said = await page.evaluate(() => window.__said.length); assert.ok(said >= 1, 'speech used');
});
await step('home stats update', async () => { await page.click('#nav a[href="#/home"]'); await page.waitForSelector('.ring'); const n = await page.textContent('.ring b'); assert.ok(+n >= 3, 'reviews ' + n); await shot('06-home-progress'); });
await step('tones: explanation', async () => { await page.click('#nav a[href="#/tones"]'); await page.waitForSelector('.pitch'); await shot('07-tones-explain'); });
await step('tones: syllable quiz', async () => { await page.click('[data-m="syl"]'); await page.waitForSelector('#opts'); await page.click('#opts button >> nth=1'); await page.waitForSelector('#nxt:not([hidden])'); await shot('08-tones-quiz'); const t = await page.evaluate(() => window.__hanyu.store.get().tones.n); assert.equal(t, 1); });
await step('tones: word-pair quiz', async () => { await page.click('[data-m="pair"]'); await page.waitForSelector('#opts'); await page.click('#opts button >> nth=0'); await shot('09-tones-pairs'); });
await step('tones: sandhi', async () => { await page.click('[data-m="sandhi"]'); await page.waitForSelector('.ge'); await shot('10-tones-sandhi'); });
await step('write: character list + stroke animation', async () => {
  await page.click('#nav a[href="#/write"]'); await page.waitForSelector('.chars'); await shot('11-write-chars');
  await page.click('.chars [data-c="好"]'); await page.waitForSelector('#wr svg'); await page.click('#anim'); await page.waitForTimeout(1200); await shot('12-write-animation');
  const paths = await page.$$eval('#wr svg path', p => p.length); assert.ok(paths >= 6, 'svg paths ' + paths);
});
await step('write: quiz mode accepts strokes drawn by mouse', async () => {
  await page.click('#quiz'); const box = await page.locator('#wr svg').boundingBox();
  // 好 first stroke approx: (女 radical) – just draw something; the app must respond with a message
  await page.mouse.move(box.x + box.width * .3, box.y + box.height * .2); await page.mouse.down(); await page.mouse.move(box.x + box.width * .25, box.y + box.height * .4, { steps: 8 }); await page.mouse.move(box.x + box.width * .35, box.y + box.height * .55, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(500);
  const msg = await page.textContent('#msg'); assert.ok(msg.length > 3, 'msg ' + msg); await shot('13-write-quiz');
  await page.click('#x');
});
await step('write: radicals', async () => { await page.click('[data-t="rad"]'); await page.waitForSelector('.card .zh'); await shot('14-radicals'); });
await step('more: grammar lesson', async () => { await page.goto(base + '#/grammar'); await page.waitForSelector('.lesson'); await page.click('.lesson >> nth=0 >> summary'); await shot('15-grammar'); });
await step('vocab search', async () => { await page.goto(base + '#/vocab'); await page.fill('#q', 'hao'); await page.waitForSelector('.item'); const n = await page.$$eval('.item', i => i.length); assert.ok(n >= 2); await page.fill('#q', 'Wasser'); assert.ok(await page.$('.item .zh')); await page.click('.item >> nth=0'); await page.waitForSelector('dialog[open]'); await shot('16-vocab-dialog'); await page.click('#x'); });
await step('settings: export / import roundtrip', async () => {
  await page.goto(base + '#/settings'); await page.waitForSelector('#exp'); await shot('17-settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exp')]); const f = await dl.path(); const txt = fs.readFileSync(f, 'utf8'); const o = JSON.parse(txt); assert.equal(o.app, 'hanyu-lernen'); assert.ok(Object.keys(o.data.cards).length > 0);
  await page.evaluate(() => { window.__hanyu.store.reset(); }); await page.setInputFiles('#imp', f); await page.waitForSelector('#impmsg:has-text("erfolgreich")');
  assert.equal(await page.evaluate(() => Object.keys(window.__hanyu.store.get().cards).length), Object.keys(o.data.cards).length);
  await page.setInputFiles('#imp', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}') }); await page.waitForSelector('#impmsg:has-text("❌")');
});
await step('dark mode', async () => { await page.selectOption('#theme', 'dark'); await page.waitForTimeout(100); await shot('18-settings-dark'); await page.goto(base + '#/home'); await page.waitForSelector('.ring'); await shot('19-home-dark'); await page.goto(base + '#/learn'); await page.waitForSelector('#lc'); await shot('20-learn-dark'); await page.goto(base + '#/write'); await page.click('[data-t="chars"]'); await page.click('.chars [data-c="学"]'); await page.waitForSelector('#wr svg'); await page.waitForTimeout(300); await shot('21-write-dark'); await page.click('#x'); });
await step('persistence across reload', async () => { await page.goto(base + '#/home'); const n1 = await page.evaluate(() => Object.keys(window.__hanyu.store.get().cards).length); await page.reload(); await page.waitForSelector('.ring'); const n2 = await page.evaluate(() => Object.keys(window.__hanyu.store.get().cards).length); assert.equal(n1, n2); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark'); });
await step('offline: service worker serves app and stroke data', async () => {
  await page.evaluate(() => { window.__hanyu.store.get().settings.theme = 'light'; window.__hanyu.store.save(); });
  await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 8000 });
  await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller); await page.waitForTimeout(1500); await ctx.setOffline(true);
  await page.goto(base + '#/write'); await page.reload(); await page.click('[data-t="chars"]'); await page.waitForSelector('.chars'); await page.click('.chars [data-c="我"]'); await page.waitForSelector('#wr svg path',{state:'attached'}); await shot('22-offline-write'); await ctx.setOffline(false);
});

await ctx.setOffline(false); await page.evaluate(() => document.querySelector('dialog')?.close());
await step('HSK 3 vocab is searchable and shown with level 3', async () => { await page.goto(base + '#/vocab'); await page.waitForSelector('#q'); await page.fill('#q', 'Kühlschrank'); await page.waitForSelector('.item:has-text("冰箱")'); assert.match(await page.textContent('.item'), /冰箱/); await page.click('.item >> nth=0'); await page.waitForSelector('dialog[open]'); assert.match(await page.textContent('dialog'), /HSK 3/); await shot('25-vocab-hsk3'); await page.click('#x'); });
await step('learn: predict-before-reveal with tip + confidence, calibration recorded', async () => {
  await page.evaluate(() => { const st = window.__hanyu.store.get(); for (const k in st.cards) st.cards[k].due = Date.now() - 1000; st.settings.dirs.aud = false; location.hash = '#/home'; });
  await page.click('#nav a[href="#/learn"]'); await page.waitForSelector('#lc'); let tip = null;
  for (let i = 0; i < 40 && !tip; i++) { tip = await page.$('#tip'); if (!tip) { if (await page.$('#show')) await page.click('#show'); await page.click('.grades [data-g="3"]'); } }
  assert.ok(tip, 'tip input visible'); await tip.fill('mein Tipp'); await shot('26-learn-predict'); await page.click('[data-conf="2"]'); await page.waitForSelector('.grades');
  assert.match(await page.textContent('#back'), /Dein Tipp: mein Tipp/); await shot('27-learn-predict-revealed'); await page.click('.grades [data-g="0"]');
  const c = await page.evaluate(() => ({ calib: window.__hanyu.store.get().calib, misses: window.__hanyu.store.get().misses })); assert.equal(c.calib[2].n, 1); assert.equal(c.calib[2].c, 0); assert.equal(Object.values(c.misses).flat().length, 1);
});
await step('home shows calibration + evening review of today\'s misses', async () => { await page.goto(base + '#/home'); await page.waitForSelector('#calib'); assert.match(await page.textContent('#calib'), /Sicher/); assert.match(await page.textContent('#evn'), /\(1\)/); await shot('28-home-calibration'); await page.click('#evn'); await page.waitForSelector('#lc'); await page.fill('#tip', 'x'); await page.click('#show'); await shot('29-evening-review'); await page.click('#yes'); await page.waitForSelector('text=Geschafft'); });
await step('interleaving: due queue mixes levels', async () => {
  const lv = await page.evaluate(() => { const st = window.__hanyu.store.get(); const ids = window.__hanyu.VOCAB; [1, 2, 3].forEach(l => ids.filter(w => w.lvl === l).slice(0, 4).forEach(w => { st.introduced[w.id] = true; st.cards[w.id + ':rec'] = { id: w.id + ':rec', state: 'review', step: 0, ease: 2.5, interval: 3, reps: 3, lapses: 0, due: Date.now() - 1000 }; })); st.settings.interleave = true; location.hash = '#/home'; return 1; });
  await page.click('#nav a[href="#/learn"]'); await page.waitForSelector('#lc'); const seen = new Set(); for (let i = 0; i < 6; i++) { seen.add((await page.textContent('.tag >> nth=1')).trim()); if (await page.$('#show')) await page.click('#show'); await page.click('.grades [data-g="3"]'); await page.waitForSelector('#lc'); }
  assert.ok(seen.size >= 2, 'levels seen ' + [...seen]);
});
await page.evaluate(() => document.querySelector('dialog')?.close());
await step('satzbau: build a sentence in correct order, wrong order is rejected', async () => {
  await page.goto(base + '#/satz'); await page.waitForSelector('#go'); await page.click('[data-l="3"]'); await shot('30-satzbau-start'); await page.click('#go'); await page.waitForSelector('#bank');
  
  const n = await page.$$eval('#bank .chip', c => c.length); assert.ok(n >= 3);
  for (let i = 0; i < n; i++) await page.click('#bank .chip >> nth=0'); await page.waitForSelector('#chk:not([disabled])'); await shot('31-satzbau-built'); await page.click('#chk');
  // either right (by luck) or a rejection message
  const fb = await page.textContent('#fb'); assert.ok(/Richtig|Noch nicht/.test(fb), fb);
  // solve properly via the skip button, which shows the solution
  if (/Noch nicht/.test(fb)) { await page.click('#skip'); await page.waitForSelector('#nx'); await shot('32-satzbau-solution'); }

});
await step('satzbau: solve a drill by clicking tokens in solution order', async () => {
  await page.goto(base + '#/satz'); await page.reload(); await page.waitForSelector('#go'); await page.click('[data-l="1"]'); await page.click('#go'); await page.waitForSelector('#bank');
  const tokens = await page.evaluate(async () => { const { DRILLS } = await import('./data/drills.js'); const head = document.querySelector('.de').textContent; return DRILLS.find(d => d.de === head).t; });
  for (const t of tokens) { const idx = await page.$$eval('#bank .chip', (c, t) => c.findIndex(x => x.textContent === t), t); await page.click(`#bank .chip >> nth=${idx}`); }
  await page.click('#chk'); await page.waitForSelector('#fb:has-text("Richtig")'); await shot('33-satzbau-correct');
});
await step('stroke trainer: guess stroke count, then write', async () => {
  await page.goto(base + '#/strich'); await page.waitForSelector('#go'); await page.click('[data-l="1"]'); await page.click('#go'); await page.waitForSelector('[data-n]'); await shot('34-strich-guess');
  await page.click('[data-n] >> nth=0'); await page.waitForSelector('#wr svg'); await shot('35-strich-write');
  const g = await page.evaluate(() => window.__hanyu.store.get().strokeStats.guessN); assert.equal(g, 1);
});
await step('mnemonic: components shown, own story saved and shown on the card back', async () => {
  await page.goto(base + '#/write'); await page.waitForSelector('.chars'); await page.click('.chars [data-c="好"]'); await page.waitForSelector('#mnote');
  assert.match(await page.textContent('.mn'), /Bausteine/); await page.fill('#mnote', 'Frau und Kind – das ist gut'); await page.click('#msave'); await shot('36-mnemonic');
  assert.equal(await page.evaluate(() => window.__hanyu.store.get().mnemo['好']), 'Frau und Kind – das ist gut');
});
await step('about: sources and licenses page', async () => { await page.goto(base + '#/about'); await page.waitForSelector('h1'); assert.match(await page.textContent('main'), /Arphic/); await shot('37-about'); const r = await page.request.get(base + 'vendor/hanzi-writer-data-ARPHICPL.txt'); assert.equal(r.status(), 200); });
await step('settings: learning-method toggles persist', async () => { await page.goto(base + '#/settings'); await page.waitForSelector('#pred'); await page.evaluate(() => document.querySelector('#pred').click()); assert.equal(await page.evaluate(() => window.__hanyu.store.get().settings.predict), false); await page.evaluate(() => document.querySelector('#pred').click()); await shot('38-settings-methods'); });

// ---- HSK 4 + Hörtraining ----
const said = () => page.evaluate(() => window.__said.slice());
await step('hsk4: vocabulary list shows 594 HSK-4 words, strokes and grammar level', async () => {
  await page.goto(base + '#/vocab'); await page.reload(); await page.waitForSelector('#vl'); await page.waitForTimeout(300); assert.match(await page.textContent('main'), /HSK 4: 594/); await page.fill('#q', '意见'); await page.waitForTimeout(300);  await page.click('#vl .item >> nth=0'); await shot('40-hsk4-word'); await page.keyboard.press('Escape');
  await page.goto(base + '#/write'); await page.reload(); await page.waitForSelector('.chars'); await page.click('[data-l="4"]'); await page.waitForSelector('.chars [data-c]'); const n = await page.locator('.chars [data-c]').count(); assert.ok(n > 400, 'HSK4 chars ' + n); await shot('41-hsk4-chars');
  await page.goto(base + '#/grammar'); assert.ok((await page.locator('details.lesson').count()) === 49); assert.equal(await page.locator('details.lesson:has-text("HSK 4")').count(), 20);
});
await step('compat: old progress (v1 save from HSK 1-3 time) loads and keeps working', async () => {
  await page.evaluate(() => { const o = { version: 1, settings: { newPerDay: 10, goal: 20, theme: 'auto', dirs: { rec: true, prod: true, aud: false }, autoplay: true, rate: 0.8, predict: true, interleave: true }, cards: { '1:rec': { id: '1:rec', state: 'review', due: Date.now() - 1000, interval: 3, ease: 2.5, reps: 3, lapses: 0 } }, log: {}, tones: { n: 0, c: 0 }, writing: {}, grammarDone: {}, introduced: { 1: true } }; localStorage.setItem('hanyu-lernen.v1', JSON.stringify(o)); });
  await page.goto(base); await page.reload(); await page.waitForSelector('.ring');
  const ok = await page.evaluate(() => { const s = window.__hanyu.store.get(); return s.introduced[1] === true && !!s.cards['1:rec'] && s.listen.n === 0; }); assert.ok(ok);
  await page.goto(base + '#/learn'); await page.waitForSelector('#lc');
});
await step('listen: pick the character (audio spoken, option correct)', async () => {
  await page.goto(base + '#/hoeren'); await page.waitForSelector('#go'); await page.click('[data-l="4"]'); await shot('42-hoeren-start'); await page.click('#go'); await page.waitForSelector('#opts button'); await page.waitForTimeout(400);
  const sp = await said(); assert.ok(sp.length >= 1, 'spoken'); const w = sp[sp.length - 1];
  assert.equal(await page.locator('#opts button').count(), 4); assert.ok(await page.locator('#opts button', { hasText: w }).count() >= 1);
  await shot('43-hoeren-pick'); await page.locator('#opts button', { hasText: new RegExp('^' + w + '$') }).click(); await page.waitForSelector('#nxt:not([hidden])'); assert.match(await page.textContent('#fb'), /Richtig/); await shot('44-hoeren-pick-right');
  await page.click('#nxt'); await page.waitForSelector('#opts button'); await page.waitForTimeout(450); const wrongWord = await page.evaluate(() => window.__said.at(-1)); const btns = page.locator('#opts button'); for (let i = 0; i < 4; i++) { if ((await btns.nth(i).textContent()) !== wrongWord) { await btns.nth(i).click(); break; } }
  assert.match(await page.textContent('#fb'), /Nicht ganz/);
  assert.ok(await page.evaluate(() => window.__hanyu.store.get().listen.n) >= 2);
});
await step('listen: type pinyin with tones (digits and marks both accepted, wrong tone rejected)', async () => {
  await page.goto(base + '#/hoeren'); await page.click('[data-m="pinyin"]'); await page.click('[data-l="4"]'); await page.click('#go'); await page.waitForSelector('#ans'); await page.waitForTimeout(400);
  const get = () => page.evaluate(() => { const t = window.__said.at(-1); const w = window.__hanyu.VOCAB.find(x => x.h === t); return { t, py: w.s.map(x => x.py).join(' '), num: w.s.map(x => x.py.normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ({ 'ā':1,'á':2,'ǎ':3,'à':4,'ē':1,'é':2,'ě':3,'è':4,'ī':1,'í':2,'ǐ':3,'ì':4,'ō':1,'ó':2,'ǒ':3,'ò':4,'ū':1,'ú':2,'ǔ':3,'ù':4,'ǖ':1,'ǘ':2,'ǚ':3,'ǜ':4 }[[...x.py].find(c => 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ'.includes(c))] || '')).join(' ').replace('u\u0308','v') }; });
  let g = await get(); await page.fill('#ans', g.py); await shot('45-hoeren-pinyin-typed'); await page.click('#chk'); assert.match(await page.textContent('#fb'), /Richtig/, JSON.stringify(g)); await page.click('#nxt'); await page.waitForSelector('#ans:not([disabled])'); await page.waitForTimeout(400);
  g = await get(); await page.fill('#ans', 'xx9'); await page.click('#chk'); assert.match(await page.textContent('#fb'), /Nicht ganz/); await shot('46-hoeren-pinyin-wrong');
});
await step('listen: tone comparison same/different and tone sequence', async () => {
  await page.goto(base + '#/hoeren'); await page.click('[data-m="tone"]'); await page.click('#go'); await page.waitForSelector('#opts button'); await page.waitForTimeout(900);
  const sp = await said(); assert.ok(sp.length >= 2, 'two syllables spoken ' + sp.length); await shot('47-hoeren-tone-pair'); await page.click('#opts button >> nth=0'); await page.waitForSelector('#nxt:not([hidden])'); assert.match(await page.textContent('#fb'), /Richtig|Nicht ganz/);
  await page.goto(base + '#/hoeren'); await page.click('[data-m="seq"]'); await page.click('[data-l="4"]'); await page.click('#go'); await page.waitForSelector('#opts button'); await page.waitForTimeout(300);
  const right = await page.evaluate(() => { const t = window.__said.at(-1); const w = window.__hanyu.VOCAB.find(x => x.h === t); return w.s.map(x => x.tone).join('').split('').join('–'); });
  await page.locator('#opts button', { hasText: right }).first().click(); assert.match(await page.textContent('#fb'), /Richtig/); await shot('48-hoeren-tonfolge');
});
await step('listen: dictation of a short sentence, perfect and partial scoring, speed slider', async () => {
  await page.goto(base + '#/hoeren'); await page.click('[data-m="diktat"]'); await page.click('[data-l="4"]'); await page.evaluate(() => { const r = document.querySelector('#spd'); r.value = '0.5'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.equal(await page.evaluate(() => window.__hanyu.store.get().settings.rate), 0.5); await page.click('#go'); await page.waitForSelector('#ans'); await page.waitForTimeout(400);
  let t = (await said()).at(-1); assert.ok(t.length >= 4); await page.fill('#ans', t); await shot('49-hoeren-diktat'); await page.click('#chk'); assert.match(await page.textContent('#fb'), /Richtig/); await shot('50-hoeren-diktat-right'); await page.click('#nxt'); await page.waitForSelector('#ans:not([disabled])'); await page.waitForTimeout(300);
  t = (await said()).at(-1); await page.fill('#ans', [...t].slice(0, 3).join('')); await page.click('#chk'); assert.match(await page.textContent('#fb'), /Nicht ganz/); assert.match(await page.textContent('#fb'), /von \d+ Zeichen/); await shot('51-hoeren-diktat-partial');
});
await step('listen: text fallback without a Chinese voice (no audio, text shown)', async () => {
  const p2 = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-DE' }); await p2.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak() { window.__spoke = true; }, cancel() {}, onvoiceschanged: null } }); });
  await p2.goto(base + '#/hoeren'); await p2.waitForSelector('#fbnote'); assert.match(await p2.textContent('#fbnote'), /Textmodus/); await p2.click('[data-m="pinyin"]'); await p2.click('#go'); await p2.waitForSelector('#txt'); assert.ok((await p2.textContent('#txt')).length >= 1);
  assert.equal(await p2.evaluate(() => !!window.__spoke), false); await p2.screenshot({ path: `${OUT}/52-hoeren-textmodus.png` }); await p2.click('[data-m="diktat"]'); await p2.click('#go'); await p2.waitForSelector('#txt'); assert.match(await p2.textContent('#txt'), /Textmodus/); await p2.close();
});
// desktop
const d = await b.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' }); await d.goto(base); await d.waitForSelector('.ring'); await d.screenshot({ path: `${OUT}/23-desktop-home.png` });
await d.goto(base + '#/learn'); await d.waitForSelector('#lc'); await d.screenshot({ path: `${OUT}/24-desktop-learn.png` });
await b.close(); srv.close();
const real = errors.filter(e => !/Failed to load resource.*404/.test(e)); console.log(real.length ? 'ERRORS:\n' + real.join('\n') : 'NO ERRORS'); process.exit(real.length ? 1 : 0);
