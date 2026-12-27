# Datenbank-Migrationen

Jede Änderung am Datenbankaufbau ist eine eigene, fortlaufend nummerierte Datei (`NNNN_name.sql`).
Eingespielte Migrationen stehen in der Tabelle `rechnung.schema_migrationen` (mit Prüfsumme).

| Nr. | Datei | Herkunft | Lokal | Server |
|---|---|---|---|---|
| 0001 | grundschema | schema.sql aus 2.0.9 (eine Abweichung, siehe unten) | ja | ja |
| 0002 | jahressperre_und_mahnungen | 1.9.1, Zeile für Zeile identisch mit dem, was 2.2.1 beim Start einspielt | ja | ja |
| 0003 | sprachzugang | 1.9.4 | nein | ja |
| 0004 | sicherung | 2.0.6 (Rolle für die Server-Sicherung) | nein | ja |
| 0006 | sicherung_vollstaendig | neu in 3.0: Sicherung enthält auch Jahresabschlüsse, Kontoauszüge, Arbeitszeiten (Wiederherstellung ebenso) | ja | ja |
| 0005 | zahlungsstatus | neu in 3.0: Zahlung abhaken/zurücknehmen mit Protokoll (Übersicht „Erwartete Zahlungseingänge“) | ja | ja |
| 0010 | leistungszeitraum_sprache | neu in 3.2.28: Entwürfe von unterwegs bekommen nie mehr einen vertauschten Leistungszeitraum | nein | ja |
| 0011 | kundenkonto | neu in 3.2.41: Objektakten und Vertragsdateien (Kundenkonto), Sicherung und Wiederherstellung nehmen sie mit | ja | ja |
| 0012 | sprache_nummer_und_kunde | neu in 3.2.53: Entwurf von unterwegs versteht alle Nummernformate, Notiz trägt einen Kunden nur ein, wenn er eindeutig ist | nein | ja |
| 0007 | spickzettel | neu in 3.2: Spickzettel (Notizen per Diktat, beim Festschreiben abgehakt) | ja | ja |

Kopfzeilen:
- `-- kontor:vorhanden-wenn: <Bedingung>` – trifft sie zu (bestehende Datenbank aus Kontor 1.x/2.x), wird die Migration nur vermerkt und NICHT ausgeführt. So bleiben vorhandene Daten unberührt.
- `-- kontor:nur-server` – läuft nicht im lokalen Betrieb.

Regeln:
- Eine eingespielte Migration wird nie mehr geändert (der Lauf erkennt das an der Prüfsumme und meldet es). Korrekturen nur als neue Nummer.
- Abweichung 0001: Den Protokolleintrag „Datenbank eingerichtet“ schreibt jetzt das Programm. Im alten Aufbau machte genau dieser Eintrag `rechnung.wiederherstellen()` in einer neuen Datenbank unmöglich.
