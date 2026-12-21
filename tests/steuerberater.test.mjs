// Steuerberater-Unterlagen: Teilleistungen, Zahlungen, offene Posten, CSV (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { zeitraum, monatVorschlag, monate, posten, daten, csv, zeile, KOPF, vermerk } from '../src/renderer/bereiche/steuerberater/kern.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const calc = HMS.calc;
const L = [
  { nr: '2026-1', jahr: 2026, datum: '2026-03-10', status: 'bezahlt', bezahltAm: '2026-03-20', ustSatz: 19, positionen: [{ text: 'A', menge: 1, ep: 100 }] },
  { nr: '2026-2', jahr: 2026, datum: '2026-01-02', von: '2026-01-01', bis: '2026-12-31', art: 'jahresrechnung', abschlag: true, status: 'versendet', ustSatz: 19, positionen: [{ text: 'Pauschale', menge: 12, ep: 100 }] },
  { nr: '2026-3', jahr: 2026, datum: '2026-03-15', status: 'storniert', storniertDurch: 'ST-2026-1', ustSatz: 19, positionen: [{ text: 'B', menge: 1, ep: 50 }] },
  { nr: 'ST-2026-1', jahr: 2026, datum: '2026-03-16', art: 'storno', status: 'offen', bezug: { nr: '2026-3' }, ustSatz: 19, positionen: [{ text: 'B', menge: 1, ep: 50 }] },
  { nr: '2026-4', jahr: 2026, datum: '2026-03-30', status: 'entwurf', ustSatz: 19, positionen: [{ text: 'C', menge: 1, ep: 999 }] }];

test('Zeitraum und Vorschlag', () => {
  assert.deepEqual(zeitraum('monat', '2026-02'), { von: '2026-02-01', bis: '2026-02-28', label: '2026-02', titel: 'Monatsübersicht Februar 2026', jahr: 2026 });
  assert.equal(zeitraum('jahr', '2026').bis, '2026-12-31');
  assert.equal(monatVorschlag(new Date(2026, 11, 10)), '2026-11'); assert.equal(monatVorschlag(new Date(2026, 11, 17)), '2026-12');
  assert.equal(monate(L[1]).length, 12);
});

test('März 2026: Einzelrechnung, 1/12 Jahresrechnung, Storno-Paar, keine Entwürfe', () => {
  const Z = zeitraum('monat', '2026-03'); const D = daten(L, Z.von, Z.bis, calc);
  assert.deepEqual(D.R.map(p => p.i.nr), ['2026-2', '2026-1', '2026-3', 'ST-2026-1']);
  const t = D.R[0]; assert.equal(t.b, 119); assert.equal(t.anteil, 'Teilleistung 03/2026 (3/12)');
  assert.equal(D.R[3].b, -59.5);
  assert.equal(Math.round(D.sR.b * 100), 11900 + 11900 + 5950 - 5950);
  assert.deepEqual(D.Z.map(p => p.i.nr), ['2026-1']);
  assert.deepEqual(D.OP.map(p => p.i.nr), ['2026-2'], 'storniert und Storno sind keine offenen Posten');
  assert.deepEqual(D.belege.map(i => i.nr), ['2026-1', '2026-3', 'ST-2026-1']);
  const j = daten(L, '2026-01-01', '2026-12-31', calc); const summe = j.R.filter(p => p.i.nr === '2026-2').reduce((s, p) => s + p.b, 0);
  assert.equal(Math.round(summe * 100), 142800, 'Teilleistungen ergeben genau den Rechnungsbetrag');
});

test('CSV und Vermerke', () => {
  const D = daten(L, '2026-03-01', '2026-03-31', calc);
  const c = csv([KOPF].concat(D.R.map(zeile))); assert.ok(c.startsWith('\uFEFFBeleg-Nr.;Art;'));
  assert.match(c, /ST-2026-1;Storno;16\.03\.2026;16\.03\.2026;voll;;;;;;-50,00;19;-9,50;-59,50;Storno \(festgeschrieben\);;2026-3;Storno zu 2026-3/);
  assert.equal(vermerk(L[2]), 'storniert durch ST-2026-1');
  assert.equal(csv([['a;b', 'x"y']]), '\uFEFF"a;b";"x""y"');
});
