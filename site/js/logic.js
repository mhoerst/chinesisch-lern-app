// Reine Logik (ohne DOM) für Interleaving, Selbsteinschätzung, Satzbau- und Strich-Training. Getestet in tests/logic.test.js.
export const CONF = { 0: 'Keine Ahnung', 1: 'Unsicher', 2: 'Sicher' };

/** Mischt Einträge so, dass Gruppen (z. B. HSK-Stufe) abwechselnd vorkommen (Round-Robin über zufällig sortierte Gruppen). */
export function interleave(items, keyFn, rng = Math.random) {
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const groups = new Map(); for (const it of shuf(items)) { const k = keyFn(it); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const lists = shuf([...groups.values()]); const out = [];
  while (lists.some(l => l.length)) for (const l of lists) if (l.length) out.push(l.shift());
  return out;
}
/** Hält fest, wie oft eine Selbsteinschätzung (0/1/2) tatsächlich richtig war ("richtig" = Note Gut/Leicht). */
export function recordCalib(calib, conf, correct) {
  const e = calib[conf] || (calib[conf] = { n: 0, c: 0 }); e.n++; if (correct) e.c++; return calib;
}
export function calibSummary(calib) {
  return [2, 1, 0].map(k => { const e = calib[k] || { n: 0, c: 0 }; return { conf: k, label: CONF[k], n: e.n, c: e.c, pct: e.n ? Math.round(100 * e.c / e.n) : null }; });
}
/** Einfacher Hinweistext – nur wenn genug Daten da sind (≥ 10 Karten bei "Sicher"). */
export function calibHint(calib) {
  const s = calibSummary(calib), sure = s[0], unsure = s[1];
  if (sure.n < 10) return 'Noch zu wenig Daten für eine Aussage (ab 10 Karten bei „Sicher“).';
  if (sure.pct < 80) return `Bei „Sicher“ lagst du in ${sure.pct} % der Fälle richtig – hier lohnt es sich, genauer zu prüfen.`;
  if (unsure.n >= 10 && unsure.pct >= 85) return 'Du schätzt dich eher vorsichtig ein – dein Wissen ist besser als dein Gefühl.';
  return `Deine Einschätzung passt gut: bei „Sicher“ ${sure.pct} % richtig.`;
}
export function recordMiss(misses, dayKey, id) {
  const d = misses[dayKey] || (misses[dayKey] = []); if (!d.includes(id)) d.push(id);
  for (const k of Object.keys(misses)) if (k < dayKey && Object.keys(misses).length > 14) delete misses[k]; return misses;
}
export const sameSentence = (tokens, answer) => answer.length === tokens.length && answer.join('') === tokens.join('');
export function pickDrills(drills, lvl, n, doneMap = {}, rng = Math.random) {
  const pool = drills.filter(d => !lvl || d.lvl === lvl);
  const shuf = a => a.slice().sort(() => rng() - .5);
  const fresh = shuf(pool.filter(d => !doneMap[d.id])), seen = shuf(pool.filter(d => doneMap[d.id]));
  return [...fresh, ...seen].slice(0, n);
}
/** Mischt Tokens, garantiert aber eine andere Reihenfolge als die Lösung (wenn möglich). */
export function shuffledTokens(tokens, rng = Math.random) {
  if (new Set(tokens).size <= 1) return tokens.slice();
  let a; let tries = 0;
  do { a = tokens.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } tries++; } while (a.join('') === tokens.join('') && tries < 50);
  return a;
}
export function strokeCountOptions(n, rng = Math.random) {
  const s = new Set([n]); for (const d of [-2, -1, 1, 2, 3].sort(() => rng() - .5)) { if (s.size >= 4) break; if (n + d >= 1) s.add(n + d); }
  return [...s].sort((a, b) => a - b);
}

