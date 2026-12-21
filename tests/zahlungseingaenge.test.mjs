// Prüfungen für das Modul „Erwartete Zahlungseingänge“ (Rechenteil, ohne Oberfläche).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  plusTage, faelligAm, zahlStatus, erwartet, zuletzt, kacheln,
  alsBezahlt, zahlungZuruecknehmen, ZahlungsFehler, ZAHLUNGSFELDER, bruttoVon, belegAusZeile
} from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';

const HEUTE = '2026-12-16';
const R = (nr, datum, brutto, extra = {}) => ({ nr, datum, kunde: 'Kunde ' + nr, brutto, status: 'versendet', art: 'einzelrechnung', abschlag: false, festgeschriebenAm: datum + 'T10:00:00Z', versendetAm: datum + 'T11:00:00Z', ...extra });

const BESTAND = [
  R('A1', '2026-12-10', 100.10),                     // fällig 24.12. → in 14 Tagen
  R('A2', '2026-12-16', 200.20),                     // fällig 30.12. → nur in 30 Tagen (14 Tage = bis 29.12.)
  R('A3', '2026-12-02', 50.00),                      // fällig 16.12. = heute → zählt
  R('A4', '2026-12-01', 75.00),                      // fällig 15.12. → überfällig
  R('A5', '2026-12-05', 300.00, { tage: 30 }),       // eigenes Ziel 30 Tage → 04.01.
  R('A6', '2026-12-09', 10.00, { faellig: '2026-12-20' }),
  R('B1', '2026-12-08', 999.00, { status: 'bezahlt', bezahltAm: '2026-12-12' }),
  R('E1', '2026-12-14', 1.00, { status: 'entwurf', festgeschriebenAm: null }),
  R('O1', '2026-12-15', 40.00, { status: 'offen', versendetAm: null }), // festgeschrieben, nicht versendet → fällig 29.12.
  R('S1', '2026-12-11', -100.10, { art: 'storno', status: 'offen' }),
  R('X1', '2026-12-03', 60.00, { status: 'storniert' }),
  R('J1', '2027-01-02', 12000.00, { art: 'jahresrechnung', abschlag: true, festgeschriebenAm: '2026-12-13T15:28:00Z' }),
  R('J2', '2027-01-02', 9000.00, { art: 'jahresrechnung', abschlag: true, festgeschriebenAm: '2026-12-13T15:20:00Z' })
];

test('Fälligkeit = Rechnungsdatum + Zahlungsziel, eigenes Ziel/Fälligkeitsdatum hat Vorrang', () => {
  assert.equal(faelligAm(BESTAND[0]), '2026-12-24');
  assert.equal(faelligAm(BESTAND[4]), '2027-01-04');
  assert.equal(faelligAm(BESTAND[5]), '2026-12-20');
  assert.equal(faelligAm({ datum: '2026-12-25' }), '2027-01-08');   // über den Jahreswechsel
  assert.equal(faelligAm({ datum: '2028-02-20' }), '2028-03-05');   // Schaltjahr
  assert.equal(faelligAm({ datum: '' }), null);
});

test('14 Tage (Standard): nur Rechnungen, die heute bis in 13 Tagen fällig werden', () => {
  const e = erwartet(BESTAND, { heute: HEUTE });
  assert.equal(e.zeitraum, 14);
  assert.equal(e.bis, '2026-12-29');
  assert.deepEqual(e.tage.flatMap(t => t.rechnungen.map(r => r.nr)).sort(), ['A1', 'A3', 'A6', 'O1']);
  assert.equal(e.summe, 200.10);           // 100,10 + 50 + 10 + 40 – ohne Rundungsfehler
  assert.equal(e.anzahl, 4);
  assert.equal(e.tage.length, 14);
  assert.equal(e.tage[0].datum, HEUTE);
});

test('7 und 30 Tage', () => {
  assert.equal(erwartet(BESTAND, { heute: HEUTE, tage: 7 }).summe, 60.00);           // A3 heute + A6 am 20.12.
  const e30 = erwartet(BESTAND, { heute: HEUTE, tage: 30 });
  assert.equal(e30.summe, 700.30);                                                    // 200,10 + A2 200,20 + A5 300
  assert.equal(e30.bis, '2027-01-14');
  assert.throws(() => erwartet(BESTAND, { heute: HEUTE, tage: 10 }));
});

