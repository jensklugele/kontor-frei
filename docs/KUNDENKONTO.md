# Kundenkonto: jedes Haus mit Vertrag, Geld und Platz auf der Karte

🇩🇪 Deutsch · 🇬🇧 [English](KUNDENKONTO.en.md)

Wer viele Häuser betreut, kennt das: Der Vertrag liegt im Ordner, die Rechnung im Rechner, die Telefonnummer der
Verwaltung im Handy und der Rest im Kopf. Das Kundenkonto legt alles an eine Stelle. Je Haus gibt es ein Konto, und auf
der Karte siehst du, wo es steht.

```
C:\KONTOR> SUCHE VERTRAG LINDENALLEE
1 Datei gefunden. Handschuhfach wurde nicht durchsucht.
```

Es ist seit Version 3.2.41 dabei. Alle Bilder zeigen erfundene Beispieldaten. Die Namen der Häuser sind ausgedacht, ihre
Punkte auf der Karte sind frei gewählt.

<p align="center"><img src="../bilder/kundenkonto.jpg" alt="Kundenkonto, Übersicht: oben fünf Kennzahlen, darunter die Karte von Leipzig mit vier Objekten" width="100%"></p>

**Auf dieser Seite:** [Wie die Häuser hineinkommen](#wie-die-häuser-hineinkommen) · [Verträge einlesen](#verträge-einlesen-schritt-für-schritt) · [Die Karte](#die-karte) · [Die Ansichten](#die-ansichten) · [Was womit verknüpft ist](#was-womit-verknüpft-ist) · [Wie gut ist der Vertrag?](#wie-gut-ist-der-vertrag) · [Was Kontor nicht macht](#was-kontor-nicht-macht)

## Wie die Häuser hineinkommen

Du musst nichts doppelt anlegen. Kontor nimmt, was schon da ist:

1. **Aus den Kontakten.** Jedes Objekt, das bei einem Kunden eingetragen ist, bekommt ein Konto. Kunde, Verwaltung, Telefon und E-Mail kommen gleich mit.
2. **Aus den Jahresrechnungen.** Sie liefern die Leistungen und den Preis im Monat und im Jahr. Stornierte Rechnungen zählen nicht mit. Ein Entwurf zählt nur, solange es für dasselbe Haus keine fertige Rechnung gibt.
3. **Aus deinen eigenen Angaben.** Ansprechpartner, Vertragsdaten, Lage auf der Karte und besondere Punkte trägst du beim Haus unter **Angaben bearbeiten** ein.

„Musterstr. 5“, „Musterstraße 5“ und „Musterstrasse 5 (Hof)“ erkennt Kontor als dasselbe Haus. Alle Rechnungen dazu landen
deshalb in einem Konto, auch die einzelnen.

## Verträge einlesen, Schritt für Schritt

1. Verträge auf Papier zuerst scannen. Am besten hat jedes Haus einen eigenen Unterordner.
2. In Kontor **Kundenkonto** öffnen und oben auf **Verträge** gehen.
3. **Vertragsordner wählen** anklicken. Für ein paar Dateien reicht **Einzelne Dateien**.
4. Kontor prüft jede Datei und zeigt zuerst nur, was es gefunden hat. Doppelte erkennt es am Inhalt, auch wenn sie anders heißen. Vorlagen und Entwürfe sind nicht angehakt.
5. Passt die Auswahl, klickst du auf **Angehakte ablegen**. Vorher wird nichts gespeichert, und deine Originale bleiben, wo sie sind.
6. Neue Dateien stehen dann unter **Noch nicht ausgewertet**. Rechts wählst du das Haus dazu. Die Art, zum Beispiel Vertrag oder Leistungsverzeichnis, schlägt Kontor nach dem Dateinamen vor.
7. Zum Schluss das Haus öffnen, **Angaben bearbeiten** anklicken und das Wichtigste aus dem Vertrag eintragen: Beginn, Laufzeit, Kündigung, Preis, Winterdienst.

<p align="center"><img src="../bilder/kundenkonto-einlesen.jpg" alt="Verträge einlesen: Liste der gefundenen Dateien mit Häkchen, die Vorlage ist nicht angehakt" width="100%"><br><sub>Erst schauen, dann ablegen</sub></p>

<p align="center"><img src="../bilder/kundenkonto-zuordnen.jpg" alt="Dateien einem Haus zuordnen: Auswahl für Art und Objekt" width="100%"><br><sub>Jede Datei bekommt ihr Haus</sub></p>

Es geht auch vom Haus aus: Im Konto gibt es den Knopf **Datei dazulegen**, dann ist die Zuordnung schon erledigt.
Erlaubt sind PDF, Word, JPG, PNG und Text, je Datei bis 25 MB. PDF, Bilder und Text zeigt Kontor direkt an, von neueren
Word-Dateien (.docx) nur den reinen Text.

**Für viele Verträge auf einmal** gibt es **Auswertung einspielen**. Das ist eine vorbereitete Datei im JSON-Format, in der die
Vertragsdaten schon stehen. Kontor erstellt sie nicht selbst. Was du von Hand bearbeitet hast, bleibt dabei unverändert.

## Die Karte

<p align="center"><img src="../bilder/kundenkonto-3d.jpg" alt="3D-Karte: das gewählte Haus leuchtet hell zwischen den anderen Gebäuden, daneben eine kleine Tafel mit Preis und Knopf" width="100%"></p>

Jedes Haus mit einer Lage ist ein Punkt auf der Karte. Klickst du ihn an, fliegt die Karte hin, das Gebäude leuchtet auf,
und eine kleine Tafel zeigt Verwaltung, Preis im Monat und Platz. Von dort geht es mit **Konto öffnen** direkt weiter.

- **Alle** zeigt wieder sämtliche Objekte, **3D** wechselt zwischen schräg und von oben, **Hell/Dunkel** ändert das Bild.
- **Die Karte steckt im Programm und braucht kein Internet.** Sie verrät also niemandem, welche Häuser du betreust.
- **Lage setzen:** Haus öffnen, unter der kleinen Karte auf **Lage setzen** klicken, das richtige Haus auf der Karte anklicken, bestätigen. Kontor rät die Lage nicht.
- **In Apple Karten öffnen** ist der einzige Weg nach draußen. Erst dieser Klick öffnet den Browser und gibt die Adresse an Apple.
- Kann der Rechner keine 3D-Grafik, zeichnet Kontor dieselben Daten als flache Karte.

Mitgeliefert ist das Gebiet Leipzig mit Taucha. Häuser außerhalb haben trotzdem ein volles Konto, nur ohne Punkt auf der
Karte. Wer programmieren kann, findet das Werkzeug für ein eigenes Gebiet in [`tools/karte-bauen.mjs`](../tools/karte-bauen.mjs).

Kartendaten: © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), Open Database License (ODbL) 1.0.

