// Umschalten Einzelrechnung ↔ Jahresrechnung – erfundene Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { monate, alsJahresrechnung, alsEinzelrechnung, jahrNachfuehren, jahrHinweis, eigeneTexte } from '../src/renderer/bereiche/rechnungen/jahr.js';
import { neueRechnung, alsEntwurf } from '../src/renderer/bereiche/rechnungen/schreiben.js';
const F = { titelJahresrechnung: 'Jahresrechnung Muster', einleitung: 'Vorgabe.' };
const neu = (x = {}) => ({ ...neueRechnung(F, new Set(), '2027-03-10'), positionen: [{ text: 'A', menge: 1, einheit: 'Monat', ep: 100 }, { text: 'B', menge: 2, einheit: 'Std.', ep: 30 }, { typ: 'kommentar', text: 'x' }], ...x });
test('Monate zählen', () => {
  assert.deepEqual(monate('2027-01-01', '2027-12-31'), { anzahl: 12, ganz: true }); assert.deepEqual(monate('2028-02-01', '2028-02-29'), { anzahl: 1, ganz: true });
  assert.equal(monate('2027-04-15', '2027-12-31').ganz, false); assert.equal(monate('', '2027-12-31').anzahl, 0);
});
test('neue Rechnung wird in einem Zug Jahresrechnung und vollständig zurück', () => {
  const E = neu(), vorher = JSON.stringify(E); assert.deepEqual(eigeneTexte(E, F), []); alsJahresrechnung(E, F);
  assert.deepEqual([E.art, E.von, E.bis, E.abschlag, E.positionen[0].menge, E.positionen[1].menge], ['jahresrechnung', '2027-01-01', '2027-12-31', true, 12, 2]);
  assert.equal(E.betreff, 'Jahresrechnung für Hausbetreuung auf Abschlagsbasis, Leistungszeitraum 01.01.2027 bis 31.12.2027');
  assert.equal(E.einleitung, 'für den Leistungszeitraum vom 01.01.2027 bis 31.12.2027 berechnen wir Ihnen die vereinbarten Leistungen für 12 Monate. Die Einzelpreise gelten je Monat. Der Jahresbetrag wird in 12 monatlichen Abschlägen gezahlt.');
  assert.ok(!('_vorJahr' in alsEntwurf(E))); assert.equal(jahrHinweis(E).warnung, false); assert.deepEqual(eigeneTexte(E, F), []);
  alsEinzelrechnung(E); assert.deepEqual(JSON.parse(JSON.stringify(E)), JSON.parse(vorher));
});
test('eigener späterer Beginn bleibt, Abschläge aus, deutlicher Hinweis', () => {
  const E = neu({ von: '2027-04-01', bis: '2027-04-30' }); alsJahresrechnung(E, F);
  assert.deepEqual([E.von, E.bis, E.positionen[0].menge, E.abschlag], ['2027-04-01', '2027-12-31', 9, false]); assert.ok(jahrHinweis(E).warnung);
  assert.equal(E.betreff, 'Jahresrechnung für Hausbetreuung, Leistungszeitraum 01.04.2027 bis 31.12.2027'); assert.doesNotMatch(E.einleitung, /Abschl/); assert.match(E.einleitung, /für 9 Monate/);
  E.abschlag = true; assert.match(jahrHinweis(E).text, /immer durch 12.*falsch/);
  alsJahresrechnung(E, F, { ganzesJahr: true }); assert.deepEqual([E.von, E.positionen[0].menge, E.abschlag], ['2027-01-01', 12, true]);
  alsEinzelrechnung(E); assert.deepEqual([E.von, E.bis, E.positionen[0].menge], ['2027-04-01', '2027-04-30', 1]);
});
test('eigene Texte werden erkannt und auf Wunsch behalten', () => {
  const E = neu({ betreff: 'Mein Betreff', einleitung: 'Mein Text' }); assert.deepEqual(eigeneTexte(E, F), ['betreff', 'einleitung']);
  alsJahresrechnung(E, F, { behalten: ['betreff', 'einleitung'] }); assert.deepEqual([E.betreff, E.einleitung], ['Mein Betreff', 'Mein Text']);
});
test('Beginn oder Abschläge geändert: Texte und Mengen ziehen mit, Eigenes bleibt', () => {
  const E = neu(); alsJahresrechnung(E, F); E.positionen.push({ text: 'C', menge: 3, einheit: 'Monat', ep: 5 });
  E.abschlag = false; jahrNachfuehren(E, { von: E.von, bis: E.bis }); assert.doesNotMatch(E.betreff + E.einleitung, /Abschl/);
  const v = { von: E.von, bis: E.bis }; E.von = '2027-07-01'; jahrNachfuehren(E, v);
  assert.deepEqual([E.positionen[0].menge, E.positionen[3].menge], [6, 3]); assert.match(E.betreff, /01\.07\.2027 bis 31\.12\.2027$/);
  E.betreff = 'Jahresrechnung von mir'; E.von = '2027-08-01'; jahrNachfuehren(E, { von: '2027-07-01', bis: E.bis }); assert.equal(E.betreff, 'Jahresrechnung von mir');
  alsEinzelrechnung(E); assert.equal(E.betreff, 'Jahresrechnung von mir'); assert.deepEqual([E.von, E.positionen[0].menge], ['2027-03-10', 1]);
});
test('Storno und festgeschriebene Rechnungen bleiben unberührt', () => {
  for (const x of [{ art: 'storno' }, { status: 'offen' }]) { const E = neu(x), v = JSON.stringify(E); assert.equal(alsJahresrechnung(E, F), false); assert.equal(JSON.stringify(E), v); }
});
test('Titel auf der Rechnung: Betreff mit „Jahresrechnung“ wird gedruckt, alle bisherigen Fälle bleiben gleich', () => {
  const q = readFileSync(new URL('../src/renderer/public/rechenkern/hms-kern.js', import.meta.url), 'utf8'), z = q.match(/const titel = (ST \? .*);/)[1];
  const titel = new Function('ST', 'inv', 'firma', 'return ' + z), alt = (ST, inv, firma) => ST ? 'Stornorechnung' : inv.art === 'jahresrechnung' ? (firma.titelJahresrechnung || 'Jahresrechnung für Hausmeistertätigkeiten') : (inv.betreff || 'Rechnung');
  const j = b => ({ art: 'jahresrechnung', betreff: b });
  for (const [ST, inv, f] of [[false, j(F.titelJahresrechnung), F], [false, j('Hausbetreuung 2026'), F], [false, j(''), F], [false, j(undefined), {}], [false, { art: 'einzelrechnung', betreff: 'Reparatur' }, F], [false, { art: 'einzelrechnung' }, F], [true, j('Jahresrechnung X'), F]]) assert.equal(titel(ST, inv, f), alt(ST, inv, f));
  assert.equal(titel(false, j('Jahresrechnung für Hausbetreuung, Leistungszeitraum …'), F), 'Jahresrechnung für Hausbetreuung, Leistungszeitraum …');
});
