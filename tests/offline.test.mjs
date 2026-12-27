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

/* ---------- Abgleich: zwei Rechner, ein Server ---------- */
const RE = "select rechnung.speichern('rechnungen', $1, $2::jsonb)", KU = "select rechnung.speichern('kunden', $1, $2::jsonb)", LO = "select rechnung.loeschen('rechnungen', $1)";
async function aufbau(kunden = {}, belege = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-zwei-')), server = await oeffneLokal(); await migrieren(server, { ordner: MIG, version: 'test' });
  for (const [k, d] of Object.entries(kunden)) await server.abfrage(KU, [k, JSON.stringify({ kdnr: k, ...d })]);
  for (const [k, d] of Object.entries(belege)) await server.abfrage(RE, [k, JSON.stringify({ nr: k, status: 'entwurf', ...d })]);
  const rechner = async name => { const ordner = path.join(tmp, name, 'spiegel'); fs.mkdirSync(path.dirname(ordner)); await OFF.spiegelBauen(server, { ordner, oeffneLokal, migrieren, migrationen: MIG, version: 'test' });
    const liste = OFF.warteliste(path.join(tmp, name, 'w.json')), streit = OFF.konfliktListe(path.join(tmp, name, 'k.json')), q = OFF.offlineQuelle(await oeffneLokal({ ordner }), liste, ''); return { liste, streit, q, ab: (s = server) => OFF.abgleichen(s, liste, { konflikt: k => streit.hinzu(k) }) }; };
  const alle = async t => Object.fromEntries((await server.abfrage(`select ${t === 'kunden' ? 'kdnr' : 'nr'} id, doc from rechnung.${t}`)).map(r => [r.id, r.doc]));
  return { server, rechner, alle, ende: async (...r) => { for (const x of r) await x.q.schliessen(); await server.schliessen(); fs.rmSync(tmp, { recursive: true, force: true }); } };
}

