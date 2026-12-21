// Auswertung: Summen, Gruppierung, Stornos zählen nicht (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { auswerten } from '../src/renderer/bereiche/auswertung/umsatz.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));

test('Auswertung je Jahr', () => {
  const L = [
    { nr: '1', jahr: 2026, status: 'bezahlt', kdnr: '1001', empfaenger: ['WEG A'], ustSatz: 19, positionen: [{ text: 'Hausmeisterdienst', menge: 1, ep: 100, kategorie: 'Hausmeister' }] },
    { nr: '2', jahr: 2026, status: 'versendet', kdnr: '1002', empfaenger: ['WEG B'], ustSatz: 19, positionen: [{ text: 'Winterdienst', menge: 2, ep: 50, kategorie: 'Winterdienst' }, { text: 'Hausmeisterdienst', menge: 1, ep: 20, kategorie: 'Hausmeister' }] },
    { nr: '3', jahr: 2026, status: 'storniert', kdnr: '1001', ustSatz: 19, positionen: [{ text: 'x', menge: 1, ep: 999 }] },
    { nr: 'ST-1', jahr: 2026, art: 'storno', status: 'offen', kdnr: '1001', ustSatz: 19, positionen: [{ text: 'x', menge: 1, ep: 999 }] },
    { nr: '4', jahr: 2025, status: 'bezahlt', kdnr: '1001', ustSatz: 19, positionen: [{ text: 'x', menge: 1, ep: 7 }] }];
  const K = new Map([['1001', { verwaltung: 'Verwaltung Muster' }], ['1002', {}]]);
  const a = auswerten(L, K, '2026', HMS.calc);
  assert.equal(a.anzahl, 2); assert.equal(a.kunden, 2); assert.equal(a.netto, 220); assert.equal(Math.round(a.brutto * 100), 26180);
  assert.equal(Math.round(a.bezahlt * 100), 11900); assert.equal(Math.round(a.offen * 100), 14280);
  assert.deepEqual(a.nachKunde, [['WEG B', 120], ['WEG A', 100]]);
  assert.deepEqual(a.nachTaetigkeit, [['Hausmeister', 120], ['Winterdienst', 100]]);
  assert.deepEqual(a.nachVerwaltung.map(x => x[0]).sort(), ['Verwaltung Muster', '–']);
});
