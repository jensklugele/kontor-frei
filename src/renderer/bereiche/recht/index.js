// Bereich „Recht & Pflichten“: Übersicht für Einzelunternehmer (Inhalt wie Kontor 2.2.4, Stand November 2026) + Ablauf der Freistellungsbescheinigung.
import { esc, db } from '../../kern/oberflaeche.js';
import { dmy, heute, tageZwischen } from '../mahnungen/kern.js';
import './recht.css';

const abschnitt = (t, inhalt) => `<div class="karte"><h2 class="unter">${t}</h2>${inhalt}</div>`;

async function zeigen(el) {
  let f = {}; try { f = (await db.abfrage('select doc from rechnung.firma where id = 1'))[0]?.doc || {}; } catch (e) { /* ohne Firmendaten nur der allgemeine Teil */ }
  const fb = f.freistellungBis; const tage = fb ? tageZwischen(heute(), fb) : null;
  const fbKlasse = tage == null ? '' : tage < 0 ? 'recht-schlecht' : tage < 60 ? 'recht-achtung' : 'recht-gut';
  el.innerHTML = `<h1>Recht &amp; Pflichten</h1>
  <div class="karte recht-hinweis">Stand November 2026, zusammengestellt für Einzelunternehmer mit einem Jahresumsatz unter 800.000 €. Das ist eine Übersicht und keine Steuer- oder Rechtsberatung im Einzelfall – Zweifelsfälle bitte mit dem Steuerberater klären.</div>
  ${fb ? `<div class="karte recht-fb ${fbKlasse}"><strong>Freistellungsbescheinigung (§ 48b EStG):</strong> gültig bis ${dmy(fb)}${tage < 0 ? ' – <strong>abgelaufen!</strong>' : tage < 60 ? ' – läuft in ' + tage + ' Tagen ab, rechtzeitig neu beantragen.' : ' (' + tage + ' Tage)'}<br><span class="blass">Ohne gültige Bescheinigung müssen Kunden, die selbst Unternehmer sind, bei Bauleistungen 15 % Bauabzugsteuer einbehalten und ans Finanzamt abführen.</span></div>` : ''}
  ${abschnitt('1. E-Rechnung – was gilt', `<ul class="recht-liste">
    <li><strong>Empfangen:</strong> Seit 1.1.2025 musst du E-Rechnungen empfangen und verarbeiten können.</li>
    <li><strong>Ausstellen:</strong> Bei einem Vorjahresumsatz bis 800.000 € darfst du für Leistungen in 2027 noch „sonstige Rechnungen“ (Papier, mit Zustimmung auch PDF) schreiben. Ab 1.1.2028 ist die E-Rechnung bei Rechnungen an Unternehmen Pflicht (§ 27 Abs. 38 UStG).</li>
    <li><strong>Kontor</strong> erstellt schon jetzt jede festgeschriebene Rechnung als E-Rechnung: PDF/A-3 mit eingebetteter XML im Format ZUGFeRD 2.3, Profil XRECHNUNG 3.0 (EN 16931). Damit bist du für 2028 und für öffentliche Auftraggeber bereits fertig.</li>
    <li>Eine normale PDF per E-Mail ist <em>keine</em> E-Rechnung. Maßgeblich ist die eingebettete XML.</li>
    <li>Ist die Datei technisch kaputt (Formatfehler), gilt sie nicht als E-Rechnung. Inhaltliche Regelverstöße machen sie nicht ungültig, können aber den Vorsteuerabzug des Kunden gefährden – deshalb prüft das Programm vor dem Festschreiben.</li>
    <li>Die Pflicht gilt für Rechnungen an Unternehmer. Dazu zählen in der Regel auch Wohnungseigentümergemeinschaften und Vermieter, selbst wenn sie nur steuerfreie Umsätze haben. Nur echte Privatleute (Verbraucher) brauchen keine E-Rechnung – die ZUGFeRD-PDF können sie trotzdem ganz normal öffnen.</li>
    <li>Ausgenommen von der Pflicht bleiben Kleinbetragsrechnungen bis 250 € brutto.</li></ul>`)}
  ${abschnitt('2. Pflichtangaben jeder Rechnung (§ 14 Abs. 4 UStG)', `<ol class="recht-liste">
    <li>Name und Anschrift von dir und vom Kunden</li><li>Steuernummer oder USt-IdNr.</li><li>Ausstellungsdatum</li><li>Fortlaufende, einmalige Rechnungsnummer</li><li>Menge und Art der Leistung</li><li>Zeitpunkt bzw. Zeitraum der Leistung</li><li>Nettoentgelt nach Steuersätzen</li><li>Steuersatz und Steuerbetrag</li><li>Bei Leistungen am Grundstück an Privatpersonen: Hinweis auf deren zweijährige Aufbewahrungspflicht (Nr. 9)</li></ol>
    <p class="blass">Das Programm prüft diese Punkte bei jeder Rechnung und lässt fehlerhafte Rechnungen nicht festschreiben.</p>`)}
  ${abschnitt('3. § 35a EStG – Arbeitskosten getrennt ausweisen', `<ul class="recht-liste">
    <li>Privatleute, Mieter und Eigentümer können 20 % der Arbeitskosten von der Steuer abziehen (Handwerkerleistungen bis 1.200 €, haushaltsnahe Dienstleistungen bis 4.000 € Steuerermäßigung pro Jahr).</li>
    <li>Begünstigt sind Arbeits-, Maschinen- und Fahrtkosten einschließlich Umsatzsteuer, auch Verbrauchsmittel wie Streugut oder Reinigungsmittel. <strong>Material ist nicht begünstigt.</strong></li>
    <li>Der Anteil muss auf der Rechnung erkennbar sein. Das Programm erkennt Arbeits- und Fahrtkosten selbst und druckt den Anteil automatisch unter die Summe – Material wird erkannt oder im Editor mit dem Häkchen „Mat.“ markiert.</li>
    <li>Hausverwaltungen brauchen diese Beträge für die Nebenkosten- und Hausgeldabrechnung.</li>
    <li>Voraussetzung beim Kunden: unbare Zahlung (Überweisung) – deshalb immer mit QR-Code.</li></ul>`)}
  ${abschnitt('4. Aufbewahrung und GoBD', `<ul class="recht-liste">
    <li>Rechnungen 8 Jahre aufbewahren (§ 147 Abs. 3 AO, § 14b UStG), E-Rechnungen im Originalformat, also die XML. Das Programm speichert die XML beim Festschreiben unveränderbar.</li>
    <li>Festgeschriebene Rechnungen dürfen nicht mehr geändert werden. Korrektur nur per Stornorechnung und neuer Rechnung – beides lückenlos im Protokoll.</li>
    <li>Nach dem 3. BMF-Schreiben vom 15.10.2026 muss die Korrektur einer E-Rechnung ebenfalls eine E-Rechnung mit der Rechnungsart „Korrektur“ sein. Das Programm erstellt Stornos deshalb als Rechnungsart 384 mit Bezug auf die Originalrechnung.</li>
    <li>Für die GoBD brauchst du zusätzlich eine kurze <strong>Verfahrensdokumentation</strong> (wer erstellt Rechnungen wie, wo wird archiviert, wie wird gesichert).</li>
    <li>Altrechnungen aus einem früheren Programm: vor der Kündigung vollständig exportieren (PDFs + GoBD-/DATEV-Export) und 8 Jahre aufheben.</li></ul>`)}
  ${abschnitt('5. Weitere Punkte, die dich betreffen können', `<ul class="recht-liste">
    <li><strong>Falscher Steuerausweis (§ 14c UStG):</strong> Wer zu viel Umsatzsteuer ausweist, schuldet sie trotzdem. Fehler deshalb immer per Storno korrigieren, nie einfach eine zweite Rechnung schicken.</li>
    <li><strong>Reverse-Charge (§ 13b UStG):</strong> Greift nur, wenn der Kunde selbst nachhaltig Bauleistungen erbringt. Hausverwaltungen, WEG und Vermieter sind das in der Regel nicht – dann normale 19 % Umsatzsteuer.</li>
    <li><strong>Zahlungsverzug bei Privatkunden (§ 286 Abs. 3 BGB):</strong> Ein Verbraucher kommt ohne Mahnung erst 30 Tage nach Zugang in Verzug – und nur, wenn die Rechnung darauf hinweist. Sonst brauchst du eine Mahnung. Ein von dir gesetztes Zahlungsziel allein reicht dafür nicht.</li></ul>`)}
  <p class="blass">Rechtsgrundlagen: UStG §§ 13b, 14, 14b, 14c, 27 Abs. 38; AO § 147; EStG §§ 35a, 48b; BGB § 286; BMF-Schreiben zur E-Rechnung vom 15.10.2024, 15.10.2025 und 15.10.2026.</p>`;
}

export default {
  id: 'recht',
  titel: 'Recht',
  symbol: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0zM8 21h8',
  inhalt: 'E-Rechnung, Pflichtangaben, § 35a, GoBD',
  zeigen
};