## Die Ansichten

### Objekte

<p align="center"><img src="../bilder/kundenkonto-liste.jpg" alt="Liste der Objekte mit Platz, Bewertung des Vertrags, Balken und Preis im Monat" width="100%"></p>

Oben stehen fünf Zahlen: Objekte mit Jahresrechnung, Einnahmen im Monat und im Jahr, ausgewertete Verträge und Häuser mit
offenen Punkten. Das Jahr wählst du rechts. In der Liste zeigt der Balken, wie groß der Anteil eines Hauses im Vergleich
zum stärksten ist. Suchen kannst du nach Straße, Kunde, Kundennummer und Verwaltung, ordnen nach Einnahmen, Straße,
Verwaltung oder Erlös je Stunde.

**Bitte ansehen** steht an einem Haus, wenn etwas nicht zusammenpasst: Der Preis im Vertrag ist ein anderer als in der
Jahresrechnung, es gibt einen Vertrag, aber keine Rechnung, oder du hast dir selbst einen Punkt notiert. Eine Erhöhung bis
5 %, die der Vertrag erlaubt, meldet Kontor nicht.

### Das Konto eines Hauses

<p align="center"><img src="../bilder/kundenkonto-haus.jpg" alt="Konto eines Hauses: Einnahmen, Leistungen, Vertrag, kleine Karte und Kunde" width="100%"></p>

