// Mathematik: Kontor-Rechenkern gegen unabhängige Cent-Rechnung (ganze Zahlen) und gegen die E-Rechnung (XML).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js'));
vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const HMS = globalThis.HMS;
let seed = 12345; const zufall = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/* kaufmännisch runden in ganzen Hundertsteln-Cent, ohne Gleitkomma */
const rundCent = (zaehler, nenner) => { const neg = zaehler < 0; const a = Math.abs(zaehler); const q = Math.floor(a / nenner), r = a % nenner; const v = (2 * r >= nenner) ? q + 1 : q; return neg ? -v : v; };
const FIRMA = { name: 'Muster', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', ustid: 'DE000000000', steuernr: '232/000/00000', iban: 'DE02120300000000202051', email: 'a@b.de' };

test('Netto, USt, Brutto stimmen bei 20.000 Zufallsrechnungen auf den Cent', () => {
  for (let k = 0; k < 20000; k++) {
    const n = 1 + Math.floor(zufall() * 8); const pos = []; let nettoCent = 0;
    for (let i = 0; i < n; i++) {
      const epCent = Math.floor(zufall() * 50000) + 1;            // 0,01 € bis 500,00 €
      const mengeViertel = 1 + Math.floor(zufall() * 40);          // 0,25 bis 10,00
      pos.push({ text: 'Pos ' + i, ep: epCent / 100, menge: mengeViertel / 4, material: zufall() < .3 });
      nettoCent += rundCent(epCent * mengeViertel, 4);              // Zeilenbetrag auf Cent
    }
    const satz = zufall() < .8 ? 19 : 7;
    const c = HMS.calc({ positionen: pos, ustSatz: satz });
    const ustCent = rundCent(nettoCent * satz, 100);
    assert.equal(Math.round(c.netto * 100), nettoCent, 'Netto ' + k);
    assert.equal(Math.round(c.ust * 100), ustCent, 'USt ' + k);
    assert.equal(Math.round(c.brutto * 100), nettoCent + ustCent, 'Brutto ' + k);
    const a = HMS.arbeitskosten({ positionen: pos, ustSatz: satz });
    assert.equal(Math.round((a.netto + a.material) * 100), nettoCent, '§ 35a + Material = Netto ' + k);
  }
});

test('Schon festgeschriebene Rechnungen rechnen unverändert wie im gespeicherten XML', () => {
  const pos = [{ ep: 0.29, menge: 7.5 }];
  assert.equal(HMS.calc({ positionen: pos, festgeschrieben: { am: '2026-12-01' } }).netto, 2.17);        // alte Rundung bleibt
  assert.equal(HMS.calc({ positionen: pos, festgeschrieben: { am: '2026-12-20' }, rundung: 2 }).netto, 2.18);
  assert.equal(HMS.calc({ positionen: pos }).netto, 2.18);                                               // Entwurf / neu: richtig
  assert.equal(HMS.calc({ positionen: [{ ep: 45.5, menge: 0.25 }] }).netto, 11.38);
});

test('Kommentarzeilen zählen nicht, Abschlag ist ein Zwölftel', () => {
  const c = HMS.calc({ positionen: [{ text: 'A', ep: 100, menge: 12 }, { typ: 'kommentar', text: 'x', ep: 999, menge: 9 }], ustSatz: 19, abschlag: true });
  assert.deepEqual([c.netto, c.ust, c.brutto, c.abschlag], [1200, 228, 1428, 119]);
});

test('Typische Hausmeister-Beträge (Grenzfälle beim Runden)', () => {
  const t = (pos, erwartet) => { const c = HMS.calc({ positionen: pos, ustSatz: 19 }); assert.deepEqual([c.netto, c.ust, c.brutto], erwartet); };
  t([{ ep: 55, menge: 3 }, { ep: 45.5, menge: 1 }, { ep: 189, menge: 1 }], [399.5, 75.91, 475.41]);   // 75,905 → 75,91
  t([{ ep: 0.1, menge: 3 }], [0.3, 0.06, 0.36]);                                                       // 0,1 × 3 ohne Gleitkommafehler
  t([{ ep: 1.005, menge: 1 }], [1.01, 0.19, 1.2]);
  t([{ ep: 33.33, menge: 0.75 }], [25, 4.75, 29.75]);                                                  // 24,9975 → 25,00
});

test('E-Rechnung (XML) hat dieselben Beträge wie die PDF-Rechnung', () => {
  for (let k = 0; k < 300; k++) {
    const pos = Array.from({ length: 1 + Math.floor(zufall() * 6) }, (_, i) => ({ text: 'Leistung ' + i, ep: (Math.floor(zufall() * 30000) + 1) / 100, menge: (1 + Math.floor(zufall() * 20)) / 4, einheit: 'Std.' }));
    const inv = { nr: '2027-' + (1000 + k), datum: '2027-01-08', von: '2027-01-05', bis: '2027-01-05', kdnr: '1001', empfaenger: ['Muster GmbH', 'Weg 2', '04109 Leipzig'], ustSatz: 19, positionen: pos };
    const c = HMS.calc(inv); const x = HMS.xrechnung(inv, FIRMA, { email: 'k@b.de' });
    const kopf = (/<ram:SpecifiedTradeSettlementHeaderMonetarySummation>([\s\S]*?)<\/ram:SpecifiedTradeSettlementHeaderMonetarySummation>/.exec(x) || [])[1] || '';
    const wert = tag => { const m = new RegExp('<ram:' + tag + '[^>]*>([-0-9.]+)<').exec(kopf); return m ? Number(m[1]) : NaN; };
    assert.equal(wert('LineTotalAmount'), c.netto, 'Summe Positionen ' + k);
    assert.equal(wert('TaxBasisTotalAmount'), c.netto, 'Netto ' + k);
    assert.equal(wert('TaxTotalAmount'), c.ust, 'USt ' + k);
    assert.equal(wert('GrandTotalAmount'), c.brutto, 'Brutto ' + k);
    assert.equal(wert('DuePayableAmount'), c.brutto, 'Zahlbetrag ' + k);
    const zeilen = [...x.matchAll(/<ram:SpecifiedTradeSettlementLineMonetarySummation>\s*<ram:LineTotalAmount>([-0-9.]+)</g)].map(m => Number(m[1]));
    assert.equal(Math.round(zeilen.reduce((s, v) => s + v, 0) * 100), Math.round(c.netto * 100), 'Zeilen = Netto ' + k);
  }
});
