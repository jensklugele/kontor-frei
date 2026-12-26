// Wissen der Kontor-Demo: Themen mit Antwort und Rundgang – Inhalte wie Kontor 2.2.4, Rundgänge an die neue Oberfläche angepasst.
// geh(hash) wechselt den Bereich, neu() öffnet eine neue Rechnung im Editor (ohne zu speichern).
export function themen({ geh, neu }) {
  return [
    { id: 'demo', titel: 'Demo: Das ganze Programm', keys: ['demo', 'alles', 'rundgang', 'führung', 'fuehrung', 'zeig mir alles', 'programm erklären', 'übersicht', 'tour', 'anfang', 'einstieg'],
      antwort: 'Ich führe dich einmal durch alle wichtigen Bereiche. Du kannst jederzeit „Weiter“, „Zurück“ oder „Beenden“ drücken.',
      schritte: [
        { vor: () => geh('#start'), sel: '#ansicht h1', text: 'Das ist deine Startseite. Hierher kommst du über „Startseite“ im Menü von überall zurück.' },
        { sel: '#st-neu', text: 'Mit diesem Knopf fängst du eine neue Rechnung an.' },
        { sel: '#st-kacheln', text: 'Hier siehst du auf einen Blick, was offen, überfällig und bezahlt ist.' },
        { sel: '#netz', text: 'Die Anzeige oben links zeigt die Verbindung zur Datenbank: grün = verbunden, gelb = nur lesen, rot = keine Verbindung. Ein Klick führt zur Datenquelle.' },
        { sel: '#menue a[data-id="rechnungen"]', text: 'Links im Menü findest du alle Bereiche. Fangen wir mit den Rechnungen an.' },
        { vor: () => geh('#rechnungen'), sel: '#r-jahr', text: 'In der Rechnungsliste wählst du oben das Jahr …' },
        { sel: '#r-status', text: '… den Status, zum Beispiel nur Entwürfe …' },
        { sel: '#r-suche', text: '… oder suchst nach Nummer, Kunde oder Straße.' },
        { sel: '#r-zeilen tr', text: 'Jede Zeile ist eine Rechnung. Ein Klick öffnet sie.' },
        { vor: () => geh('#kunden'), sel: '#k-suche', text: 'Bei den Kontakten suchst du nach Name, Objekt oder Verwaltung.' },
        { sel: '#k-neu', text: 'Hier legst du einen neuen Kunden an.' },
        { vor: () => geh('#bank'), sel: '#ansicht h1', text: 'Unter „Bank“ liest du den Kontoauszug ein. Kontor ordnet die Zahlungen den Rechnungen zu.' },
        { vor: () => geh('#mahnungen'), sel: '#ansicht h1', text: 'Unter „Mahnungen“ siehst du überfällige Rechnungen und verschickst Erinnerungen und Mahnungen.' },
        { vor: () => geh('#auswertung'), sel: '#ansicht h1', text: 'Die Auswertung zeigt Umsätze, beste Kunden und offene Beträge.' },
        { vor: () => geh('#sicherung'), sel: '#ansicht h1', text: 'Unter „Sicherung“ findest du Backups, das Versandprotokoll aller Mails und die Datenquelle.' },
        { vor: () => geh('#einstellungen'), sel: '#ansicht h1', text: 'In den Einstellungen stehen Firmendaten, Logo, Stempel, Mailtexte und die Signatur.' },
        { vor: () => geh('#einstellungen'), sel: '#s-demo', text: 'Das war der Rundgang! Hier in den Einstellungen findest du die Demo wieder, oder du drückst F1.' }] },
    { id: 'neu', titel: 'Neue Rechnung schreiben', keys: ['neue rechnung', 'rechnung schreiben', 'rechnung erstellen', 'anlegen', 'rechnung machen', 'erstellen', 'schreiben'],
      antwort: 'Eine neue Rechnung legst du über „+ Neue Rechnung“ an, füllst Kunde, Objekt und Leistungen aus und speicherst sie als Entwurf.',
      schritte: [
        { vor: () => geh('#start'), sel: '#st-neu', text: 'Klick auf „Neue Rechnung“. Ich öffne sie dir.' },
        { vor: () => neu(), sel: '#e-kunde', text: 'Wähle zuerst den Kunden. Adresse und E-Mail werden dann automatisch übernommen.' },
        { sel: '#e-obj', text: 'Trag hier das Objekt ein, also die Straße, um die es geht.' },
        { sel: '#e-pos', text: 'Hier stehen die Leistungen: Text, Menge, Einheit und Einzelpreis. Netto ist lila, Brutto bernsteinfarben.' },
        { sel: '#e-saetze', text: 'Über den Knopf „Konditionen“ fügst du deine Preise ein: Stundensätze, Anfahrt, Zuschläge und Rabatte.' },
        { sel: '#e-leer', text: 'Mit diesem Knopf fügst du eine weitere Position hinzu.' },
        { sel: '#e-summen', text: 'Unten rechnet Kontor Netto, Mehrwertsteuer und Brutto automatisch aus.' },
        { sel: '#e-speichern', text: '„Speichern“ legt die Rechnung als Entwurf ab. Entwürfe kannst du jederzeit ändern.' },
        { sel: '#e-vorschau', text: 'In der Vorschau siehst du die Rechnung genau so, wie der Kunde sie bekommt.' }] },
    { id: 'mail', titel: 'Rechnung per E-Mail verschicken', keys: ['email', 'e-mail', 'mail', 'senden', 'verschicken', 'versenden', 'schicken'],
      antwort: 'Öffne die Rechnung, schau sie in der Vorschau an und klick auf „Festschreiben & senden“. Danach ist sie unveränderbar und geht über dein Postfach raus.',
      schritte: [
        { vor: () => neu(), sel: '#e-mail', text: 'Hier steht die E-Mail-Adresse des Kunden. Mehrere Adressen trennst du mit Komma.' },
        { sel: '#e-vorschau', text: 'Schau dir die Rechnung erst in der Vorschau an.' },
        { sel: '#e-senden', text: 'Dann „Festschreiben & senden“. Du siehst noch einmal Empfänger und Text, bevor sie rausgeht. Doppelt senden verhindert das Programm.' }] },
    { id: 'post', titel: 'Rechnung per Post verschicken', keys: ['post', 'per post', 'post verschicken', 'brief', 'drucken', 'ausdrucken', 'papier', 'keine email', 'ohne email'],
      antwort: 'Für Kunden ohne E-Mail: „Festschreiben & per Post“. Die Rechnung wird festgeschrieben und als „Per Post“ markiert; danach speicherst du das PDF zum Drucken.',
      schritte: [{ vor: () => neu(), sel: '#e-post', text: 'Dieser Knopf schreibt die Rechnung fest und markiert sie als per Post verschickt.' }] },
    { id: 'saetze', titel: 'Konditionen: Stundensätze und Pauschalen', keys: ['stundensatz', 'stundensätze', 'pauschale', 'anfahrt', 'zuschlag', 'wochenende', 'rabatt', 'sätze', 'saetze', 'konditionen', 'preise'],
      antwort: 'In der Rechnung findest du unten in der Leiste den Knopf „Konditionen“. Dort legst du einmal Stundensätze, Anfahrt, Zuschläge und Rabatte fest und fügst sie mit einem Klick ein.',
      schritte: [{ vor: () => neu(), sel: '#e-saetze', text: 'Klick hier, dann „Konditionen bearbeiten“. Zuschläge und Rabatte rechnet Kontor bei jeder Änderung neu aus.' }] },
    { id: 'betrieb', titel: 'Betrieb, Branche, Mitarbeiter und Startpaket', keys: ['branche', 'rechtsform', 'mitarbeiter', 'betrieb', 'startpaket', 'gmbh', 'gbr', 'einzelunternehmen', 'handwerk', 'handel', 'inventar'],
      antwort: 'Unter „Einstellungen“ findest du die Karte „Betrieb, Branche und Layout-Katalog“. Dort wählst du deine Branche über die Knöpfe, dazu Rechtsform und Mitarbeiterzahl, und trägst Mitarbeiter ein. Das Startpaket legt passende Produkte und Konditionen ohne Preise an. Was du schon hast, bleibt unverändert. Am Ende auf „Betrieb speichern“ klicken.',
      schritte: [{ vor: () => geh('#einstellungen'), sel: '#s-betrieb', text: 'Hier wählst du Branche, Rechtsform und Mitarbeiter. „Betrieb speichern“ übernimmt alles.' }] },
    { id: 'layoutkatalog', titel: 'Layout-Katalog für Rechnungen', keys: ['layout', 'vorlage', 'vorlagen', 'katalog', 'design', 'aussehen', 'farbe rechnung', 'monoton'],
      antwort: 'Im Layout-Katalog unter „Einstellungen“ gibt es zwölf Vorlagen, zum Beispiel „Kontor Lila“, „Handwerk klassisch“ oder „Kanzlei elegant“. Eine ist für deine Branche empfohlen. Die gewählte Vorlage gilt für das laufende Geschäftsjahr, festgeschriebene Rechnungen behalten ihr Aussehen.',
      schritte: [{ vor: () => geh('#einstellungen'), sel: '#s-betrieb .bt-layouts', text: 'Klick eine Vorlage an und speichere mit „Betrieb speichern“.' }] },
    { id: 'scannen', titel: 'Belege scannen und an die Mail hängen', keys: ['scannen', 'scanner', 'scan', 'einscannen', 'beleg', 'anhang scannen'],
      antwort: 'In der Rechnung findest du unten in der Leiste neben „Konditionen“ den Knopf „Scannen“. Kontor erkennt den Scanner selbst und scannt sofort. Mehrere Seiten werden zu einer PDF und beim Versand als „Scan_Rechnungsnummer.pdf“ angehängt.',
      schritte: [{ vor: () => neu(), sel: '#e-scan', text: 'Klick hier und dann „Seite scannen“.' }] },
    { id: 'medien', titel: 'Videos und Podcasts in Kontor', keys: ['youtube', 'video', 'videos', 'podcast', 'podcasts', 'musik', 'medien', 'film'],
      antwort: 'Auf der Startseite oben neben „Was kann Kontor?“ öffnest du mit „Medien“ das Video-Fenster, mit dem ✕ oben rechts schließt du es wieder. Oben wählst du Videos oder Podcasts, suchst etwas oder fügst einen YouTube-Link ein. Was läuft, spielt weiter, auch wenn du in Rechnungen oder Diktat wechselst. Dann schwebt es als kleines Fenster, das du am Kopf verschieben kannst. Mit dem Pfeil klappst du es ein, der Ton läuft weiter. Podcasts merkst du dir mit dem Stern.',
      schritte: [{ vor: () => geh('#start'), sel: '#st-medien', text: 'Hier öffnest du Videos und Podcasts. Mit dem Stern merkst du dir ein Video, gemerkte und zuletzt gesehene Videos stehen hier, wenn das Suchfeld leer ist. Am Kopf ziehst du das Fenster dorthin, wo es bleiben soll, ein Doppelklick auf den Kopf bringt es zurück. Die Lautstärke regelst du oben im Kopf, wenn du mit der Maus über das Bild gehst.' }] },
    { id: 'stimme', titel: 'Ton und Vorlesen', keys: ['stimme', 'sprechen', 'vorlesen', 'ton', 'laut', 'klingt', 'blechern'],
      antwort: 'Kontor spricht nicht. Die Demo zeigt jeden Schritt als Schrift, damit du sie auch bei einem Kunden oder im Büro laufen lassen kannst, ohne dass jemand mithört.',
      schritte: [{ vor: () => geh('#einstellungen'), sel: '#s-demo', text: 'Hier startest du die Kontor-Demo – ganz ohne Ton.' }] },
    { id: 'privat', titel: 'Privatsphäre: Beträge verschwimmen, Ruhebild', keys: ['privatsphaere', 'privatsphäre', 'verschwimmen', 'unscharf', 'ruhebild', 'schlafen', 'bildschirmschoner', 'beträge verstecken'],
      antwort: 'Bewegst du Maus und Tastatur eine Weile nicht, verschwimmen alle Geldbeträge. Etwas später schläft das ganze Bild in Schwarz-Lila, dann siehst du nur noch Uhrzeit und Arbeitszeit. Eine Bewegung, und alles ist sofort wieder da. Läuft ein Video, bleibt das Bild wach. Die Zeiten stellst du unter „Einstellungen“ bei „Darstellung“ ein.',
      schritte: [{ vor: () => geh('#einstellungen'), sel: '#s-pb', text: 'Hier stellst du ein, wann Beträge verschwimmen und wann das Ruhebild kommt.' }] },
    { id: 'umzug', titel: 'Kontor auf einen anderen Rechner oder Mac mitnehmen', keys: ['mac', 'macbook', 'umzug', 'umziehen', 'anderer rechner', 'neuer rechner', 'zweiter rechner', 'laptop', 'mitnehmen'],
      antwort: 'Unter „Einstellungen“ bei „Auf anderen Rechner mitnehmen“ legst du ein Kennwort fest und erstellst die Umzugsdatei. Auf dem neuen Rechner, auch einem Mac, installierst du Kontor und legst die Datei in den Ordner „Downloads“. Beim ersten Start findet Kontor sie von selbst, du gibst nur das Kennwort ein, und alle Zugänge sind da.',
      schritte: [{ vor: () => geh('#einstellungen'), sel: '#s-umzug', text: 'Hier erstellst du die Umzugsdatei.' }] },
    { id: 'rechner', titel: 'Taschenrechner', keys: ['rechner', 'taschenrechner', 'rechnen', 'ausrechnen', 'mwst ausrechnen', 'mehrwertsteuer rechnen', 'netto brutto'],
      antwort: 'Auf der Startseite oben öffnest du mit „Rechner“ den Taschenrechner, mit dem ✕ schließt du ihn. Er bleibt beim Scrollen stehen. Du kannst tippen oder klicken, Enter rechnet aus. „+19 %“ rechnet Brutto aus Netto, „−19 %“ Netto aus Brutto. „Kopieren“ legt das Ergebnis in die Zwischenablage. In die Sprechblase oben kannst du die Aufgabe auch in Worten tippen oder mit Windows-Taste und H diktieren, zum Beispiel „zwölf mal 55 plus Mehrwertsteuer“. Sagst du dazu „übernimm das als Preis“, landet das Ergebnis im Preisfeld der offenen Rechnung.',
      schritte: [{ vor: () => geh('#start'), sel: '#st-rechner', text: 'Hier rechnest du schnell etwas aus.' }] },
    { id: 'schrift', titel: 'Text formatieren: Farbe, Größe, Schrift', keys: ['fett', 'kursiv', 'farbe', 'schriftfarbe', 'schriftgröße', 'schriftgroesse', 'formatieren', 'schriftart'],
      antwort: 'Klick in der Rechnung in den Text einer Position. Darüber erscheint eine kleine Leiste mit fett, kursiv, unterstrichen, zwölf Farben, Größe und Schriftart. Markiere zuerst das Wort und klick dann auf die Wirkung.',
      schritte: [{ vor: () => neu(), sel: '#e-pos', text: 'Klick in den Text einer Position, dann erscheint die Schriftleiste.' }] },
    { id: 'kunde', titel: 'Kunden finden oder anlegen', keys: ['kunde', 'kunden', 'adresse', 'verwaltung', 'kontakt', 'email adresse ändern', 'neuer kunde'],
      antwort: 'Unter „Kontakte“ suchst du oben, mit „+ Neuer Kunde“ legst du einen an. Dort trägst du Adresse, E-Mail, Objekte und Verwaltung ein.',
      schritte: [{ vor: () => geh('#kunden'), sel: '#k-suche', text: 'Hier suchen.' }, { sel: '#k-neu', text: 'Und hier einen neuen Kunden anlegen.' }] },
    { id: 'bank', titel: 'Zahlungen abgleichen', keys: ['bank', 'zahlung', 'bezahlt', 'kontoauszug', 'sparkasse', 'eingang', 'geld'],
      antwort: 'Unter „Bank“ öffnest du den Kontoauszug (CSV oder CAMT). Kontor findet passende Rechnungen und markiert sie nach deiner Bestätigung als bezahlt.',
      schritte: [{ vor: () => geh('#bank'), sel: 'label[for="bk-f"]', text: 'Hier den Kontoauszug öffnen und die Vorschläge bestätigen.' }] },
    { id: 'mahnung', titel: 'Mahnungen verschicken', keys: ['mahnung', 'mahnen', 'erinnerung', 'überfällig', 'ueberfaellig', 'zahlt nicht', 'offen'],
      antwort: 'Unter „Mahnungen“ stehen alle überfälligen Rechnungen. Du wählst die Stufe, siehst das Schreiben vorher und verschickst es per Mail oder als PDF für die Post.',
      schritte: [{ vor: () => geh('#mahnungen'), sel: '#ansicht h1', text: 'Hier siehst du alle überfälligen Rechnungen. Der Knopf rechts startet die nächste Mahnstufe.' }] },
    { id: 'storno', titel: 'Rechnung stornieren', keys: ['storno', 'stornieren', 'falsch', 'korrigieren', 'fehler in rechnung', 'ändern festgeschrieben'],
      antwort: 'Eine festgeschriebene Rechnung kann nicht mehr geändert werden. Öffne sie und klick auf „Stornieren“. Danach „Als neuen Entwurf kopieren“, korrigieren und neu verschicken.',
      schritte: [{ vor: () => geh('#rechnungen'), sel: '#r-zeilen tr', text: 'Öffne die betroffene Rechnung. Dort findest du dann „Stornieren“.' }] },
    { id: 'verbindung', titel: 'Verbindung / Anzeige', keys: ['verbindung', 'ampel', 'rot', 'offline', 'supabase', 'datenbank', 'lädt nicht', 'geht nicht', 'server'],
      antwort: 'Die Anzeige oben links zeigt die Datenbankverbindung. Bei Rot: Internet prüfen und unter Sicherung → Datenquelle die Verbindung testen.',
      schritte: [{ sel: '#netz', text: 'Ein Klick hier führt zur Datenquelle.' }] },
    { id: 'sicherung', titel: 'Sicherung und Versandprotokoll', keys: ['sicherung', 'backup', 'protokoll', 'versandprotokoll', 'nachweis', 'gobd'],
      antwort: 'Unter „Sicherung“ siehst du Backups und jede verschickte Mail. Unter „Protokoll“ steht lückenlos, was mit welcher Rechnung passiert ist.',
      schritte: [{ vor: () => geh('#sicherung'), sel: '#ansicht h1', text: 'Hier findest du Backups und das Versandprotokoll.' }, { vor: () => geh('#protokoll'), sel: '#ansicht h1', text: 'Und hier das manipulationssichere Protokoll.' }] },
    { id: 'stb', titel: 'Unterlagen für den Steuerberater', keys: ['steuerberater', 'monatsabschluss', 'jahresabschluss', 'monat', 'jahr', 'buchhaltung', 'datev', 'export', 'ustva', 'umsatzsteuer'],
      antwort: 'Auf der Startseite „Für den Steuerberater“ anklicken, Monat oder Jahr wählen. Du bekommst eine Übersicht zum Ansehen oder ein ZIP mit Ausgangsbuch, Zahlungen, offenen Posten, allen Rechnungen als E-Rechnung und beim Jahr zusätzlich den DATEV-Buchungsstapel.',
      schritte: [{ vor: () => geh('#start'), sel: '#st-stb', text: 'Hier öffnest du den Monats- oder Jahresabschluss für den Steuerberater.' }] },
    { id: 'diktat', titel: 'Rechnung diktieren', keys: ['diktat', 'diktieren', 'sprache', 'sprechen', 'mikrofon'],
      antwort: 'Unter „Diktat“ klickst du ins Textfeld, drückst Windows + H und sprichst die Rechnung ein. Kontor erkennt Kunde, Objekt und Leistungen und öffnet daraus einen Entwurf im Editor.',
      schritte: [{ vor: () => geh('#diktat'), sel: '#ansicht h1', text: 'Hier diktierst du deine Rechnung.' }] }
  ];
}

