import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRUPPEN, STARTPAKETE, LAYOUTS, layoutFuer, startpaket, betriebAnwenden, RECHTSFORMEN } from '../src/renderer/bereiche/einstellungen/branchen.js';

test('jede Gruppe hat ein Startpaket und ein empfohlenes Layout', () => {
  for (const g of GRUPPEN) { assert.ok(STARTPAKETE[g.id], g.id); assert.ok(layoutFuer(g.id)); assert.ok(g.branchen.includes('Sonstiges'), g.id); }
  assert.ok(RECHTSFORMEN.some(([k]) => k === 'GbR') && RECHTSFORMEN.some(([k]) => k === 'UG (haftungsbeschränkt)'));
  assert.equal(new Set(LAYOUTS.map(l => l.id)).size, LAYOUTS.length);
});
test('Startpakete haben keine Preise', () => {
  for (const p of Object.values(STARTPAKETE)) { for (const k of p.konditionen) if (k.art === 'stunde' || k.art === 'pauschale') assert.equal(k.wert, 0); }
  const r = startpaket('it', { produkte: [], konditionen: [] }, 1000);
  assert.ok(r.produkte.every(x => x.ep === 0));
});
test('Startpaket ergänzt nur Fehlendes und behält Vorhandenes', () => {
  const vorh = { produkte: [{ id: 'bx', text: 'Hosting', einheit: 'Monat', ep: 9 }], konditionen: [{ id: 's3', art: 'stunde', text: 'Stundensatz', einheit: 'Std.', wert: 80 }] };
  const r = startpaket('it', vorh, 5000);
  assert.ok(!r.produkte.some(x => x.text === 'Hosting'));
  assert.equal(r.konditionen[0].wert, 80);
  assert.ok(r.konditionen.slice(1).every(k => Number(k.id.slice(1)) > 3));
  assert.equal(new Set(r.produkte.map(p => p.id)).size, r.produkte.length);
});
test('betriebAnwenden setzt Branche, Layout fürs Jahr und hält Firmenfelder', () => {
  const { firma, produkte } = betriebAnwenden({ name: 'Muster', layouts: { 2025: { theme: 'klassisch', farbe: '#000000' } } },
    { branche: { gruppe: 'gastro', name: 'Café' }, rechtsform: 'GbR', mitarbeiterAnzahl: '2–5', mitarbeiter: [{ name: 'A', funktion: 'Service' }], layoutId: 'gastro', startpaket: true }, { jahr: 2026 });
  assert.equal(firma.name, 'Muster'); assert.equal(firma.rechtsform, 'GbR'); assert.equal(firma.layouts[2026].theme, 'elegant'); assert.equal(firma.layouts[2025].farbe, '#000000');
  assert.ok(produkte.length > 0 && firma.saetze.length > 0);
  const ohne = betriebAnwenden({ name: 'X' }, { branche: null, layoutId: '', startpaket: false }, { jahr: 2026 });
  assert.equal(ohne.firma.layouts, undefined); assert.equal(ohne.produkte.length, 0);
});
