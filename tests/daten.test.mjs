// Datenschicht: Migrationen, Übernahme bestehender Datenbanken, GoBD-Schutz, Server-Weg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { oeffne, migrieren } = require('../src/main/daten/index.js');
const ORDNER = path.resolve(import.meta.dirname, '../db/migrations');
/* Aus den Dateien gelesen, damit eine neue Migration die Tests nicht veralten lässt */
const ALLE = fs.readdirSync(ORDNER).filter(f => /^\d{4}_.+\.sql$/.test(f)).sort();
const NUR_SERVER = ALLE.filter(f => /^-- kontor:nur-server\s*$/m.test(fs.readFileSync(path.join(ORDNER, f), 'utf8')));
const LOKAL = ALLE.filter(f => !NUR_SERVER.includes(f));
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const XML = '<?xml version="1.0" encoding="UTF-8"?><rsm:CrossIndustryInvoice>' + 'x'.repeat(300) + '</rsm:CrossIndustryInvoice>';

async function neueLokale() { const db = await oeffne({ art: 'lokal' }); return db; }
async function festschreiben(db, nr, datum) {
  await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [nr, JSON.stringify({ nr, datum, status: 'entwurf', positionen: [{ text: 'Test', menge: 1, preis: 55 }] })]);
  const doc = { nr, datum, status: 'entwurf', positionen: [{ text: 'Test', menge: 1, preis: 55 }], festgeschrieben: { xmlHash: sha(XML), hash: 'h' } };
  return db.abfrage('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb)', [nr, JSON.stringify(doc), XML, '{}']);
}

test('Neue lokale Datenbank: alle Migrationen laufen, zweiter Lauf ändert nichts', async () => {
  const db = await neueLokale();
  const b1 = await migrieren(db, { ordner: ORDNER, version: 'test' });
  assert.equal(b1.fehler, null);
  assert.deepEqual(b1.ausgefuehrt, LOKAL);
  assert.deepEqual(b1.uebersprungen, NUR_SERVER);
  assert.ok(NUR_SERVER.includes('0003_sprachzugang.sql') && NUR_SERVER.includes('0004_sicherung.sql'));
  const b2 = await migrieren(db, { ordner: ORDNER, version: 'test' });
  assert.deepEqual([b2.ausgefuehrt, b2.vorhanden, b2.fehler], [[], [], null]);
  await db.schliessen();
});

test('Bestehende Datenbank (Kontor 2.x) wird nur vermerkt, nicht neu eingerichtet – Daten bleiben', async () => {
  const db = await neueLokale();
  for (const f of ['0001_grundschema.sql', '0002_jahressperre_und_mahnungen.sql'])
    await db.ausfuehren(fs.readFileSync(path.join(ORDNER, f), 'utf8').replace(/__VERSION__/g, '2.2.1'));
  await db.abfrage("select rechnung.speichern('kunden', '10001', '{\"name\":\"Testkunde\"}'::jsonb)");
  const vorher = (await db.abfrage('select count(*)::int n from rechnung.protokoll'))[0].n;
  const b = await migrieren(db, { ordner: ORDNER, version: 'test' });
  assert.deepEqual(b.ausgefuehrt, LOKAL.slice(2));   // neu in Kontor 3.0, kommt zu bestehenden Datenbanken hinzu
  assert.deepEqual(b.vorhanden, ['0001_grundschema.sql', '0002_jahressperre_und_mahnungen.sql']);
  assert.equal((await db.abfrage("select doc->>'name' n from rechnung.kunden where kdnr='10001'"))[0].n, 'Testkunde');
  assert.equal((await db.abfrage('select count(*)::int n from rechnung.protokoll'))[0].n, vorher);
  await db.schliessen();
});

test('GoBD: festgeschriebene Rechnung ist unveränderbar, Protokoll ist fest, Prüfung ist grün', async () => {
  const db = await neueLokale(); await migrieren(db, { ordner: ORDNER, version: 'test' });
  await festschreiben(db, '2026-90001', '2026-12-01');
  await assert.rejects(db.abfrage("update rechnung.rechnungen set doc = doc || '{\"betreff\":\"geändert\"}' where nr='2026-90001'"));
  await assert.rejects(db.abfrage("delete from rechnung.rechnungen where nr='2026-90001'"));
  await assert.rejects(db.abfrage('truncate rechnung.rechnungen'));
  await assert.rejects(db.abfrage("update rechnung.protokoll set aktion='x'"));
  await assert.rejects(db.abfrage('delete from rechnung.protokoll'));
  const p = (await db.abfrage('select rechnung.pruefen() p'))[0].p;
  assert.equal(p.ok, true, JSON.stringify(p.fehler));
  assert.equal(p.belege, 1);
  await db.schliessen();
});

test('Jahressperre: abgeschlossenes Jahr (2024) kann nicht mehr festgeschrieben werden', async () => {
  const db = await neueLokale(); await migrieren(db, { ordner: ORDNER, version: 'test' });
  await assert.rejects(festschreiben(db, '2024-90001', '2024-05-01'), /abgeschlossen/);
  await db.schliessen();
});

