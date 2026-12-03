// Hörtraining: Zeichen wählen, Pinyin mit Tönen tippen, Töne unterscheiden, Tonfolge erkennen, Diktat.
// Audio: Web Speech API (zh-CN). Ohne chinesische Stimme läuft alles im Textmodus (Pinyin/Zeichen statt Ton).
import { DRILLS } from '../data/drills.js';
import { TONE_SETS } from './extra.js';
import * as L from './logic.js';
import * as speech from './speech.js';

const MODES = [['pick', 'Zeichen wählen'], ['pinyin', 'Pinyin tippen'], ['tone', 'Töne vergleichen'], ['seq', 'Tonfolge'], ['diktat', 'Diktat']];
const MARK = ['mā', 'má', 'mǎ', 'mà'];
const markSyl = (base, t) => { const m = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', v: 'ǖǘǚǜ' }; let s = base.replace(/ü/g, 'v'); let k = s.search(/[ae]/); if (k < 0) k = s.includes('ou') ? s.indexOf('o') : -1; if (k < 0) for (let i = s.length - 1; i >= 0; i--) if (m[s[i]]) { k = i; break; } return [...s].map((c, i) => i === k ? m[c][t - 1] : c === 'v' ? 'ü' : c).join(''); };
const ROUND = 10;

export function install(ctx) {
  const { $, esc, st, store, VOCAB, views, hzHtml, pyHtml, toast, shuffle, cleanups } = ctx;
  const ls = { mode: 'pick', lvl: 0, run: null };
  const rate = () => st().settings.rate || 0.8;
  const stat = () => { const s = st(); if (!s.listen) s.listen = { n: 0, c: 0, modes: {} }; if (!s.listen.modes) s.listen.modes = {}; return s.listen; };
  const record = (mode, ok) => { const s = stat(); s.n++; if (ok) s.c++; const m = s.modes[mode] || (s.modes[mode] = { n: 0, c: 0 }); m.n++; if (ok) m.c++; store.save(); };
  const pool = () => VOCAB.filter(w => !ls.lvl || w.lvl === ls.lvl);
  const play = (texts) => { const arr = Array.isArray(texts) ? texts : [texts]; if (!speech.audioReady()) return false; return arr.length > 1 ? speech.speakSeq(arr, rate()) : speech.speak(arr[0], rate()); };

  function makeItems(mode) {
    const p = pool();
    if (mode === 'pick') return shuffle(p).slice(0, ROUND).map(w => ({ w, opts: shuffle([w, ...L.pickDistractors(p.length > 12 ? p : VOCAB, w, 3)]) }));
    if (mode === 'pinyin') return shuffle(p.filter(w => [...w.h].length <= 4)).slice(0, ROUND).map(w => ({ w }));
    if (mode === 'seq') return shuffle(p.filter(w => w.s.length === 2)).slice(0, ROUND).map(w => { const pat = L.tonePattern(w); const all = []; for (const a of [1, 2, 3, 4, 5]) for (const b of [1, 2, 3, 4, 5]) if (!(a === 5)) all.push('' + a + b); const wrong = shuffle(all.filter(x => x !== pat)).slice(0, 3); return { w, pat, opts: shuffle([pat, ...wrong]) }; });
    if (mode === 'tone') return Array.from({ length: ROUND }, (_, i) => { const set = TONE_SETS[Math.floor(Math.random() * TONE_SETS.length)]; const same = i % 2 === 0; const a = Math.floor(Math.random() * 4); let b = a; if (!same) while (b === a) b = Math.floor(Math.random() * 4); return { set, a: set.items[a], b: set.items[b], same }; }).sort(() => Math.random() - .5);
    if (mode === 'diktat') return shuffle(L.dictationPool(p, DRILLS, ls.lvl)).slice(0, 5);
    return [];
  }

  function head(main) {
    const a = speech.audioReady(); const s = stat();
    main.innerHTML = `<h1>Hörtraining</h1><p class="sub">Hören, erkennen, schreiben – mit der Sprachausgabe deines Geräts (Chinesisch, zh-CN).</p>
    <div class="seg" role="group" aria-label="Übung">${MODES.map(([k, l]) => `<button data-m="${k}" aria-pressed="${ls.mode === k}">${l}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Stufe" style="margin-top:8px">${[[0, 'Alle'], [1, 'HSK 1'], [2, 'HSK 2'], [3, 'HSK 3'], [4, 'HSK 4']].map(([l, n]) => `<button data-l="${l}" aria-pressed="${ls.lvl === l}">${n}</button>`).join('')}</div>
    <div class="card row" style="margin-top:10px"><label for="spd" class="small">Tempo</label><input id="spd" type="range" min="0.4" max="1.2" step="0.1" value="${rate()}" aria-label="Sprechtempo" style="flex:1"><b id="spdv" class="small">${rate().toFixed(1)}×</b></div>
    ${a ? '' : `<div class="notice" id="fbnote">🔇 ${esc(speech.status().msg)}<br><b>Textmodus:</b> Statt Ton siehst du das Pinyin bzw. die Zeichen – die Übungen sind trotzdem machbar.</div>`}
    <div id="lv"></div>
    <p class="muted small" style="margin-top:12px">Bisher: ${s.n} Aufgaben, ${s.n ? Math.round(100 * s.c / s.n) : 0} % richtig.</p>`;
    main.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { ls.mode = b.dataset.m; ls.run = null; views.hoeren(main); });
    main.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { ls.lvl = +b.dataset.l; ls.run = null; views.hoeren(main); });
    $('#spd').oninput = e => { st().settings.rate = +e.target.value; $('#spdv').textContent = (+e.target.value).toFixed(1) + '×'; store.save(); };
  }

  views.hoeren = main => {
    head(main); const el = $('#lv');
    if (!ls.run) {
      const info = { pick: 'Du hörst ein Wort und wählst das richtige Zeichen. Die falschen Antworten klingen ähnlich.', pinyin: 'Du hörst ein Wort und tippst das Pinyin mit Tönen: „ni3 hao3“ oder „nǐ hǎo“ (ü = v oder ü, neutraler Ton ohne Ziffer).', tone: 'Zwei Silben nacheinander – gleicher Ton oder verschieden?', seq: 'Du hörst ein zweisilbiges Wort und wählst die Tonfolge (z. B. 4-3 = vierter, dann dritter Ton).', diktat: 'Du hörst einen kurzen Satz und schreibst ihn in Zeichen. Satzzeichen zählen nicht.' }[ls.mode];
      const n = ls.mode === 'diktat' ? 5 : ROUND;
      el.innerHTML = `<div class="card"><p class="small" style="margin-top:0">${info}</p><button class="primary block" id="go">${n} Aufgaben starten</button></div>`;
      $('#go').onclick = () => { ls.run = { items: makeItems(ls.mode), i: 0, ok: 0 }; views.hoeren(main); };
      return;
    }
    const r = ls.run;
    if (r.i >= r.items.length) {
      const pct = Math.round(100 * r.ok / r.items.length);
      el.innerHTML = `<div class="card" style="text-align:center"><h3>Geschafft</h3><p style="font-size:28px;margin:6px 0"><b>${r.ok} / ${r.items.length}</b></p><p class="muted small">${pct} % richtig. Die Ergebnisse werden lokal gespeichert.</p><button class="primary block" id="again">Noch eine Runde</button></div>`;
      $('#again').onclick = () => { ls.run = { items: makeItems(ls.mode), i: 0, ok: 0 }; views.hoeren(main); };
      return;
    }
    const it = r.items[r.i]; const fb = !speech.audioReady();
    const bar = `<div class="row small muted"><span>Aufgabe ${r.i + 1} / ${r.items.length}</span><span class="sp"></span><span>${r.ok} richtig</span></div>`;
    const done = (ok, html, dest) => { r.i++; if (ok) r.ok++; record(ls.mode, ok); $('#fb').innerHTML = (ok ? '✅ Richtig! ' : '❌ Nicht ganz. ') + html; const nx = $('#nxt'); nx.hidden = false; nx.focus(); nx.onclick = () => views.hoeren(main); el.querySelectorAll('.opts button,#chk,#ans').forEach(b => b.disabled = true); };
    const replay = (get) => `<div class="row" style="justify-content:center;gap:10px"><button class="spk big" id="rp" aria-label="Nochmal abspielen">🔊</button><button id="rps" aria-label="Langsam abspielen" style="min-height:40px">🐢 langsam</button></div>`;
    const bindReplay = (texts) => { const p = () => { if (!play(texts)) { /* Textmodus */ } }; $('#rp').onclick = p; $('#rps').onclick = () => { const old = st().settings.rate; st().settings.rate = Math.max(0.4, rate() - 0.3); p(); st().settings.rate = old; }; setTimeout(p, 250); };

    if (ls.mode === 'pick') {
      const w = it.w;
      el.innerHTML = `<div class="card" style="text-align:center">${bar}<p class="muted">Welches Wort hörst du?</p>${replay()}${fb ? `<p class="small" id="txt">Textmodus: <b>${pyHtml(w)}</b></p>` : ''}
      <div class="opts" id="opts">${it.opts.map((o, k) => `<button class="zh" style="font-size:24px" data-k="${k}">${esc(o.h)}</button>`).join('')}</div><div id="fb" class="small" style="min-height:44px;margin-top:8px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>`;
      bindReplay(w.h);
      el.querySelectorAll('#opts button').forEach(b => b.onclick = () => { const o = it.opts[+b.dataset.k]; const ok = o.id === w.id; b.classList.add(ok ? 'ok' : 'bad'); done(ok, `<b class="zh">${hzHtml(w)}</b> ${pyHtml(w)} – ${esc(w.de)}`); });
    } else if (ls.mode === 'pinyin') {
      const w = it.w;
      el.innerHTML = `<div class="card" style="text-align:center">${bar}<p class="muted">Schreibe das Pinyin mit Tönen.</p>${replay()}${fb ? `<p class="zh" style="font-size:30px;margin:6px" id="txt">${hzHtml(w)}</p>` : ''}
      <input id="ans" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="z. B. ni3 hao3" aria-label="Pinyin mit Tönen" style="width:100%;font-size:20px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);text-align:center">
      <button id="chk" class="primary block" style="margin-top:8px">Prüfen</button><div id="fb" class="small" style="min-height:44px;margin-top:8px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>`;
      bindReplay(w.h); const ans = $('#ans'); ans.focus();
      const check = () => { if ($('#nxt').hidden === false || !ans.value.trim()) return; const c = L.checkPinyin(w, ans.value); done(c.ok, `<b class="zh">${hzHtml(w)}</b> ${pyHtml(w)} – ${esc(w.de)}${!c.ok && c.baseOk ? '<br>Die Silben stimmen, aber ein Ton nicht.' : ''}`); };
      $('#chk').onclick = check; ans.onkeydown = e => { if (e.key === 'Enter') check(); };
    } else if (ls.mode === 'tone') {
      const [ha, ta] = it.a, [hb, tb] = it.b;
      el.innerHTML = `<div class="card" style="text-align:center">${bar}<p class="muted">Gleicher Ton oder verschieden?</p>${replay()}${fb ? `<p class="small" id="txt">Textmodus: <b class="tone${ta}">${esc(markSyl(it.set.base, ta))}</b> · <b class="tone${tb}">${esc(markSyl(it.set.base, tb))}</b></p>` : ''}
      <div class="opts" id="opts"><button data-v="same">Gleich</button><button data-v="diff">Verschieden</button></div><div id="fb" class="small" style="min-height:44px;margin-top:8px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>`;
      bindReplay([ha, hb]);
      el.querySelectorAll('#opts button').forEach(b => b.onclick = () => { const ok = (b.dataset.v === 'same') === it.same; b.classList.add(ok ? 'ok' : 'bad'); done(ok, `<b class="zh tone${ta}">${esc(ha)} ${esc(markSyl(it.set.base, ta))}</b> – <b class="zh tone${tb}">${esc(hb)} ${esc(markSyl(it.set.base, tb))}</b> (${ta === tb ? 'gleich' : ta + '. und ' + tb + '. Ton'})`); });
    } else if (ls.mode === 'seq') {
      const w = it.w; const fmt = p => [...p].join('–');
      el.innerHTML = `<div class="card" style="text-align:center">${bar}<p class="muted">Welche Tonfolge hat das Wort?</p>${replay()}${fb ? `<p class="small" id="txt">Textmodus: <b>${pyHtml(w)}</b></p>` : ''}
      <div class="opts" id="opts">${it.opts.map(o => `<button data-p="${o}">${fmt(o)}</button>`).join('')}</div><div id="fb" class="small" style="min-height:44px;margin-top:8px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>`;
      bindReplay(w.h);
      el.querySelectorAll('#opts button').forEach(b => b.onclick = () => { const ok = b.dataset.p === it.pat; b.classList.add(ok ? 'ok' : 'bad'); done(ok, `<b class="zh">${hzHtml(w)}</b> ${pyHtml(w)} – ${esc(w.de)} (${fmt(it.pat)})`); });
    } else {
      const py = it.py.join(' ').replace(/\s+/g, ' ').trim();
      el.innerHTML = `<div class="card" style="text-align:center">${bar}<p class="muted">Schreibe den Satz in Zeichen.</p>${replay()}${fb ? `<p class="small" id="txt">Textmodus: ${esc(py)}</p>` : `<details style="margin:6px 0"><summary class="small muted">Tipp: Pinyin zeigen</summary><p class="small" id="hint">${esc(py)}</p></details>`}
      <textarea id="ans" rows="2" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="汉字…" aria-label="Diktat" style="width:100%;font-size:22px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></textarea>
      <button id="chk" class="primary block" style="margin-top:8px">Prüfen</button><div id="fb" class="small" style="min-height:44px;margin-top:8px"></div><button id="nxt" hidden class="primary block">Weiter</button></div>`;
      bindReplay(it.zh); const ans = $('#ans'); ans.focus();
      $('#chk').onclick = () => { if (!ans.value.trim() || $('#nxt').hidden === false) return; const sc = L.scoreDictation(it.zh, ans.value); const marked = sc.chars.map((c, k) => `<span class="${sc.hit[k] ? 'tone3' : 'tone1'}" style="font-size:22px">${esc(c)}</span>`).join(''); done(sc.perfect, `<br><span class="zh">${marked}</span><br>${esc(it.zh)}<br><span class="muted">${esc(it.de)}</span><br><span class="muted">${sc.right} von ${sc.total} Zeichen</span>`); };
    }
  };
}
