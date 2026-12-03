import { VOCAB, CHARS } from '../data/vocab.js';
import { GRAMMAR } from '../data/grammar.js';
import * as S from './srs.js';
import * as store from './store.js';
import * as speech from './speech.js';
import * as L from './logic.js';
import { install as installMore } from './more.js';
import { install as installListen } from './listen.js';
import { TONE_SETS, SANDHI, TONES, RADICALS, STROKE_RULES } from './extra.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BYID = Object.fromEntries(VOCAB.map(w => [w.id, w]));
const DIRS = { rec: 'Hanzi → Bedeutung', prod: 'Deutsch → Hanzi', aud: 'Audio → Hanzi' };
const st = () => store.get();
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- helpers ----------
const pyHtml = w => w.s.map(x => `<span class="tone${x.tone}">${esc(x.py)}</span>`).join('');
const hzHtml = w => { // Zeichen farbig nach Ton
  const cs = [...w.h]; return cs.map((c, i) => `<span class="tone${(w.s[i] || { tone: 5 }).tone}">${esc(c)}</span>`).join('');
};
const ruby = (zh, py) => { const cs = [...zh]; return `<span class="ruby zh">${cs.map((c, i) => `<span><small>${esc(py[i] || '')}</small><b>${esc(c)}</b></span>`).join('')}</span>`; };
const speakBtn = (txt, cls = '') => `<button class="spk ${cls}" data-say="${esc(txt)}" aria-label="Vorlesen">🔊</button>`;
function audioNotice() { const s = speech.status(); return s.ok ? '' : `<div class="notice">🔇 ${esc(s.msg)}</div>`; }
function say(txt) { const ok = speech.speak(txt, st().settings.rate); if (!ok) toast('Keine Sprachausgabe verfügbar.'); else if (!speech.zhVoice()) toast('Keine chinesische Stimme installiert – siehe Hinweis.'); }
function cardOf(id, dir) { return st().cards[id + ':' + dir]; }
function today() { const k = S.dayKey(); const l = st().log; return l[k] || (l[k] = { n: 0, c: 0, nw: 0 }); }
function isWordLearned(id) { return S.isLearned(cardOf(id, 'rec')); }
function enabledDirs() { const d = st().settings.dirs; return Object.keys(DIRS).filter(k => d[k]); }
function ensureCards(id, now = Date.now()) {
  for (const d of enabledDirs()) if (!cardOf(id, d)) st().cards[id + ':' + d] = S.newCard(id + ':' + d, now);
}
function newLimitLeft() { return Math.max(0, st().settings.newPerDay - (st().log[S.dayKey()]?.nw || 0)); }
function nextNewWords(n) { return VOCAB.filter(w => !st().introduced[w.id]).slice(0, n); }
function dueList(now = Date.now()) {
  const out = [];
  for (const w of VOCAB) { if (!st().introduced[w.id]) continue; ensureCards(w.id, now);
    for (const d of enabledDirs()) { const c = cardOf(w.id, d); if (c.state === 'new' || S.isDue(c, now)) out.push({ id: w.id, dir: d, card: c }); } }
  return out;
}
function stats() {
  const log = st().log, now = Date.now(); let n = 0, c = 0;
  for (let i = 0; i < 30; i++) { const e = log[S.dayKey(now - i * S.DAY)]; if (e) { n += e.n; c += e.c; } }
  const lv = [1, 2, 3, 4].map(l => { const ws = VOCAB.filter(w => w.lvl === l); return { l, total: ws.length, learned: ws.filter(w => isWordLearned(w.id)).length, seen: ws.filter(w => st().introduced[w.id]).length }; });
  return { n, acc: n ? Math.round(100 * c / n) : null, lv, streak: S.streak(log, now), today: log[S.dayKey()] || { n: 0, c: 0, nw: 0 } };
}

// ---------- theme ----------
function applyTheme() { document.documentElement.dataset.theme = st().settings.theme; }

// ---------- nav / router ----------
const TABS = [['home', '首', 'Start'], ['learn', '学', 'Lernen'], ['tones', '声', 'Töne'], ['write', '写', 'Schreiben'], ['more', '更', 'Mehr']];
const PARENT = { hoeren: 'more', grammar: 'more', vocab: 'more', settings: 'more', satz: 'more', evening: 'home', strich: 'write', about: 'more' };
function renderNav(active) {
  $('#nav').innerHTML = `<div class="brand zh">汉语 <span style="font-weight:500;font-size:14px;color:var(--mut)">Hanyu</span></div>` +
    TABS.map(([k, ic, l]) => `<a href="#/${k}" ${(PARENT[active] || active) === k ? 'aria-current="page"' : ''}><span class="ic">${ic}</span>${l}</a>`).join('');
}
const views = {};
function route() {
  const k = (location.hash.replace(/^#\//, '') || 'home').split('?')[0];
  const v = views[k] || views.home; cleanup(); renderNav(views[k] ? k : 'home'); v($('#main')); window.scrollTo(0, 0);
}
let cleanups = [];
function cleanup() { cleanups.forEach(f => f()); cleanups = []; speechSynthesis?.cancel?.(); }
addEventListener('hashchange', route);
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) { e.preventDefault(); say(b.dataset.say); } });

