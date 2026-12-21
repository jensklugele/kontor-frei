import { test } from 'node:test';
import assert from 'node:assert/strict';
import { satzZuAusdruck, zahlwort, uebernahmeZiel } from '../src/renderer/kern/sprechrechnen.js';
import { rechne } from '../src/renderer/kern/rechner.js';
const r = t => rechne(satzZuAusdruck(t));
test('Zahlwörter', () => { assert.equal(zahlwort('fünfundfünfzig'), 55); assert.equal(zahlwort('zweitausenddreihundertfünfundvierzig'), 2345); assert.equal(zahlwort('einhundert'), 100); assert.equal(zahlwort('neunzehn'), 19); assert.equal(zahlwort('dreihunderttausend'), 300000); assert.equal(zahlwort('Haus'), null); });
test('gesprochene Aufgaben', () => {
  assert.equal(r('zwölf mal fünfundfünfzig plus neunzehn Prozent'), 785.4);
  assert.equal(r('6 mal 55 plus 8 mal 20 plus 19 Prozent'), 583.1);
  assert.equal(r('19 Prozent von 1.250'), 237.5);
  assert.equal(r('brutto von 840'), 999.6);
  assert.equal(r('netto von 1190'), 1000);
  assert.equal(r('was ist hundert plus Mehrwertsteuer'), 119);
  assert.equal(r('3 Stunden à 55 Euro plus 45,50'), 210.5);
  assert.equal(r('vierzig geteilt durch acht'), 5);
  assert.equal(r('zwölf komma fünf mal zwei'), 25);
});
test('Übernahme-Ziel', () => { assert.equal(uebernahmeZiel('übernimm das als Preis'), 'ep'); assert.equal(uebernahmeZiel('trag das als Menge ein'), 'menge'); assert.equal(uebernahmeZiel('zwölf mal drei'), null); });
