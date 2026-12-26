<div align="center">

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/banner.svg"><img src="bilder/banner.svg" alt="Kontor. Das Rechnungsprogramm, das mitkommt." width="100%"></picture>

# Kontor

**Das Rechnungsprogramm, das mitkommt.**

Rechnung diktiert, bevor der Motor aus ist.<br><sub>Kostenlos · Open Source (Apache-2.0) · Windows, macOS, Linux · Daten bleiben bei dir</sub>

</div>

<p align="center"><b>Deutsch</b> · <a href="README.en.md">English</a></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele">Startseite</a> · <b>Kontor</b> · <a href="https://github.com/jensklugele/postkontor">Postkontor</a> · <a href="https://github.com/jensklugele/uebergabe-app">Übergabekontor</a> · <a href="https://github.com/jensklugele/hausmeister-hero">Hausmeister Hero</a></p>

---

## Die Geschichte dahinter

Ich bin Hausmeister in Leipzig, kein Programmierer. Rechnungen habe ich früher abends am Schreibtisch
geschrieben, wenn ich eigentlich Feierabend hätte. Zettel lagen wochenlang im Auto. Also habe ich
beschrieben, wie mein Rechnungsprogramm sein muss, und Claude von Anthropic hat den Code geschrieben.
Ich bin die Kreativabteilung, die KI ist die Programmierabteilung.

Heute schreibe ich jede Rechnung meines Betriebs mit Kontor. Über 70 echte Rechnungen sind schon
festgeschrieben und verschickt. Das Schönste: Ich sage im Auto, was ich gemacht habe, und wenn ich zu
Hause bin, liegt der Rechnungsentwurf schon fertig da. Prüfen, festschreiben, senden. Fertig.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/dos-kontor.svg"><img src="bilder/dos-kontor.svg" alt="Grüner DOS-Bildschirm: Rechnung im Auto diktiert, Entwurf liegt bereit, Zettel im Auto nicht gefunden" width="100%"></picture>

Dieses Archiv ist die **freie Fassung**: der komplette Programmcode, aber ohne meine Firmen- und
Kundendaten. Kontor startet leer, oder mit erfundenen Beispieldaten zum Ausprobieren.

<p align="center"><img src="bilder/das-kann-kontor.png" alt="Begrüßung: Das kann Kontor" width="80%"></p>

## Was Kontor kann

| | |
|---|---|
| **Rechnung per Sprache** | Unterwegs diktieren, der Entwurf liegt Sekunden später in Kontor (mit eigenem Server). |
| **E-Rechnung inklusive** | ZUGFeRD/Factur-X und XRechnung nach EN 16931, GiroCode zum Bezahlen. Pflicht ab 2025 erfüllt, ohne Aufpreis. |
| **GoBD-fest** | Festgeschrieben heißt fest. Lückenloses Protokoll, Korrektur nur über Storno. Die Regeln stecken in der Datenbank. |
| **Deine Daten bleiben bei dir** | Lokal auf dem Rechner oder auf deinem eigenen Server. Kein Abo, keine Cloud-Pflicht. |
| **Läuft auch ohne Internet** | Lokale Kopie der Daten, Entwürfe offline schreiben, Abgleich sobald das Netz wieder da ist. Rechnungsnummern nur mit Netz, nie doppelt. |
| **Alles im Blick** | Erwartete Zahlungseingänge, Mahnwesen mit Rechtsrahmen, Kontoauszug-Abgleich, Auswertung, Zeitkonto. |
| **Netto oder Brutto, nie verwechselt** | Ein Schalter oben: Netto grün, Brutto gelb. Das andere Feld rechnet mit und ist gesperrt. Und bei Brutto sagt Kontor, wo das Finanzamt die Hand aufhält. |
| **Kundenkonto mit 3D-Karte** | Je Haus ein Konto: Kunde, Verwaltung, Vertrag, Einnahmen, Rechnungen und offene Punkte. Die Karte steckt im Programm und braucht kein Internet. Mitgeliefert ist Leipzig mit Taucha. [Genau erklärt](docs/KUNDENKONTO.md) |
| **Dateiarchiv** | Fertige Pakete je Monat und Jahr, Belege in Nummernfolge, Storno und neue Rechnung als nachvollziehbare Kette. |
| **Für den Steuerberater** | Monats- und Jahrespakete, DATEV-Buchungsstapel, Jahresabschluss mit Sperre zum Stichtag. |
| **Jensi hilft** | Die lila Kugel unten rechts erklärt jeden Schritt und zeigt Rundgänge (Taste F1). |

## Neu: das Kundenkonto

Jedes Haus hat jetzt ein eigenes Konto: Kunde, Verwaltung, Vertrag, Leistungen, Einnahmen und alle Rechnungen an einer Stelle.
Die Häuser kommen aus deinen Kontakten und Jahresrechnungen, die Verträge liest du als Ordner ein. Auf der Karte siehst du,
wo alles steht: Punkt anklicken, die Karte fliegt hin, das Haus leuchtet auf, und mit einem Klick bist du im Konto.
Die Karte steckt im Programm und braucht kein Internet.

