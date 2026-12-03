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
