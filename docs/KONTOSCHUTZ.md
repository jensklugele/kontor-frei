# Der Kontoschutz

*Oder: Wie aus einem Streitgespräch am Morgen drei Sicherungen wurden.*

## Wie es dazu kam

Es war der 29. Dezember, noch nicht acht Uhr. **André** hatte ein Konzept geschrieben, wie Rechnungen sicher beim Kunden ankommen. Bei uns wird so etwas nicht abgenickt, sondern auseinandergenommen. Das heißt hier „Zerstöreranalyse“: Einer spielt nacheinander den Betrüger, den Einbrecher, den Kunden, der nicht zahlen will, den Chaoten und den müden Handwerker um 22 Uhr.

Das Konzept hatte den Briefumschlag gut verschlossen. Übrig blieben drei unangenehme Fragen:

1. Was, wenn ein Betrüger dem Kunden eine Rechnung schickt, die aussieht wie unsere, nur mit seiner Kontonummer?
2. Was, wenn jemand bei uns einbricht und die Kontonummer in den Firmendaten austauscht?
3. Was, wenn ein Kunde bei der Mahnung sagt: „Nie bekommen“?

Dann kam die Gegenfrage: „Ist das bei mir auch ein Schwachpunkt?“ Die ehrliche Antwort war ja. Also haben wir es eingebaut. **Die Quelle für das Ganze ist Andrés herrliche Zuarbeit.** Die Geschwister dazu stehen im Mailprogramm: [der Kontowächter in Postkontor](https://github.com/jensklugele/postkontor/blob/main/docs/KONTOWAECHTER.md) schaut auf die Post, die hereinkommt. Der Kontoschutz hier kümmert sich um die, die hinausgeht.

## Sicherung 1: Der Kunde weiß Bescheid

Auf neuen Rechnungen, in Rechnungsmails und in Mahnungen steht jetzt:

> Zu Ihrer Sicherheit: Unsere Bankverbindung ändert sich nie einfach per E-Mail. Kommt Ihnen eine Kontonummer neu vor, rufen Sie uns bitte vor dem Überweisen unter der Nummer an, die Sie schon von uns kennen.

Den Text kann man in den Einstellungen ändern oder ganz weglassen. Schon festgeschriebene Rechnungen bleiben genau so, wie sie sind.

## Sicherung 2: Kontor kennt die eigene Kontonummer

Vor dem Festschreiben, vor jeder Rechnungsmail und vor jeder Mahnung vergleicht Kontor die Kontonummer mit der bisherigen. Steht dort plötzlich eine andere, geht nichts hinaus, bevor nicht ein Mensch zugestimmt hat:

<p align="center"><img src="../bilder/kontoschutz-waechter.jpg" alt="Rückfrage in Kontor: Andere Kontonummer. Die bisherige und die neue Nummer stehen untereinander, dazu die Frage, ob man sie selbst geändert hat" width="520"></p>

Die bestätigte Nummer merkt sich jeder Rechner für sich, absichtlich nicht in der Datenbank. Wer dort die Nummer austauscht, kommt an die Bestätigung nicht heran.

## Sicherung 3: „Nie bekommen“ zählt nicht mehr

Dass ein Schreiben ankam, muss in Deutschland der Absender beweisen. Eine verschickte Mail reicht dafür nicht (OLG Hamm, Beschluss vom 10.08.2023, 26 W 13/23). Auch beim Einwurf-Einschreiben genügen Einlieferungsbeleg und Sendungsstatus aus dem Internet nicht, man braucht den Auslieferungsbeleg (BAG, Urteil vom 30.01.2025, 2 AZR 68/24).

<p align="center"><img src="../bilder/kontoschutz-mahnung.jpg" alt="Mahnfenster mit dem Hinweis, das Schreiben auch per Post zu schicken, und dem Haken Beim Senden auch als PDF für die Post speichern" width="560"></p>

Ab der ersten Mahnung schlägt Kontor deshalb vor, Mail und Brief in einem Rutsch zu erledigen. Es fragt, wie der Brief hinausgeht, und hält Versandart, Sendungsnummer oder den Zeugen an der Mahnung fest. In der Mail bittet Kontor außerdem um eine kurze Bestätigung.

## Was das nicht kann

- **Eine gefälschte Rechnung verhindern.** Der Hinweis hilft nur dem, der ihn liest. Die meisten Fälschungen mit der eigenen Absenderadresse lassen sich beim Mailanbieter abfangen, mit den Einstellungen SPF, DKIM und DMARC. Steht DMARC auf „none“, wird nur beobachtet. Erst „quarantine“ oder „reject“ hält etwas auf.
- **Ein Siegel im PDF.** Darüber haben wir nachgedacht und es gelassen. Ein selbst gemachtes Zertifikat zeigt der PDF-Leser als unbekannt an, und ein Betrüger könnte sich genauso eins machen. Sinn hat das erst mit einem gekauften Firmenzertifikat.
- **Rechtsberatung ersetzen.** Wenn es um viel Geld geht, bitte einen Anwalt fragen.

```
C:\KONTOR> SCHUTZ.EXE
UMSCHLAG ZU ............ OK
KONTONUMMER ECHT ....... OK
KUNDE SAGT "NIX DA" .... BELEG LIEGT BEI
A:\ANDRE> _  (GUTE FRAGE. NAECHSTE FRAGE.)
```

---

[Zurück zu Kontor](../README.md)
