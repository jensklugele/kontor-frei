// Startseite im Raster: gleiche Maße, alle Knöpfe da, und das Mausrad rollt die Mitte auch über den Leisten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { punkte, naechstesZiel } from '../src/renderer/kern/rollen.js';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');

test('Kein Knopf der Startseite ist verloren gegangen', () => {
  const s = lies('bereiche/start/index.js');
  for (const id of ['st-med', 'st-intro', 'st-kann', 'st-medien', 'st-rechner', 'st-sichern', 'st-sperren', 'st-aus', 'st-druck', 'st-mahn', 'st-bank', 'st-stb', 'st-csv', 'st-archiv', 'st-notizen']) assert.equal(s.split(`id="${id}"`).length, 2, id);
});
test('Spalten passen zur Zahl der Knöpfe, Karten und Kacheln teilen sich vier Spalten', () => {
  const s = lies('bereiche/start/index.js'), c = lies('bereiche/start/start.css');
  assert.equal(s.split('class="wb-knopf"').length - 1, 7); assert.match(c, /\.wb-gruppe \{ display: grid; grid-template-columns: repeat\(7,/); assert.match(c, /\.st-leiste \{ grid-column: 1 \/ -1; display: grid; grid-template-columns: repeat\(5,/);
  assert.match(c, /:is\(\.kacheln, \.st-reihe\) \{ display: grid; grid-template-columns: repeat\(4,/); assert.match(c, /\.st-erledigen \{ grid-column: span 2; \}/);
});
test('Mausrad: Zeilen und Seiten umrechnen, addieren, am Rand halten', () => {
  assert.equal(punkte(120, 0, 800), 120); assert.equal(punkte(3, 1, 800), 120); assert.equal(punkte(1, 2, 800), 720);
  assert.equal(naechstesZiel(0, 120, 500), 120); assert.equal(naechstesZiel(450, 120, 500), 500); assert.equal(naechstesZiel(50, -120, 500), 0);
});