export const norm = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/* Passende Themen zu einer Frage (wie finde() in 2.2.4; Teiltreffer zählen nur halb, damit genaue Stichworte gewinnen) */
export function finde(T, frage) {
  const q = norm(frage); if (!q) return []; const w = q.split(' ').filter(x => x.length > 2);
  return T.map(t => {
    let p = 0;
    t.keys.forEach(k => { const n = norm(k); if (q.includes(n)) p += 3 + n.length / 10; else n.split(' ').forEach(x => { if (x.length > 2 && w.some(y => y.startsWith(x.slice(0, 5)) || x.startsWith(y.slice(0, 5)))) p += 0.5; }); });
    if (norm(t.titel).split(' ').some(x => x.length > 3 && q.includes(x))) p += 1; return { t, p };
  }).filter(x => x.p > 0).sort((a, b) => b.p - a.p).map(x => x.t);
}

/* Stimme: bevorzugt die eingestellte, sonst natürliche deutsche Stimmen (wie 2.2.4) */
export function stimmeWaehlen(stimmen, gewuenscht = '') {
  const v = stimmen.filter(x => /^de/i.test(x.lang));
  if (gewuenscht) { const g = v.find(x => x.name === gewuenscht); if (g) return g; }
  const nat = v.filter(x => /Natural|Online|Neural/i.test(x.name));
  const pref = ['Kerstin', 'Seraphina', 'Katja', 'Amala', 'Florian', 'Conrad', 'Google Deutsch', 'Anna', 'Petra', 'Hedda', 'Marlene', 'Vicki', 'Helena'];
  const such = l => pref.map(n => l.find(x => x.name.includes(n))).find(Boolean);
  return such(nat) || nat[0] || such(v) || v[0] || null;
}
export const sauber = t => String(t).replace(/<[^>]+>/g, '').replace(/[→←✓👋👉🔊🔈]/g, '').replace(/\s+/g, ' ').trim();
