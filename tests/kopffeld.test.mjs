// Kopffeld der Rechnung: nichts überlappt; Entwürfe zeigen „Entwurf“; nur die Mitte des Fensters rollt.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import { createRequire } from 'node:module';
const R = new URL('../src/renderer/', import.meta.url); const lies = p => fs.readFileSync(new URL(p, R), 'utf8');
const { jsPDF } = createRequire(import.meta.url)('../src/renderer/public/vendor/jspdf.umd.min.js');
const g = { console, TextEncoder, crypto: globalThis.crypto, jspdf: { jsPDF } }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(lies('public/rechenkern/hms-kern.js'), g);
const inv = (nr, x = {}) => ({ nr, art: 'jahresrechnung', status: 'entwurf', jahr: 2027, datum: '2027-01-02', von: '2027-01-01', bis: '2027-12-31', kdnr: '1', abschlag: true, ustSatz: 19, empfaenger: ['Muster GmbH'], objektadresse: 'Musterplatz 5, 04109 Leipzig', betreff: 'Jahresrechnung für Hausbetreuung', positionen: [{ text: 'Reinigung', menge: 12, einheit: 'Monat', ep: 10 }], ...x });
/* Alle Texte des Kopffelds mit Lage und Breite mitschreiben */
function kopffeld(I) {
  const T = []; class D extends jsPDF { constructor(o) { super(o); const t = this.text.bind(this); this.text = (s, x, y, o2) => { [].concat(s).forEach((z, i) => T.push({ s: String(z), x, y: y + i * 4, b: this.getTextWidth(String(z)), re: !!(o2 && o2.align) })); return t(s, x, y, o2); }; } }
  const f = { name: 'Muster', inhaber: 'M. Muster', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', iban: '', zahlungszielTage: 14 };
  g.HMS.pdf.length >= 0 && g.HMS.pdf(D, I, f, {}); return T;
}
for (const [name, I] of [['Entwurf', inv('E-20270102-150100-S29')], ['fertige Nummer', inv('2027-1060')], ['lange eigene Nummer', inv('RE-HAUSBETREUUNG-2027-000123')], ['langes Objekt', inv('2027-1060', { objektadresse: 'Wilhelminenhofstraße-Hinterhaus 126-128 Seitenflügel links, 04109 Leipzig' })]])
  test('Kopffeld ohne Überlappung: ' + name, () => {
    const T = kopffeld(I); const nr = T.find(t => t.s === 'RECHNUNGS-NR.'), zr = T.find(t => t.s === 'LEISTUNGSZEITRAUM'), ob = T.find(t => t.s === 'OBJEKT'); assert.ok(nr && zr && ob);
    for (const t of T.filter(t => !t.re && t.y > nr.y && t.y < nr.y + 13)) { const grenze = t.x < zr.x ? zr.x : t.x < ob.x ? ob.x : 200; assert.ok(t.x + t.b <= grenze, `${t.s} reicht bis ${(t.x + t.b).toFixed(1)}, Grenze ${grenze}`); }
    assert.equal(T.some(t => /E-2027/.test(t.s)), false); if (name === 'Entwurf') assert.ok(T.some(t => t.s === 'Entwurf'));
  });
test('nur die Mitte rollt, das Fenster selbst nie', () => { const css = lies('styles/rahmen.css'); assert.match(css, /html, body \{ overflow: hidden; \}/); assert.match(css, /main \{ position: relative; overflow-y: auto/); });
test('Storno-Schriftzug ist schwarz-weiß', () => assert.doesNotMatch(lies('kern/pdf.js'), /rgb\(0\.80, 0\.07, 0\.12\)/));
test('Betragstafel: Netto links, Brutto rechts, Monatsbeträge, Storno mit Minus', async () => {
  const { betragsTafel } = await import('../src/renderer/bereiche/rechnungen/kern.js'); const z = v => v.toFixed(2);
  const h = betragsTafel({ netto: 4920, ust: 934.8, brutto: 5854.8, satz: 19, abschlag: 487.9 }, z, { monat: true });
  assert.ok(h.indexOf('4920.00') < h.indexOf('5854.80')); assert.match(h, /je Monat 410\.00/); assert.match(h, /je Monat 487\.90/); assert.match(h, /der kleinere Betrag[\s\S]*der größere Betrag/);
  assert.match(betragsTafel({ netto: 10, ust: 1.9, brutto: 11.9, satz: 19 }, z, { g: -1 }), /-11\.90/);
});
test('Netto-/Bruttoansicht: Auswertung folgt, Steuerhinweis rechnet richtig', async () => {
  const { auswerten } = await import('../src/renderer/bereiche/auswertung/umsatz.js'); const { witz, sicht } = await import('../src/renderer/kern/sicht.js');
  const L = [{ jahr: 2027, status: 'offen', kdnr: '1', empfaenger: ['A'], positionen: [{ text: 'Reinigung', menge: 1, ep: 100 }], ustSatz: 19 }]; const calc = g.HMS.calc;
  assert.equal(auswerten(L, new Map(), '2027', calc).nachKunde[0][1], 100); assert.equal(auswerten(L, new Map(), '2027', calc, 'brutto').nachKunde[0][1], 119); assert.equal(Math.round(auswerten(L, new Map(), '2027', calc, 'brutto').nachTaetigkeit[0][1]), 119);
  assert.equal(sicht(), 'netto'); const t = witz({ netto: 4920, ust: 934.8, brutto: 5854.8, satz: 19 }).replace(/\s/g, ' '); assert.match(t, /5\.854,80 € brutto kriegt es 934,80 €/); assert.match(t, /Dir bleiben 4\.920,00 €/);
});