// ---------- HOME ----------
views.home = main => {
  const s = stats(), goal = st().settings.goal, p = Math.min(100, Math.round(100 * s.today.n / goal)), due = dueList().length, avail = Math.min(newLimitLeft(), nextNewWords(99).length);
  const learnedAll = s.lv.reduce((a, l) => a + l.learned, 0), seenAll = s.lv.reduce((a, l) => a + l.seen, 0);
  const days = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * S.DAY; return { d: new Date(t).toLocaleDateString('de-DE', { weekday: 'short' }), n: st().log[S.dayKey(t)]?.n || 0 }; });
  const max = Math.max(5, ...days.map(d => d.n));
  const left = VOCAB.length - seenAll, eta = st().settings.newPerDay ? Math.ceil(left / st().settings.newPerDay) : 0;
  main.innerHTML = `
  <h1>Willkommen zurück 👋</h1><p class="sub">Chinesisch von null – HSK 1 bis 4, in kleinen täglichen Schritten.</p>
  <div class="card row" style="gap:18px">
    <div class="ring" style="--p:${p}"><div><span><b>${s.today.n}</b><br><small>von ${goal}</small></span></div></div>
    <div class="sp"><h3>Tagesziel</h3><p class="muted small" style="margin:0 0 10px">${p >= 100 ? '🎉 Geschafft! Jede weitere Karte ist Bonus.' : `Noch ${goal - s.today.n} Wiederholungen bis zum Ziel.`}</p>
    <a class="btn primary block" href="#/learn" id="go">${due + avail ? 'Jetzt lernen' : 'Alles erledigt – trotzdem öffnen'}</a></div>
  </div>
  <div class="grid3">
    <div class="card stat"><b id="st-due">${due}</b><span>fällig</span></div>
    <div class="card stat"><b id="st-streak">${s.streak}🔥</b><span>Tage in Folge</span></div>
    <div class="card stat"><b id="st-acc">${s.acc === null ? '–' : s.acc + '%'}</b><span>Genauigkeit (30 T)</span></div>
  </div>
  <div class="card"><h3>Wörter pro Level</h3>
    ${s.lv.map(l => `<div class="lv"><div class="row"><span>HSK ${l.l}</span><span class="muted">${l.learned} gelernt · ${l.seen} gesehen · ${l.total} gesamt</span></div><div class="bar seen"><i style="width:${100 * l.seen / l.total}%"><i style="display:block;width:${l.seen ? 100 * l.learned / l.seen : 0}%;background:var(--ok)"></i></i></div></div>`).join('')}
    <p class="muted small" style="margin:10px 0 0">Mit ${st().settings.newPerDay} neuen Wörtern pro Tag bist du in etwa <b>${eta} Tagen</b> durch alle ${VOCAB.length} Wörter (${learnedAll} sicher gelernt).</p></div>
  <div class="card"><h3>Letzte 7 Tage</h3><div class="week">${days.map(d => `<div><i style="height:${Math.round(56 * d.n / max)}px"></i>${d.d}</div>`).join('')}</div></div>
  ${calibCard()}
  <div class="grid2"><a class="btn" href="#/tones">🎧 Töne üben</a><a class="btn" href="#/write">✍️ Schreiben üben</a></div>
  <div class="grid2" style="margin-top:12px"><a class="btn" href="#/satz">🧩 Satzbau</a><a class="btn" id="evn" href="#/evening">🌙 Abend-Wiederholung (${(st().misses[S.dayKey()] || []).length})</a></div>`;
};

