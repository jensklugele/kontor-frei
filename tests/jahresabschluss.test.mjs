// Jahresabschluss: gesperrte Jahre werden erfasst, Abschlussdatei nur einmal, Festschreiben im gesperrten Jahr verboten (lokale Datenbank).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import crypto from 'node:crypto';
const XML = '<rsm:CrossIndustryInvoice>' + 'x'.repeat(300) + '</rsm:CrossIndustryInvoice>';
const XH = crypto.createHash('sha256').update(XML, 'utf8').digest('hex');
const fest = d => JSON.stringify({ ...JSON.parse(d), festgeschrieben: { am: '2025-06-01T10:00:00Z', xmlHash: XH, hash: 'h' } });
import { bestaetigung } from '../src/renderer/bereiche/sicherung/jahresabschluss.js';
const require = createRequire(import.meta.url);
const { oeffne, migrieren, einrichtung } = require('../src/main/daten/index.js');
const ORDNER = path.resolve(import.meta.dirname, '../db/migrations');

test('Sperre, Abschluss, Datei einmalig', async () => {
  const db = await oeffne({ art: 'lokal' }); await migrieren(db, { ordner: ORDNER, version: 'test' });
  await einrichtung.neuAnfangen(db, 'test', { name: 'Muster' });
  const doc = nr => JSON.stringify({ nr, jahr: 2026, datum: '2026-06-01', status: 'entwurf', ustSatz: 19, empfaenger: ['A'], positionen: [{ text: 'x', menge: 1, ep: 10 }] });
  await db.abfrage("select rechnung.speichern('rechnungen', '2026-1', $1::jsonb)", [doc('2026-1')]);
  await db.abfrage("select rechnung.speichern('rechnungen', '2026-2', $1::jsonb)", [doc('2026-2')]);
  await db.abfrage("select rechnung.festschreiben('2026-1', $1::jsonb, $2, '{}'::jsonb)", [fest(doc('2026-1')), XML]);
  assert.equal((await db.abfrage('select rechnung.jahre_abschliessen() as r'))[0].r.length, 0, '2026 ist noch offen');
  // Zeit vorspulen: Stichtag für den Test in die Vergangenheit legen (nur in dieser Test-Datenbank)
  await db.abfrage("create or replace function rechnung.jahr_stichtag(p_jahr int) returns timestamptz language sql stable as $$ select now() - interval '1 day' $$");
  await assert.rejects(db.abfrage("select rechnung.festschreiben('2026-2', $1::jsonb, $2, '{}'::jsonb)", [fest(doc('2026-2')), XML]), /abgeschlossen/);
  const L = (await db.abfrage('select rechnung.jahre_abschliessen() as r'))[0].r;
  assert.equal(L.length, 1); assert.equal(L[0].jahr, 2026); assert.equal(L[0].anzahl, 1); assert.match(L[0].belege_hash, /^[0-9a-f]{64}$/);
  await db.abfrage('select rechnung.jahresabschluss_datei(2026, $1, $2, 10)', ['J.zip', 'ab']);
  await db.abfrage('select rechnung.jahresabschluss_datei(2026, $1, $2, 10)', ['Anders.zip', 'cd']);
  assert.equal((await db.abfrage('select datei from rechnung.jahresabschluss where jahr = 2026'))[0].datei, 'J.zip');
  assert.equal((await db.abfrage('select rechnung.jahre_abschliessen() as r'))[0].r.length, 1, 'zweiter Aufruf legt nichts doppelt an');
  await assert.rejects(db.abfrage('delete from rechnung.jahresabschluss'), /GoBD/);
  const t = bestaetigung(L[0], 'Muster'); assert.match(t, /JAHRESABSCHLUSS 2026/); assert.match(t, /31\.01\.2027 um 24:00 Uhr/);
  await db.schliessen?.();
});