// ---------- Hörtraining (reine Logik) ----------
const MARKS = { ā: 'a1', á: 'a2', ǎ: 'a3', à: 'a4', ē: 'e1', é: 'e2', ě: 'e3', è: 'e4', ī: 'i1', í: 'i2', ǐ: 'i3', ì: 'i4', ō: 'o1', ó: 'o2', ǒ: 'o3', ò: 'o4', ū: 'u1', ú: 'u2', ǔ: 'u3', ù: 'u4', ǖ: 'v1', ǘ: 'v2', ǚ: 'v3', ǜ: 'v4', ü: 'v' };
/** Zerlegt Pinyin-Eingabe in Buchstaben (ohne Tonzeichen, ü -> v) und Tonfolge (aus Tonzeichen oder Ziffern 1–5; 0 gilt als 5). */
export function parsePinyin(s) {
  let letters = '', tones = [];
  for (const ch of String(s).toLowerCase().replace(/u:/g, 'v')) {
    if (MARKS[ch]) { const m = MARKS[ch]; letters += m[0]; if (m.length === 2) tones.push(+m[1]); }
    else if (/[0-5]/.test(ch)) tones.push(ch === '0' ? 5 : +ch);
    else if (/[a-z]/.test(ch)) letters += ch;
  }
  return { letters, tones };
}
/** Erwartete Silben eines Wortes: [{base:'ni', tone:3}] aus w.s (mit Tonzeichen) */
export function wordSyllables(w) { return w.s.map(x => ({ base: parsePinyin(x.py).letters, tone: x.tone })); }
/** Prüft Pinyin-Eingabe mit Tönen gegen ein Wort. Zeichen-Tonmarken und Ziffern sind gleichwertig; neutrale Töne dürfen ohne Ziffer stehen. */
export function checkPinyin(w, input) {
  const syl = wordSyllables(w); const p = parsePinyin(input);
  const baseOk = p.letters === syl.map(x => x.base).join('');
  const full = syl.map(x => x.tone), lax = full.filter(t => t !== 5);
  const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const toneOk = eq(p.tones, full) || eq(p.tones, lax);
  return { ok: baseOk && toneOk, baseOk, toneOk, expected: syl.map(x => x.base + (x.tone === 5 ? '' : x.tone)).join(' ') };
}
/** Ton-Muster eines Wortes als Ziffernfolge, z. B. "42". */
export const tonePattern = w => w.s.map(x => x.tone).join('');
/** Sätze fürs Diktat: kurze Sätze (4–14 Zeichen) aus Beispielsätzen und Satzbau-Drills. */
export function dictationPool(vocab, drills, lvl = 0) {
  const clean = s => s.replace(/[“”"]/g, '');
  const a = vocab.filter(w => (!lvl || w.lvl === lvl) && [...clean(w.ex).replace(/[，。！？、：]/g, '')].length >= 4 && [...clean(w.ex).replace(/[，。！？、：]/g, '')].length <= 14).map(w => ({ zh: clean(w.ex), py: w.exPy, de: w.exDe, lvl: w.lvl }));
  const b = drills.filter(d => (!lvl || d.lvl === lvl) && [...d.zh].length <= 14).map(d => ({ zh: d.zh, py: d.py, de: d.de, lvl: d.lvl }));
  return [...a, ...b];
}
/** Vergleicht Diktat-Eingabe mit Soll: ignoriert Satzzeichen/Leerraum; liefert pro Soll-Zeichen true/false und Quote. */
export function scoreDictation(target, input) {
  const strip = s => [...String(s).replace(/[\s，。！？、：；“”"'.,!?:;]/g, '')];
  const t = strip(target), g = strip(input);
  // einfache LCS-Ausrichtung, damit ein vergessenes Zeichen nicht alles danach falsch macht
  const n = t.length, m = g.length; const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = t[i] === g[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(n).fill(false); let i = 0, j = 0;
  while (i < n && j < m) { if (t[i] === g[j]) { hit[i] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  const right = hit.filter(Boolean).length; return { hit, chars: t, right, total: n, perfect: right === n && m === n };
}
/** Distraktoren fürs „Zeichen wählen“: gleiche Silbenzahl bevorzugt, ähnliche Aussprache (gleiche Basis-Silbe oder gleiche Tonfolge) zuerst. */
export function pickDistractors(words, target, n = 3, rng = Math.random) {
  const tb = wordSyllables(target).map(x => x.base).join(''), tl = [...target.h].length, tp = tonePattern(target);
  const score = w => { if (w.id === target.id || w.h === target.h) return -1; const b = wordSyllables(w).map(x => x.base).join(''); let s = rng(); if ([...w.h].length === tl) s += 1; if (b === tb) s += 3; else if (wordSyllables(w)[0].base === wordSyllables(target)[0].base) s += 1.5; if (tonePattern(w) === tp) s += 1; return s; };
  return words.map(w => [score(w), w]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}
