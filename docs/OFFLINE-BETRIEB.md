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

## Stand 3.2.54 (27.12.2026)
Im gepackten Programm unter Linux mit einem Testserver geprüft, dem die Verbindung wirklich gekappt wurde: Start ohne Netz (unter 1 Sekunde), Start bei WLAN ohne Internet (rund 6 Sekunden), Netz weg im Betrieb, stumme Leitung nach dem Zuklappen, harter Abbruch mit Entwurf in der Warteliste, Abgleich danach, beschädigte Kopie (die vorige gilt), erster Start ganz ohne Kopie (verbindet sich später von selbst). Noch nicht geprüft: echter Mac, echtes Windows.
Neu: Bricht das Netz im Abgleich ab, bleibt der Rest auf der Warteliste. Wurde derselbe Entwurf an einem anderen Rechner inzwischen weitergeschrieben, bleiben beide Fassungen („…-offline“). Jede Fassung trägt die Gerätesignatur.