Hier steht alles zu einem Haus: Einnahmen, Platz, Leistungen mit Preisen, Vertragsdaten, Karte, Kunde, Dateien und
Rechnungen. Trägst du die Stunden im Monat ein, rechnet Kontor den Erlös je Stunde aus. Bei Verträgen mit festem Ende steht
auch der letzte Tag, an dem du kündigen kannst. Was nicht bekannt ist, steht auch so da. Kontor erfindet nichts dazu.

### Verwaltungen

<p align="center"><img src="../bilder/kundenkonto-verwaltungen.jpg" alt="Verwaltungen mit Ansprechpartner, Telefon, E-Mail und ihren Häusern" width="100%"></p>

Je Hausverwaltung eine Tafel mit Ansprechpartner, Telefon, E-Mail, Einnahmen und allen Häusern, die dazugehören.

### Verträge

Alle abgelegten Dateien an einer Stelle, mit Art, Haus und Größe.

## Was womit verknüpft ist

| Klick auf | führt zu |
|---|---|
| Punkt auf der Karte | kleine Tafel, von dort zum Konto des Hauses |
| Zeile in der Liste | Konto des Hauses |
| Haus bei einer Verwaltung | Konto des Hauses |
| Kundennummer im Konto | Kunde in den Kontakten |
| Rechnung im Konto | die Rechnung selbst |
| Datei im Konto | der Vertrag oder das Leistungsverzeichnis |
| Kennzahl „Vertrag ausgewertet“ oder „Bitte ansehen“ | Liste, gleich passend gefiltert |

## Wie gut ist der Vertrag?

<p align="center"><img src="../bilder/kundenkonto-bewertung.jpg" alt="Bewertung mit fünf Merkmalen: Unterschriften, Winterdienst, Preisanpassung, Kündigungsfrist, Material" width="70%"></p>

Kontor schaut auf fünf Merkmale: Unterschriften, Winterdienst, Preisanpassung, Kündigungsfrist und Material. Die Regel ist
offen und steht im Programm darunter: kein schwacher Punkt ist ein guter Vertrag, einer ist ordentlich, ab zwei solltest du
nachbessern. Fehlen drei oder mehr Angaben, gibt es kein Urteil. Das ist eine Hilfe zum Sortieren, keine Rechtsberatung.

## Was Kontor nicht macht

- **Es liest den Vertrag nicht von selbst aus.** Die Datei wird abgelegt, die Eckdaten trägst du ein oder spielst sie als Auswertung ein.
- **Es kennt deinen Gewinn nicht.** Kontor zeigt Einnahmen und auf Wunsch den Erlös je Stunde, aber keine Kosten.
- **Ohne Internet am Server nur ansehen.** Liegt deine Datenbank auf einem Server, geht Speichern im Kundenkonto erst wieder mit Netz. Liegt alles auf deinem Rechner, spielt das keine Rolle.
- **Die Sicherung enthält die Vertragsdateien nur als Verzeichnis.** Alle Angaben zu den Häusern sind voll gesichert. Die Dateien selbst liest du nach einer Wiederherstellung einmal neu ein. Bewahre deinen Vertragsordner deshalb gut auf.

Die Daten liegen dort, wo auch deine Rechnungen liegen: auf deinem Rechner oder auf deinem eigenen Server.

## Selbst ausprobieren

Kontor zum ersten Mal starten, **Erst mal ausprobieren** wählen und danach **Kundenkonto** öffnen. Vier erfundene Häuser
warten schon. Wie du Kontor startest, steht in der [Startseite dieses Projekts](../README.md).
