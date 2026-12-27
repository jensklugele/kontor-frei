// Farben für den Zahlungsstand: Grün ist immer bezahlt – überall aus einer Quelle.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { statusArt, statusSchild } from '../src/renderer/bereiche/rechnungen/kern.js';
const r = x => ({ nr: '1', datum: '2026-12-01', status: 'versendet', art: 'einzelrechnung', ...x }), F = { zahlungszielTage: 14 }, H = '2026-12-10';
test('Bezahlt ist grün, offen gelb, überfällig rot, Entwurf lila, Storno grau', () => {
  assert.equal(statusArt(r({ status: 'bezahlt' }), F, H), 'bezahlt'); assert.equal(statusArt(r(), F, H), 'offen'); assert.equal(statusArt(r({ status: 'offen' }), F, H), 'offen');
  assert.equal(statusArt(r(), F, '2026-12-15'), 'offen'); assert.equal(statusArt(r(), F, '2026-12-16'), 'ueberfaellig'); assert.equal(statusArt(r(), { zahlungszielTage: 30 }, '2026-12-16'), 'offen');
  assert.equal(statusArt(r({ status: 'entwurf' }), F, '2027-06-01'), 'entwurf'); assert.equal(statusArt(r({ status: 'storniert' }), F, H), 'storniert'); assert.equal(statusArt(r({ art: 'storno' }), F, H), 'storniert');
});
test('Nur Bezahltes ist grün: Jahresrechnung in Abschlägen bleibt gelb, Altbestand nach seinem alten Status', () => {
  assert.equal(statusArt(r({ abschlag: true, art: 'jahresrechnung' }), F, '2027-06-01'), 'offen');
  assert.equal(statusArt(r({ status: 'archiv', importStatus: 'Bezahlt' }), F, H), 'bezahlt'); assert.equal(statusArt(r({ status: 'archiv', importStatus: 'Teilbezahlt' }), F, H), 'offen'); assert.equal(statusArt(r({ status: 'archiv' }), F, H), 'archiv');
});
test('Das Wort steht immer neben der Farbe, und die Farben kommen aus einer Stelle', () => {
  assert.match(statusSchild(r({ status: 'bezahlt' }), F, H), /pille bezahlt">Bezahlt</); assert.match(statusSchild(r(), F, '2027-01-01'), /pille ueberfaellig">Versendet · überfällig</);
  const css = f => fs.readFileSync(new URL('../src/renderer/' + f, import.meta.url), 'utf8');
  assert.match(css('styles/elemente.css'), /\.pille\.bezahlt \{ background: var\(--st-bezahlt-hauch\)/); assert.doesNotMatch(css('bereiche/auswertung/zahlungseingaenge/karte.css'), /\.pille\./);
  for (const f of ['bereiche/rechnungen/index.js', 'bereiche/start/cockpit.js', 'bereiche/kunden/index.js']) assert.match(css(f), /statusSchild\(/);
});
