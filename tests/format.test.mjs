// Textformatierung (fmt): Anwenden, Umschalten, Mitschieben bei Änderungen, Vorschau ohne Inline-Stile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anwenden, nachAenderung, vorschauHtml, stile } from '../src/renderer/kern/format.js';

test('Fett, Farbe, Umschalten, Entfernen', () => {
  const t = 'Hallo schöne Welt';
  let f = anwenden(t, [], 0, 5, 'b'); assert.deepEqual(f, [{ a: 0, z: 5, b: 1 }]);
  f = anwenden(t, f, 6, 12, 'c', '#c0392b'); assert.deepEqual(f, [{ a: 0, z: 5, b: 1 }, { a: 6, z: 12, c: '#c0392b' }]);
  f = anwenden(t, f, 0, 5, 'b'); assert.deepEqual(f, [{ a: 6, z: 12, c: '#c0392b' }], 'zweimal Fett schaltet aus');
  f = anwenden(t, f, 0, 17, 'x'); assert.deepEqual(f, []);
  assert.deepEqual(anwenden(t, [{ a: 0, z: 3, c: '#7c3aed' }], 0, 3, 'c', '#1d1b20'), [], 'Schwarz entfernt die Farbe');
});
test('Mitschieben beim Tippen', () => {
  const f = [{ a: 6, z: 12, b: 1 }];
  assert.deepEqual(nachAenderung('Hallo schöne Welt', 'Hallo, schöne Welt', f), [{ a: 7, z: 13, b: 1 }]);
  assert.deepEqual(nachAenderung('Hallo schöne Welt', 'Hallo schönste Welt', f), [{ a: 6, z: 14, b: 1 }], 'Einfügen im Bereich übernimmt den Stil');
  assert.deepEqual(nachAenderung('Hallo schöne Welt', 'Hallo Welt', f), []);
  assert.equal(stile('ab', [{ a: 0, z: 9, u: 1 }]).length, 2);
});
test('Vorschau', () => {
  const h = vorschauHtml('A <b>\nC', [{ a: 0, z: 1, b: 1, c: '#1e8449' }]);
  assert.equal(h, '<span class="f-b f-gruen">A</span> &lt;b&gt;<br>C'); assert.doesNotMatch(h, /style=/);
});

test('Größe und Schriftart: setzen, mitschieben, entfernen, Vorschau-Klassen', async () => {
  const F = await import('../src/renderer/kern/format.js');
  let f = F.anwenden('Hallo Welt', [], 0, 5, 'g', 'xg');
  f = F.anwenden('Hallo Welt', f, 6, 10, 'f', 'serif');
  f = F.anwenden('Hallo Welt', f, 6, 10, 'c', '#1a237e');
  assert.deepEqual(f, [{ a: 0, z: 5, g: 'xg' }, { a: 6, z: 10, c: '#1a237e', f: 'serif' }]);
  assert.match(F.vorschauHtml('Hallo Welt', f), /class="f-gxg">Hallo<\/span> <span class="f-marine f-serif">Welt/);
  assert.deepEqual(F.nachAenderung('Hallo Welt', 'Hallo, Welt', f), [{ a: 0, z: 6, g: 'xg' }, { a: 7, z: 11, c: '#1a237e', f: 'serif' }]);
  assert.deepEqual(F.anwenden('Hallo Welt', f, 0, 10, 'g', ''), [{ a: 6, z: 10, c: '#1a237e', f: 'serif' }]);
  assert.deepEqual(F.anwenden('Hallo Welt', f, 0, 10, 'x'), []);
  assert.deepEqual(F.anwenden('Hallo', [{ a: 0, z: 5, g: 'riesig', f: 'comic' }], 0, 0, 'b'), [{ a: 0, z: 5, g: 'riesig', f: 'comic' }], 'ohne Markierung unverändert');
  assert.deepEqual(F.ausStilen(F.stile('Hallo', [{ a: 0, z: 5, g: 'riesig', f: 'comic' }])), [], 'Unbekannte Werte werden verworfen');
});
