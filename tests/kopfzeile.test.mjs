// Schnellsuche in der Kopfzeile – erfundene Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { suchtreffer } = await import('../src/renderer/kern/kopfzeile.js').catch(async () => {
  // oberflaeche.js braucht kein DOM für esc – direkter Import reicht
  throw new Error('Import fehlgeschlagen');
});
const R = [{ nr: '2026-90001', objekt: 'Musterstraße 1', empfaenger: ['Hausverwaltung Beispiel GmbH'], status: 'bezahlt' }, { nr: '2026-90002', objekt: 'Am Auensee 5', empfaenger: ['Frau Erika Mustermann'], status: 'entwurf' }];
const K = [{ kdnr: '1003', name: 'Frau Erika Mustermann', objekte: ['Am Auensee 5'] }, { kdnr: '1001', name: 'Hausverwaltung Beispiel GmbH', verwaltung: '' }];
test('Kunden zuerst, dann Rechnungen; mehrere Wörter müssen alle passen', () => {
  const T = suchtreffer('auensee', R, K);
  assert.deepEqual(T.map(t => t.art + ':' + t.id), ['kunde:1003', 'rechnung:2026-90002']);
  assert.match(T[1].unter, /Entwurf/);
  assert.deepEqual(suchtreffer('muster straße', R, K).map(t => t.id), ['2026-90001']);
  assert.deepEqual(suchtreffer('9000', R, K).map(t => t.id), ['2026-90002', '2026-90001']);
  assert.deepEqual(suchtreffer('a', R, K), []);
});

const N = [{ kdnr: '1230', name: 'Beispiel A' }, { kdnr: '2301', name: 'Beispiel B' }, { kdnr: '7', name: 'Beispiel C' }, { kdnr: '1', name: 'Objekt 230', objekte: ['Musterweg 230'] },
  { kdnr: '2', name: 'D 230' }, { kdnr: '3', name: 'E 230' }, { kdnr: '4', name: 'F 230' }, { kdnr: '230', name: 'WEG Musterplatz 5', verwaltung: 'Verwaltung Muster', objekte: ['Musterplatz 5'] }];
test('genaue Kundennummer steht immer ganz oben, auch wenn viele andere passen', () => {
  const T = suchtreffer('230', [{ nr: '230', status: 'bezahlt' }], N);
  assert.deepEqual(T.slice(0, 2).map(t => t.art + ':' + t.id), ['kunde:230', 'kunde:2301']);
  assert.equal(T[0].titel, '230 · WEG Musterplatz 5'); assert.equal(T[0].unter, 'Musterplatz 5 · Verwaltung Muster');
  for (const q of ['Kunde 230', 'kd 230', 'Kd-Nr. 230', 'Kundennummer 230', ' 230 ']) assert.equal(suchtreffer(q, R, N)[0].id, '230', q);
});
test('einstellige Nummer findet genau diesen Kunden, Verwaltung und Name gehen auch', () => {
  assert.deepEqual(suchtreffer('7', R, N).map(t => t.id), ['7']);
  assert.equal(suchtreffer('verwaltung muster', [], N)[0].id, '230');
  assert.equal(suchtreffer('kunde beispiel', [], N).length, 0);
});
test('die Kopfzeile schneidet die Trefferliste nicht ab', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/renderer/styles/rahmen.css', import.meta.url), 'utf8');
  for (const [, regel] of css.matchAll(/\.fensterleiste \{([^}]*)\}/g)) assert.doesNotMatch(regel, /contain:[^;]*(paint|strict|content)|overflow:\s*(hidden|clip)/);
});
test('ein Haus oben links auf jeder Seite, gleich breit davor, damit die Suche nicht springt', async () => {
  const fs = await import('node:fs/promises'), lies = p => fs.readFile(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
  const a = await lies('kern/app.js'), k = a.slice(a.indexOf('function krumen'), a.indexOf("window.addEventListener('kontor:krume'"));
  assert.doesNotMatch(k, /hidden = true/); assert.equal(k.match(/class="heim"/g).length, 1); assert.doesNotMatch(k, /Übersicht/); assert.match(k, /class="unsichtbar" aria-current="page"/);
  assert.match(await lies('styles/rahmen.css'), /\.fensterleiste \.brotkrumen \{ flex: 0 0 auto/);
});