function calibCard() {
  const rows = L.calibSummary(st().calib); const tot = rows.reduce((a, r) => a + r.n, 0);
  return `<div class="card" id="calib"><h3>Selbsteinschätzung</h3>${tot ? rows.map(r => `<div class="row small"><span>${r.label}</span><span class="sp"></span><span class="muted">${r.n ? `${r.c} von ${r.n} richtig (${r.pct} %)` : '–'}</span></div>`).join('') : '<p class="muted small" style="margin:0">Noch keine Daten. Vor dem Aufdecken einer Karte gibst du an, wie sicher du bist – so siehst du, ob dein Gefühl zur Trefferquote passt.</p>'}<p class="muted small" style="margin:8px 0 0">${esc(L.calibHint(st().calib))}</p></div>`;
}
// ---------- LEARN ----------
let sess = null;
function buildSession() {
  const now = Date.now(); const dl = dueList(now); const due = st().settings.interleave ? L.interleave(dl, x => BYID[x.id].lvl + x.dir) : shuffle(dl);
  const nw = nextNewWords(newLimitLeft()); const news = [];
  nw.forEach(w => { st().introduced[w.id] = true; today().nw += 1; ensureCards(w.id, now); enabledDirs().forEach(d => news.push({ id: w.id, dir: d, card: cardOf(w.id, d), isNew: true })); });
  store.save();
  return { queue: [...due, ...news.filter(x => x.dir === 'rec'), ...news.filter(x => x.dir !== 'rec')], i: 0, done: 0, shown: false, total: due.length + news.length, newWords: nw.length };
}
views.learn = main => {
  sess = buildSession();
  if (!sess.queue.length) { main.innerHTML = `<h1>Lernen</h1><div class="card" style="text-align:center"><div class="hz sm">🎉</div><h3>Heute ist nichts fällig.</h3><p class="muted">Komm später wieder, oder erhöhe die Zahl neuer Wörter pro Tag in den Einstellungen.</p><a class="btn primary" href="#/home">Zur Übersicht</a></div>`; return; }
  const key = e => { if (!sess || !$('#lc')) return; if (e.target.closest && e.target.closest('input,textarea')) { if (e.key === 'Enter' && !sess.shown && e.target.id === 'tip') { e.preventDefault(); reveal(false, 1); } return; } if (e.key === ' ' || e.key === 'Enter') { if (!sess.shown) { e.preventDefault(); reveal(); } } else if (sess.shown && '1234'.includes(e.key)) grade(+e.key - 1); };
  document.addEventListener('keydown', key); cleanups.push(() => document.removeEventListener('keydown', key));
  drawCard(main);
};
function drawCard(main = $('#main')) {
  const q = sess.queue; if (sess.i >= q.length) return finish(main);
  const it = q[sess.i], w = BYID[it.id]; const dir = it.dir; const c = cardOf(it.id, dir);
  sess.shown = false; const pct = Math.round(100 * sess.i / q.length);
  const isNew = c.state === 'new';
  let front = '';
  if (dir === 'rec') front = `<div class="hz zh">${esc(w.h)}</div>`;
  else if (dir === 'prod') front = `<div class="de" style="margin:34px 0 14px">${esc(w.de)}</div><div class="muted small" style="text-align:center">Wie schreibt man das auf Chinesisch?</div>`;
  else front = `<div style="text-align:center;margin:22px 0">${speakBtn(w.h, 'big')}<div class="muted small" style="margin-top:10px">Hör zu – welches Wort ist das?</div></div>${audioNotice()}`;
  main.innerHTML = `<div class="row small muted" style="margin-bottom:6px"><span>${DIRS[dir]}</span><span class="sp"></span><span class="tag">${isNew ? 'NEU' : c.state === 'review' ? 'Wiederholung' : 'Lernschritt'}</span><span class="tag">HSK ${w.lvl}</span></div>
  <div class="prog"><i style="width:${pct}%"></i></div>
  <div class="card" id="lc"><div id="front">${front}</div><div id="back" hidden></div></div>
  <div id="ctl">${predictUi(isNew)}</div>`;
  sess.conf = null;
  $('#show').onclick = () => reveal(false);
  main.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => reveal(false, +b.dataset.conf));
  if (dir === 'aud' && st().settings.autoplay) setTimeout(() => say(w.h), 250);
  if (isNew) reveal(true);
}
function predictUi(isNew) {
  if (isNew || !st().settings.predict) return '<button class="primary block" id="show">Antwort zeigen</button>';
  return `<input id="tip" class="tip" placeholder="Dein Tipp (optional): Bedeutung oder Pinyin" autocomplete="off" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin-bottom:10px">
  <p class="muted small" style="margin:0 0 6px;text-align:center">Wie sicher bist du? Dann wird die Antwort gezeigt.</p>
  <div class="grid3">${[[0, 'Keine Ahnung'], [1, 'Unsicher'], [2, 'Sicher']].map(([k, n]) => `<button data-conf="${k}">${n}</button>`).join('')}</div><button id="show" class="block" style="margin-top:8px;opacity:.8">Ohne Einschätzung zeigen</button>`;
}
function reveal(fromNew, conf) {
  if (sess.shown) return;
  const tipEl = $('#tip'); sess.tip = tipEl ? tipEl.value.trim() : ''; sess.conf = typeof conf === 'number' ? conf : null;
  const it = sess.queue[sess.i], w = BYID[it.id], dir = it.dir, c = cardOf(it.id, dir); sess.shown = true;
  $('#back').hidden = false;
  $('#back').innerHTML = `${sess.tip ? `<p class="small muted">Dein Tipp: <b>${esc(sess.tip)}</b></p>` : ''}${dir === 'rec' ? '' : `<div class="hz sm zh">${hzHtml(w)}</div>`}
    <div class="py zh">${pyHtml(w)} ${speakBtn(w.h)}</div><div class="de">${esc(w.de)}</div>
    <div class="ex"><div>${ruby(w.ex, w.exPy)}</div><div class="muted small" style="margin-top:6px">${esc(w.exDe)} ${speakBtn(w.ex)}</div></div>${mnemoRow(w)}`;
  $('#back').querySelectorAll('[data-mn]').forEach(b => b.onclick = () => charDialog(b.dataset.mn));
  if (dir === 'prod' || dir === 'aud') $('#front').style.opacity = dir === 'aud' ? 1 : .65;
  const now = Date.now();
  const names = ['Nochmal', 'Schwer', 'Gut', 'Leicht'];
  $('#ctl').innerHTML = `<div class="grades">${names.map((n, g) => `<button class="g${g}" data-g="${g}">${n}<small>${S.fmtInterval(S.review(c, g, now).due - now)}</small></button>`).join('')}</div><p class="muted small" style="text-align:center">Tasten 1–4 · Leertaste = Antwort</p>`;
  $('#ctl').querySelectorAll('[data-g]').forEach(b => b.onclick = () => grade(+b.dataset.g));
  if (dir === 'rec' && st().settings.autoplay && !fromNew) say(w.h);
}
function mnemoRow(w) {
  const cs = [...new Set([...w.h])]; const notes = cs.filter(c => st().mnemo[c]);
  return `<div class="small" style="margin-top:8px">${notes.map(c => `<div class="muted">💡 <span class="zh">${esc(c)}</span>: ${esc(st().mnemo[c])}</div>`).join('')}<span class="muted">Merkhilfe bearbeiten: </span>${cs.map(c => `<button data-mn="${esc(c)}" class="zh" style="min-height:32px;padding:2px 10px">${esc(c)}</button>`).join(' ')}</div>`;
}
function grade(g) {
  if (!sess.shown) return; const it = sess.queue[sess.i]; const key = it.id + ':' + it.dir; const now = Date.now();
  const nc = S.review(cardOf(it.id, it.dir), g, now); st().cards[key] = nc;
  const t = today(); t.n++; if (g > 0) t.c++;
  if (sess.conf !== null && sess.conf !== undefined && cardOf(it.id, it.dir) && it.card.state !== 'new') L.recordCalib(st().calib, sess.conf, g >= 2);
  if (g === 0) L.recordMiss(st().misses, S.dayKey(), it.id);
  if (nc.state !== 'review' && nc.due - now < 20 * S.MIN) sess.queue.push({ ...it, card: nc });
  sess.i++; sess.done++; store.save(); drawCard();
}
function finish(main) {
  const s = stats();
  main.innerHTML = `<div class="card" style="text-align:center;padding:30px 16px"><div class="hz sm">🎉</div><h1>Geschafft!</h1><p class="muted">${sess.done} Karten wiederholt${sess.newWords ? ` · ${sess.newWords} neue Wörter` : ''}.<br>Serie: ${s.streak} Tag${s.streak === 1 ? '' : 'e'} 🔥 · Genauigkeit 30 T: ${s.acc ?? '–'}%</p>
  <div class="row" style="justify-content:center"><a class="btn primary" href="#/home">Übersicht</a><button id="more">Weiter lernen</button></div></div>`;
  $('#more').onclick = () => { st().settings.newPerDay; const extra = nextNewWords(5); if (!extra.length && !dueList().length) return toast('Nichts mehr zu lernen.'); extra.forEach(w => { st().introduced[w.id] = true; ensureCards(w.id); today().nw++; }); store.save(); views.learn(main); };
}

