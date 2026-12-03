// Zusatzansichten: Satzbau-Übung, Strichfolge-Training, Abend-Wiederholung, Merkhilfen, Quellen & Lizenzen.
import { DRILLS } from '../data/drills.js';
import { COMPS } from '../data/comps.js';
import * as L from './logic.js';

export function install(ctx) {
  const { $, esc, st, store, S, VOCAB, CHARS, BYID, views, ruby, pyHtml, hzHtml, speakBtn, toast, shuffle, loadStrokes, cleanups, say, audioNotice } = ctx;

  // ---------- Merkhilfen (Bausteine + eigene Eselsbrücke) ----------
  const mnemoBlock = c => {
    const info = COMPS[c]; const comps = info ? info.c.filter(x => x[0] !== c) : [];
    const hint = comps.length ? `<div class="small"><b>Bausteine:</b> ${comps.map(([x, p]) => `<span class="zh" style="font-size:20px">${esc(x)}</span>${p ? `<span class="muted small"> ${esc(p)}</span>` : ''}`).join(' + ')}</div>` : '<div class="small muted">Keine Zerlegung gespeichert (einfaches Zeichen).</div>';
    return `<div class="card mn" style="margin-top:10px"><h3 style="margin:0 0 6px">💡 Eselsbrücke</h3>${hint}
      <p class="muted small" style="margin:6px 0">Die Bausteine sind nur ein Anstoß – nicht jede Zerlegung ist sprachgeschichtlich korrekt. Eigene Geschichten sind meist leichter zu behalten als fremde.</p>
      <textarea id="mnote" rows="2" maxlength="300" placeholder="Eigene Geschichte, z. B. „Frau (女) + Kind (子) = gut“" style="width:100%;font:inherit;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)">${esc(st().mnemo[c] || '')}</textarea>
      <div class="row" style="margin-top:6px"><button id="msave" style="min-height:36px;padding:4px 12px">Speichern</button><span class="muted small" id="mmsg"></span></div></div>`;
  };
  const bindMnemo = c => {
    const ta = $('#mnote'); if (!ta) return;
    $('#msave').onclick = () => { const v = ta.value.trim(); if (v) st().mnemo[c] = v; else delete st().mnemo[c]; store.save(); $('#mmsg').textContent = v ? '✓ gespeichert' : 'gelöscht'; };
  };

  // ---------- Satzbau ----------
  const dstate = { lvl: 0, run: null };
  views.satz = main => {
    const d = st().drills;
    if (!dstate.run) {
      const done = Object.keys(d.done).length;
      main.innerHTML = `<h1>Satzbau</h1><p class="sub">Bringe die Wörter in die richtige Reihenfolge. Das trainiert die chinesische Wortstellung (Zeit – Ort – Verb, 把, 被, 比 …).</p>
      <div class="seg">${[[0, 'Alle'], [1, 'HSK 1'], [2, 'HSK 2'], [3, 'HSK 3'], [4, 'HSK 4']].map(([l, n]) => `<button data-l="${l}" aria-pressed="${dstate.lvl === l}">${n}</button>`).join('')}</div>
      <div class="card"><p class="small" style="margin-top:0">${DRILLS.length} Sätze (HSK 1: ${DRILLS.filter(x => x.lvl === 1).length}, HSK 2: ${DRILLS.filter(x => x.lvl === 2).length}, HSK 3: ${DRILLS.filter(x => x.lvl === 3).length}, HSK 4: ${DRILLS.filter(x => x.lvl === 4).length}). Bisher gelöst: ${done}. Bisher richtig im ersten Versuch: ${d.n ? Math.round(100 * d.c / d.n) + ' %' : '–'}.</p><button class="primary block" id="go">10 Sätze üben</button></div>`;
      main.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { dstate.lvl = +b.dataset.l; views.satz(main); });
      $('#go').onclick = () => { dstate.run = { list: L.pickDrills(DRILLS, dstate.lvl, 10, d.done), i: 0, ok: 0, tries: 0 }; views.satz(main); };
      return;
    }
    const r = dstate.run; if (r.i >= r.list.length) {
      main.innerHTML = `<div class="card" style="text-align:center;padding:26px 16px"><div class="hz sm">🧩</div><h1>Fertig</h1><p class="muted">${r.ok} von ${r.list.length} Sätzen gleich im ersten Versuch richtig.</p><div class="row" style="justify-content:center"><button class="primary" id="again">Noch eine Runde</button><a class="btn" href="#/more">Zurück</a></div></div>`;
      $('#again').onclick = () => { dstate.run = null; views.satz(main); }; return;
    }
    const it = r.list[r.i]; let bank = L.shuffledTokens(it.t).map((t, k) => ({ t, k })), ans = [], tried = false;
    const draw = () => {
      main.innerHTML = `<div class="row small muted"><span>Satz ${r.i + 1} / ${r.list.length}</span><span class="sp"></span><span class="tag">HSK ${it.lvl}</span><span class="tag">${esc(it.tag)}</span></div><div class="prog"><i style="width:${100 * r.i / r.list.length}%"></i></div>
      <div class="card"><div class="de" style="margin:6px 0 12px">${esc(it.de)}</div>
      <div id="ans" class="zh slot" aria-label="Dein Satz" style="min-height:58px;border:2px dashed var(--line);border-radius:12px;padding:8px;display:flex;flex-wrap:wrap;gap:8px">${ans.map((x, j) => `<button class="chip" data-a="${j}">${esc(x.t)}</button>`).join('') || '<span class="muted small">Tippe die Wörter unten in der richtigen Reihenfolge an.</span>'}</div>
      <div id="bank" class="zh" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px">${bank.map((x, j) => `<button class="chip" data-b="${j}">${esc(x.t)}</button>`).join('')}</div>
      <div id="fb" class="small" style="margin-top:12px;min-height:22px"></div></div>
      <div class="row"><button id="chk" class="primary" ${bank.length ? 'disabled' : ''}>Prüfen</button><button id="clr">Zurücksetzen</button><button id="skip">Lösung zeigen</button></div>`;
      main.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { ans.push(bank.splice(+b.dataset.b, 1)[0]); draw(); });
      main.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { bank.push(ans.splice(+b.dataset.a, 1)[0]); draw(); });
      $('#clr').onclick = () => { bank = bank.concat(ans); ans = []; draw(); };
      const finishItem = (good, msg) => {
        d.done[it.id] = (d.done[it.id] || 0) + (good ? 1 : 0); store.save();
        $('#fb').innerHTML = `${msg}<div style="margin-top:8px">${ruby(it.zh, it.py)} ${speakBtn(it.zh)}</div>`;
        $('#chk').outerHTML = '<button id="nx" class="primary">Weiter</button>'; $('#skip').remove(); $('#clr').remove();
        $('#nx').onclick = () => { r.i++; views.satz(main); };
      };
      $('#chk').onclick = () => {
        const good = L.sameSentence(it.t, ans.map(x => x.t));
        if (!tried) { d.n++; if (good) { d.c++; r.ok++; } tried = true; }
        if (good) finishItem(true, '✅ Richtig!');
        else { $('#fb').textContent = '❌ Noch nicht – tippe ein Wort an, um es zu entfernen, und versuche es erneut.'; }
      };
      $('#skip').onclick = () => { if (!tried) { d.n++; tried = true; } finishItem(false, '📖 Lösung:'); };
    };
    draw();
  };

  // ---------- Strichfolge-Training ----------
  const tstate = { lvl: 0, run: null };
  views.strich = main => {
    const ss = st().strokeStats;
    if (!tstate.run) {
      const lv = l => CHARS.filter(c => !l || ctx.charLvl(c) === l).length;
      main.innerHTML = `<h1>Strichfolge-Training</h1><p class="sub">Erst schätzen, dann schreiben: Wie viele Striche hat das Zeichen? Danach schreibst du es Strich für Strich nach – mit Hinweis nach Fehlern.</p>
      <div class="seg">${[[0, 'Alle'], [1, 'HSK 1'], [2, 'HSK 2'], [3, 'HSK 3'], [4, 'HSK 4']].map(([l, n]) => `<button data-l="${l}" aria-pressed="${tstate.lvl === l}">${n} (${lv(l)})</button>`).join('')}</div>
      <div class="card"><p class="small" style="margin-top:0">Bisher: ${ss.chars} Zeichen geschrieben, ${ss.mistakes} Fehlstriche, Strichzahl geschätzt: ${ss.guessN ? Math.round(100 * ss.guessC / ss.guessN) + ' % richtig' : '–'}.</p><button class="primary block" id="go">8 Zeichen üben</button></div>
      <p class="muted small">Strichdaten: Make Me a Hanzi (Arphic Public License) über Hanzi Writer Data; Software: Hanzi Writer (MIT). Siehe <a href="#/about">Quellen & Lizenzen</a>.</p>`;
      main.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { tstate.lvl = +b.dataset.l; views.strich(main); });
      $('#go').onclick = async () => { const data = await loadStrokes(); const pool = CHARS.filter(c => (!tstate.lvl || ctx.charLvl(c) === tstate.lvl) && data[c]); const fresh = shuffle(pool.filter(c => !st().writing[c])), old = shuffle(pool.filter(c => st().writing[c])); tstate.run = { list: [...fresh, ...old].slice(0, 8), i: 0, mist: 0, data }; views.strich(main); };
      return;
    }
    const r = tstate.run; if (r.i >= r.list.length) {
      main.innerHTML = `<div class="card" style="text-align:center;padding:26px 16px"><div class="hz sm">✍️</div><h1>Fertig</h1><p class="muted">${r.list.length} Zeichen geschrieben, ${r.mist} Fehlstriche.</p><div class="row" style="justify-content:center"><button class="primary" id="again">Noch eine Runde</button><a class="btn" href="#/write">Zurück</a></div></div>`;
      $('#again').onclick = () => { tstate.run = null; views.strich(main); }; return;
    }
    const c = r.list[r.i], n = r.data[c].strokes.length, w = VOCAB.find(x => x.h.includes(c)), idx = w ? [...w.h].indexOf(c) : 0;
    const opts = L.strokeCountOptions(n);
    main.innerHTML = `<div class="row small muted"><span>Zeichen ${r.i + 1} / ${r.list.length}</span><span class="sp"></span><span class="tag">HSK ${ctx.charLvl(c)}</span></div><div class="prog"><i style="width:${100 * r.i / r.list.length}%"></i></div>
    <div class="card"><div class="py zh" style="text-align:center"><span class="tone${w.s[idx]?.tone || 5}">${esc(w.s[idx]?.py || '')}</span> · ${esc(w.de)}</div>
    <div id="guess" style="text-align:center;margin:14px 0"><p class="small">Wie viele Striche hat das gesuchte Zeichen? <span class="muted">(Tipp zuerst, dann wird es gezeigt)</span></p><div class="row" style="justify-content:center">${opts.map(o => `<button data-n="${o}" style="min-width:56px">${o}</button>`).join('')}</div></div>
    <div id="wr" hidden></div><div id="msg" class="muted small" style="text-align:center;min-height:22px"></div><div id="ctl2"></div></div>`;
    main.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      const ok = +b.dataset.n === n; ss.guessN++; if (ok) ss.guessC++; store.save();
      $('#guess').innerHTML = `<p class="small">${ok ? '✅' : '❌'} Es sind <b>${n}</b> Striche. Jetzt schreibe das Zeichen ${esc(c)} nach.</p>`;
      const wr = $('#wr'); wr.hidden = false; const size = Math.min(300, wr.clientWidth || 280); const ink = getComputedStyle(document.body).color;
      const writer = HanziWriter.create(wr, c, { width: size, height: size, padding: 14, showOutline: true, strokeColor: ink, outlineColor: '#d8d2c6', radicalColor: '#c8102e', highlightColor: '#c8102e', drawingColor: ink, showHintAfterMisses: 2, showCharacter: false, charDataLoader: (ch, okf, err) => r.data[ch] ? okf(r.data[ch]) : err() });
      let m = 0;
      writer.quiz({ onMistake: s => { m++; ss.mistakes++; r.mist++; $('#msg').textContent = `Strich ${s.strokeNum + 1}: nicht ganz – nochmal.`; }, onCorrectStroke: s => { $('#msg').textContent = `✓ Strich ${s.strokeNum + 1} von ${n}`; },
        onComplete: () => { st().writing[c] = (st().writing[c] || 0) + 1; ss.chars++; store.save(); $('#msg').textContent = `🎉 Fertig – ${m} Fehlstriche.`; $('#ctl2').innerHTML = '<button class="primary block" id="nx">Weiter</button>'; $('#nx').onclick = () => { r.i++; views.strich(main); }; } });
    });
  };

  // ---------- Abend-Wiederholung ----------
  const estate = { i: 0, list: null, shown: false, again: [] };
  views.evening = main => {
    const ids = st().misses[S.dayKey()] || [];
    if (!estate.list) { estate.list = shuffle(ids); estate.i = 0; estate.again = []; }
    if (!estate.list.length) { main.innerHTML = `<h1>Abend-Wiederholung</h1><div class="card" style="text-align:center"><div class="hz sm">🌙</div><p class="muted">Heute gab es keine Patzer – nichts zu wiederholen.<br>Die Abend-Wiederholung zeigt die Wörter, bei denen du heute „Nochmal“ gewählt hast.</p><a class="btn primary" href="#/home">Zur Übersicht</a></div>`; estate.list = null; return; }
    if (estate.i >= estate.list.length) {
      const rest = estate.again.length; main.innerHTML = `<div class="card" style="text-align:center;padding:26px 16px"><div class="hz sm">🌙</div><h1>${rest ? 'Fast' : 'Geschafft'}</h1><p class="muted">${estate.list.length - rest} von ${estate.list.length} Wörtern wusstest du jetzt.${rest ? `<br>${rest} kommen morgen im normalen Lernplan wieder.` : ''}</p><p class="muted small">Diese Kurzwiederholung verändert den Lernplan nicht.</p><div class="row" style="justify-content:center">${rest ? '<button id="rp" class="primary">Diese nochmal</button>' : ''}<a class="btn" href="#/home">Übersicht</a></div></div>`;
      if (rest) $('#rp').onclick = () => { estate.list = estate.again; estate.again = []; estate.i = 0; views.evening(main); }; else estate.list = null; return;
    }
    const w = BYID[estate.list[estate.i]]; estate.shown = false;
    main.innerHTML = `<div class="row small muted"><span>🌙 ${estate.i + 1} / ${estate.list.length} heute daneben</span><span class="sp"></span><span class="tag">HSK ${w.lvl}</span></div><div class="prog"><i style="width:${100 * estate.i / estate.list.length}%"></i></div>
    <div class="card" id="lc"><div class="hz zh">${esc(w.h)}</div><input id="tip" class="tip" placeholder="Dein Tipp: Bedeutung oder Pinyin" autocomplete="off" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"><div id="back" hidden></div></div><div id="ctl"><button class="primary block" id="show">Antwort zeigen</button></div>`;
    $('#show').onclick = () => {
      const tip = $('#tip').value.trim(); $('#back').hidden = false;
      $('#back').innerHTML = `${tip ? `<p class="small muted">Dein Tipp: <b>${esc(tip)}</b></p>` : ''}<div class="py zh">${pyHtml(w)} ${speakBtn(w.h)}</div><div class="de">${esc(w.de)}</div><div class="ex">${ruby(w.ex, w.exPy)}<div class="muted small">${esc(w.exDe)}</div></div>`;
      $('#ctl').innerHTML = '<div class="grid2"><button id="no">Nochmal</button><button id="yes" class="primary">Gewusst</button></div>';
      $('#yes').onclick = () => { estate.i++; views.evening(main); }; $('#no').onclick = () => { estate.again.push(w.id); estate.i++; views.evening(main); };
    };
  };

  // ---------- Quellen & Lizenzen ----------
  views.about = main => {
    const n = l => VOCAB.filter(w => w.lvl === l && !w.extra).length;
    main.innerHTML = `<h1>Quellen & Lizenzen</h1>
    <div class="card"><h3>Wortliste</h3><p class="small">HSK 2.0 (Hanban, 2012), Stufen 1–4: ${n(1)} + ${n(2)} + ${n(3)} + ${n(4)} Einträge (Stufe 2 enthält Mehrfach-Einträge der offiziellen Liste). Abgeglichen mit zwei offenen Veröffentlichungen: <b>clem109/hsk-vocabulary</b> (MIT) und <b>drkameleon/complete-hsk-vocabulary</b> (MIT). Deutsche Bedeutungen und Beispielsätze sind eigene Texte für diese App. Einträge ohne Listen-Zugehörigkeit sind in der App als Zusatz geführt (${VOCAB.filter(w => w.extra).length}).</p></div>
    <div class="card"><h3>Strichdaten</h3><p class="small"><b>Make Me a Hanzi</b> (Arphic Public License, © 1999 Arphic Technology), über <b>Hanzi Writer Data</b>. Die Lizenz liegt in der App: <a href="vendor/hanzi-writer-data-ARPHICPL.txt">ARPHICPL</a>. Die Strichdaten werden unverändert verwendet.</p></div>
    <div class="card"><h3>Zeichen-Bausteine (Merkhilfen)</h3><p class="small">Zerlegung aus <b>Make Me a Hanzi dictionary.txt</b> (abgeleitet von Unihan und CJKlib; GNU LGPL, Lizenztext siehe <a href="vendor/makemeahanzi-COPYING.txt">COPYING</a>).</p></div>
    <div class="card"><h3>Software</h3><p class="small"><b>Hanzi Writer</b> © David Chanin, MIT-Lizenz (<a href="vendor/hanzi-writer-LICENSE.txt">Lizenztext</a>). Pinyin-Prüfung beim Build: pinyin-pro (MIT).</p></div>`;
  };

  return { mnemoBlock, bindMnemo };
}
