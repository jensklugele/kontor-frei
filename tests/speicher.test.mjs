// Listenspeicher: schnell beim Wechseln, aber nie veraltet nach einer Änderung.
import test from 'node:test';
import assert from 'node:assert/strict';
let rufe = [], daten = [{ nr: '1' }], klasse = false; const ereignisse = [];
globalThis.window = Object.assign(new EventTarget(), { kontor: { daten: { abfrage: async sql => { rufe.push(sql); return daten.map(x => ({ ...x })); } } } });
globalThis.document = { documentElement: { classList: { contains: () => klasse } } };
globalThis.CustomEvent = globalThis.CustomEvent || class extends Event { constructor(n, o) { super(n); this.detail = o && o.detail; } };
window.addEventListener('kontor:frisch', e => ereignisse.push(e.detail));
const S = await import('../src/renderer/kern/speicher.js');
const pause = ms => new Promise(r => setTimeout(r, ms));

test('Erkennt, was die Datenbank ändert', () => {
  for (const s of ["select rechnung.speichern('kunden', $1, $2::jsonb)", 'select rechnung.festschreiben($1)', 'select rechnung.zahlung_eingang($1)', 'select rechnung.status($1)', "select rechnung.loeschen('rechnungen', $1)", 'insert into rechnung.kontoauszuege(hash) values ($1)']) assert.ok(S.aendert(s), s);
  for (const s of [S.LISTEN.rechnungen, S.LISTEN.kunden, 'select rechnung.az($1) as r', 'select rechnung.pruefen() p', 'select count(*)::int n from rechnung.rechnungen']) assert.ok(!S.aendert(s), s);
});
test('Gleichzeitige Anfragen teilen sich einen Abruf, außerhalb des Wechsels immer frisch', async () => {
  S.leeren(); rufe = []; await Promise.all([S.liste('rechnungen'), S.liste('rechnungen'), S.liste('rechnungen')]); assert.equal(rufe.length, 1);
  await S.liste('rechnungen'); assert.equal(rufe.length, 2);
});
test('Beim Wechsel sofort aus dem Speicher, Änderungen von außen werden gemeldet', async () => {
  klasse = true; rufe = []; const l = await S.liste('rechnungen'); assert.equal(rufe.length, 0); l[0].nr = 'verändert';
  assert.equal((await S.liste('rechnungen'))[0].nr, '1'); daten = [{ nr: '1' }, { nr: '2' }]; await pause(300); assert.deepEqual([...new Set(ereignisse)], ['rechnungen']);
});
test('Nach dem Speichern gilt der Speicher nicht mehr', async () => {
  await S.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", []); rufe = []; await S.liste('rechnungen'); assert.equal(rufe.length, 1); klasse = false;
});
