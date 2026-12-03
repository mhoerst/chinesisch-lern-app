# Hanyu Lernen – Chinesisch HSK 1–4 (PWA)

Offline-fähige Lern-App für Deutschsprachige: Karteikarten (SM-2-Variante), Tontraining, Strichfolge-Training, Satzbau-Übungen, Grammatik, Merkhilfen, Dashboard. Kein Backend, Daten in `localStorage`, JSON-Export/-Import.

- **Wortliste:** HSK 2.0 (2012), Stufen 1–3 = 150 + 150 (147 verschiedene Wörter, Mehrfacheinträge der offiziellen Liste) + 298 Einträge. Dazu 12 als „Zusatz“ markierte Wörter (z. B. 没有, 哪儿), die nicht auf der Liste stehen. Gesamt 607 Einträge. Mit Pinyin, deutscher Bedeutung und Beispielsatz.
- **Quellen:** siehe `NOTICE.md` und in der App „Mehr → Quellen & Lizenzen“.
- **Lernmethoden (alle abschaltbar):** Tipp + Selbsteinschätzung vor dem Aufdecken, Mischen von Stufen/Kartentypen (Interleaving), Abend-Wiederholung der heutigen Patzer, eigene Eselsbrücken pro Zeichen (mit Bausteinen als Anstoß). Keine Wirkungsversprechen – die Effekte in der Forschung sind klein bis mittel.
- **Installieren:** Safari → Teilen → „Zum Home-Bildschirm“ (iPhone) bzw. Ablage → „Zum Dock hinzufügen“ (Mac).

## Entwicklung
```
npm i
node tools/build.mjs       # tools/*.txt + grammar.json -> site/data/*, kopiert Strichdaten
npm test                   # Unit- und Datenintegritätstests
node tests/e2e.mjs         # Playwright (Chromium), Screenshots nach ../chinesisch-lern-app-screens
python3 -m http.server -d site 8080
```
Vokabeln: `tools/vocab.txt` (HSK 1–2), `vocab-add12.txt` (15 Einträge, die in der Referenzliste fehlten), `vocab3a.txt` (HSK 3), `vocab4a-c.txt` (HSK 4, ~594 Einträge). Zeile: `Hanzi|Pinyin mit Ziffern|Deutsch|Beispiel|Übersetzung`. Satzbau: `tools/drills.txt`. Referenzauszug der Listen: `tools/hsk-ref.json`.

## HSK 4 und Hörtraining (v1.1)
- **HSK 4:** 594 neue Wörter (`tools/vocab4a-c.txt`, abgeglichen mit `tools/hsk4-ref.json` aus clem109/hsk-vocabulary und drkameleon/complete-hsk-vocabulary, beide MIT; die Einträge 等 对 过 往 der HSK-4-Liste stehen schon als Zusatzwörter in HSK 1–3). Pinyin, deutsche Bedeutung, Beispielsatz (eigene Texte), Strichfolge (Make Me a Hanzi über hanzi-writer-data), 20 Grammatik-Kurzlektionen (`tools/grammar4.mjs`) und 24 Satzbau-Übungen.
- **Hörtraining** (`#/hoeren`, `site/js/listen.js`): Sprachausgabe der Browser-API (zh-CN), Tempo einstellbar. Übungen: Zeichen wählen, Pinyin mit Tönen tippen, Töne vergleichen (gleich/verschieden), Tonfolge, Diktat. Ohne chinesische Stimme: Textmodus (Pinyin/Zeichen statt Ton).
- **Build:** `site/data/*` wird aus den Quellen erzeugt und ist eingecheckt. Neu bauen: `node tools/comps4.mjs <Make-Me-a-Hanzi dictionary.txt> && node tools/build.mjs` (comps4 ergänzt Zeichen-Bausteine).
- **Fortschritt:** Speicherformat unverändert (`hanyu-lernen.v1`), neue Wort-IDs 608–1201 hängen hinten an, `listen` wird beim Laden ergänzt.