// ---------- TONES ----------
let tstate = { mode: 'learn' };
views.tones = main => {
  const modes = [['learn', 'Erklärung'], ['syl', 'Silben hören'], ['pair', 'Wörter hören'], ['sandhi', 'Tonwechsel']];
  main.innerHTML = `<h1>Töne</h1><p class="sub">Mandarin hat vier Töne plus neutral. Der Ton gehört zum Wort – ma ist nicht ma.</p>
  <div class="seg" role="group">${modes.map(([k, l]) => `<button data-m="${k}" aria-pressed="${tstate.mode === k}">${l}</button>`).join('')}</div><div id="tv"></div>`;
  main.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { tstate.mode = b.dataset.m; views.tones(main); });
  ({ learn: toneLearn, syl: toneSyl, pair: tonePair, sandhi: toneSandhi })[tstate.mode]($('#tv'));
};
function toneLearn(el) {
  el.innerHTML = TONES.map(t => `<div class="card toneinfo"><svg class="pitch" viewBox="0 0 100 100" aria-hidden="true"><rect x="2" y="2" width="96" height="96" rx="8" fill="none" stroke="var(--line)"/><path d="${t.path}" stroke="var(--t${t.n})"/></svg>
  <div><h3 class="tone${t.n}">${esc(t.name)}</h3><div class="small">${esc(t.desc)}</div><div class="small muted" style="margin-top:6px">${t.ex.map(e => `<span class="zh">${esc(e)}</span>`).join('')} ${t.n < 5 ? speakBtn(t.ex[0].split(' ')[1]) : ''}</div></div></div>`).join('') +
    `<div class="card"><h3>Hör den Unterschied</h3><div class="row" style="justify-content:space-around">${TONE_SETS[0].items.map(([h, t]) => `<button class="zh tone${t}" data-say="${h}" style="font-size:26px;flex:1">${h}<br><small style="font-size:12px">${['mā', 'má', 'mǎ', 'mà'][t - 1]}</small></button>`).join('')}</div></div>
  <div class="card"><h3>Farbcode in dieser App</h3><p class="small" style="margin:0"><span class="tone1">1. Ton rot</span> · <span class="tone2">2. orange</span> · <span class="tone3">3. grün</span> · <span class="tone4">4. blau</span> · <span class="tone5">neutral grau</span></p></div>` + audioNotice();
}
function toneSyl(el) {
  const set = TONE_SETS[Math.floor(Math.random() * TONE_SETS.length)], [h, t] = set.items[Math.floor(Math.random() * 4)];
  el.innerHTML = `<div class="card" style="text-align:center"><p class="muted">Welchen Ton hörst du?</p><div style="margin:8px 0">${speakBtn(h, 'big')}</div>
  <div class="opts" id="opts">${[1, 2, 3, 4].map(n => `<button data-n="${n}" class="tone${n} zh">${esc(markSyl(set.base, n))}</button>`).join('')}</div><div id="fb" class="small" style="min-height:40px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>${audioNotice()}
  <p class="muted small">Tipp: Die Sprachausgabe liest das Zeichen ${esc(h)} – zur Kontrolle siehst du nach der Antwort Pinyin und Bedeutung.</p>`;
  setTimeout(() => say(h), 200);
  tonePicker(el, t, ok => { $('#fb').innerHTML = `${ok ? '✅ Richtig!' : '❌ Das war'} <b class="zh tone${t}">${esc(h)} ${esc(markSyl(set.base, t))}</b> (${t}. Ton)`; }, () => toneSyl(el));
}
function markSyl(base, n) { const M = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù' }; let idx = base.search(/[ae]/); if (idx < 0) idx = base.includes('ou') ? base.indexOf('o') : -1; if (idx < 0) for (let i = base.length - 1; i >= 0; i--) if (M[base[i]]) { idx = i; break; } return base.slice(0, idx) + M[base[idx]][n - 1] + base.slice(idx + 1); }
function tonePicker(el, correct, onResult, next) {
  let answered = false;
  el.querySelectorAll('#opts button').forEach(b => b.onclick = () => {
    if (answered) return; answered = true; const n = +b.dataset.n; const ok = n === correct;
    b.classList.add(ok ? 'ok' : 'bad'); if (!ok) el.querySelector(`#opts [data-n="${correct}"]`).classList.add('ok');
    const t = st().tones; t.n++; if (ok) t.c++; const e = today(); store.save(); onResult(ok); $('#nxt').hidden = false; $('#nxt').onclick = next;
  });
}
function tonePair(el) {
  const pool = VOCAB.filter(w => [...w.h].length === 2 && w.s.length === 2 && w.h.length === 2);
  const w = pool[Math.floor(Math.random() * pool.length)]; const key = w.s.map(x => x.tone).join('');
  const all = []; for (const a of [1, 2, 3, 4]) for (const b of [1, 2, 3, 4, 5]) all.push('' + a + b);
  const opts = shuffle([key, ...shuffle(all.filter(k => k !== key)).slice(0, 3)]);
  const lab = k => [...k].map(n => `<span class="tone${n}">${n === '5' ? '·' : n}</span>`).join('–');
  el.innerHTML = `<div class="card" style="text-align:center"><p class="muted">Welche Tonkombination hat dieses Wort?</p>${speakBtn(w.h, 'big')}
  <div class="opts" id="opts">${opts.map(k => `<button data-n="${k}">${lab(k)}</button>`).join('')}</div><div id="fb" class="small" style="min-height:40px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>${audioNotice()}`;
  setTimeout(() => say(w.h), 200); let done = false;
  el.querySelectorAll('#opts button').forEach(b => b.onclick = () => { if (done) return; done = true; const ok = b.dataset.n === key; b.classList.add(ok ? 'ok' : 'bad'); if (!ok) el.querySelector(`[data-n="${key}"]`).classList.add('ok'); const t = st().tones; t.n++; if (ok) t.c++; store.save(); $('#fb').innerHTML = `${ok ? '✅ Richtig!' : '❌ Das war'} <span class="zh">${hzHtml(w)} – ${pyHtml(w)}</span><br>${esc(w.de)}`; $('#nxt').hidden = false; $('#nxt').onclick = () => tonePair(el); });
}
function toneSandhi(el) {
  el.innerHTML = SANDHI.map(s => `<div class="card"><h3>${esc(s.t)}</h3><p class="small" style="margin-top:0">${esc(s.rule)}</p>${s.ex.map(([zh, py, how, de]) => `<div class="row ge"><span class="zh" style="font-size:24px;min-width:70px">${zh}</span><span class="sp small"><b>${esc(py)}</b> <span class="muted">· ${esc(how)}</span><br>${esc(de)}</span>${speakBtn(zh)}</div>`).join('')}</div>`).join('') +
    `<div class="card"><h3>Neutraler Ton</h3><p class="small" style="margin:0">Silben wie 子 zi, 吗 ma, 的 de, 么 me sind kurz und unbetont: 妈妈 māma, 谢谢 xièxie, 什么 shénme.</p></div>` + audioNotice();
}

// ---------- WRITE ----------
let wstate = { tab: 'chars', lvl: 0 }; let strokesP = null;
function loadStrokes() { return strokesP || (strokesP = fetch('data/strokes.json').then(r => r.json())); }
const charLvl = c => Math.min(...VOCAB.filter(w => w.h.includes(c)).map(w => w.lvl));
views.write = main => {
  main.innerHTML = `<h1>Schreiben</h1><p class="sub">Strichfolge ansehen, nachschreiben, Radikale kennen.</p><a class="btn primary block" href="#/strich" style="margin-bottom:12px">✍️ Strichfolge-Training starten</a>
  <div class="seg">${[['chars', 'Zeichen'], ['rad', 'Radikale'], ['rules', 'Strichregeln']].map(([k, l]) => `<button data-t="${k}" aria-pressed="${wstate.tab === k}">${l}</button>`).join('')}</div><div id="wv"></div>`;
  main.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { wstate.tab = b.dataset.t; views.write(main); });
  const el = $('#wv');
  if (wstate.tab === 'chars') {
    const list = CHARS.filter(c => !wstate.lvl || charLvl(c) === wstate.lvl);
    el.innerHTML = `<div class="row" style="margin-bottom:12px">${[[0, 'Alle'], [1, 'HSK 1'], [2, 'HSK 2'], [3, 'HSK 3'], [4, 'HSK 4']].map(([l, n]) => `<button data-l="${l}" aria-pressed="${wstate.lvl === l}" class="${wstate.lvl === l ? 'primary' : ''}" style="min-height:38px;padding:6px 14px">${n}</button>`).join('')}<span class="sp"></span><button id="rnd">🎲 Zufällig üben</button></div>
    <p class="muted small">${list.length} Zeichen – tippe eins an.</p><div class="chars zh">${list.map(c => `<button data-c="${c}" class="${st().writing[c] ? 'done' : ''}">${c}</button>`).join('')}</div>`;
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { wstate.lvl = +b.dataset.l; views.write(main); });
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => charDialog(b.dataset.c));
    $('#rnd').onclick = () => { const r = shuffle(list)[0]; charDialog(r, true); };
  } else if (wstate.tab === 'rad') {
    el.innerHTML = `<p class="muted small">Radikale sind Bausteine von Zeichen und verraten oft die Bedeutung. Die Beispiele sind Zeichen aus HSK 1–2.</p>` + RADICALS.map(([r, py, de, ex]) => `<div class="card row"><span class="zh" style="font-size:38px;min-width:80px;text-align:center">${r}</span><div class="sp"><b>${esc(de)}</b> <span class="muted">· ${esc(py)}</span><div class="zh" style="font-size:24px">${[...ex].map(c => `<a href="#" data-c="${c}" style="text-decoration:none;color:inherit;margin-right:6px">${c}</a>`).join('')}</div></div></div>`).join('');
    el.querySelectorAll('[data-c]').forEach(a => a.onclick = e => { e.preventDefault(); charDialog(a.dataset.c); });
  } else {
    el.innerHTML = `<div class="card"><h3>Grundregeln der Strichfolge</h3><ol style="padding-left:20px;margin:0">${STROKE_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ol></div><p class="muted small">Im Zeichen-Dialog siehst du die Animation Strich für Strich und kannst das Nachschreiben mit dem Finger oder der Maus üben – bei Fehlern zeigt die App den Strich-Hinweis.</p>`;
  }
};
let writer = null;
async function charDialog(c, random) {
  const dlg = $('#dlg'); const words = VOCAB.filter(w => w.h.includes(c));
  dlg.innerHTML = `<div class="row"><span class="tag">HSK ${charLvl(c)}</span><span class="sp"></span><button id="x" aria-label="Schließen" style="min-height:36px;padding:4px 12px">✕</button></div>
  <div class="py zh" id="cpy">${esc(c)}</div><div id="wr"></div><div id="msg" class="muted small" style="text-align:center;min-height:22px"></div>
  <div class="row" style="justify-content:center;margin:8px 0"><button id="anim">▶︎ Animation</button><button id="quiz" class="primary">✍️ Üben</button><button id="out">Umriss</button></div>
  <div class="small">${words.slice(0, 5).map(w => `<div class="ge row"><span class="zh" style="font-size:22px">${hzHtml(w)}</span><span class="sp">${pyHtml(w)} · ${esc(w.de)}</span>${speakBtn(w.h)}</div>`).join('')}</div>${random ? '<button id="nx" class="block" style="margin-top:10px">Nächstes Zeichen 🎲</button>' : ''}${more.mnemoBlock(c)}`;
  more.bindMnemo(c);
  if (!dlg.open) dlg.showModal(); $('#x').onclick = () => dlg.close();
  const w0 = words[0], idx = w0 ? [...w0.h].indexOf(c) : -1; if (w0 && w0.s[idx]) $('#cpy').innerHTML = `<span class="zh tone${w0.s[idx].tone}">${esc(w0.s[idx].py)}</span> ${esc(c)}`;
  let data; try { data = await loadStrokes(); } catch { $('#msg').textContent = 'Strichdaten konnten nicht geladen werden (offline und noch nicht im Cache?).'; return; }
  const wr = $('#wr'); wr.innerHTML = '';
  const size = Math.min(320, wr.clientWidth || 300);
  const isDark = getComputedStyle(document.documentElement).colorScheme.includes('dark') && document.documentElement.dataset.theme !== 'light';
  const ink = getComputedStyle(document.body).color;
  writer = HanziWriter.create(wr, c, { width: size, height: size, padding: 14, showOutline: true, strokeColor: ink, outlineColor: isDark ? '#3a3f49' : '#d8d2c6', radicalColor: '#c8102e', highlightColor: '#c8102e', drawingColor: ink, strokeAnimationSpeed: 1, delayBetweenStrokes: 200, showCharacter: true, charDataLoader: (ch, ok, err) => data[ch] ? ok(data[ch]) : err() });
  $('#anim').onclick = () => { $('#msg').textContent = ''; writer.hideCharacter(); writer.animateCharacter(); };
  $('#out').onclick = () => { st().showOut = !st().showOut; st().showOut ? writer.showOutline() : writer.hideOutline(); };
  $('#quiz').onclick = () => { $('#msg').textContent = 'Schreibe das Zeichen Strich für Strich.'; writer.quiz({ onMistake: (s) => { $('#msg').textContent = `Strich ${s.strokeNum + 1}: nicht ganz – nochmal.`; }, onCorrectStroke: (s) => { $('#msg').textContent = `✓ Strich ${s.strokeNum + 1}`; }, onComplete: (s) => { $('#msg').textContent = `🎉 Fertig! Fehler: ${s.totalMistakes}`; st().writing[c] = (st().writing[c] || 0) + 1; store.save(); } }); };
  if ($('#nx')) $('#nx').onclick = () => charDialog(shuffle(CHARS)[0], true);
  dlg.onclose = () => { writer = null; };
}

