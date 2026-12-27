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

test('Lokale Kopie: nach dem Tausch liegt die vorige noch da, eine beschädigte wird ersetzt', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-spiegel-')), ordner = path.join(tmp, 'spiegel');
  const server = await oeffneLokal({ ordner: path.join(tmp, 'server') }); await migrieren(server, { ordner: MIG, version: 'test' });
  const bauen = () => OFF.spiegelBauen(server, { ordner, oeffneLokal, migrieren, migrationen: MIG, version: 'test' });
  assert.equal(OFF.spiegelDa(ordner), false); await assert.rejects(OFF.spiegelOeffnen(ordner, oeffneLokal), /Keine lokale Kopie/);
  await server.abfrage("select rechnung.speichern('kunden', '1', $1::jsonb)", [JSON.stringify({ kdnr: '1', name: 'Eins' })]); await bauen();
  await server.abfrage("select rechnung.speichern('kunden', '2', $1::jsonb)", [JSON.stringify({ kdnr: '2', name: 'Zwei' })]); await bauen();
  const n = async () => { const d = await OFF.spiegelOeffnen(ordner, oeffneLokal); const r = (await d.abfrage('select count(*)::int n from rechnung.kunden'))[0].n; await d.schliessen(); return r; };
  assert.equal(await n(), 2); assert.ok(fs.existsSync(ordner + '-vorher'));
  fs.writeFileSync(path.join(ordner, 'global', 'pg_control'), 'kaputt'); assert.equal(await n(), 1, 'beschädigt: die vorige Kopie gilt'); assert.ok(fs.existsSync(ordner + '-defekt'));
  await bauen(); fs.rmSync(ordner, { recursive: true, force: true }); assert.equal(OFF.spiegelDa(ordner), true); assert.equal(await n(), 1, 'Absturz mitten im Tausch: die vorige Kopie gilt');
  await server.schliessen(); fs.rmSync(tmp, { recursive: true, force: true });
});

test('Abgleich: Netz bricht mitten drin ab – nichts geht verloren; am anderen Rechner jünger – beide Fassungen bleiben', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-abgleich-')), liste = OFF.warteliste(path.join(tmp, 'w.json'));
  const server = await oeffneLokal(); await migrieren(server, { ordner: MIG, version: 'test' });
  const SP = "select rechnung.speichern('rechnungen', $1, $2::jsonb)", doc = (nr, b, g) => JSON.stringify({ nr, status: 'entwurf', betreff: b, ...(g ? { geraet: g } : {}) });
  liste.hinzu(SP, ['E-1', doc('E-1', 'eins')]); liste.hinzu(SP, ['E-2', doc('E-2', 'zwei')]);
  let n = 0; const wackelig = { abfrage: async (q, w) => { if (/speichern/.test(q) && ++n === 2) throw new Error('Connection terminated unexpectedly'); return server.abfrage(q, w); } };
  await assert.rejects(OFF.abgleichen(wackelig, liste)); assert.equal(liste.anzahl(), 1, 'der zweite Eintrag wartet weiter');
  assert.equal((await OFF.abgleichen(server, liste)).ok, 1); assert.equal(liste.anzahl(), 0);
  liste.hinzu(SP, ['E-1', doc('E-1', 'offline')]);
  await server.abfrage(SP, ['E-1', doc('E-1', 'am PC weiter', { zuletzt: { art: 'win', name: 'Windows-PC', zeit: new Date(Date.now() + 60000).toISOString() } })]);
  assert.equal((await OFF.abgleichen(server, liste)).gerettet, 1);
  const z = Object.fromEntries((await server.abfrage('select nr, doc from rechnung.rechnungen')).map(r => [r.nr, r.doc.betreff])); assert.equal(z['E-1'], 'am PC weiter'); assert.equal(z['E-1-offline'], 'offline');
  await server.schliessen(); fs.rmSync(tmp, { recursive: true, force: true });
});

test('Hauptprogramm: nichts aus electron doppelt deklariert (verhindert sonst den Start)', () => {
  const s = fs.readFileSync(path.join(MIG, '../../src/main/main.js'), 'utf8'), namen = [...s.matchAll(/const \{([^}]+)\} = require\('electron'\)/g)].flatMap(m => m[1].split(',').map(x => x.trim()));
  assert.deepEqual(namen.filter((n, i) => namen.indexOf(n) !== i), []);
});
