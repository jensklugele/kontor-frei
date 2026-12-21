import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { sicherungsName, huelle, faellig, datevDatei, jahresordner } from '../src/renderer/bereiche/sicherung/kern.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js'));
vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-datev.js'), 'utf8'));

test('Dateiname und Hülle wie die Sicherungen in D:\\kontor\\Sicherungen', () => {
  assert.equal(sicherungsName(new Date(2026, 11, 16, 21, 40)), 'Kontor-Sicherung_2026-12-16_2140.json.gz');
  assert.deepEqual(Object.keys(huelle({ format: 'x' })), ['kontor', 'erstellt', 'daten']);
  assert.equal(jahresordner(2026), 'Rechnungen 2026');
});
test('Tagessicherung fällig nach 20 Stunden', () => {
  const jetzt = Date.parse('2026-12-17T08:00:00Z');
  assert.equal(faellig(null, jetzt), true); assert.equal(faellig('2026-12-17T07:00:00Z', jetzt), false); assert.equal(faellig('2026-12-16T11:00:00Z', jetzt), true);
});
test('DATEV: nur festgeschriebene Belege, Probe mit Entwürfen, Windows-1252', () => {
  const liste = [{ nr: '2026-1', jahr: 2026, status: 'offen', datum: '2026-12-10', kdnr: '1', positionen: [{ text: 'A', menge: 1, ep: 100 }], festgeschrieben: { am: '2026-12-10T10:00:00Z' } },
    { nr: '2026-2', jahr: 2026, status: 'entwurf', datum: '2026-12-11', kdnr: '1', positionen: [{ text: 'Ä', menge: 1, ep: 50 }] }];
  const f = datevDatei(globalThis.HMS_DATEV, globalThis.HMS.calc, { liste, kunden: [{ kdnr: '1', debitor: '10253' }], firma: { datev: { berater: '1234567', mandant: '12345' } }, jahr: 2026 });
  const p = datevDatei(globalThis.HMS_DATEV, globalThis.HMS.calc, { liste, kunden: [], firma: {}, jahr: 2026, probe: true });
  assert.ok(f.zeilen >= 1); assert.ok(p.zeilen > f.zeilen); assert.match(f.text, /^"EXTF";700/); assert.match(f.text, /10253/);
  assert.ok(f.bytes instanceof Uint8Array); assert.equal(f.bytes.some(b => b > 0xff), false);
});
