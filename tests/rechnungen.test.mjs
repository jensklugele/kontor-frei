// Rechnungen: Liste/Filter wie 2.2.4 und der unverändert übernommene Rechenkern (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { filtern, summen, jahre, statusText, dateiname, sgn } from '../src/renderer/bereiche/rechnungen/kern.js';

const require = createRequire(import.meta.url);
const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js'));
vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-datev.js'), 'utf8'));
const HMS = globalThis.HMS;

const L = [
  { nr: '2026-11412', jahr: 2026, status: 'versendet', objekt: 'Lindenallee 12', empfaenger: ['WEG Lindenallee 12'], kdnr: '1001', ustSatz: 19, positionen: [{ text: 'Arbeitsstunde', menge: 2, ep: 55 }, { text: 'Kleinmaterial', menge: 1, ep: 12, material: true }, { typ: 'kommentar', text: 'Hinweis' }] },
  { nr: '2026-11413', jahr: 2026, status: 'entwurf', objekt: 'Parkstraße 7', empfaenger: ['Beispiel KG'], positionen: [{ text: 'Anfahrt', menge: 1, ep: 45.5 }] },
  { nr: 'ST-2026-1001', jahr: 2026, art: 'storno', status: 'offen', objekt: 'Lindenallee 12', positionen: [{ text: 'Arbeitsstunde', menge: 1, ep: 55 }] },
  { nr: '2027-1059', jahr: 2027, status: 'offen', objekt: 'Am Auensee 5', abschlag: true, positionen: [{ text: 'Hausmeister', menge: 12, ep: 100 }] }
];

test('Kern: Netto, USt, Brutto, Abschlag, Kommentarzeilen ohne Betrag', () => {
  const c = HMS.calc(L[0]);
  assert.deepEqual([c.netto, c.ust, c.brutto], [122, 23.18, 145.18]);
  assert.equal(c.pos.length, 2); assert.equal(c.alle.length, 3);
  assert.equal(HMS.calc(L[3]).abschlag, 119);
});

test('Kern: § 35a – Material wird herausgerechnet', () => {
  const a = HMS.arbeitskosten(L[0]);
  assert.deepEqual([a.netto, a.material, a.brutto], [110, 12, 130.9]);
});

test('Kern: XRechnung enthält Nummer, Summe und EN-16931-Kennung', () => {
  const x = HMS.xrechnung({ ...L[0], datum: '2026-12-10', von: '2026-12-01', bis: '2026-12-10' }, { name: 'Muster GmbH', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', ustid: 'DE000000000', iban: 'DE02120300000000202051', email: 'a@b.de' }, { email: 'k@b.de' });
  assert.match(x, /2026-11412/); assert.match(x, /145\.18/); assert.match(x, /en16931/i);
});

test('Liste: Filter Jahr/Status/Suche, Sortierung, Summen mit Storno negativ', () => {
  assert.deepEqual(jahre(L), ['2027', '2026']);
  assert.equal(filtern(L, { jahr: '2026' }).length, 3);
  assert.deepEqual(filtern(L, { status: 'unbezahlt' }).map(i => i.nr), ['2026-11412', '2027-1059']);   // seit 3.2.55: ein Stornobeleg ist nie offen
  assert.ok(filtern(L, { status: 'storniert' }).some(i => i.nr === 'ST-2026-1001'));
  assert.equal(filtern(L, { q: 'park' })[0].nr, '2026-11413');
  const s = summen(filtern(L, { jahr: '2026' }), HMS.calc);
  assert.equal(Math.round(s.brutto * 100) / 100, 145.18 + 54.15 - 65.45);
  assert.equal(s.entwuerfe, 1);
  assert.equal(sgn(L[2]), -1);
});

test('Statustexte und Dateinamen wie bisher', () => {
  assert.equal(statusText(L[2]), 'Storno, erledigt');
  assert.equal(statusText({ status: 'versendet', versandArt: 'post' }), '✉ Per Post');
  assert.equal(dateiname({ nr: '2026-11412', objekt: 'Lindenallee 12 / Hof' }), 'Rechnung_2026-11412_Lindenallee_12_Hof');
  assert.equal(dateiname(L[2]), 'Storno_ST-2026-1001_Lindenallee_12');
});

test('DATEV-Kern ist geladen', () => { assert.equal(typeof globalThis.HMS_DATEV.csv, 'function'); });
