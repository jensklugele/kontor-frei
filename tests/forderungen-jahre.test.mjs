// Offene Forderungen je Jahr: Es zählt der Leistungszeitraum, das laufende Jahr steht immer da, auch mit null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kacheln, leistungsjahr, belegAusZeile } from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';
import { filtern } from '../src/renderer/bereiche/rechnungen/kern.js';
const h = { heute: '2026-12-26' }, R = (nr, brutto, x) => ({ nr, brutto, status: 'versendet', art: 'einzelrechnung', datum: '2026-12-20', ...x });
const kurz = L => kacheln(L, h).offeneForderungen.jahre.map(j => [(j.bis ? '-' : '') + j.jahr, j.summe, j.anzahl]);
test('Jahr kommt aus dem Leistungszeitraum, sonst aus dem Rechnungsdatum', () => {
  assert.equal(leistungsjahr(R('a', 1, { von: '2027-01-01', bis: '2027-12-31' })), '2027'); assert.equal(leistungsjahr(R('b', 1, { von: '2025-11-01' })), '2025');
  assert.equal(leistungsjahr(R('c', 1, { von: '', bis: null })), '2026'); assert.equal(leistungsjahr({}), '');
  const b = belegAusZeile({ nr: 'd', status: 'versendet', art: null, doc: { datum: '2026-12-20', von: '2027-01-01', bis: '2027-12-31', positionen: [] } }); assert.equal(leistungsjahr(b), '2027');
});
test('Ein Jahr, zwei Jahre, drei Jahre, und die Summe bleibt immer gleich', () => {
  assert.deepEqual(kurz([R('1', 119)]), [['2026', 119, 1]]);
  const L = [R('1', 119.1), R('2', 238.2, { bis: '2027-12-31' }), R('3', 10, { datum: '2025-03-01' }), R('4', 5.5, { bis: '2027-06-30' })];
  assert.deepEqual(kurz(L), [['2025', 10, 1], ['2026', 119.1, 1], ['2027', 243.7, 2]]); assert.equal(kacheln(L, h).offeneForderungen.summe, 372.8);
});
test('Laufendes Jahr auf null bleibt sichtbar, mehr als drei Jahre werden unten zusammengefasst', () => {
  assert.deepEqual(kurz([R('1', 50, { bis: '2027-12-31' })]), [['2026', 0, 0], ['2027', 50, 1]]); assert.deepEqual(kurz([]), [['2026', 0, 0]]);
  assert.deepEqual(kurz([R('1', 1, { datum: '2023-01-01' }), R('2', 2, { datum: '2024-01-01' }), R('3', 4, { bis: '2027-12-31' })]), [['-2024', 3, 2], ['2026', 0, 0], ['2027', 4, 1]]);
});
test('Storno, Bezahltes und Entwürfe zählen nicht, die Liste zeigt genau dieselben Rechnungen', () => {
  const L = [R('1', 100), R('2', 100, { status: 'storniert' }), R('3', 100, { art: 'storno', status: 'offen' }), R('4', 100, { status: 'bezahlt' }), R('5', 100, { status: 'entwurf' }), R('6', 7, { bis: '2027-12-31' }), R('7', 3, { datum: '2024-05-05' })];
  assert.deepEqual(kurz(L), [['2024', 3, 1], ['2026', 100, 1], ['2027', 7, 1]]); const z = l => filtern(L, { status: 'unbezahlt', leistung: l }).map(i => i.nr);
  assert.deepEqual([z('2026'), z('2027'), z('-2025')], [['1'], ['6'], ['7']]); assert.equal(filtern(L, {}).length, 7);
});
