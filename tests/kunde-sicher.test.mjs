// Der richtige Kunde: Notiz geht vor Text, Hausnummern zählen, Unklares wird nicht geraten (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auswerten, kundeFinden, zeilen, teile } from '../src/renderer/bereiche/diktat/kern.js';
import { materialAus } from '../src/renderer/kern/spickzettel-daten.js';
const K = [
  { kdnr: '50', name: 'Herr Max Beispiel', adresse: ['Herr Max Beispiel', 'Musterweg 1', '10117 Berlin'], objekte: [] },
  { kdnr: '181', name: 'WEG Ahornstraße 113', objekte: ['Ahornstraße 113'] },
  { kdnr: '196', name: 'WEG Ahornstraße 113', objekte: [] },
  { kdnr: '7', name: 'WEG Parkstraße 1', objekte: ['Parkstraße 1'] },
  { kdnr: '8', name: 'WEG Lindenweg 12a', objekte: ['Lindenweg 12a'] }];
const N = '1. Vermietung (abrechnen)\n2. Entstörung Heizkessel, Parkstraße 182: 1x Anfahrt, 1 Stunde\n3. Ahornstraße, Begehung mit Makler: 2x Anfahrt, 2,5 Stunden';
test('Kunde an der Notiz gilt, auch wenn eine andere Straße im Text steht', () => {
  const r = auswerten(N, { kunden: K, vorgabe: K[0] });
  assert.equal(r.E.kdnr, '50'); assert.deepEqual(r.E.empfaenger, K[0].adresse); assert.equal(r.E.objekt, '');
});
test('Straße ohne Hausnummer oder mit anderer Hausnummer ist kein sicherer Kunde', () => {
  assert.equal(kundeFinden('Ahornstraße, Begehung', K).kunde, null);
  assert.equal(kundeFinden('Parkstraße 12, Licht', K).kunde, null);
  assert.equal(kundeFinden('Parkstraße 182, Licht', K).kunde, null);
  assert.equal(kundeFinden('Lindenweg 12, Licht', K).kunde, null);
  assert.equal(kundeFinden('Parkstraße 1, Licht getauscht', K).kunde.kdnr, '7');
  assert.equal(kundeFinden('Lindenweg 12 a, Licht getauscht', K).kunde.kdnr, '8');
});
test('Doppelte Kontakte: nicht raten, beide vorschlagen', () => {
  const f = kundeFinden('WEG Ahornstraße 113, Licht getauscht', K);
  assert.equal(f.kunde, null); assert.deepEqual(f.vorschlaege.map(k => k.kdnr).sort(), ['181', '196']);
});
test('Nummerierte Notiz: nichts geht verloren, keine Position „1“', () => {
  const P = auswerten(N, { kunden: K, vorgabe: K[0] }).E.positionen;
  assert.deepEqual(P.map(p => [p.text, p.menge]), [['Vermietung', 1], ['An- und Abfahrt', 1], ['Entstörung Heizkessel, Parkstraße 182', 1], ['An- und Abfahrt', 2], ['Ahornstraße, Begehung mit Makler', 2.5]]);
  assert.equal(zeilen(N).length, 3);
});
test('Zahlen: Komma, Tausenderpunkt, Datum', () => {
  assert.deepEqual(teile('2,5 Stunden Arbeit, Einsatz am 21.12.2026. Fertig'), ['2,5 Stunden Arbeit', 'Einsatz am 21.12.2026', 'Fertig']);
  const P = auswerten('Zaun erneuert 1.500 Euro, Schloss 45,50 Euro', { kunden: K }).E.positionen;
  assert.deepEqual(P.map(p => [p.text, p.ep]), [['Zaun erneuert', 1500], ['Schloss', 45.5]]);
  assert.equal(materialAus('Material 1.200 Euro'), 1200); assert.equal(materialAus('Materialkosten 12,50 €'), 12.5);
});
test('Nichts verschwindet: Leistung in derselben Zeile wie Kunde oder Anfahrt', () => {
  const f = t => auswerten(t, { kunden: K }); const P = t => f(t).E.positionen.map(p => [p.text, p.menge]);
  assert.equal(f('Parkstr. 1 Licht getauscht').kunde.kdnr, '7');
  assert.deepEqual(P('Parkstr. 1 Licht getauscht'), [['Parkstraße 1 Licht getauscht', 1]]);
  assert.deepEqual(P('Rechnung an WEG Parkstraße 1, Licht'), [['Licht', 1]]);
  assert.deepEqual(P('Anfahrt und 2 Stunden'), [['An- und Abfahrt', 1], ['Arbeitsstunde', 2]]);
  assert.deepEqual(P('An- und Abfahrt'), [['An- und Abfahrt', 1]]);
  assert.deepEqual(P('Am 12.12. Zaun gebaut'), [['Am 12.12. Zaun gebaut', 1]]);
});
test('Stundensatz: der passende, sonst der allgemeine, nie einfach der erste', () => {
  const satz = (text, wert) => ({ id: text, art: 'stunde', text, einheit: 'Std.', wert }); const g = satz('Grünpflege, Rasen mähen', 48), h = satz('Hausmeisterstunde', 40), w = satz('Winterdienst', 60);
  const ep = (t, saetze) => auswerten(t, { kunden: K, firma: { saetze } }).E.positionen.at(-1).ep;
  assert.equal(ep('Rasen mähen zwei Stunden', [w, g, h]), 48);
  assert.equal(ep('Heizung entstört: 1x Anfahrt, 1 Stunde', [g, h, w]), 40);
  assert.equal(ep('Heizung entstört: 1x Anfahrt, 1 Stunde', [g, w]), 0);
  assert.equal(ep('Heizung entstört: 1x Anfahrt, 1 Stunde', [g]), 48);
});
test('Anfahrt und Stunden in einem Satzteil: beides bleibt, genannter Preis gilt', () => {
  const P = t => auswerten(t, { kunden: K }).E.positionen.map(p => [p.text, p.menge]);
  for (const t of ['Anfahrt und dann 2 Stunden', 'Anfahrt und noch etwa 2 Stunden', 'Anfahrt sowie zwei Stunden', '2 Stunden Arbeit und Anfahrt', 'zwei Stunden und Anfahrt']) assert.deepEqual(P(t).sort(), [['An- und Abfahrt', 1], ['Arbeitsstunde', 2]], t);
  assert.deepEqual(P('An- und Abfahrt eine halbe Stunde'), [['An- und Abfahrt', 1]]);
  assert.equal(auswerten('Anfahrt 45 Euro', { kunden: K }).E.positionen[0].ep, 45);
});
test('Voller Kundenname geht vor: Verwaltung mit demselben Haus stört nicht; nur das Haus genannt → nachfragen', () => {
  const V = [{ kdnr: '1', name: 'WEG Lindenallee 12', objekte: ['Lindenallee 12'] }, { kdnr: '2', name: 'Hausverwaltung Musterstadt GmbH', objekte: ['Lindenallee 12'] }];
  assert.equal(kundeFinden('Rechnung an WEG Lindenallee 12, Licht', V).kunde.kdnr, '1');
  assert.equal(kundeFinden('Rechnung an Hausverwaltung Musterstadt GmbH, Lindenallee 12, Licht', V).kunde.kdnr, '2');
  assert.equal(kundeFinden('Lindenallee 12, Licht', V).kunde, null);
});
