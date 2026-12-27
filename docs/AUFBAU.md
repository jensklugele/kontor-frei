# Wie alles zusammenhängt

Stand 20.12.2026. Diese Seite erklärt in normalem Deutsch, welche Rechner und Dienste zu Kontor
gehören, was wo liegt und welchen Weg eine Änderung und eine Rechnung nehmen. Sie ist für den
Überblick gedacht, nicht für die Technik im Einzelnen; dafür gibt es die anderen Dateien in `docs/`.

## In einem Satz

Entwickelt wird auf zwei Rechnern, der gemeinsame Quellcode liegt bei GitHub, gebaut und
unterschrieben wird nur dort, wo der Schlüssel liegt, verteilt wird über einen eigenen Server in
Berlin, und die Rechnungsdaten liegen davon getrennt in einer PostgreSQL-Datenbank.

## Das Bild dazu

```mermaid
flowchart TD
    W["Windows-PC<br/>Entwicklung · Bauen · Signieren"]
    M["Mac<br/>Entwicklung"]
    G["GitHub (privat)<br/>gemeinsamer Quellcode"]
    S["Server in Berlin<br/>Caddy · Kontor-Dienst · Updates"]
    D[("Datenbank<br/>PostgreSQL bei Supabase, Frankfurt")]
    K["Schlüssel von JK Soft<br/>Laufwerk F, nur am Windows-PC"]

    W -- "Quellcode hoch" --> G
    M -- "Quellcode hoch" --> G
    G -- "Quellcode holen" --> W
    G -- "Quellcode holen" --> M
    K -. "unterschreibt jedes Paket" .-> W
    W -- "signiertes Update hochladen" --> S
    S -- "Update anbieten" --> W
    S -- "Update anbieten" --> M
    W <-- "Rechnungen lesen und schreiben" --> D
    M <-- "Rechnungen lesen und schreiben" --> D
    S -- "Mail, Kalender, Sicherung" --> D
```

## Die vier Orte

**Der Windows-PC** ist der Arbeitsplatz. Hier entsteht der größte Teil der Entwicklung, hier wird
jedes Update gebaut und unterschrieben, und von hier geht es auf den Server. Der Grund ist einfach:
der private Schlüssel von JK Soft liegt auf Laufwerk F und verlässt diesen Rechner nie.

**Der Mac** ist der zweite Arbeitsplatz. Dort wird ebenfalls entwickelt, aber nicht unterschrieben.
Was dort entsteht, geht zu GitHub und wird vom Windows-PC zum Update gemacht.

**Der Server in Berlin** ist ein kleiner eigener Linux-Server bei IONOS. Davor steht Caddy als
Türsteher, der alles verschlüsselt und nur bestimmte Wege durchlässt. Dahinter laufen zwei Dienste:
der Kontor-Dienst, der die Geschäftspostfächer, den Kalender und die Sicherung bedient, und ein
kleiner Dienst nur für Updates, der Pakete annimmt und ausliefert.

**Die Datenbank** ist PostgreSQL bei Supabase im Rechenzentrum Frankfurt. Dort liegen Kunden,
Produkte, Rechnungen, das Protokoll und die Jahresabschlüsse. Beide Rechner arbeiten mit derselben
Datenbank, deshalb sehen sie dieselben Rechnungen. Wer Kontor ohne Server benutzt, hat stattdessen
eine lokale Datenbank auf dem eigenen Rechner; beides ist dasselbe PostgreSQL-Schema.

## Was wo liegt, und was nirgendwo liegt

| Was | Wo |
|---|---|
| Quellcode | GitHub, privates Archiv, und auf beiden Rechnern |
| Signierte Update-Pakete | Server in Berlin, drei je Grundversion |
| Rechnungen, Kunden, Protokoll | Datenbank in Frankfurt |
| Zugangsdaten zur Datenbank | verschlüsselt auf jedem Rechner, zusätzlich im Zugangs-Tresor |
| Adresse und Schlüssel des Servers | verschlüsselt auf jedem Rechner |
| Privater Update-Schlüssel | nur Laufwerk F am Windows-PC |

