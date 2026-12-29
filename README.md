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
geschrieben, wenn eigentlich schon Feierabend war. Zettel lagen wochenlang im Auto. Also habe ich
beschrieben, wie mein Rechnungsprogramm sein muss, und Claude von Anthropic hat den Code geschrieben.
Ich bin die Kreativabteilung, die KI ist die Programmierabteilung.

Heute schreibe ich jede Rechnung meines Betriebs mit Kontor. Über 70 echte Rechnungen sind schon
festgeschrieben und verschickt. Das Schönste: Ich sage im Auto, was ich gemacht habe, und wenn ich zu
Hause bin, liegt der Rechnungsentwurf schon fertig da. Prüfen, festschreiben, senden. Fertig.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/dos-kontor.svg"><img src="bilder/dos-kontor.svg" alt="Grüner DOS-Bildschirm: Rechnung im Auto diktiert, Entwurf liegt bereit, Zettel im Auto nicht gefunden" width="100%"></picture>

Dieses Archiv ist die **freie Fassung**: der komplette Programmcode, aber ohne meine Firmen- und
Kundendaten. Kontor startet leer, oder mit erfundenen Beispieldaten zum Ausprobieren.

<p align="center"><img src="bilder/das-kann-kontor.png" alt="Begrüßung: Das kann Kontor" width="80%"></p>

## Kontor in gut einer Minute

Vom gesprochenen Satz bis zur fertigen Rechnung, aufgenommen im laufenden Programm mit erfundenen Daten.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/kontor-demo-de.jpg"><img src="bilder/kontor-demo-de.webp" alt="Demo von Kontor: diktieren, prüfen, festschreiben, fertig. Danach startet der Bildschirmschoner." width="100%"></picture>

## Was Kontor kann

| | |
|---|---|
| **Rechnung per Sprache** | Unterwegs diktieren, der Entwurf liegt Sekunden später in Kontor (mit eigenem Server). |
| **E-Rechnung inklusive** | ZUGFeRD/Factur-X und XRechnung nach EN 16931, GiroCode zum Bezahlen. Pflicht ab 2025 erfüllt, ohne Aufpreis. |
| **GoBD-fest** | Festgeschrieben heißt fest. Lückenloses Protokoll, Korrektur nur über Storno. Die Regeln stecken in der Datenbank. |
| **Deine Daten bleiben bei dir** | Lokal auf dem Rechner oder auf deinem eigenen Server. Kein Abo, keine Cloud-Pflicht. |
| **Läuft auch ohne Internet** | Lokale Kopie der Daten, Entwürfe offline schreiben, Abgleich, sobald das Netz wieder da ist. Rechnungsnummern nur mit Netz, nie doppelt. |
| **Alles im Blick** | Erwartete Zahlungseingänge, Mahnwesen mit Rechtsrahmen, Kontoauszug-Abgleich, Auswertung, Zeitkonto. |
| **Netto oder Brutto, nie verwechselt** | Ein Schalter oben: Netto grün, Brutto gelb. Das andere Feld rechnet mit und ist gesperrt. Und bei Brutto sagt Kontor, wo das Finanzamt die Hand aufhält. |
| **Kundenkonto mit 3D-Karte** | Je Haus ein Konto: Kunde, Verwaltung, Vertrag, Einnahmen, Rechnungen und offene Punkte. Die Karte steckt im Programm und braucht kein Internet. Mitgeliefert ist Leipzig mit Taucha. [Genau erklärt](docs/KUNDENKONTO.md) |
| **Dateiarchiv** | Fertige Pakete je Monat und Jahr, Belege in Nummernfolge, Storno und neue Rechnung als nachvollziehbare Kette. |
| **Für den Steuerberater** | Monats- und Jahrespakete, DATEV-Buchungsstapel, Jahresabschluss mit Sperre zum Stichtag. |
| **Jensi hilft** | Die lila Kugel unten rechts erklärt jeden Schritt und zeigt Rundgänge (Taste F1). |

## Neu: der Kontoschutz

Betrüger tauschen auf Rechnungen gern nur eine Zeile aus: die Kontonummer. Seit 3.2.69 hält Kontor dagegen. Der Kunde liest auf jeder neuen Rechnung, dass sich die Bankverbindung nie einfach per Mail ändert.
Kontor selbst schlägt Alarm, wenn in den Firmendaten plötzlich eine andere Nummer steht. Und bei Mahnungen hält es fest, wie der Brief hinausging, falls jemand „nie bekommen“ sagt.