// ---------- MORE / GRAMMAR / VOCAB / SETTINGS ----------
views.more = main => {
  main.innerHTML = `<h1>Mehr</h1><div class="list card" style="padding:4px 16px">
  <a class="item" href="#/grammar"><span class="h">📘</span><span class="m"><b>Grammatik</b><br>${GRAMMAR.length} Kurzlektionen für HSK 1–4</span></a>
  <a class="item" href="#/hoeren"><span class="h">🎧</span><span class="m"><b>Hörtraining</b><br>Zeichen wählen, Pinyin tippen, Töne unterscheiden, Diktat</span></a>
  <a class="item" href="#/satz"><span class="h">🧩</span><span class="m"><b>Satzbau-Übungen</b><br>Wörter in die richtige Reihenfolge bringen</span></a>
  <a class="item" href="#/evening"><span class="h">🌙</span><span class="m"><b>Abend-Wiederholung</b><br>Die Wörter, die heute daneben gingen</span></a>
  <a class="item" href="#/about"><span class="h">ℹ️</span><span class="m"><b>Quellen & Lizenzen</b><br>Wortliste, Strichdaten, Software</span></a>
  <a class="item" href="#/vocab"><span class="h">📚</span><span class="m"><b>Wortschatz</b><br>Alle ${VOCAB.length} Wörter durchsuchen</span></a>
  <a class="item" href="#/settings"><span class="h">⚙️</span><span class="m"><b>Einstellungen & Daten</b><br>Ziele, Richtungen, Design, Export/Import</span></a></div>
  <p class="muted small">Wortschatz: offizielle Wortliste HSK 2.0 (2012, Stufen 1–3 von 6; Hanban/CLEC). Funktioniert komplett offline. Daten bleiben nur auf diesem Gerät.</p>`;
};
views.grammar = main => {
  main.innerHTML = `<h1>Grammatik</h1><p class="sub">Kurz, mit Mustern und Beispielen. Hake ab, was du verstanden hast.</p>` +
    GRAMMAR.map(g => `<details class="card lesson" ${g.id === 1 ? '' : ''}><summary>${g.id}. ${esc(g.t)} <span class="tag">HSK ${g.lvl}</span> ${st().grammarDone[g.id] ? '✅' : ''}</summary><p>${esc(g.rule)}</p><div class="pat zh">${esc(g.pat)}</div>${g.ex.map(e => `<div class="ge row"><span class="sp">${ruby(e.zh, e.py)}<div class="muted small">${esc(e.de)}</div></span>${speakBtn(e.zh)}</div>`).join('')}<label class="sw"><span>Verstanden</span><input type="checkbox" data-gd="${g.id}" ${st().grammarDone[g.id] ? 'checked' : ''}></label></details>`).join('') + audioNotice();
  main.querySelectorAll('[data-gd]').forEach(cb => cb.onchange = () => { st().grammarDone[cb.dataset.gd] = cb.checked || undefined; if (!cb.checked) delete st().grammarDone[cb.dataset.gd]; store.save(); });
};
views.vocab = main => {
  main.innerHTML = `<h1>Wortschatz</h1><p class="sub">${VOCAB.length} Wörter · HSK 1: ${VOCAB.filter(w => w.lvl === 1).length} · HSK 2: ${VOCAB.filter(w => w.lvl === 2).length} · HSK 3: ${VOCAB.filter(w => w.lvl === 3).length} · HSK 4: ${VOCAB.filter(w => w.lvl === 4).length}</p><input type="search" id="q" placeholder="Suchen (Hanzi, Pinyin, Deutsch)…" aria-label="Suchen"><div id="vl" class="list" style="margin-top:10px"></div>`;
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const draw = () => { const q = norm($('#q').value.trim()); const l = VOCAB.filter(w => !q || w.h.includes(q) || norm(w.s.map(x => x.py).join('')).includes(q.replace(/\s/g, '')) || norm(w.de).includes(q)).slice(0, 120);
    $('#vl').innerHTML = l.map(w => `<button class="item" data-w="${w.id}"><span class="h zh">${hzHtml(w)}</span><span class="m"><b>${pyHtml(w)}</b><br>${esc(w.de)}</span><span class="tag">${w.lvl}</span>${isWordLearned(w.id) ? '✅' : ''}</button>`).join('') || '<p class="muted">Nichts gefunden.</p>'; 
    $('#vl').querySelectorAll('[data-w]').forEach(b => b.onclick = () => wordDialog(+b.dataset.w)); };
  $('#q').oninput = draw; draw();
};
function wordDialog(id) {
  const w = BYID[id], d = $('#dlg');
  d.innerHTML = `<div class="row"><span class="tag">HSK ${w.lvl}</span><span class="sp"></span><button id="x" aria-label="Schließen" style="min-height:36px;padding:4px 12px">✕</button></div><div class="hz sm zh">${hzHtml(w)}</div><div class="py zh">${pyHtml(w)} ${speakBtn(w.h)}</div><div class="de">${esc(w.de)}</div><div class="ex">${ruby(w.ex, w.exPy)}<div class="muted small">${esc(w.exDe)} ${speakBtn(w.ex)}</div></div>`;
  d.showModal(); $('#x').onclick = () => d.close();
}
views.settings = main => {
  const s = st().settings;
  main.innerHTML = `<h1>Einstellungen</h1>
  <div class="card"><h3>Lernen</h3>
    <label class="small">Neue Wörter pro Tag<input type="number" id="npd" min="0" max="50" value="${s.newPerDay}"></label><br><br>
    <label class="small">Tagesziel (Wiederholungen)<input type="number" id="goal" min="5" max="500" value="${s.goal}"></label>
    <h3 style="margin-top:16px">Kartenrichtungen</h3>
    <label class="sw"><span>Hanzi → Bedeutung <span class="muted small">(immer an)</span></span><input type="checkbox" checked disabled></label>
    <label class="sw"><span>Deutsch → Hanzi</span><input type="checkbox" id="d-prod" ${s.dirs.prod ? 'checked' : ''}></label>
    <label class="sw"><span>Audio → Hanzi</span><input type="checkbox" id="d-aud" ${s.dirs.aud ? 'checked' : ''}></label>
    <h3 style="margin-top:16px">Lernmethoden</h3>
    <label class="sw"><span>Erst tippen, dann aufdecken <span class="muted small">(Tipp + Einschätzung vor der Antwort)</span></span><input type="checkbox" id="pred" ${s.predict ? 'checked' : ''}></label>
    <label class="sw"><span>Stufen und Kartentypen mischen <span class="muted small">(Interleaving)</span></span><input type="checkbox" id="ilv" ${s.interleave ? 'checked' : ''}></label>
    <p class="muted small" style="margin:4px 0 10px">Beides fühlt sich anstrengender an als reines Wiederholen. Die Forschung dazu zeigt eher kleine bis mittlere Effekte beim langfristigen Behalten – probiere es aus und vergleiche selbst.</p>
    <label class="sw"><span>Audio automatisch abspielen</span><input type="checkbox" id="ap" ${s.autoplay ? 'checked' : ''}></label>
    <label class="small">Sprechtempo<input type="range" id="rate" min="0.5" max="1.1" step="0.05" value="${s.rate}" style="width:100%"></label></div>
  <div class="card"><h3>Design</h3><select id="theme" aria-label="Design"><option value="auto">Automatisch (System)</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></div>
  <div class="card"><h3>Audio-Status</h3><p class="small" style="margin:0">${speech.status().ok ? '✅ Chinesische Stimme gefunden.' : esc(speech.status().msg)}</p><br><button data-say="你好，欢迎学习汉语">🔊 Test</button></div>
  <div class="card"><h3>Daten</h3><p class="muted small" style="margin-top:0">Alles liegt nur im Browser dieses Geräts (localStorage). Sichere regelmäßig per Export – z. B. um vom iPhone auf den Mac umzuziehen.</p>
    <div class="row"><button id="exp">⬇︎ Export (JSON)</button><label class="btn" for="imp">⬆︎ Import</label><input type="file" id="imp" accept="application/json,.json" hidden></div>
    <p class="muted small" id="impmsg"></p><button id="rst" style="color:var(--t1)">Alles zurücksetzen</button></div>
  <p class="muted small">Hanyu Lernen · Strichdaten: Make Me a Hanzi (Arphic Public License) via hanzi-writer · Wortliste HSK 2.0 · <a href="#/about">Quellen & Lizenzen</a></p>`;
  $('#theme').value = s.theme; $('#theme').onchange = e => { s.theme = e.target.value; applyTheme(); store.save(); };
  $('#npd').onchange = e => { s.newPerDay = Math.max(0, Math.min(50, +e.target.value || 0)); store.save(); };
  $('#goal').onchange = e => { s.goal = Math.max(5, Math.min(500, +e.target.value || 20)); store.save(); };
  $('#d-prod').onchange = e => { s.dirs.prod = e.target.checked; store.save(); }; $('#d-aud').onchange = e => { s.dirs.aud = e.target.checked; store.save(); };
  $('#pred').onchange = e => { s.predict = e.target.checked; store.save(); }; $('#ilv').onchange = e => { s.interleave = e.target.checked; store.save(); };
  $('#ap').onchange = e => { s.autoplay = e.target.checked; store.save(); }; $('#rate').onchange = e => { s.rate = +e.target.value; store.save(); };
  $('#exp').onclick = () => { const b = new Blob([store.exportJSON()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `hanyu-lernen-${S.dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Export erstellt.'); };
  $('#imp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { store.importJSON(await f.text()); applyTheme(); views.settings(main); $('#impmsg').textContent = '✅ Import erfolgreich.'; toast('Import erfolgreich'); } catch (err) { $('#impmsg').textContent = '❌ ' + err.message; } };
  $('#rst').onclick = () => { if (confirm('Wirklich alle Lerndaten löschen? (Tipp: vorher exportieren)')) { store.reset(); applyTheme(); toast('Zurückgesetzt'); views.settings(main); } };
};

// ---------- boot ----------
const more = installMore({ $, esc, st, store, S, VOCAB, CHARS, BYID, views, ruby, pyHtml, hzHtml, speakBtn, toast, shuffle, loadStrokes, charLvl, cleanups, say, audioNotice });
installListen({ $, esc, st, store, VOCAB, views, hzHtml, pyHtml, toast, shuffle, cleanups });
store.load(); applyTheme();
window.__hanyu = { store, S, VOCAB, views };
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
route();
