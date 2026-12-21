// Startseite (Cockpit): Meilensteine, Zu erledigen, Zuletzt, KW, Zeitkonto – nur erfundene Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/renderer/bereiche/start/cockpit-kern.js';
const calc = i => ({ netto: i.netto || 0 });
const R = (nr, status, netto, jahr, x = {}) => ({ nr, status, netto, jahr, ...x });

test('Meilensteine zählen nur festgeschriebene Rechnungen, frühere Jahre ergänzen', () => {
  const L = [R('a', 'entwurf', 999, 2026), R('b', 'bezahlt', 6000, 2026), R('c', 'versendet', 5000, 2026), R('d', 'storniert', 7000, 2026), R('e', 'offen', -100, 2026, { art: 'storno' }), R('f', 'archiv', 1000, 2025)];
  const st = K.medStand(L, { 2024: 50000, 2025: 9999 }, calc);
  assert.equal(st.anzahl, 3); assert.equal(st.pj['2026'], 11000); assert.equal(st.pj['2025'], 1000, 'eigene Rechnungen gehen vor Eintrag'); assert.equal(st.pj['2024'], 50000);
  assert.equal(st.umsatz, 62000); assert.equal(st.jahr, 50000); assert.ok(!st.jahreR.has('2024'));
  assert.deepEqual(K.medErreicht(st).sort(), ['r1', 'u10', 'u50'].sort());
});
test('neue Medaillen: beim ersten Mal keine Feier, danach nur die neuen', () => {
  const st = K.medStand([R('a', 'bezahlt', 12000, 2026)], {}, calc);
  assert.deepEqual(K.medNeu(st, null), []); assert.deepEqual(K.medNeu(st, ['r1']), ['u10']); assert.deepEqual(K.medNeu(st, ['r1', 'u10']), []);
});
test('Zu erledigen und Zuletzt bearbeitet', () => {
  const L = [R('1', 'entwurf', 0, 2026, { datum: '2026-12-01' }), R('2', 'offen', 0, 2026, { _festAm: '2026-12-10T10:00:00Z' }), R('3', 'versendet', 0, 2026, { versendetAm: '2026-12-15T08:00:00Z', versandArt: 'post' }), R('4', 'offen', 0, 2026, { art: 'storno' })];
  assert.deepEqual(K.zuErledigen(L, { druckOffen: 2, istPost: i => i.versandArt === 'post' }), { entwuerfe: 1, unversendet: 1, post: 1, druckOffen: 2 });
  assert.deepEqual(K.zuletzt(L, 3).map(i => i.nr), ['3', '2', '1']);
});
test('Begrüßung und Kalenderwoche', () => {
  assert.equal(K.gruss(8), 'Guten Morgen'); assert.equal(K.gruss(14), 'Guten Tag'); assert.equal(K.gruss(20), 'Guten Abend');
  assert.equal(K.kw(new Date(2026, 11, 17)), 51); assert.equal(K.kw(new Date(2027, 0, 1)), 53); assert.equal(K.kw(new Date(2027, 0, 4)), 1);
});
test('Zeitkonto: Monat, Tage, Schnitt, CSV mit Semikolon und BOM', () => {
  const E = [{ start: '2026-12-16T08:00:00+01:00', ende: '2026-12-16T09:30:00+01:00', sek: 5400, quelle: 'automatisch' }, { start: '2026-12-16T13:00:00+01:00', ende: '2026-12-16T13:30:00+01:00', sek: 1800, quelle: 'manuell' },
    { start: '2026-12-17T07:00:00+01:00', ende: null, sek: 3600, quelle: 'automatisch' }, { start: '2026-11-30T10:00:00+01:00', ende: '2026-11-30T11:00:00+01:00', sek: 3600, quelle: 'manuell' }];
  assert.deepEqual(K.monate(E), ['2026-12', '2026-11']);
  const z = K.zeitkontoMonat(E, '2026-12'); assert.equal(z.M.length, 3); assert.equal(z.tage, 2); assert.equal(z.ges, 10800); assert.equal(z.schnitt, 5400);
  assert.equal(K.hms(5400), '01:30:00'); assert.equal(K.hm(5400), '1 h 30 min'); assert.equal(K.dez(1.5), '1,50');
  const c = K.zeitkontoCsv(z.M); assert.ok(c.startsWith('\ufeffDatum;Beginn;Ende')); assert.ok(c.includes('16.12.2026;08:00;09:30;01:30:00;1,50;automatisch')); assert.ok(c.includes(';läuft;'));
});
