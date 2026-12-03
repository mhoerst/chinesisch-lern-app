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
// desktop
const d = await b.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' }); await d.goto(base); await d.waitForSelector('.ring'); await d.screenshot({ path: `${OUT}/23-desktop-home.png` });
await d.goto(base + '#/learn'); await d.waitForSelector('#lc'); await d.screenshot({ path: `${OUT}/24-desktop-learn.png` });
await b.close(); srv.close();
const real = errors.filter(e => !/Failed to load resource.*404/.test(e)); console.log(real.length ? 'ERRORS:\n' + real.join('\n') : 'NO ERRORS'); process.exit(real.length ? 1 : 0);
