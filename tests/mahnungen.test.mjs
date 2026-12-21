// Mahnwesen: Stufen, Fälligkeit, Überfällig-Liste und Texte wie in Kontor 2.2.4 (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUFEN, faelligAm, ueberfaellig, naechsteStufe, gebuehren, texte, mahnName, plusTage, tageZwischen, einstellungen, gebuehrFuer, istUeberfaellig, eintrag } from '../src/renderer/bereiche/mahnungen/kern.js';

const firma = { name: 'Muster Hausdienst', inhaber: 'Max Muster', iban: 'DE00 1234 5678 9000 0000 00', bank: 'Musterbank', zahlungszielTage: 14, mahnFrist: 10, mahnGeb2: 5, mahnGeb3: 7.5 };
const R = (nr, datum, x = {}) => ({ nr, datum, status: 'versendet', objekt: 'Lindenallee 12', positionen: [], ...x });

test('Fälligkeit: eigenes Fälligkeitsdatum, sonst Tage der Rechnung, sonst Zahlungsziel der Firma', () => {
  assert.equal(faelligAm(R('a', '2026-11-01'), firma), '2026-11-15');
  assert.equal(faelligAm(R('a', '2026-11-01', { tage: 7 }), firma), '2026-11-08');
  assert.equal(faelligAm(R('a', '2026-11-01', { faellig: '2026-12-24' }), firma), '2026-12-24');
  assert.equal(plusTage('2026-12-25', 10), '2027-01-04'); assert.equal(tageZwischen('2026-12-01', '2026-12-17'), 16);
});

test('Überfällig: nur offene/versendete, keine Stornos, Abschlagsrechnungen getrennt, sortiert', () => {
  const L = [R('1', '2026-11-20'), R('2', '2026-10-01'), R('3', '2026-10-01', { status: 'bezahlt' }), R('4', '2026-10-01', { art: 'storno', status: 'offen' }),
    R('5', '2026-10-01', { abschlag: true }), R('6', '2026-12-10'), R('7', '2026-10-01', { status: 'entwurf' })];
  const { A, B } = ueberfaellig(L, firma, '2026-12-17');
  assert.deepEqual(A.map(i => i.nr), ['2', '1']); assert.deepEqual(B.map(i => i.nr), ['5']);
  assert.equal(istUeberfaellig(L[5], firma, '2026-12-17'), false);
});

test('Stufen und Gebühren', () => {
  const I = R('2026-11412', '2026-10-01', { mahnungen: [eintrag(1, '2026-11-01', 0, 'mail', 'a@b.de', '2026-10-20'), eintrag(2, '2026-11-20', 5, 'post', 'Post', '2026-11-05')] });
  assert.equal(naechsteStufe(R('x', '2026-10-01')), 1); assert.equal(naechsteStufe(I), 3);
  assert.equal(gebuehren(I), 5); assert.equal(gebuehren(I, 7.5), 12.5);
  const m = einstellungen(firma); assert.deepEqual(m, { frist: 10, geb2: 5, geb3: 7.5 });
  assert.equal(gebuehrFuer(1, m), 0); assert.equal(gebuehrFuer(3, m), 7.5);
  assert.equal(einstellungen({}).frist, 7);
  assert.equal(mahnName(I, 1), 'Zahlungserinnerung_2026-11412.pdf'); assert.equal(mahnName(I, 3), 'Letzte_Mahnung_2026-11412.pdf');
  assert.equal(STUFEN[2].t, '1. Mahnung');
});

test('Texte: Erinnerung gebührenfrei, letzte Mahnung nennt Vorschreiben, Summe mit Gebühren', () => {
  const I = R('2026-11412', '2026-10-01');
  const T1 = texte(I, 1, '2026-12-27', 0, { firma, kunde: { anrede: 'Sehr geehrte Frau Mustermann,' }, brutto: 142.8 });
  assert.equal(T1.betreff, 'Zahlungserinnerung zu Rechnung 2026-11412 – Muster Hausdienst');
  assert.match(T1.mail, /^Sehr geehrte Frau Mustermann,\n\nsicher ist es/);
  assert.match(T1.absaetze[0], /Rechnung Nr\. 2026-11412 vom 01\.10\.2026 – Lindenallee 12 über 142,80 €/);
  assert.match(T1.absaetze[1], /bis zum 27\.12\.2026 auf unser Konto \(IBAN DE00 1234 5678 9000 0000 00, Musterbank\)/);
  assert.match(T1.mail, /Mit freundlichen Grüßen\nMax Muster$/);
  I.mahnungen = [eintrag(1, '2026-11-01', 0, 'mail', '', '2026-10-20'), eintrag(2, '2026-11-20', 5, 'mail', '', '2026-11-05')];
  const T3 = texte(I, 3, '2026-12-27', 7.5, { firma, kunde: {}, brutto: 142.8 });
  assert.equal(T3.gesamt, 155.3);
  assert.match(T3.absaetze[0], /^trotz unserer Schreiben vom 20\.10\.2026 und 05\.11\.2026/);
  assert.match(T3.absaetze[1], /155,30 €.*Mahngebühr von 7,50 €\./);
  assert.match(T3.mail, /^Sehr geehrte Damen und Herren,/);
});
