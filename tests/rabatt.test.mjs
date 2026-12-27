// Rabatt festschreiben, E-Rechnung mit Minuszeile, Kleinunternehmer (0 %), Rückfallrundung (erfundene Daten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { pruefen, stornoAus } from '../src/renderer/bereiche/rechnungen/schreiben.js';
import { positionAusSatz, nachrechnen } from '../src/renderer/bereiche/rechnungen/saetze.js';
import { bruttoVon } from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const HMS = globalThis.HMS;
const F = { name: 'Muster', inhaber: 'M. Muster', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', ustid: 'DE123456788', steuernr: '1/2/3', iban: 'DE02120300000000202051', email: 'a@b.de', tel: '0341 1' };
const E = (wert, basis = 'alle', x = {}) => { const e = { nr: 'R-1', datum: '2026-12-01', von: '2026-12-01', bis: '2026-12-01', kdnr: '1', empfaenger: ['Frau Beispiel', 'Weg 2', '04109 Leipzig'], email: 'x@y.de', ustSatz: 19,
  positionen: [{ text: 'Arbeit', menge: 2, einheit: 'Std.', ep: 50, material: false, art: 'arbeit' }, { text: 'Material', menge: 1, einheit: 'Stk.', ep: 100, material: true }, positionAusSatz({ art: 'rabatt', text: 'Rabatt', wert, basis })], ...x }; nachrechnen(e, HMS.istMaterial); return e; };

test('Rechnung mit Rabatt lässt sich festschreiben und stornieren', () => {
  const e = E(10); assert.equal(e.positionen[2].ep, -20); assert.deepEqual(pruefen(e, true), []);
  assert.deepEqual(pruefen(stornoAus(e, { nr: 'ST-1', iso: '2026-12-02' }), true), []);
});
test('Fehlender Preis, Minuspreis von Hand und negative Summe werden weiter abgewiesen', () => {
  const e = E(10); e.positionen[0].ep = 0; assert.match(pruefen(e, true).join(), /Position 1 ohne Preis/);
  const m = E(10); m.positionen[0].ep = -5; assert.match(pruefen(m, true).join(), /Position 1 hat einen Minuspreis/);
  const z = E(150); assert.match(pruefen(z, true).join(), /Rechnungsbetrag ist negativ/);
  const l = E(10, 'arbeit'); l.positionen.shift(); nachrechnen(l, HMS.istMaterial); assert.match(pruefen(l, true).join(), /ergibt 0,00/);
});
test('E-Rechnung: kein negativer Einzelpreis, Zeilensumme stimmt, auch im Storno', () => {
  const zahlen = x => ({ ep: [...x.matchAll(/<ram:ChargeAmount>([^<]+)/g)].map(m => Number(m[1])), mg: [...x.matchAll(/<ram:BilledQuantity[^>]*>([^<]+)/g)].map(m => Number(m[1])), z: [...x.matchAll(/<ram:LineTotalAmount>([^<]+)/g)].map(m => Number(m[1])) });
  for (const [inv, g] of [[E(10), 1], [stornoAus(E(10), { nr: 'ST-1', iso: '2026-12-02' }), -1]]) {
    const a = zahlen(HMS.xrechnung(inv, F, {})); assert.deepEqual(a.ep, [50, 100, 20]); assert.deepEqual(a.mg, [2 * g, g, -g]); assert.deepEqual(a.z, [100 * g, 100 * g, -20 * g, 180 * g]);
  }
});
test('§ 35a: Rabatt auf alles mindert Arbeit und Material anteilig, Rabatt auf Arbeit nur die Arbeit', () => {
  assert.equal(HMS.arbeitskosten(E(10)).netto, 90); assert.equal(HMS.arbeitskosten(E(10, 'arbeit')).netto, 90); assert.equal(HMS.arbeitskosten(E(10)).material, 90); assert.equal(HMS.arbeitskosten(E(10, 'arbeit')).material, 100);
});
test('Kleinunternehmer (0 %): Kategorie E mit Begründung, leere USt-IdNr. entfällt; bei 19 % bleibt alles bei S', () => {
  const x = HMS.xrechnung(E(10, 'alle', { ustSatz: 0 }), { ...F, ustid: '' }, {});
  assert.doesNotMatch(x, /CategoryCode>S</); assert.match(x, /<ram:ExemptionReason>[^<]*§ 19 UStG/); assert.doesNotMatch(x, /schemeID="VA"/);
  const n = HMS.xrechnung(E(10), F, {}); assert.doesNotMatch(n, /CategoryCode>E<|ExemptionReason/); assert.match(n, /schemeID="VA">DE123456788/);
});
test('Rückfallrundung ohne Rechenkern: gleich wie der Kern', () => {
  const alle = [0.29, 1.005, 2.675, 0.145].map(ep => ({ positionen: [{ ep, menge: 7.5 }], ustSatz: 19 })); const mit = alle.map(bruttoVon);
  const h = globalThis.HMS; globalThis.HMS = undefined; try { assert.deepEqual(alle.map(bruttoVon), mit); } finally { globalThis.HMS = h; }
});
