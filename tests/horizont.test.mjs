// Oberfläche „Horizont“: bleibt abgeschaltet, bis man sie wählt, und berührt die klassische Oberfläche nicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { istGespeichert } from '../src/renderer/kern/oberflaeche.js';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');

test('Lichtfäden nur, wenn der Benutzer wirklich gespeichert hat', () => {
  for (const t of ['Gespeichert', 'Gespeichert: Kunde', 'Einstellungen gespeichert', 'Kunde gespeichert', 'PIN gespeichert.', 'Mahn-Einstellungen gespeichert.']) assert.ok(istGespeichert(t), t);
  for (const t of ['Tagessicherung gespeichert (12 KB)', 'Kopie als neuer Entwurf – noch nicht gespeichert', 'Speichern nicht möglich: Netz', 'Offline – dein Entwurf ist lokal gespeichert', '', null]) assert.ok(!istGespeichert(t), String(t));
});
test('Klassisch ist die Vorgabe, Horizont wird nur bei Bedarf geladen', () => {
  const e = lies('kern/effekte.js');
  assert.match(e, /=== 'horizont' \? 'horizont' : 'klassisch'/);
  assert.doesNotMatch(e, /^import .*horizont/m);
});
test('Jede Regel in horizont.css gilt nur für Horizont', () => {
  const css = lies('styles/horizont.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{[^}]*\}\s*\}/g, '');
  for (const m of css.matchAll(/([^{}]+)\{/g)) { const s = m[1].trim(); if (!s || s.startsWith('@')) continue; assert.match(s, /horizont|hz-/, s); }
});
test('Reise des Zeichens: vor dem Loch, hinein, dann ohne Sprung genau in die Ecke', () => {
  const q = lies('kern/horizont.js'), a = q.indexOf('export function bahn'), weich = q.match(/const weich = .*/)[0];
  const bahn = new Function(weich + q.slice(a, q.indexOf('function reisen')).replace('export ', '') + 'return bahn;')();
  const loch = { x: 1212, y: 116, g: 115 }, ziel = { x: 52, y: 58, g: 48 }; let v = bahn(0, loch, ziel);
  for (let s = 1 / 30; s < 5; s += 1 / 30) { const p = bahn(s, loch, ziel); assert.ok(Math.hypot(p.x - v.x, p.y - v.y) < 90, 'Sprung bei ' + s.toFixed(2)); assert.ok(p.g >= 0 && p.g < 130); v = p; }
  assert.ok(v.fertig && Math.hypot(v.x - ziel.x, v.y - ziel.y) < 1 && Math.abs(v.g - ziel.g) < 1);
  assert.ok(bahn(2.5, loch, ziel).g < 2);   // vom Loch verschluckt
});
test('Nichts kreiselt: Laserkanten stehen, die Server-Animation sind Lichtfäden im Banner', () => {
  const b = lies('kern/horizont-bilder.js'), z = b.slice(b.indexOf('/* F: Eckradius'), b.indexOf('for(int i=0;i<nL;i++)'));
  assert.doesNotMatch(z, /[^a-z]t\*|schweif|kopf/); assert.match(b.slice(b.indexOf('export const HELD')), /faden>0/); assert.match(lies('kern/horizont.js'), /kontor:server/);
});