Der private Schlüssel kommt weder zu GitHub noch auf den Server noch in ein Weitergabe-Paket. Ohne
ihn kann niemand ein Update bauen, das Kontor akzeptiert. Kundendaten liegen ausschließlich in der
Datenbank, niemals im Quellcode.

## Der Weg einer Änderung

1. Vor dem Anfangen den neuesten Stand von GitHub holen. Sonst entstehen zwei Fassungen.
2. Ändern, bauen, Prüfungen laufen lassen.
3. Den Stand zu GitHub schicken.
4. Am Windows-PC die Versionsnummer um eins hochzählen und das Paket bauen. Dabei wird es mit dem
   Schlüssel von JK Soft unterschrieben.
5. Veröffentlichen. Das Paket geht auf den Server, der prüft die Unterschrift noch einmal selbst,
   Datei für Datei, und schreibt seine Liste neu.
6. Jeder Rechner fragt beim Start still nach und bietet das Update an. Eingespielt wird nur auf Klick.

Zwei Dinge ändert ein Update nicht: das installierte Grundprogramm und die Datenbank. Ein Update
tauscht nur die Oberfläche aus. Kommt etwas Neues im Hauptprogramm dazu, braucht es einmal ein neues
Installationsprogramm.

## Der Weg einer Rechnung

Unterwegs diktieren, der Entwurf landet über den Server in der Datenbank. Zu Hause prüfen und
ergänzen. Festschreiben: erst dabei wird die Rechnungsnummer vergeben, und ab da ist die Rechnung
unveränderbar, dafür sorgen Regeln in der Datenbank selbst. Versenden als E-Rechnung über das eigene
Postfach, mit Kopie an sich selbst. Später den Kontoauszug abgleichen und die Rechnung als bezahlt
abhaken. Am Jahresende schließt Kontor das Jahr ab und legt die Zusammenfassung für den
Steuerberater bereit.

## Was Kontor kann, nach Bereichen

- **Rechnungen**: Entwürfe, Konditionen, Produkte, Vorschau, E-Rechnung nach EN 16931 (ZUGFeRD und
  XRechnung), QR-Code zum Bezahlen, Sammeldruck, Storno.
- **Kunden und Objekte**: Kundenliste mit Objekten, Schnellsuche, Kundenliste als PDF und CSV.
- **Geld**: offene Forderungen, erwartete Zahlungseingänge, Mahnungen in drei Stufen,
  Kontoauszug-Abgleich.
- **Steuer**: Jahresabschluss mit Sperre zum Stichtag, Zusammenfassung aller Rechnungen,
  DATEV-Export, Umsatzsteuer im Monatsblick.
- **Übersicht**: Monatsblick mit Umsatzring, stärksten Monaten und besten Zahlern, Zeitkonto,
  Meilensteine, Kontorhexe (Vorführung mit einer eigenen, erfundenen Datenbank, siehe kern/bruecke.js).
- **Spickzettel**: Notizen per Diktat, rechts unter den besten Kunden. Die Einträge liegen in der
  Datenbank, stehen also auf beiden Rechnern; beim Festschreiben einer Rechnung wird der passende
  Eintrag abgehakt.
- **Drumherum**: Jensi als Erklärer, Medienfenster, Rechner mit Sprechblase, Sicherung lokal und auf
  dem Server, Zugangs-Tresor, Bildschirmsperre, signierte Updates.

## Wo geprüft wird

- **Die Unterschrift** wird zweimal geprüft: auf dem Server beim Annehmen und noch einmal auf dem
  Rechner vor dem Einspielen. Der Server ist nur der Briefträger, nicht die Vertrauensstelle.
- **Die Unveränderbarkeit** der Rechnungen liegt in der Datenbank, nicht in der Oberfläche. Auch wer
  an der Oberfläche vorbeiginge, käme an den Regeln nicht vorbei.
- **Die Vollständigkeit** des Protokolls lässt sich jederzeit nachrechnen, die Prüfkette hängt
  Eintrag für Eintrag zusammen.

## Was noch offen ist

- Umsätze der Bank automatisch abholen, bisher wird die Datei von Hand importiert.
- Mehrsprachigkeit, zunächst Englisch und Französisch.
- Ein fertiges Installationsprogramm für den Mac zum Weitergeben.
- Die Sicherung nimmt den Spickzettel noch nicht mit.
