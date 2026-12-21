# Offline-Betrieb (ab Kontor 3.2.28)

Ohne Internet arbeitet Kontor mit einer lokalen Kopie der Server-Daten weiter („Spiegel“, PGlite im Ordner
`spiegel` unter den Programmdaten). Der Spiegel wird nach jedem Verbinden und danach alle 15 Minuten neu
vom Server geholt (`rechnung.sicherung()` → frische lokale Datenbank → Tausch).

Grundregel: Rechnungsnummern vergibt nur die Server-Datenbank (Primärschlüssel `rechnungen.nr`). Online
können also auch zwei Rechner gleichzeitig festschreiben, eine Nummer wird nie doppelt angenommen.

Offline erlaubt: lesen, Entwürfe speichern und verwerfen, Kunden, Bausteine, neue Arbeitsnotizen, Protokoll.
Offline gesperrt: Festschreiben, Storno, Versand, Zahlungen, Firmendaten, Jahresabschluss, alles andere.

Jede erlaubte Änderung landet in `offline-warteliste.json` und wird beim nächsten Netz in derselben
Reihenfolge auf dem Server nachgeholt. Wurde ein Entwurf inzwischen auf dem anderen Rechner festgeschrieben,
wird die Offline-Fassung nicht darübergeschrieben, sondern als eigener Entwurf `<nr>-offline` gerettet.

Anzeigen links: „Supabase“ (Datenbank Frankfurt), „IONOS“ (Kontor-Server), „Lokal“ (Computer mit Festplatte).
Lokal: grün = Kopie aktuell, gelb = offline, bunter drehender Rand = Abgleich läuft.

Noch nicht getestet: echter Netzausfall im laufenden Programm (nur im automatischen Test mit zwei lokalen
Datenbanken geprüft, `tests/offline.test.mjs`).