<p align="center"><img src="bilder/kontoschutz-waechter.jpg" alt="Rückfrage in Kontor: Auf der Rechnung steht eine andere Kontonummer als bisher" width="520"></p>

Den Anstoß gab André. **[Die ganze Geschichte, mit allem, was der Schutz kann und was nicht](docs/KONTOSCHUTZ.md)**

## Neu: das Kundenkonto

Jedes Haus hat jetzt ein eigenes Konto: Kunde, Verwaltung, Vertrag, Leistungen, Einnahmen und alle Rechnungen an einer Stelle.
Die Häuser kommen aus deinen Kontakten und Jahresrechnungen, die Verträge liest du als Ordner ein. Auf der Karte siehst du,
wo alles steht: Punkt anklicken, die Karte fliegt hin, das Haus leuchtet auf, und mit einem Klick bist du im Konto.
Die Karte steckt im Programm und braucht kein Internet.

<p align="center"><img src="bilder/kundenkonto-3d.jpg" alt="3D-Karte im Kundenkonto: das gewählte Haus leuchtet hell, daneben eine Tafel mit Preis und Knopf zum Konto" width="100%"></p>

<p align="center"><img src="bilder/kundenkonto-haus.jpg" alt="Konto eines Hauses mit Einnahmen, Leistungen, Vertrag, Karte und Kunde" width="100%"><br><sub>Das Konto eines Hauses. Alle Bilder mit erfundenen Beispieldaten, Karte © OpenStreetMap-Mitwirkende</sub></p>

**[Kundenkonto genau erklärt, mit allen Ansichten und Schritt für Schritt](docs/KUNDENKONTO.md)**

## Neu: der Bildschirmschoner, der die Buchhaltung verhext

Andere Rechnungsprogramme zeigen in der Pause einen schwarzen Bildschirm. Oder ihr Logo, das von Rand zu Rand hüpft. Glückwunsch.

Bei Kontor kommt eine Schlange aus Licht. Was sie berührt, leuchtet bunt auf. Aus Frost wird Wasser, aus Wasser eine Ranke, aus der
Blüte schlüpft ein Falter. Zahlen tanzen aus der Reihe, die Uhr läuft rückwärts, und ein schwarzes Loch saugt die Knöpfe ein.
Danach darf alles wieder an seinen Platz. Eine Mausbewegung, und du bist zurück bei deiner Rechnung.

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/bildschirmschoner.jpg"><img src="bilder/bildschirmschoner.webp" alt="Bildschirmschoner von Kontor: Eine Lichtschlange zieht über die Startseite, ein schwarzes Loch verschluckt Knöpfe, danach folgt ein Urknall" width="100%"></picture><br><sub>Echte Aufnahme aus Kontor 3.2.49 in der Stufe „Verhext“, mit allen Schaltern an und in doppeltem Tempo. Namen und Beträge sind erfunden.</sub></p>

Es sind die echten Knöpfe und die echten Buchstaben der Seite, die da fliegen. Kein Video, das jemand drübergelegt hat.
Jedes Ding hat seinen eigenen Schalter: Bienen, Sternenwal, Raumsonde, geprüfte Formeln, Atome aller 118 Elemente, Urknall.
Und deine Beträge bleiben dabei verschwommen, falls gerade jemand mitguckt.

```
C:\KONTOR> SCHONER /VERHEXT
Schlange ........ wach
Schwarzes Loch .. hungrig
Fremder Code .... 0 Byte
Rechnungen ...... unversehrt
C:\KONTOR> _
```

### So ist es gemacht

| Technik | Wofür |
|---|---|
| **Canvas 2D** | Schlange, Funken, Tiere, Atome und Formeln, jedes Bild live gerechnet |
| **CSS Custom Highlight API** | färbt einzelne Buchstaben, ohne ein einziges Zeichen der Seite zu ändern |
| **Web Animations API** | lässt echte Knöpfe und Karten fliegen und bringt sie wieder heim |
| **SVG-Filter mit `backdrop-filter`** | Wassertropfen, die das Bild dahinter wie eine Linse brechen |
| **WebGL2 mit GLSL** | das Licht und das große schwarze Loch der Oberfläche, gerechnet auf der Grafikkarte |

Keine Animationsbibliothek, keine Bilddateien. Wird der Rechner langsam, lässt Kontor zuerst Verzierungen weg. Wer im System „Bewegung reduzieren“
eingestellt hat, wird in Ruhe gelassen. Der ganze Auftrag steht in [`docs/BILDSCHIRMSCHONER.md`](docs/BILDSCHIRMSCHONER.md).

