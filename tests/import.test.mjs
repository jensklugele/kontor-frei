// Import aus Sevdesk: Spalten raten, Kunden und Archiv-Rechnungen bauen (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, typRaten, zuordnungRaten, bauen, archivRechnung, deNum, deDate } from '../src/renderer/bereiche/import/kern.js';

test('Rechnungsliste', () => {
  const R = parseCSV('\uFEFFRechnungsnummer;Rechnungsdatum;Kunde;Betreff;Netto;Brutto;Status\n"RE 1001";01.03.2025;"WEG Muster; Hof";Hausmeister März;100,00;119,00;bezahlt\nRE-1002;2025-04-02;Erika;;1.000,00;;offen\n;;;;;;\nX;kein Datum;;;1;;\n'.replace(/^\uFEFF/, ''));
  assert.equal(typRaten(R[0], 'kunden'), 'rechnungen');
  const map = zuordnungRaten('rechnungen', R[0]); assert.equal(map.nr, 0); assert.equal(map.brutto, 5); assert.equal(map.netto, 4);
  const B = bauen('rechnungen', R.slice(1), map);
  assert.equal(B.length, 2);
  assert.deepEqual([B[0].nr, B[0].datum, B[0].kunde, B[0].satz], ['RE1001', '2025-03-01', 'WEG Muster; Hof', 19]);
  assert.equal(B[1].brutto, 1190);
  const d = archivRechnung({ ...B[0], nr: 'RE/1001' }, null, 'x.csv'); assert.equal(d.nr, 'RE-1001'); assert.equal(d.status, 'archiv'); assert.equal(d.positionen[0].ep, 100); assert.equal(d.jahr, 2025);
});

test('Kontakte', () => {
  const R = parseCSV('Kunden-Nr.,Organisation,Vorname,Nachname,Straße,PLZ,Ort,E-Mail\n1001,,Erika,Mustermann,Am Auensee 5,04159,Leipzig,erika@example.org\n');
  assert.equal(typRaten(R[0], 'rechnungen'), 'kunden');
  const B = bauen('kunden', R.slice(1), zuordnungRaten('kunden', R[0]));
  assert.deepEqual(B[0], { kdnr: '1001', name: 'Erika Mustermann', adresse: ['Erika Mustermann', 'Am Auensee 5', '04159 Leipzig'], email: 'erika@example.org' });
  assert.equal(deNum('1,234.50'), 1234.5); assert.equal(deDate('1.2.25'), '2025-02-01');
  assert.equal(deNum('1.500'), 1500); assert.equal(deNum('1.500 €'), 1500); assert.equal(deNum('-1.234.567'), -1234567);
  assert.equal(deNum('12.50'), 12.5); assert.equal(deNum('0.125'), 0.125);
});
