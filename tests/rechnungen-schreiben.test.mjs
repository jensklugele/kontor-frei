// Rechnungen schreiben: Regeln wie Kontor 2.2.4 (erfundene Daten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nrFuer, stornoNr, zaehlerNach, ustFuer, kat, neueRechnung, positionAusProdukt, pruefen, alsEntwurf, stornoAus, kopieAlsEntwurf, nummerGueltig, zeitraumOrdnen } from '../src/renderer/bereiche/rechnungen/schreiben.js';

const FIRMA = { naechsteNr: { 2026: 11417, 2027: 1059 }, naechsteStorno: { 2026: 1002 }, ust: { satz: 19 } };

test('Nummern: Zähler je Jahr, belegte Nummern werden übersprungen, Zähler nur nach oben', () => {
  assert.equal(nrFuer(FIRMA, new Set(), 2026), '2026-11417');
  assert.equal(nrFuer(FIRMA, new Set(['2027-1059', '2027-1060']), 2027), '2027-1061');
  assert.equal(nrFuer({}, new Set(), 2028), '2028-1001');
  assert.equal(nrFuer({ nummernFormat: 'R{JAHR}/{NR}' }, new Set(), 2026), 'R2026/1001');
  assert.equal(stornoNr(FIRMA, new Set(['ST-2026-1002']), 2026), 'ST-2026-1003');
  assert.deepEqual(zaehlerNach(FIRMA, '2026-11417', 2026), { 2026: 11418, 2027: 1059 });
  assert.equal(zaehlerNach(FIRMA, '2026-11000', 2026), null);
});

test('USt-Satz mit künftiger Änderung', () => {
  assert.equal(ustFuer(FIRMA, '2026-12-01'), 19);
  assert.equal(ustFuer({ ust: { satz: 19, neuSatz: 16, neuAb: '2027-07-01' } }, '2027-07-01'), 16);
  assert.equal(ustFuer({}, '2026-01-01'), 19);
});

test('Kategorien und Produkt → Position (Material/§ 35a)', () => {
  assert.equal(kat('Fahrzeugkosten An- und Abfahrt'), 'Fahrt / Anfahrt');
  assert.equal(kat('Siphon tauschen'), 'Sanitär');
  const m = positionAusProdukt({ text: 'Kleinmaterial', einheit: 'pauschal', ep: 12, art: 'material' });
  assert.equal(m.material, true); assert.equal(m.kategorie, 'Material');
  const a = positionAusProdukt({ text: 'Arbeitsstunde', einheit: 'Std.', ep: '55', art: 'arbeit' });
  assert.equal(a.material, false); assert.equal(a.ep, 55);
});

test('Neue Rechnung mit nächster Nummer, Prüfungen einfach und streng', () => {
  const E = neueRechnung(FIRMA, new Set(), '2026-12-17');
  assert.match(E.nr, /^E-\d{8}-/); assert.equal(E.status, 'entwurf'); // echte Nummer erst beim Festschreiben assert.equal(E.ustSatz, 19);
  assert.deepEqual(pruefen(E, false), ['Empfänger fehlt', 'keine Positionen']);
  E.empfaenger = ['Beispiel KG', 'Hauptstraße 1']; E.positionen = [{ text: 'X', menge: 1, ep: 0 }, { typ: 'kommentar', text: 'Hinweis' }];
  assert.deepEqual(pruefen(E, true), ['PLZ/Ort in der Anschrift fehlt', 'Position 1 ohne Preis']);
  E.empfaenger.push('04318 Leipzig'); E.positionen[0].ep = 10; E.bis = '2026-12-01'; E.von = '2026-12-05';
  assert.deepEqual(pruefen(E, true), ['Leistungszeitraum: „bis“ liegt vor „von“']);
  assert.deepEqual(pruefen(E, false), ['Leistungszeitraum: „bis“ liegt vor „von“']); // schon beim Speichern gesperrt
  assert.equal(zeitraumOrdnen(E), true); assert.equal(E.von, '2026-12-01'); assert.equal(E.bis, '2026-12-05');
  assert.deepEqual(pruefen(E, true), []); assert.equal(zeitraumOrdnen(E), false);
  assert.equal(nummerGueltig('2026-11417'), true); assert.equal(nummerGueltig('2026/1'), false);
});

