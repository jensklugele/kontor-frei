// Stahltresor: Maße, Reihenfolge der Bolzen und die Sicherheit beim Öffnen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tuerRadius, bolzenWeg, ZEITEN } from '../src/renderer/kern/tresorwerk.js';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');

test('Tür ist auf jedem Fenster groß genug für das Tastenfeld', () => {
  assert.equal(tuerRadius(500), 400); assert.equal(tuerRadius(900), 423); assert.equal(tuerRadius(2000), 480);
});
test('Alle Bolzen sind am Anfang zu und am Ende ganz eingefahren', () => {
  for (let i = 0; i < 12; i++) { assert.equal(bolzenWeg(0, i), 0); assert.equal(bolzenWeg(1, i), 1); }
  assert.ok(bolzenWeg(.5, 0) > bolzenWeg(.5, 11), 'sie laufen nacheinander');
});
test('Die Sperre bleibt undurchsichtig, bis die Tür wirklich aufgeht', () => {
  const css = lies('styles/tresor.css');
  assert.match(css, /\.tresor-ebene \{[^}]*background: #050409/);
  assert.match(css, /\.tresor-ebene\.auf \{ background: transparent/);
  assert.ok(ZEITEN.werk + ZEITEN.tuer <= 2500, 'Entsperren darf nicht aufhalten');
});
test('Das Drehwerk erfährt nur die Anzahl der Ziffern, nie die Ziffer selbst', () => {
  const js = lies('kern/sperre-ui.js');
  assert.deepEqual([...js.matchAll(/werkDrehen\(([^)]*)\)/g)].map(m => m[1]).sort(), ['-1', '-3', '1']);
});
