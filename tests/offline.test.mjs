// Offline-Betrieb: Regeln, Warteliste, Spiegel und Abgleich (Kontor 3.2.28)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const OFF = require('../src/main/daten/offline.js');
const { oeffneLokal } = require('../src/main/daten/lokal.js');
const { migrieren } = require('../src/main/daten/migrationen.js');
const MIG = path.join(path.dirname(new URL(import.meta.url).pathname), '../db/migrations');

test('Offline-Regeln: Lesen ja, Entwürfe ja, Festschreiben/Firma/Zahlung nein', () => {
  assert.deepEqual(OFF.pruefeOffline('select doc from rechnung.rechnungen'), { ok: true, merken: false });
  const e = OFF.pruefeOffline("select rechnung.speichern('rechnungen', $1, $2::jsonb)", ['2026-11429', JSON.stringify({ status: 'entwurf' })]);
  assert.equal(e.ok, true); assert.equal(e.merken, true); assert.equal(e.nurEntwurf, '2026-11429');
  assert.equal(OFF.pruefeOffline("select rechnung.speichern('rechnungen', $1, $2::jsonb)", ['2026-1', JSON.stringify({ status: 'offen' })]).ok, false);
  assert.equal(OFF.pruefeOffline('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb, $5::jsonb)', []).ok, false);
  assert.match(OFF.pruefeOffline('select rechnung.festschreiben($1)', []).grund, /Festschreiben/);
  assert.equal(OFF.pruefeOffline("select rechnung.speichern('firma', '1', $1::jsonb)", ['{}']).ok, false);
  assert.equal(OFF.pruefeOffline('select rechnung.zahlung_eingang($1)', ['x']).ok, false);
  assert.equal(OFF.pruefeOffline("select rechnung.speichern('kunden', $1, $2::jsonb)", ['1', '{}']).merken, true);
  assert.equal(OFF.pruefeOffline('insert into rechnung.spickzettel (text) values ($1) returning id', ['x']).ok, true);
  assert.equal(OFF.pruefeOffline('update rechnung.spickzettel set erledigt_am = now() where id = $1', [1]).ok, false);
});

test('Spiegel bauen, offline Entwurf schreiben, Festschreiben gesperrt, Abgleich holt nach', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-offline-'));
  const server = await oeffneLokal({ ordner: path.join(tmp, 'server') });   // steht hier für Supabase
  assert.equal((await migrieren(server, { ordner: MIG, version: 'test' })).fehler, null);
  await server.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify({ name: 'Test' })]);
  await server.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", ['E-20261221-aaa', JSON.stringify({ status: 'entwurf', jahr: 2026, betreff: 'alt', positionen: [] })]);

  const ordner = path.join(tmp, 'spiegel');
  const stand = await OFF.spiegelBauen(server, { ordner, oeffneLokal, migrieren, migrationen: MIG, version: 'test' });
  assert.ok(stand); assert.equal(OFF.spiegelStand(ordner), stand);

  const liste = OFF.warteliste(path.join(tmp, 'warte.json'));
  const off = OFF.offlineQuelle(await oeffneLokal({ ordner }), liste, stand);
  assert.equal((await off.abfrage('select count(*)::int n from rechnung.rechnungen'))[0].n, 1);
  await off.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", ['E-20261221-aaa', JSON.stringify({ status: 'entwurf', jahr: 2026, betreff: 'neu offline', positionen: [] })]);
  await assert.rejects(off.abfrage('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb, $5::jsonb)', ['x', '{}', '', '{}', '{}']), /Festschreiben/);
  assert.equal(liste.anzahl(), 1);
  await off.schliessen();

  const r = await OFF.abgleichen(server, liste);
  assert.equal(r.ok, 1); assert.equal(liste.anzahl(), 0);
  assert.equal((await server.abfrage("select doc->>'betreff' b from rechnung.rechnungen where nr = 'E-20261221-aaa'"))[0].b, 'neu offline');
  await server.schliessen();
  fs.rmSync(tmp, { recursive: true, force: true });
});
