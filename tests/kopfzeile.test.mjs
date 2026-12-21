// Schnellsuche in der Kopfzeile – erfundene Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { suchtreffer } = await import('../src/renderer/kern/kopfzeile.js').catch(async () => {
  // oberflaeche.js braucht kein DOM für esc – direkter Import reicht
  throw new Error('Import fehlgeschlagen');
});
const R = [{ nr: '2026-90001', objekt: 'Musterstraße 1', empfaenger: ['Hausverwaltung Beispiel GmbH'], status: 'bezahlt' }, { nr: '2026-90002', objekt: 'Am Auensee 5', empfaenger: ['Frau Erika Mustermann'], status: 'entwurf' }];
const K = [{ kdnr: '1003', name: 'Frau Erika Mustermann', objekte: ['Am Auensee 5'] }, { kdnr: '1001', name: 'Hausverwaltung Beispiel GmbH', verwaltung: '' }];
test('Kunden zuerst, dann Rechnungen; mehrere Wörter müssen alle passen', () => {
  const T = suchtreffer('auensee', R, K);
  assert.deepEqual(T.map(t => t.art + ':' + t.id), ['kunde:1003', 'rechnung:2026-90002']);
  assert.match(T[1].unter, /Entwurf/);
  assert.deepEqual(suchtreffer('muster straße', R, K).map(t => t.id), ['2026-90001']);
  assert.deepEqual(suchtreffer('9000', R, K).map(t => t.id), ['2026-90002', '2026-90001']);
  assert.deepEqual(suchtreffer('a', R, K), []);
});