test('Server-Weg (wie Supabase): Nur-Lesen schützt, Migration wird nur simuliert', async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
  const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
  // Testserver wie Supabase (mit den Rollen anon/authenticated). Je Phase ein frischer Server.
  async function testserver() {
    const pg = await PGlite.create({ extensions: { pgcrypto } });
    await pg.exec('create role anon; create role authenticated;');
    const srv = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' }); await srv.start();
    return { adresse: `postgres://postgres@127.0.0.1:${srv.server.address().port}/postgres?sslmode=disable`,
      stopp: async () => { await srv.stop(); await pg.close(); } };
  }
  let s1 = await testserver(), adresse = s1.adresse;

  const lesen = await oeffne({ art: 'server', adresse, nurLesen: true, max: 1 });
  assert.equal(lesen.nurLesen, true);
  const sim = await migrieren(lesen, { ordner: ORDNER, version: 'test' });
  assert.equal(sim.offen.length, ALLE.length);
  await assert.rejects(lesen.abfrage('create table x(a int)'), /read-only/);
  await lesen.schliessen(); await s1.stopp();
  const s2 = await testserver(); adresse = s2.adresse;

  const schreiben = await oeffne({ art: 'server', adresse, nurLesen: false, max: 1 });
  const b = await migrieren(schreiben, { ordner: ORDNER, version: 'test' });
  assert.equal(b.fehler, null);
  const VON_HAND = ALLE.filter(f => /^-- kontor:von-hand\s*$/m.test(fs.readFileSync(path.join(ORDNER, f), "utf8")));   // läuft erst nach ausdrücklichem Ja
  assert.equal(b.ausgefuehrt.length, ALLE.length - VON_HAND.length); assert.deepEqual(b.uebersprungen, VON_HAND);
  const zahl = (await schreiben.abfrage("select 12.5::numeric z, 7::bigint g, now() t"))[0];
  assert.equal(typeof zahl.z, 'number'); assert.equal(typeof zahl.g, 'number'); assert.equal(typeof zahl.t, 'string');
  await schreiben.schliessen();
  await s2.stopp();
});

test('Sicherung und Wiederherstellung: Umzug in eine neue Datenbank ist vollständig und GoBD-geprüft', async () => {
  const { einrichtung } = require('../src/main/daten/index.js');
  const a = await neueLokale(); await migrieren(a, { ordner: ORDNER, version: 'test' });
  assert.equal(await einrichtung.neuAnfangen(a, 'test'), true);
  await a.abfrage("select rechnung.speichern('kunden', '10001', '{\"name\":\"Beispiel GmbH\"}'::jsonb)");
  await festschreiben(a, '2026-90002', '2026-12-02');
  const sicherung = (await a.abfrage('select rechnung.sicherung() s'))[0].s;
  await a.schliessen();

  const b = await neueLokale(); await migrieren(b, { ordner: ORDNER, version: 'test' });
  const p = await einrichtung.wiederherstellen(b, sicherung);
  assert.equal(p.ok, true, JSON.stringify(p.fehler));
  assert.equal(p.belege, 1);
  assert.equal(await einrichtung.neuAnfangen(b, 'test'), false);
  await assert.rejects(einrichtung.wiederherstellen(b, sicherung), /leere Datenbank/);
  await b.schliessen();
});

test('Sicherungsdatei: .json und .json.gz, mit und ohne Hülle; Fremddateien werden abgelehnt', async () => {
  const zlib = await import('node:zlib');
  const { sicherungLesen } = require('../src/main/daten/sicherungsdatei.js');
  const d = { format: 'hms-rechnung-backup', version: 1, erstellt: '2026-12-16T18:21:36Z', firma: null, kunden: [{ kdnr: '1' }], bausteine: [], rechnungen: [], protokoll: [] };
  const huelle = Buffer.from(JSON.stringify({ kontor: 'Sicherung', erstellt: 'x', daten: d }));
  assert.equal(sicherungLesen(huelle).uebersicht.kunden, 1);
  assert.equal(sicherungLesen(zlib.gzipSync(huelle)).daten.format, 'hms-rechnung-backup');
  assert.equal(sicherungLesen(Buffer.from(JSON.stringify(d))).uebersicht.rechnungen, 0);
  assert.throws(() => sicherungLesen(Buffer.from('{"a":1}')), /keine Kontor-Sicherung/);
  assert.throws(() => sicherungLesen(Buffer.from('kaputt')), /kein gültiges JSON/);
});

test('Sicherung vollständig (0006): Jahresabschluss, Kontoauszüge, Arbeitszeit wandern mit', async () => {
  const { einrichtung } = require('../src/main/daten/index.js');
  const a = await neueLokale(); await migrieren(a, { ordner: ORDNER, version: 'test' }); await einrichtung.neuAnfangen(a, 'test');
  await festschreiben(a, '2024-90001', '2026-12-01');
  await a.abfrage("insert into rechnung.kontoauszuege(hash, datei, konto, anzahl, eingaenge) values ('h1', 'auszug.xml', 'DE02', 5, 2)");
  await a.abfrage("insert into rechnung.arbeitszeit(notiz) values ('Test')");
  await a.abfrage("insert into rechnung.jahresabschluss(jahr, gesperrt_ab, anzahl, belege_hash) values (2024, now(), 0, 'x')");
  const s = (await a.abfrage('select rechnung.sicherung() s'))[0].s; await a.schliessen();
  assert.equal(s.version, 2); assert.equal(s.kontoauszuege.length, 1); assert.equal(s.arbeitszeit.length, 1); assert.equal(s.jahresabschluss.length, 1);
  const b = await neueLokale(); await migrieren(b, { ordner: ORDNER, version: 'test' });
  const p = await einrichtung.wiederherstellen(b, s); assert.equal(p.ok, true, JSON.stringify(p.fehler));
  assert.equal((await b.abfrage('select count(*)::int n from rechnung.kontoauszuege'))[0].n, 1);
  await b.abfrage("insert into rechnung.kontoauszuege(hash) values ('h2')");   // Zähler nach dem Einspielen korrekt
  assert.equal((await b.abfrage('select count(*)::int n from rechnung.jahresabschluss'))[0].n, 1);
  await b.schliessen();
});
