# Mehrere Rechner, dieselben Daten

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/ruhig/datenfluss-de.jpg"><img src="../bilder/datenfluss-de.webp" alt="Animation in sechs Schritten: Zuhause steht ein Windows-PC, unterwegs ein Laptop. Datenpunkte laufen durch Glasfaser, Funkmast und Satellit nach Frankfurt zur Datenbank, dem Schiedsrichter. Ohne Netz schreibt der Laptop in ein Merkbuch, danach überträgt er es Zeile für Zeile." width="100%"></picture>

Kontor läuft auf dem PC im Büro und auf dem Laptop unterwegs. Mal hat einer kein Netz, mal ist einer tagelang aus. Trotzdem sollen beide mit denselben Daten arbeiten, keine Rechnungsnummer darf doppelt sein und nichts darf verschwinden. So ist das gelöst.

## Die Regeln
1. **Es gibt eine Wahrheit:** die Datenbank auf dem Server. Sie ist der Schiedsrichter.
2. **Nummern vergibt nur der Server,** und zwar beim Festschreiben. Ohne Internet gibt es nur Entwürfe, die noch keine Nummer haben.
3. **Entwurf nehmen und Nummer vergeben ist ein einziger Schritt.** Deshalb kann derselbe Entwurf nicht an zwei Rechnern zur Rechnung werden.
4. **Vor dem Festschreiben, Stornieren und Verschicken** schaut Kontor nach, was inzwischen auf dem Server steht.
5. **Nichts verschwindet still.** Was nicht passt, wird aufgehoben und gezeigt.

## Was ohne Internet passiert
Jeder Rechner hat eine Kopie der Daten auf der Festplatte. Fehlt das Netz, arbeitet Kontor mit dieser Kopie weiter und schreibt jede Änderung in ein Merkbuch: was geändert wurde, wann, und auf welchem Stand die Änderung aufbaut.

## Was passiert, wenn das Netz zurück ist
Zuerst wird das Merkbuch übertragen, Eintrag für Eintrag, immer nur von einem Rechner gleichzeitig. Danach holt sich der Rechner eine frische Kopie.

| Was der andere Rechner inzwischen gemacht hat | Was Kontor tut |
|---|---|
| nichts | Änderung übernehmen |
| anderes Feld beim selben Kunden geändert | beides zusammenführen |
| dasselbe Feld geändert | fragen, welche Angabe gilt |
| denselben Entwurf geändert | beide Fassungen behalten |
| den Entwurf schon festgeschrieben oder gelöscht | die Fassung von unterwegs als eigenen Entwurf behalten |
| dieselbe neue Kundennummer vergeben | zwei Kunden bleiben zwei, einer bekommt eine andere Nummer |

Bricht die Verbindung mittendrin ab, bleibt der Rest im Merkbuch. Jeder Eintrag hat eine eigene Kennung, die der Server sich merkt. So kommt nichts doppelt an, auch wenn nur die Antwort verloren ging. Verglichen werden immer Inhalte, nie die Uhren der Rechner.

## Was nicht geht
- Was ein ausgeschalteter Laptop im Merkbuch hat, kann der andere Rechner nicht wissen. Er sieht es erst, wenn der Laptop wieder Netz hatte.
- Festschreiben, Stornieren, Verschicken, Zahlungen und Firmendaten brauchen Internet.

## Wie es geprüft ist
Mit echtem PostgreSQL: 60 Entwürfe, zwei Verbindungen gleichzeitig, 60 verschiedene Nummern ohne Lücke. Zwei laufende Programme unter Linux mit gekappter Leitung, hartem Abbruch und Streitfall. Alle Daten erfunden. Noch nicht geprüft: echter Mac und echtes Windows im Alltag.

Der Code steht in `src/main/daten/offline.js`, die Tests in `tests/offline.test.mjs`.
