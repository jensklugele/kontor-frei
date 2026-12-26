// Startseite: echtes Geld brutto, Rechnungen nach Umschalter, und die Voranmeldung nennt den richtigen Tag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abgabeFrist } from '../src/renderer/bereiche/start/monatsblick.js';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
test('Echtes Geld steht immer brutto da und heißt auch so, „Zuletzt bearbeitet“ folgt dem Umschalter', () => {
  const s = lies('bereiche/start/index.js'), k = lies('bereiche/auswertung/zahlungseingaenge/karte.js');
  assert.equal(s.split('Rechnungen · brutto').length - 1, 2); assert.match(k, /Tagen fällig · brutto/); assert.doesNotMatch(k, /sicht\(\)/); assert.match(s, /zuletztHtml\(d, sicht\(\)\)/);
});
test('Der gewählte Knopf sagt, was gilt: Rechnung in Netto aktiviert, Rechnung in Brutto aktiviert', () => {
  const s = lies('kern/sicht.js'); for (const n of ['Netto', 'Brutto']) assert.ok(s.includes(`<span class="sicht-kurz">${n}</span><span class="sicht-klar">Rechnung in ${n} aktiviert</span>`));
});
test('Voranmeldung: Wochenende und Feiertag rücken auf den nächsten Werktag', () => {
  assert.equal(abgabeFrist('2026-12'), '2027-01-11');   // Sonntag
  assert.equal(abgabeFrist('2026-11'), '2026-12-10'); assert.equal(abgabeFrist('2026-09'), '2026-10-12');   // Donnerstag, Samstag
  assert.equal(abgabeFrist('2028-02'), '2028-03-10'); assert.equal(abgabeFrist('2029-04'), '2029-05-11');   // Himmelfahrt am 10. Mai 2029
});