**An alle Nachmacher:** Nur zu, der Code liegt hier offen herum. Apache-2.0, ihr dürft das. Nur der Name „JK Soft · Jens Kutzscher“ bleibt drin,
sonst wird die Schlange sauer. Und falls ihr euch fragt, wer sich so etwas ausdenkt: ein Hausmeister aus Leipzig. Nach Feierabend.

Einschalten: **Einstellungen**, **Erscheinungsbild**, **Horizont**, dann **Bildschirmschoner**. Ab Werk ist er aus.

## Neu seit 3.2.49

Die Startseite ist neu vermessen: gleiche Höhen, gleiche Abstände, alle Kanten stehen übereinander. Der Knopf oben sagt jetzt im Klartext, was gilt:
„Rechnung in Netto aktiviert“. Geld, das wirklich hereinkommt, steht dagegen immer brutto da und ist auch so beschriftet. Das Mausrad rollt die Mitte, egal wo
der Zeiger steht. Die Jahresuhr zählt groß herunter, was vom Jahr übrig ist. Und fällt die Umsatzsteuer-Voranmeldung auf ein Wochenende oder einen Feiertag
(Sachsen), nennt Kontor den nächsten Werktag.
Seit 3.2.50 stehen die offenen Forderungen auch je Jahr da, damit das alte Jahr sauber auf null laufen kann.

Seit 3.2.51 fragt Kontor vor jedem Entwurf aus einer Notiz oder einem Diktat, ob der Kunde stimmt. Passt es nicht eindeutig, rät Kontor nicht, sondern lässt dich wählen.

Seit 3.2.52 lassen sich Rechnungen mit Rabatt festschreiben, auch die E-Rechnung stimmt dabei. Wer Kleinunternehmer ist und 0 % Umsatzsteuer einstellt,
bekommt den nötigen Hinweis auf § 19 UStG automatisch in Rechnung und E-Rechnung.

