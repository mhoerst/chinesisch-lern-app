# Hanyu Lernen – Chinesisch HSK 1–3 (PWA)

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
Vokabeln: `tools/vocab.txt` (HSK 1–2), `vocab-add12.txt` (15 Einträge, die in der Referenzliste fehlten), `vocab3a.txt` (HSK 3). Zeile: `Hanzi|Pinyin mit Ziffern|Deutsch|Beispiel|Übersetzung`. Satzbau: `tools/drills.txt`. Referenzauszug der Listen: `tools/hsk-ref.json`.