test('Abgleich: Netz bricht vor, während und nach dem Speichern ab – nichts doppelt, nichts verloren', async () => {
  const A = await aufbau(), m = await A.rechner('mac');
  await m.q.abfrage(RE, ['E-1', JSON.stringify({ nr: 'E-1', status: 'entwurf', betreff: 'eins' })]); await m.q.abfrage(RE, ['E-1', JSON.stringify({ nr: 'E-1', status: 'entwurf', betreff: 'zwei' })]);
  await m.q.abfrage('insert into rechnung.spickzettel (text, kdnr, kunde, objekt, material, quelle) values ($1,$2,$3,$4,$5,$6) returning id', ['Lampe', null, '', '', null, 'diktat']);
  let n = 0; const wackelt = { ...A.server, transaktion: async fn => { n++; if (n === 1) throw new Error('read ECONNRESET'); const r = await A.server.transaktion(fn); if (n % 2 === 0) throw new Error('Connection terminated unexpectedly'); return r; } };
  for (let i = 0; i < 12 && m.liste.anzahl(); i++) await m.ab(wackelt).catch(() => {});
  assert.equal(m.liste.anzahl(), 0); assert.equal((await A.alle('rechnungen'))['E-1'].betreff, 'zwei');
  assert.equal((await A.server.abfrage('select count(*)::int n from rechnung.spickzettel'))[0].n, 1, 'Notiz nur einmal'); assert.equal(m.streit.alle().length, 0); await A.ende(m);
});
test('Abgleich: Kunde an zwei Rechnern geändert – verschiedene Felder zusammengeführt, gleiches Feld wird gefragt', async () => {
  const A = await aufbau({ 7: { name: 'Muster', email: 'alt@x.de', hinweis: 'alt' } }), w = await A.rechner('win'), m = await A.rechner('mac');
  await w.q.abfrage(KU, ['7', JSON.stringify({ kdnr: '7', name: 'Muster', email: 'neu@x.de', hinweis: 'vom PC' })]); await m.q.abfrage(KU, ['7', JSON.stringify({ kdnr: '7', name: 'Muster', email: 'alt@x.de', hinweis: 'vom Mac', telefon: '0341' })]);
  await w.ab(); const r = await m.ab(); assert.equal(r.streit, 1); let k = (await A.alle('kunden'))[7];
  assert.equal(k.email, 'neu@x.de'); assert.equal(k.telefon, '0341'); assert.equal(k.hinweis, 'vom PC', 'bis zur Entscheidung gilt der Server');
  const [s] = m.streit.alle(); assert.deepEqual(s.felder, [{ feld: 'hinweis', dort: 'vom PC', hier: 'vom Mac' }]);
  await OFF.streitLoesen(A.server, s, { hinweis: 'hier' }); assert.equal((await A.alle('kunden'))[7].hinweis, 'vom Mac'); await A.ende(w, m);
});
test('Abgleich: gleiche neue Kundennummer an zwei Rechnern – zwei Kunden bleiben zwei, der Entwurf folgt dem richtigen', async () => {
  const A = await aufbau(), w = await A.rechner('win'), m = await A.rechner('mac');
  await w.q.abfrage(KU, ['8', JSON.stringify({ kdnr: '8', name: 'Frau A' })]); await m.q.abfrage(KU, ['8', JSON.stringify({ kdnr: '8', name: 'Herr B' })]); await m.q.abfrage(RE, ['E-5', JSON.stringify({ nr: 'E-5', status: 'entwurf', kdnr: '8' })]);
  await w.ab(); await m.ab(); const k = await A.alle('kunden'); assert.equal(k[8].name, 'Frau A'); const b = Object.keys(k).find(x => k[x].name === 'Herr B'); assert.ok(b && b !== '8'); assert.equal((await A.alle('rechnungen'))['E-5'].kdnr, b); await A.ende(w, m);
});
test('Abgleich: Entwurf am anderen Rechner geändert, fertiggestellt oder gelöscht – beide Fassungen bleiben, falsche Uhr egal', async () => {
  const A = await aufbau({}, { 'E-1': { betreff: 'alt' }, 'E-2': { betreff: 'alt' }, 'E-3': { betreff: 'alt' } }), m = await A.rechner('mac');
  for (const nr of ['E-1', 'E-2']) { await m.q.abfrage(RE, [nr, JSON.stringify({ nr, status: 'entwurf', betreff: 'Mac', geraet: { zuletzt: { zeit: '2099-01-01' } } })]); await m.q.abfrage(RE, [nr, JSON.stringify({ nr, status: 'entwurf', betreff: 'Mac 2' })]); }
  await m.q.abfrage(LO, ['E-3']);
  await A.server.abfrage(RE, ['E-1', JSON.stringify({ nr: 'E-1', status: 'entwurf', betreff: 'PC' })]); await A.server.abfrage(LO, ['E-2']); await A.server.abfrage(RE, ['E-3', JSON.stringify({ nr: 'E-3', status: 'entwurf', betreff: 'PC' })]);
  await m.ab(); const r = await A.alle('rechnungen'), t = Object.values(r).map(d => d.betreff).sort();
  assert.equal(r['E-1'].betreff, 'PC'); assert.equal(r['E-3'].betreff, 'PC', 'hier gelöscht, dort geändert: bleibt'); assert.deepEqual(t, ['Mac 2', 'Mac 2', 'PC', 'PC']); assert.equal(m.streit.alle().length, 2); await A.ende(m);
});
test('Abgleich: Was der Server dauerhaft ablehnt, wird aufgehoben statt verworfen; Einträge aus alten Fassungen laufen weiter', async () => {
  const A = await aufbau({ 7: { name: 'M' } }), m = await A.rechner('mac');
  m.liste.hinzu(KU, ['un gültig', '{"name":"Z"}']); m.liste.hinzu(KU, ['7', '{"kdnr":"7","name":"M","email":"a@b.de"}']);
  const r = await m.ab(); assert.equal(m.liste.anzahl(), 0); const [k] = m.streit.alle(); assert.equal(k.art, 'abgelehnt'); assert.match(k.inhalt.werte[1], /"Z"/); assert.equal((await A.alle('kunden'))[7].email, 'a@b.de'); await A.ende(m);
});

test('Hauptprogramm: nichts aus electron doppelt deklariert (verhindert sonst den Start)', () => {
  const s = fs.readFileSync(path.join(MIG, '../../src/main/main.js'), 'utf8'), namen = [...s.matchAll(/const \{([^}]+)\} = require\('electron'\)/g)].flatMap(m => m[1].split(',').map(x => x.trim()));
  assert.deepEqual(namen.filter((n, i) => namen.indexOf(n) !== i), []);
});

test('Merkbuch: 400 Einträge gehen durch, ein unlesbares wird beiseitegelegt', async () => {
  const A = await aufbau(), m = await A.rechner('mac'); for (let i = 0; i < 400; i++) m.liste.hinzu(KU, ['K' + (i % 50), JSON.stringify({ kdnr: 'K' + (i % 50), name: 'N' + (i % 50), hinweis: 'v' + i })]);
  assert.equal((await m.ab()).ok, 400); assert.equal(m.liste.anzahl(), 0); assert.equal((await A.alle('kunden')).K49.hinweis, 'v399');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-buch-')), f = path.join(d, 'w.json'); fs.writeFileSync(f, '[{"id":"1","sq'); const l = OFF.warteliste(f); assert.equal(l.anzahl(), 0); l.hinzu(KU, ['1', '{}'], null); assert.equal(l.anzahl(), 1);
  assert.match(fs.readFileSync(path.join(d, fs.readdirSync(d).find(x => /defekt/.test(x))), 'utf8'), /"sq$/); fs.rmSync(d, { recursive: true, force: true }); await A.ende(m);
});