Seit 3.2.53 steht eine Jahresrechnung fürs neue Jahr auch im DATEV-Export des neuen Jahres, Mahnungen bei Abschlägen fordern nur die fälligen Raten, und das Diktat versteht
„eine Stunde und 30 Minuten“ genauso wie „vier Stück je 25 Euro“. Gefunden hat die meisten dieser Fehler ein [Prüfbericht von Ille](https://github.com/jensklugele/kontor-frei/issues/1). Danke dafür!

## Neu: die Kontorhexe

Du willst jemandem dein Rechnungsprogramm zeigen, aber nicht, wer deine Kunden sind und was auf den Rechnungen steht? Dafür wohnt jetzt eine Hexe im Programm. Ein Klick auf das K oben links, und sie kommt auf dem Besen angeflogen. Erst dreht sich der Wind, dann steigt das Wasser, das Feuer tanzt, und drei Teufel zählen das Geld neu. Danach ist überall alles erfunden: Die Kunden heißen Drachenzahn Immobilien AG oder Herr Balduin Moosbart, und eine Stunde Hausmeisterdienst mit Eulenaufsicht kostet 1.850 Euro.

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/kontorhexe-de.jpg"><img src="bilder/kontorhexe-de.webp" alt="Eine Hexe fliegt auf ihrem Besen vor dem Vollmond. Nacheinander kommen Sturm, Wasser, Feuer und drei Teufel, dann ein Wirbel. Beim Aufheben brennt alles rot." width="480"></picture>

![Die Startseite von Kontor im verhexten Zustand: oben links die Hexe, dazu erfundene Millionenbeträge](bilder/verhext.webp)

**Was dahinter steckt:** Der Vorgänger hat nur Eurobeträge auf dem Bildschirm vergrößert. Kundennamen und Adressen blieben echt, und das merkt man erst, wenn schon jemand zuschaut. Jetzt läuft im verhexten Kontor eine zweite, eigene Datenbank, nur im Arbeitsspeicher und nur mit erfundenen Daten. Alles, was sonst mit deinen Daten, dem Mailversand oder deinen Dateien spricht, geht durch eine einzige Tür ([kern/bruecke.js](src/renderer/kern/bruecke.js)), und die bleibt zu. Man darf also nach Herzenslust klicken und Rechnungen anlegen, es geht nichts raus. Klappt der Zauber einmal nicht, bleibt Kontor leer, statt echte Zahlen zu zeigen.

Ein zweiter Klick auf die Hexe, und der Besen fängt Feuer. Dann ist alles wieder beim Alten.

```
C:\KONTOR> HEX.COM /AN
Kessel wird vorgeheizt ........ OK
Echte Kunden .................. NICHT ANGERUEHRT
Eulen im Dienst ............... 13
```

## Neu: mehrere Rechner, dieselben Daten

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/datenfluss-de.jpg"><img src="bilder/datenfluss-de.webp" alt="Animation in sechs Schritten: Zuhause steht ein Windows-PC, unterwegs ein Laptop. Datenpunkte laufen durch Glasfaser, Funkmast und Satellit nach Frankfurt zur Datenbank, dem Schiedsrichter. Ohne Netz schreibt der Laptop in ein Merkbuch, danach überträgt er es Zeile für Zeile." width="100%"></picture>

Der PC steht zu Hause, der Laptop ist unterwegs, mal im Auto, mal am Flughafen, mal im Urlaub. Und natürlich ist genau dann kein Netz da, wenn man es braucht.
Kontor arbeitet trotzdem weiter: Es nimmt die Kopie auf der eigenen Festplatte und schreibt jede Änderung in ein Merkbuch. Ist das Netz zurück, wird abgeglichen.
Die Datenbank ist dabei der Schiedsrichter. Nur sie vergibt Rechnungsnummern, und immer nur ein Rechner ist dran. Haben zwei dasselbe geändert, rät Kontor nicht, sondern fragt.

In Kontor selbst zeigt ein Klick auf „Supabase“, „IONOS“ oder „Lokal“ genau diese eine Verbindung: grün mit Haken oder rot und durchgekreuzt, mit Testknopf. Bei „Lokal“ lässt sich dort auch der Ordner oder eine externe Festplatte wählen. Über „Demo ansehen“ läuft dann diese Animation, seit 3.2.62 mit fliegendem Teppich und Qualle am Himmel. Alle Regeln und die ehrliche Liste, was nicht geht, stehen in
[Mehrere Rechner, dieselben Daten](docs/ABGLEICH.md).

```
C:\KONTOR> ping internet
Zeitüberschreitung der Anforderung.
C:\KONTOR> weiterarbeiten
OK
```

Ebenfalls neu seit 3.2.55: Der Kontoauszug wird aus dem Ordner „Downloads“ geholt, und Buchungen, die schon in einem früheren Auszug standen, fliegen von selbst raus.

Seit 3.2.63 geht es danach von allein weiter: Kontor verbucht jede Zahlung, die eindeutig zu einer Rechnung gehört, auch Teilzahlungen, monatliche Abschläge und eine Überweisung für mehrere Rechnungen. Passt nur der Betrag, fragt es lieber nach. Alles steht im Protokoll und lässt sich zurücknehmen. Welche Tage Geld bringen sollen, zeigen jetzt Säulen: je höher, desto mehr. Seit 3.2.64 sagt die Farbe, wie es um eine Rechnung steht: Grün ist bezahlt, Gelb ist offen, Rot ist überfällig, Lila ist noch ein Entwurf. Auch die Arbeitsnotizen haben seit 3.2.65 Farben: Gelb muss noch auf eine Rechnung, Rot hat schon einen Entwurf, Lila ist nur ein Merkzettel.

<img src="bilder/zahlungseingaenge.jpg" alt="Karte „Erwartete Zahlungseingänge“ mit erfundenen Beträgen: große Summe, darunter 14 Tage als Säulen, über jeder Säule der Betrag, darunter Wochentag und Datum">

```
C:\KONTOR> buchen auszug.csv
4 Zahlungen verbucht. 2 Fragen. 0 Ordner mit Kontoauszügen im Schrank.
```

Seit 3.2.56 gibt es die Animation auch als Bildschirmschoner: Die „Datenreise“ erzählt in elf kurzen Kapiteln, wie ein kleines Datenpaket vom Büro durch die Glasfaser, am Satelliten vorbei und zum Schiedsrichter nach Frankfurt kommt.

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

<p align="center"><img src="bilder/kontor-musik.jpg" alt="Kontor mit Medienfenster und Musik von YouTube" width="100%"><br><sub>Entspannte Musik von YouTube schauen und hören, direkt beim Schreiben der Rechnung. Die Beträge sind verschwommen.</sub></p>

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
      kern/          Start, Navigation, Jensi, Medien, Rechner, Kontorhexe (Vorführung), Beispieldaten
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