test('Jahresrechnungen mit Abschlägen, Storno, Entwürfe und Bezahlte zählen nicht in die erwartete Summe', () => {
  // J1/J2 wären am 16.01.2027 fällig – im 30-Tage-Fenster ab 02.01. stünden sonst 21.000 € drin.
  const e = erwartet(BESTAND, { heute: '2027-01-05', tage: 30 });
  assert.ok(!e.tage.some(t => t.rechnungen.some(r => ['J1', 'J2', 'S1', 'X1', 'E1', 'B1'].includes(r.nr))));
  assert.equal(e.jahresrechnungen.anzahl, 2);
  assert.equal(e.jahresrechnungen.summe, 21000);
});

test('Überfällige werden getrennt ausgewiesen, nicht in die Summe gerechnet', () => {
  const e = erwartet(BESTAND, { heute: HEUTE });
  assert.deepEqual(e.ueberfaellig, { summe: 75, anzahl: 1 });
  assert.equal(zahlStatus(BESTAND[3], HEUTE), 'ueberfaellig');
  assert.equal(zahlStatus(BESTAND[2], HEUTE), 'offen');        // heute fällig = noch nicht überfällig
  assert.equal(zahlStatus(BESTAND[6], HEUTE), 'bezahlt');
});

test('Liste „zuletzt geschrieben“: neueste zuerst, höchstens 10, ohne Entwürfe/Storno/Jahresrechnungen', () => {
  const viele = Array.from({ length: 14 }, (_, i) => R('N' + i, plusTage('2026-12-01', i), 10));
  const z = zuletzt([...viele, ...BESTAND], { heute: HEUTE });
  assert.equal(z.anzahl, 10);
  assert.equal(z.zeilen[0].nr, 'A2');
  assert.ok(!z.zeilen.some(r => ['E1', 'S1', 'X1', 'J1', 'J2'].includes(r.nr)));
  assert.equal(z.summe, Math.round(z.zeilen.reduce((s, r) => s + r.brutto * 100, 0)) / 100);
  const mitJ = zuletzt(BESTAND, { heute: HEUTE, mitJahresrechnungen: true });
  assert.ok(mitJ.zeilen.some(r => r.nr === 'J1'));
});

test('Filter „letzte 3 Tage“ und „letzte 7 Tage“', () => {
  assert.deepEqual(zuletzt(BESTAND, { heute: HEUTE, filter: 'drei' }).zeilen.map(r => r.nr), ['A2', 'O1']);
  assert.deepEqual(zuletzt(BESTAND, { heute: HEUTE, filter: 'sieben' }).zeilen.map(r => r.nr), ['A2', 'O1', 'A1']);
});

test('Kacheln: offene Forderungen, Entwürfe, nicht versendet, bezahlt im Jahr', () => {
  const k = kacheln(BESTAND, { heute: HEUTE });
  assert.equal(k.entwuerfe.anzahl, 1);
  assert.equal(k.nichtVersendet.anzahl, 1);
  assert.equal(k.bezahlt.summe, 999);
  assert.equal(k.offeneForderungen.anzahl, 9);   // 6 Einzel + O1 + 2 Jahresrechnungen (wie bisher in 2.2.1)
});

