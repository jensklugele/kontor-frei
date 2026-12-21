// Diktat → Entwurf (feste Regeln, erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auswerten, zahlWort, teile } from '../src/renderer/bereiche/diktat/kern.js';
const kunden = [{ kdnr: '1001', name: 'WEG Lindenallee 12', adresse: ['WEG Lindenallee 12', 'Lindenallee 12', '04103 Leipzig'], email: 'a@b.de', verwaltung: 'Verwaltung Muster GmbH', objekte: ['Lindenallee 12'] },
  { kdnr: '1002', name: 'Beispiel Immobilien KG', objekte: ['Parkstraße 7', 'Ringweg 3'] }];
const produkte = [{ id: 'b3', text: 'Kleinmaterial (Dübel, Schrauben)', einheit: 'pauschal', ep: 12, art: 'material' }, { id: 'b4', text: 'Siphon tauschen', einheit: 'Stk.', ep: 0, art: 'arbeit' }];
const firma = { saetze: [{ id: 's1', art: 'stunde', text: 'Arbeitsstunde', einheit: 'Std.', wert: 52.5 }, { id: 's2', art: 'pauschale', text: 'Anfahrtspauschale', wert: 35 }] };

test('Zahlwörter', () => { assert.equal(zahlWort('drei'), 3); assert.equal(zahlWort('zweieinhalb'), 2.5); assert.equal(zahlWort('2,5'), 2.5); assert.equal(zahlWort('Haus'), null); });
test('Diktat mit Kunde, Objekt, Stunden, Anfahrt, Material und Preis', () => {
  const t = 'Rechnung an Beispiel Immobilien, Objekt Ringweg 3, Siphon getauscht 45 Euro, An- und Abfahrt, Arbeitszeit zweieinhalb Stunden, Kleinmaterial';
  const r = auswerten(t, { kunden, produkte, firma });
  assert.equal(r.kunde.kdnr, '1002'); assert.equal(r.E.objekt, 'Ringweg 3');
  const P = r.E.positionen; assert.equal(P.length, 4);
  assert.deepEqual([P[0].text, P[0].ep], ['Siphon tauschen', 45]);
  assert.deepEqual([P[1].art, P[1].ep], ['fahrt', 35]);
  assert.deepEqual([P[2].menge, P[2].ep, P[2].einheit], [2.5, 52.5, 'Std.']);
  assert.ok(P[3].material); assert.equal(P[3].ep, 12);
  assert.deepEqual(r.hinweise, []);
});
test('Unbekanntes wird markiert', () => {
  const r = auswerten('Steckdose getauscht, eine halbe Stunde Arbeit', { kunden, produkte, firma: {} });
  assert.equal(r.kunde, null); assert.match(r.hinweise.join(' '), /Kunde nicht eindeutig/); assert.match(r.hinweise.join(' '), /Preis fehlt bei Position 1 \(Steckdose getauscht\)/);
  assert.equal(r.E.positionen[1].menge, 0.5);
  assert.deepEqual(teile('a, b und dann c'), ['a', 'b', 'c']);
});