<p align="center"><img src="bilder/kundenkonto-3d.jpg" alt="3D-Karte im Kundenkonto: das gewählte Haus leuchtet hell, daneben eine Tafel mit Preis und Knopf zum Konto" width="100%"></p>

<p align="center"><img src="bilder/kundenkonto-haus.jpg" alt="Konto eines Hauses mit Einnahmen, Leistungen, Vertrag, Karte und Kunde" width="100%"><br><sub>Das Konto eines Hauses. Alle Bilder mit erfundenen Beispieldaten, Karte © OpenStreetMap-Mitwirkende</sub></p>

**[Kundenkonto genau erklärt, mit allen Ansichten und Schritt für Schritt](docs/KUNDENKONTO.md)**

## Neu in 3.2.42

Wer Preise mit Steuer eingeben will, braucht dafür jetzt die PIN. So rutscht niemand aus Versehen ins Brutto. Die Zahlen für den
Steuerberater stehen als Monat oder Jahr direkt im Kalender, mit Vorschau zum Blättern. Nach dem Senden geht die Rechnung gleich zum
Drucken auf, und Kontor fragt nach, ob sie wirklich auf Papier ist. Und durch die Startseite zieht ganz langsam eine Lichtschlange.
Fast wie früher auf dem Handy, nur dass sie keine Äpfel frisst.

## So sieht es aus

**Neu: die Oberfläche „Horizont“.** Schwarz und Lila, dunkles Glas, Leisten aus einem Guss. Beim Start zieht ein kleines
schwarzes Loch das Kontor-Zeichen hinein und verschwindet wieder. Es kommt nur zurück, wenn man auf „Daten sichern“ klickt:
Dann wächst es aus dem Knopf, und am Ende steht dort „Gesichert“, aber erst, wenn die Daten wirklich gesichert sind.
Danach fliegt das Fenster von selbst zurück in den Knopf.
Menü, rechte Leiste und die obere Zeile mit dem Häuschen stehen fest, nur die Mitte bewegt sich. Beim Arbeiten steht alles ruhig. Jeder Bereich hat seine feste Farbe und leuchtet, wenn man
gerade darin ist. Spricht Kontor mit dem Server, leuchtet die Verbindungsanzeige ruhig auf. Die Suche oben findet Kunden, Rechnungen und Objekte, eine Kundennummer steht immer ganz oben.

<p align="center"><img src="bilder/horizont-start.jpg" alt="Kontor mit der Oberfläche Horizont, Startseite" width="100%"></p>

<table>
<tr>
<td width="50%"><img src="bilder/horizont-rechnungen.jpg" alt="Rechnungsliste in Horizont"><br><sub>Rechnungen: Der Monatsblick rechts bleibt auf jeder Seite stehen</sub></td>
<td width="50%"><img src="bilder/horizont-auswertung.jpg" alt="Auswertung in Horizont"><br><sub>Auswertung</sub></td>
</tr>
</table>

Einschalten: **Einstellungen**, ganz oben **Erscheinungsbild**, dann **Horizont**. Vorgabe bleibt „Klassisch“, so wie auf den folgenden Bildern.

<p align="center"><img src="bilder/kontor-aktuell.jpg" alt="Kontor 3.2 Startseite, dunkle Ansicht" width="100%"></p>

<p align="center"><img src="bilder/kontor-musik.jpg" alt="Kontor mit Medienfenster und Musik von YouTube" width="100%"><br><sub>Entspannte Musik von YouTube schauen und hören, direkt beim Rechnung schreiben. Die Beträge sind verschwommen.</sub></p>

<p align="center"><img src="bilder/kontor-startseite.jpg" alt="Startseite" width="90%"></p>

<table>
<tr>
<td width="50%"><img src="bilder/cockpit.png" alt="Startseite mit Uhr, Arbeitszeit und Aufgaben"><br><sub>Startseite: offene Forderungen, Arbeitszeit, was zu erledigen ist</sub></td>
<td width="50%"><img src="bilder/dunkel-start.png" alt="Dunkle Ansicht"><br><sub>Dunkle Ansicht mit erwarteten Zahlungseingängen</sub></td>
</tr>
<tr>
<td><img src="bilder/editor-netto-brutto.png" alt="Rechnungseditor"><br><sub>Rechnung schreiben: Netto und Brutto farbig getrennt, Sätze per Klick</sub></td>
<td><img src="bilder/rechnungen-liste.png" alt="Rechnungsliste"><br><sub>Alle Rechnungen mit Suche und Status</sub></td>
</tr>
<tr>
<td><img src="bilder/auswertung.png" alt="Auswertung"><br><sub>Auswertung: Umsatz, beste Kunden, Tätigkeiten</sub></td>
<td><img src="bilder/mahnungen.png" alt="Mahnungen"><br><sub>Mahnwesen mit Erklärung des rechtlichen Rahmens</sub></td>
</tr>
</table>

<p align="center"><img src="bilder/kontor-tag.jpg" alt="Kontor im Alltag" width="90%"></p>

<sub>Alle Namen und Beträge auf den Bildern sind erfunden.</sub>