test('Als bezahlt markieren: nur Zahlungsfelder ändern sich, Protokolleintrag mit Zeitstempel', () => {
  const r = BESTAND[0];
  const vorher = JSON.stringify(r);
  const { aenderung, protokoll } = alsBezahlt(r, { bezahltAm: HEUTE, heute: HEUTE, zeit: '2026-12-16T19:40:00.000Z' });
  assert.equal(JSON.stringify(r), vorher, 'Rechnung selbst bleibt unverändert');
  assert.deepEqual(Object.keys(aenderung).sort(), [...ZAHLUNGSFELDER].sort());
  assert.equal(aenderung.status, 'bezahlt');
  assert.equal(protokoll.aktion, 'als bezahlt markiert');
  assert.equal(protokoll.zeit, '2026-12-16T19:40:00.000Z');
  assert.equal(protokoll.details.vorher, 'versendet');

  const bezahlt = { ...r, ...aenderung };
  assert.equal(erwartet([bezahlt], { heute: HEUTE }).summe, 0, 'fällt sofort aus der erwarteten Summe');
  assert.equal(kacheln([bezahlt], { heute: HEUTE }).bezahlt.summe, 100.10, 'zählt in der Kachel „Bezahlt“');

  const zurueck = zahlungZuruecknehmen(bezahlt, { zeit: '2026-12-16T19:41:00.000Z' });
  assert.deepEqual(Object.keys(zurueck.aenderung).sort(), [...ZAHLUNGSFELDER].sort());
  assert.equal(zurueck.aenderung.status, 'versendet');
  assert.equal(zurueck.protokoll.aktion, 'Zahlung zurückgenommen');
  assert.equal(zurueck.protokoll.details.warBezahltAm, HEUTE);
  const wieder = { ...bezahlt, ...zurueck.aenderung };
  assert.equal(erwartet([wieder], { heute: HEUTE }).summe, 100.10, 'nach Rückgängig wieder erwartet');
});

test('Rückgängig stellt „festgeschrieben, nicht versendet“ wieder her, wenn es vorher so war', () => {
  const o = BESTAND.find(r => r.nr === 'O1');
  const b = { ...o, ...alsBezahlt(o, { bezahltAm: HEUTE, heute: HEUTE }).aenderung };
  assert.equal(zahlungZuruecknehmen(b).aenderung.status, 'offen');
});

test('Unzulässige Zahlungsänderungen werden abgewiesen', () => {
  const by = nr => BESTAND.find(r => r.nr === nr);
  assert.throws(() => alsBezahlt(by('E1'), { bezahltAm: HEUTE, heute: HEUTE }), ZahlungsFehler);
  assert.throws(() => alsBezahlt(by('X1'), { bezahltAm: HEUTE, heute: HEUTE }), ZahlungsFehler);
  assert.throws(() => alsBezahlt(by('S1'), { bezahltAm: HEUTE, heute: HEUTE }), ZahlungsFehler);
  assert.throws(() => alsBezahlt(by('B1'), { bezahltAm: HEUTE, heute: HEUTE }), ZahlungsFehler);
  assert.throws(() => alsBezahlt(by('A1'), { bezahltAm: '2026-12-17', heute: HEUTE }), /Zukunft/);
  assert.throws(() => alsBezahlt(by('A1'), { bezahltAm: '16.12.2026', heute: HEUTE }), /gültiges/);
  assert.throws(() => zahlungZuruecknehmen(by('A1')), ZahlungsFehler);
});

test('Bruttobetrag wie im Rechnungs-Kern 2.2.1 (Kommentarzeilen ohne Preis, Rundung je Zeile)', () => {
  const doc = { ustSatz: 19, positionen: [{ menge: 2, ep: 58.3 }, { menge: 1, ep: 39 }, { menge: 2, ep: 18 }, { typ: 'kommentar', text: 'Hinweis', ep: 999 }] };
  assert.equal(bruttoVon(doc), 228.00);   // netto 191,60 + 36,40 USt
  assert.equal(bruttoVon({ positionen: [{ menge: 1, ep: 0.1 }, { menge: 1, ep: 0.2 }] }), 0.36);
  assert.equal(bruttoVon({ ustSatz: 0, positionen: [{ menge: 3, ep: 33.333 }] }), 100);
});

test('Datenbankzeile wird zum Beleg (Kunde = erste Empfängerzeile)', () => {
  const b = belegAusZeile({ nr: '2026-1', status: 'versendet', art: 'einzelrechnung', festgeschrieben_am: '2026-12-16 19:21:08+00',
    doc: { datum: '2026-12-16', empfaenger: ['Muster GmbH', 'Weg 1'], ustSatz: 19, positionen: [{ menge: 1, ep: 100 }], versendetAm: '2026-12-16T19:21:11Z' } });
  assert.equal(b.kunde, 'Muster GmbH'); assert.equal(b.brutto, 119); assert.equal(b.abschlag, false);
  assert.equal(b.festgeschriebenAm, '2026-12-16 19:21:08+00'); assert.equal(faelligAm(b), '2026-12-30');
});
