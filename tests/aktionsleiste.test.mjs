import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { lageUeber } from '../src/renderer/bereiche/rechnungen/fensterlage.js';
const lies = p => fs.readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
test('Entwurf: Scannen, Konditionen und Verwerfen stehen in der Leiste hinter „Entwurf löschen“, nichts schwebt mehr', () => {
  const q = lies('bereiche/rechnungen/editor.js'); const l = q.slice(q.indexOf('<div class="knoepfe aktionsleiste">'), q.indexOf('<div id="e-box"'));
  const o = ['e-del', 'e-scan', 'e-saetze', 'e-verwerfen'].map(i => l.indexOf(`id="${i}"`)); assert.ok(o.every((x, i) => x > 0 && (!i || x > o[i - 1])));
  for (const f of ['bereiche/rechnungen/editor.js', 'bereiche/rechnungen/scan-ui.js', 'bereiche/rechnungen/saetze-ui.js', 'styles/elemente.css']) assert.doesNotMatch(lies(f), /satz-kugel|scan-kugel|verwerfen-kugel/);
});
test('Verwerfen löscht keinen gespeicherten Entwurf, das macht nur „Entwurf löschen“', () => {
  const q = lies('bereiche/rechnungen/editor.js'); const i = q.indexOf("$('#e-verwerfen').onclick"); assert.doesNotMatch(q.slice(i, q.indexOf('zurueck();', i)), /loeschen/);
  assert.match(q.slice(q.indexOf("const del = $('#e-del')")), /rechnung\.loeschen\('rechnungen'/);
});
test('Fenster über dem Knopf bleiben in der mittleren Spalte', () => {
  for (const [links, sp, f] of [[900, { left: 264, right: 1105 }, { b: 1500, h: 900 }], [300, { left: 264, right: 1105 }, { b: 1500, h: 900 }], [20, { left: 0, right: 390 }, { b: 390, h: 800 }]]) {
    const m = lageUeber({ left: links, top: f.h - 60 }, sp, f); assert.ok(m.left >= sp.left && m.left + m.width <= sp.right); assert.ok(m.bottom > 60 && m.bottom + m.maxHeight < f.h);
  }
});
test('Kontor Demo: nicht mehr in der Seitenleiste, dafür in den Einstellungen', () => {
  assert.doesNotMatch(lies('index.html'), /Kontor Demo/); assert.match(lies('bereiche/einstellungen/index.js'), /id="s-demo-los"/); assert.doesNotMatch(lies('bereiche/jensi/wissen.js'), /'#jensi'/);
});
