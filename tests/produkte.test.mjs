// Produkte: Regeln wie Kontor 2.2.4 (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artVon, zaehltZu35a, ausZeile, filtern, sortieren, neueId } from '../src/renderer/bereiche/produkte/kern.js';

test('§ 35a: gesetzte Art gilt, sonst Fahrtkosten am Text erkennen', () => {
  assert.equal(artVon({ text: 'Fahrzeugkosten – An- und Abfahrt' }), 'fahrt');
  assert.equal(artVon({ text: 'Anfahrt Pauschale' }), 'fahrt');
  assert.equal(artVon({ text: 'Siphon tauschen' }), '');
  assert.equal(artVon({ text: 'Anfahrt', art: 'material' }), 'material');
  assert.equal(zaehltZu35a({ art: 'arbeit' }), true);
  assert.equal(zaehltZu35a({ text: 'Kleinmaterial', art: 'material' }), false);
});

test('Zeile speichern: Preis mit Komma/Tausenderpunkt, Rundung, Prüfungen', () => {
  assert.equal(ausZeile({ id: 'b1', text: 'Arbeitsstunde', einheit: 'Std.', ep: '55,00', art: 'arbeit' }).produkt.ep, 55);
  assert.equal(ausZeile({ id: 'b1', text: 'X', einheit: 'pauschal', ep: '1.234,567' }).produkt.ep, 1234.57);
  assert.equal(ausZeile({ id: 'b1', text: 'X', einheit: 'Stk.', ep: '' }).produkt.ep, 0);
  assert.equal(ausZeile({ id: 'b1', text: 'X', einheit: 'Stk.', ep: '12' }).produkt.art, undefined);
  assert.deepEqual(ausZeile({ id: 'b1', text: '', einheit: '', ep: 'abc' }).fehler.length, 3);
  assert.deepEqual(ausZeile({ id: 'b1', text: 'X', einheit: 'Stk.', ep: '-1' }).fehler, ['Preis darf nicht negativ sein.']);
  assert.equal(ausZeile({ text: 'X', einheit: 'Stk.', ep: 1, art: 'unsinn' }, { id: 'b9', extra: 1 }).produkt.extra, 1);
});

test('Suche, Sortierung, neue Kennung', () => {
  const L = [{ text: 'Siphon', einheit: 'Stk.' }, { text: 'Arbeitsstunde', einheit: 'Std.' }];
  assert.deepEqual(sortieren(L).map(b => b.text), ['Arbeitsstunde', 'Siphon']);
  assert.equal(filtern(L, 'std').length, 1);
  assert.match(neueId(1797450000000), /^b[0-9a-z]+$/);
});