## Ausprobieren

Du brauchst [Node.js](https://nodejs.org) 20 oder neuer.

```
git clone https://github.com/jensklugele/kontor-frei
cd kontor-frei
npm install
npm start
```

Beim ersten Start legst du einen Zugang und ein Firmenprofil an. Wer nur gucken will, wählt die
Beispieldaten. Einen Windows-Installer baust du mit `npm run installer:win`.
Ausführliche Anleitung für Anwender: [`docs/WEITERGABE-ANLEITUNG.md`](docs/WEITERGABE-ANLEITUNG.md).

## Mitmachen

Kontor soll weiterleben und besser werden, auch durch andere. Jede Idee ist willkommen:
Fehler melden unter **Issues**, Verbesserungen als **Pull Request**. Besonders spannend wären:

- weitere Branchen-Vorlagen (Elektro, Sanitär, Garten- und Landschaftsbau)
- Bankanbindung über FinTS/HBCI statt Kontoauszug-Datei
- Mac-Feinschliff und Code-Signatur
- Übersetzungen

Wie das Programm innen aufgebaut ist, steht in [`docs/AUFBAU.md`](docs/AUFBAU.md), mit Schaubild und in normalem Deutsch.

## Aufbau

    src/main/        Hauptprozess: Fenster, Menüs, Sicherheit, Updates, Tresor, Sperre
      daten/         EINE Datenschnittstelle, darunter lokal.js (PGlite) und server.js (eigener Server)
      mail/          SMTP-Versand im lokalen Betrieb
    src/preload/     Brücke Oberfläche zu Hauptprozess, nur fest benannte Funktionen
    src/renderer/    Oberfläche
      kern/          Start, Navigation, Jensi, Medien, Rechner, Vorführmodus, Beispieldaten
      bereiche/      ein Ordner je Menüpunkt (Rechnungen, Kontakte, Produkte, Auswertung …)
      styles/        farben.css (alle Farben an einer Stelle), grundlagen.css, rahmen.css
    src/shared/      Gemeinsames, unter anderem die Namensnennung
    db/migrations/   nummerierte Datenbank-Änderungen, siehe db/migrations/LIESMICH.md
    docs/            Anleitungen, Absprachen, offene Punkte
    tests/           automatische Prüfungen (node --test)
    build/           Programmsymbole und Installer-Einstellungen

## Befehle

    npm install          Werkzeuge laden (einmalig)
    npm start            Oberfläche bauen und Programm starten
    npm test             alle Prüfungen ausführen
    npm run paket:win    Windows-Programmordner bauen

## Updates

Das installierte Grundprogramm ändert sich nie von selbst. Neuerungen kommen als signiertes Paket
(`.kontorupdate`, Ed25519) und werden vor dem Einspielen vollständig geprüft, Signatur und jede
einzelne Datei. Wer mehrere Rechner betreibt, legt ein Update auf den eigenen Server; die Rechner
finden es beim Start und spielen es nach einem Klick ein.
Ein eigener Signaturschlüssel wird mit `node tools/update-bauen.cjs` erzeugt und verwendet. Er gehört nie in dieses Archiv.

## Datenquelle

Zwei Betriebsarten, umschaltbar unter Sicherung → Datenquelle:

- **Lokal auf diesem Rechner.** PGlite im Datenordner des Programms, läuft ohne Internet.
- **Mit eigenem Server.** PostgreSQL 15 oder neuer, dann sehen mehrere Rechner dieselben Rechnungen.

Schritt für Schritt in [`docs/ANLEITUNG-SERVER-EINBINDEN.md`](docs/ANLEITUNG-SERVER-EINBINDEN.md).

## Regeln für dieses Archiv

- Keine Schlüssel, Tokens, Zugangsdaten oder Kundendaten. Der Update-Schlüssel bleibt außerhalb.
- Die Namensnennung „JK Soft · Jens Kutzscher“ bleibt in Programm, NOTICE und Installer erhalten.
- Wer etwas ändert, holt sich vorher den neuesten Stand und schickt ihn danach wieder hoch.

## Lizenz

Apache-2.0, siehe [LICENSE](LICENSE) und [NOTICE](NOTICE).
Kontor wird nicht verkauft. Es darf genutzt und weiterentwickelt werden, solange die Herkunft erkennbar bleibt.

## Das Kontor-Universum

| | |
|---|---|
| [**Startseite**](https://github.com/jensklugele/jensklugele) | Wer dahintersteckt, und wie alles zusammenhängt |
| [**Postkontor**](https://github.com/jensklugele/postkontor) | E-Mail mit einer KI im eigenen Rechner |
| [**Übergabekontor**](https://github.com/jensklugele/uebergabe-app) | Wohnungen und Zimmer übergeben, mit Fotos und Unterschrift |
| [**Hausmeister Hero**](https://github.com/jensklugele/hausmeister-hero) | Das Spiel zum Feierabend |

<p align="center"><sub>JK Soft · Jens Kutzscher · Leipzig<br>Ideen aus dem Handwerk, Code aus der KI, Daten in der eigenen Hand.</sub></p>
