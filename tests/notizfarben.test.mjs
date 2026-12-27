// Notizen: Gelb zum Abrechnen, Rot Entwurf geöffnet, Lila Merkzettel, Grau erledigt.
import test from 'node:test'; import assert from 'node:assert/strict';
import { notizArt, notizStand, quelleMitArt, stichwort } from '../src/renderer/kern/spickzettel-daten.js';
import { deNum } from '../src/renderer/bereiche/import/kern.js';
const n = x => ({ id: 1, text: 'Lindenallee 12, Armatur getauscht', quelle: 'unterwegs', ...x });
test('Art der Notiz: gewählt geht vor, sonst entscheidet der Text', () => {
  assert.equal(notizArt(n()), 'rechnung'); assert.equal(notizArt(n({ text: 'MEMO Netto oder brutto' })), 'merk'); assert.equal(notizArt(n({ text: 'x '.repeat(600) })), 'merk');
  assert.equal(notizArt(n({ text: 'MEMO x', quelle: quelleMitArt('hand', 'rechnung') })), 'rechnung'); assert.equal(notizArt(n({ quelle: quelleMitArt('hand · Windows-PC', 'merk') })), 'merk');
  assert.equal(quelleMitArt('hand · Windows-PC · Merkzettel', 'rechnung'), 'hand · Windows-PC · Zum Abrechnen'); assert.equal(notizArt(n({ text: 'Memoboard angebracht' })), 'rechnung');
});
test('Rot, sobald ein Entwurf offen ist; gelöschter Entwurf macht die Notiz wieder gelb', () => {
  assert.equal(notizStand(n()), 'rechnung'); assert.equal(notizStand(n(), 1), 'entwurf'); assert.equal(notizStand(n(), 2), 'rechnung');
  assert.equal(notizStand(n({ rechnung_nr: 'E-1', re_status: 'entwurf' })), 'entwurf'); assert.equal(notizStand(n({ rechnung_nr: 'E-1', re_status: null })), 'rechnung');
  assert.equal(notizStand(n({ rechnung_nr: '2026-1', re_status: 'offen', erledigt_am: 'x' })), 'erledigt');
});
test('Diktat: Merkzettel und Memo sind lila, Notiz bleibt zum Abrechnen', () => {
  assert.deepEqual(stichwort('Merkzettel: Schlüssel liegt im Büro'), { spick: true, entwurf: false, merk: true, rest: 'Schlüssel liegt im Büro' });
  assert.equal(stichwort('Memo Schlüssel').merk, true); assert.equal(stichwort('Notiz Lampe getauscht').merk, undefined);
});
test('Import: „0.125“ bleibt eine Kommazahl, „1.500“ sind eintausendfünfhundert', () => { assert.equal(deNum('0.125'), 0.125); assert.equal(deNum('1.500'), 1500); assert.equal(deNum('-1.234.567'), -1234567); });
