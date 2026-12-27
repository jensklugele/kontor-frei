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
  assert.match(e, /!== 'horizont' \? 'klassisch' : stahlGewaehlt\(\) \? 'stahl' : 'horizont'/);
  assert.match(e, /catch \(e\) \{ return 'klassisch'; \}/);
  assert.doesNotMatch(e, /^import .*horizont/m);
});
test('Jede Regel in horizont.css gilt nur für Horizont', () => {
  const css = lies('styles/horizont.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{[^}]*\}\s*\}/g, '');
  for (const m of css.matchAll(/([^{}]+)\{/g)) { const s = m[1].trim(); if (!s || s.startsWith('@')) continue; assert.match(s, /horizont|hz-/, s); }
});
test('Jede Regel in stahl.css gilt nur für Stahl', () => {
  const css = lies('styles/stahl.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/([^{}]+)\{/g)) { const s = m[1].trim(); if (!s || s.startsWith('@')) continue; for (const x of s.split(/,(?![^(]*\))/)) assert.match(x, /html(\.horizont)?\.stahl/, x); }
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
  assert.doesNotMatch(z, /[^a-z]t\*|schweif|kopf/); assert.match(b.slice(b.indexOf('export const HELD')), /faden>0/); assert.doesNotMatch(lies('kern/horizont.js'), /serverFaeden/); assert.match(lies('kern/horizont.js'), /schlangeStarten/);
});
test('Schwarzes Loch im Banner: kommt mit der Reise, verblasst danach und malt in Ruhe nicht', () => {
  const q = lies('kern/horizont.js');
  const naehe = new Function('return ' + q.match(/export const naehe = (.*);/)[1])();
  let w = 0; for (let i = 0; i < 30; i++) w = naehe(w, 1 / 30, true); assert.equal(w, 1);
  let alt = w; for (let i = 0; i < 90; i++) { w = naehe(w, 1 / 30, false); assert.ok(w <= alt && alt - w < .05); alt = w; } assert.equal(w, 0);
  const h = q.slice(q.indexOf('function malenH'), q.indexOf('const kacheln')); assert.ok(h.indexOf('if (!B.nah)') < h.indexOf('drawArrays'));
});
test('Daten sichern: eigener Knopf neben dem Schloss nutzt die vorhandene Sicherung', () => {
  const s = lies('bereiche/start/index.js'), i = s.indexOf('id="st-sichern"');
  assert.ok(i > 0 && i < s.indexOf('id="st-sperren"')); assert.match(s, /id="st-sichern" aria-label="Daten sichern" title="Daten sichern/); assert.match(s, /allesSichern\(\{ von: si \}\)/);
});
test('„Gesichert“ gibt es nur ohne Fehler, hinein fliegen nur beteiligte Ziele', () => {
  const a = lies('bereiche/sicherung/allessichern.js'), h = lies('kern/horizont.js');
  assert.match(a, /show\.stop\(!fehler\)/); assert.match(a, /mitServer && 'IONOS', st\.art === 'server' && !st\.offline && 'Supabase'/);
  assert.match(h, /if \(gut\) l\.ende = true; else l\.zurueck = true;/); assert.match(h, /if \(l\.ende && z >= \.8\) gesichertZeigen\(l\);/); assert.equal(h.match(/gesichertZeigen\(/g).length, 2);
  const strudel = new Function(h.slice(h.indexOf('export function strudel'), h.indexOf('const FLUG')).replace('export ', '') + 'return strudel;')();
  let v = strudel(.001, 0); for (let w = .01; w < 1; w += .01) { const p = strudel(w, 0); assert.ok(p.r <= v.r && p.gross <= v.gross); v = p; } assert.ok(v.r < .03); assert.equal(strudel(1, 0).sicht, 0);
});
test('Das linke Menü steht fest: kein Rollen, die Zeilen geben bei niedrigem Fenster nach', () => {
  const css = lies('styles/rahmen.css');
  assert.doesNotMatch(css, /^nav \{[^}]*overflow/m); assert.match(css, /\.seitenleiste nav \{ min-height: 0; overflow: clip; \}/); assert.match(css, /flex: 0 1 var\(--zeile, 41px\); min-height: 0/);
});
