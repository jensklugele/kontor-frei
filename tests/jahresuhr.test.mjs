import test from 'node:test'; import assert from 'node:assert/strict';
import { rest, zeichen, aufteilung } from '../src/renderer/kern/jahresuhr.js'; import { ARTEN, artFuer } from '../src/renderer/kern/jahreswechsel.js';
test('Jahresuhr: zählt bis null, auch über Zeitumstellung und Schaltjahr', () => {
  assert.equal(zeichen(new Date(2026, 11, 31, 23, 59, 59), 'sekunden'), '00000001'); assert.equal(zeichen(new Date(2026, 11, 31, 23, 59, 59), 'uhr'), '00·0·00·00·01');
  assert.deepEqual(rest(new Date(2027, 0, 1)), { s: rest(new Date(2027, 0, 1)).s, tage: 365, h: 0, m: 0, sek: 0 }); assert.equal(rest(new Date(2028, 0, 1)).tage, 366);
  assert.equal(zeichen(new Date(2026, 11, 26, 18, 0, 0), 'uhr'), '00·5·06·00·00'); assert.equal(rest(new Date(2027, 6, 1, 12)).tage, 183);
});
test('Jahresuhr: Darstellung wechselt monatlich, Dezember mit Punkten, Januar in Sekunden', () => { assert.match(zeichen(new Date(2026, 11, 26)), /^\d\d·\d·\d\d·\d\d·\d\d$/); assert.match(zeichen(new Date(2027, 0, 5)), /^\d{8}$/); assert.match(zeichen(new Date(2027, 1, 5)), /^\d{3}·\d\d·\d\d·\d\d$/); });
test('Jahresuhr: Anteile ergeben zusammen das ganze Jahr', () => { const a = aufteilung(new Date(2026, 11, 26, 18), 360000); assert.equal(a.arbeit, 360000); assert.ok(Math.abs(a.arbeit + a.frei + a.uebrig - a.ganz) < 1); assert.equal(aufteilung(new Date(2027, 0, 1, 0, 0, 5), 999).arbeit, 5); });
test('Jahreswechsel: fünf Jahre hintereinander jedes Mal etwas anderes', () => { assert.equal(new Set([2027, 2028, 2029, 2030, 2031].map(artFuer)).size, ARTEN.length); });
