# Hanyu Lernen – Chinesisch HSK 1–2 (PWA)

Offline-fähige Lern-App für Deutschsprachige: Karteikarten (SM-2-Variante), Tontraining, Strichfolge + Schreiben (hanzi-writer), Grammatik, Dashboard. Kein Backend, Daten in `localStorage`, JSON-Export/-Import.

- **Wortliste:** HSK 2.0 (2012), Stufe 1 + 2 = 299 Einträge (148 + 151; `虽然 … 但是 …` und `因为 … 所以 …` sind je als zwei Wörter geführt).
- **Installieren:** Safari → Teilen → „Zum Home-Bildschirm“ (iPhone) bzw. Ablage → „Zum Dock hinzufügen“ (Mac).
- **Audio:** Web Speech API (`zh-CN`). Ohne chinesische Systemstimme zeigt die App einen Hinweis.

## Entwicklung
```
npm i                      # Build-Werkzeuge (pinyin-pro, hanzi-writer, playwright)
node tools/build.mjs       # tools/vocab.txt + grammar.json -> site/data/*, kopiert Strichdaten
node --test tests/srs.test.js tests/data.test.js
node tests/e2e.mjs         # Playwright (Chromium), Screenshots nach ../chinesisch-lern-app-screens
python3 -m http.server -d site 8080
```
Vokabeln: `tools/vocab.txt` (Zeile: `Hanzi|Pinyin mit Ziffern|Deutsch|Beispiel|Übersetzung`). Das Pinyin wird beim Build gegen `pinyin-pro` gegengeprüft; Töne werden in Tonzeichen umgewandelt.

Strichdaten: Make Me a Hanzi (Arphic Public License, siehe `site/vendor/`). 
