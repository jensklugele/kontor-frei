// Feste Sätze & Pauschalen: Positionen aus Sätzen, Prozent-Zuschläge/Rabatte neu berechnen, § 35a-Zuordnung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { positionAusSatz, nachrechnen, neueId, VORSCHLAEGE, istProzent } from '../src/renderer/bereiche/rechnungen/saetze.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const HMS = globalThis.HMS;

test('Stundensatz und Anfahrt werden Arbeits-/Fahrtpositionen, nie Material', () => {
  const a = positionAusSatz({ art: 'stunde', text: 'Arbeitsstunde', einheit: 'Std.', wert: 52.5 });
  assert.deepEqual([a.ep, a.einheit, a.material, a.art], [52.5, 'Std.', false, 'arbeit']);
  const f = positionAusSatz({ art: 'pauschale', text: 'Anfahrtspauschale', wert: 35 });
  assert.equal(f.art, 'fahrt'); assert.equal(HMS.istMaterial(f), false);
});

test('Zuschlag auf Arbeit und Rabatt auf alles werden bei Änderungen neu gerechnet', () => {
  const E = { ustSatz: 19, positionen: [
    { text: 'Arbeitsstunde', menge: 3, ep: 50, material: false },
    { text: 'Kleinmaterial', menge: 1, ep: 20, material: true },
    { typ: 'kommentar', text: 'Hinweis', menge: 0, ep: 0 },
    positionAusSatz({ id: 's1', art: 'zuschlag', text: 'Wochenendzuschlag', wert: 25, basis: 'arbeit' }),
    positionAusSatz({ id: 's2', art: 'rabatt', text: 'Rabatt', wert: 10, basis: 'alle' })] };
  assert.deepEqual(nachrechnen(E, HMS.istMaterial), [3, 4]);
  assert.equal(E.positionen[3].ep, 37.5); assert.equal(E.positionen[4].ep, -17);
  assert.equal(E.positionen[3].text, 'Wochenendzuschlag 25 %');
  E.positionen[0].menge = 4; assert.deepEqual(nachrechnen(E, HMS.istMaterial), [3, 4]);
  assert.equal(E.positionen[3].ep, 50); assert.equal(E.positionen[4].ep, -22);
  assert.deepEqual(nachrechnen(E, HMS.istMaterial), []);
  E.positionen.splice(2, 0, positionAusSatz({ art: 'pauschale', text: 'Anfahrtspauschale', wert: 35 }));
  nachrechnen(E, HMS.istMaterial); assert.equal(E.positionen[4].ep, 50, 'Anfahrt zählt nicht zur Zuschlagsbasis');
  E.positionen.splice(2, 1); nachrechnen(E, HMS.istMaterial);
  const c = HMS.calc(E); assert.equal(c.netto, 200 + 20 + 50 - 22);
  const a = HMS.arbeitskosten(E); assert.equal(a.netto, 230); assert.equal(a.material, 18); // Rabatt 22 € anteilig: 20 € auf Arbeit, 2 € auf Material
});

test('Hilfen', () => {
  assert.equal(neueId([{ id: 's1' }, { id: 's7' }]), 's8'); assert.equal(neueId([]), 's1');
  assert.ok(VORSCHLAEGE.every(s => istProzent(s.art) || s.wert === 0), 'Vorschläge ohne Preise');
});