test('Entwurf für die Datenbank: ohne Hilfsfelder, Jahr aus Datum, Kategorie gesetzt', () => {
  const d = alsEntwurf({ _neu: true, _orig: 'x', nr: ' 2027-1059 ', datum: '2027-01-02', jahr: 2026, positionen: [{ text: 'Winterdienst Januar', menge: 1, ep: 100 }] });
  assert.equal(d._neu, undefined); assert.equal(d.nr, '2027-1059'); assert.equal(d.jahr, 2027); assert.equal(d.positionen[0].kategorie, 'Winterdienst');
});

test('Storno und Kopie wie bisher', () => {
  const orig = { nr: '2026-11412', datum: '2026-12-10', von: '2026-12-01', bis: '2026-12-10', kdnr: '1001', empfaenger: ['A', '04103 Leipzig'], status: 'versendet', versendetAm: 'x', bezahltAm: 'y', festgeschrieben: { am: 'z' },
    positionen: [{ text: 'Arbeit', menge: 2, ep: 55, kategorie: 'K', fmt: [{ a: 0, z: 3, b: 1 }], material: false }], ustSatz: 19 };
  const s = stornoAus(orig, { nr: 'ST-2026-1002', grund: 'Doppelt', iso: '2026-12-17' });
  assert.equal(s.art, 'storno'); assert.equal(s.bezug.nr, '2026-11412'); assert.equal(s.positionen[0].fmt.length, 1); assert.equal(s.betreff, 'Stornorechnung zu Rechnung 2026-11412');
  const k = kopieAlsEntwurf(orig, { nr: '2026-11417', iso: '2026-12-17', firma: FIRMA });
  assert.equal(k.status, 'entwurf'); assert.equal(k.festgeschrieben, undefined); assert.equal(k.versendetAm, undefined); assert.equal(k.bezahltAm, undefined); assert.equal(k._neu, true);
});

test('Nummer erst beim Festschreiben: nach der höchsten festgeschriebenen, Entwürfe zählen nicht', async () => {
  const { naechsteFeste, nummerBauen, istEntwurfsId } = await import('../src/renderer/bereiche/rechnungen/schreiben.js');
  const F = { nummernFormat: '{JAHR}-{NR}', naechsteNr: { 2027: 1040 } };
  assert.equal(naechsteFeste(F, [{ nr: '2027-1031', status: 'offen' }, { nr: '2027-1035', status: 'entwurf' }], 2027), '2027-1032');
  assert.equal(naechsteFeste(F, [{ nr: '2027-1035', status: 'entwurf' }, { nr: '2027-1033', status: 'entwurf' }], 2027), '2027-1033');
  assert.equal(nummerBauen('RE-{JJ}{MONAT}-{NR5}', 2027, 32, '2027-03-05'), 'RE-2703-00032');
  assert.equal(istEntwurfsId('2027-1032'), false);
});

test('Alter Entwurf mit echter Nummer füllt seine Lücke, neue Entwürfe nicht', async () => {
  const { eigeneLuecke, naechsteFeste } = await import('../src/renderer/bereiche/rechnungen/schreiben.js');
  const F = { nummernFormat: '{JAHR}-{NR}' }; const z = [...Array(9)].map((_, i) => ({ nr: '2026-' + (11420 + i), status: i === 1 ? 'entwurf' : 'versendet' }));
  assert.equal(eigeneLuecke(F, z, '2026-11421', 2026), '2026-11421');
  assert.equal(naechsteFeste(F, z, 2026), '2026-11429');                                       // alle anderen zählen normal weiter
  const e = 'E-20261227-120000-ABC';
  assert.equal(eigeneLuecke(F, [...z, { nr: e, status: 'entwurf' }], e, 2026), null);           // neuer Entwurf
  assert.equal(eigeneLuecke(F, [...z, { nr: '2026-11435', status: 'entwurf' }], '2026-11435', 2026), null);   // zu hoch: sonst entstünde eine neue Lücke
  assert.equal(eigeneLuecke(F, z, '2026-11424', 2026), null);                                   // schon festgeschrieben
  assert.equal(eigeneLuecke(F, z, '2026-11421', 2027), null);                                   // Datum in anderes Jahr verschoben
  assert.equal(eigeneLuecke(F, z, '2026-11410', 2026), null);                                   // nicht gespeichert, nur eingetippt
  assert.equal(eigeneLuecke(F, [{ nr: '2026-1001', status: 'entwurf' }], '2026-1001', 2026), null);   // erste Rechnung des Jahres: normale Regel
});
