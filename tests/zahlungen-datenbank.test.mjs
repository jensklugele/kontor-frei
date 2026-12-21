// Zahlungseingänge mit echter Datenbank (lokal, PGlite): Abhaken, Rückgängig, Protokoll, GoBD-Schutz (Migration 0005).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import path from 'node:path';
import { datenbankQuelle } from '../src/renderer/daten/kontor-quelle.js';
import { erwartet, kacheln } from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';

const require = createRequire(import.meta.url);
const { oeffne, migrieren } = require('../src/main/daten/index.js');
const ORDNER = path.resolve(import.meta.dirname, '../db/migrations');
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const XML = '<?xml version="1.0" encoding="UTF-8"?><rsm:CrossIndustryInvoice>' + 'x'.repeat(300) + '</rsm:CrossIndustryInvoice>';
const JETZT = new Date();
const HEUTE = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(JETZT); // Kontor rechnet mit deutscher Zeit (wie die Datenbank)
const plus = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function rechnung(db, nr, datum, ep, { versenden = true } = {}) {
  const doc = { nr, datum, status: 'entwurf', art: 'einzelrechnung', ustSatz: 19, empfaenger: ['Muster GmbH ' + nr, 'Weg 1'], positionen: [{ text: 'Arbeit', menge: 1, ep }] };
  await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [nr, JSON.stringify(doc)]);
  await db.abfrage('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb)', [nr, JSON.stringify({ ...doc, festgeschrieben: { xmlHash: sha(XML), hash: 'h' } }), XML, '{}']);
  if (versenden) await db.abfrage("select rechnung.status($1, 'versendet', $2::jsonb, 'versendet', '{}'::jsonb)", [nr, JSON.stringify({ versendetAm: datum + 'T10:00:00Z' })]);
}
async function bereit() {
  const db = await oeffne({ art: 'lokal' });
  const m = await migrieren(db, { ordner: ORDNER, version: 'test' });
  assert.equal(m.fehler, null);
  const j = HEUTE.slice(0, 4);
  await rechnung(db, j + '-90001', plus(HEUTE, -3), 100);          // fällig in 11 Tagen, versendet
  await rechnung(db, j + '-90002', plus(HEUTE, -1), 50, { versenden: false }); // festgeschrieben, nicht versendet, fällig in 13 Tagen
  await rechnung(db, j + '-90003', plus(HEUTE, -20), 10);          // überfällig
  return { db, j };
}
const status = async (db, nr) => (await db.abfrage('select status, doc from rechnung.rechnungen where nr=$1', [nr]))[0];
const pruefen = async db => (await db.abfrage('select rechnung.pruefen() p'))[0].p;

test('Abhaken und Rückgängig in der Datenbank: Status, Protokoll, Prüfsummen bleiben gültig', async () => {
  const { db, j } = await bereit();
  const q = await datenbankQuelle(db.abfrage);
  const vorher = erwartet(await q.rechnungen(), { heute: HEUTE, tage: 14 });
  assert.equal(vorher.summe, 178.5);                                 // 119,00 + 59,50
  assert.equal(vorher.ueberfaellig.anzahl, 1);

  let gemeldet = 0; q.abonnieren(() => gemeldet++);
  await q.alsBezahlt(j + '-90001', HEUTE);
  const s1 = await status(db, j + '-90001');
  assert.equal(s1.status, 'bezahlt'); assert.equal(s1.doc.bezahltAm, HEUTE);
  assert.equal(gemeldet, 1);
  const nachher = await q.rechnungen();
  assert.equal(erwartet(nachher, { heute: HEUTE, tage: 14 }).summe, 59.5, 'fällt aus der erwarteten Summe');
  assert.equal(kacheln(nachher, { heute: HEUTE }).bezahlt.summe, 119, 'zählt in der Kachel „Bezahlt“');

  await q.zahlungZuruecknehmen(j + '-90001');
  const s2 = await status(db, j + '-90001');
  assert.equal(s2.status, 'versendet'); assert.equal(s2.doc.bezahltAm, undefined);

  await q.alsBezahlt(j + '-90002', plus(HEUTE, -1));
  await q.zahlungZuruecknehmen(j + '-90002');
  assert.equal((await status(db, j + '-90002')).status, 'offen', 'nicht versendete Rechnung geht zurück auf „offen“');

  const p = await q.protokoll(j + '-90001');
  assert.deepEqual(p.slice(-2).map(x => x.aktion), ['als bezahlt markiert', 'Zahlung zurückgenommen']);
  assert.equal(p.at(-2).details.bezahltAm, HEUTE);
  assert.equal(p.at(-1).details.warBezahltAm, HEUTE);
  assert.equal(p.at(-1).details.zurueckAuf, 'versendet');
  assert.ok(p.at(-1).zeit, 'Zeitstempel vorhanden');

  const g = await pruefen(db);
  assert.equal(g.ok, true, JSON.stringify(g.fehler));                // Festschreibungs-Prüfsummen und Protokollkette unverändert gültig
  await db.schliessen();
});

test('GoBD-Schutz: kein Zurücksetzen am Protokoll vorbei, keine Inhaltsänderung, keine Zukunft, kein Storno', async () => {
  const { db, j } = await bereit();
  const q = await datenbankQuelle(db.abfrage);
  await q.alsBezahlt(j + '-90001', HEUTE);
  // direkt am Trigger vorbei zurücksetzen – abgewiesen
  await assert.rejects(db.abfrage(`update rechnung.rechnungen set doc = doc || '{"status":"versendet"}' where nr=$1`, [j + '-90001']), /nicht erlaubt/);
  // mit Freigabe, aber zusätzlich einen anderen Wert ändern – abgewiesen
  await assert.rejects(db.transaktion(async t => {
    await t.abfrage("select set_config('rechnung.zahlung_zurueck', 'on', true)");
    await t.abfrage(`update rechnung.rechnungen set doc = (doc - 'bezahltAm') || '{"status":"versendet","versendetAn":"x@y.de"}' where nr=$1`, [j + '-90001']);
  }), /nur der Zahlungsstatus/);
  await assert.rejects(db.abfrage('select rechnung.zahlung_eingang($1, $2::date)', [j + '-90003', plus(HEUTE, 1)]), /Zukunft/);
  await assert.rejects(db.abfrage('select rechnung.zahlung_eingang($1, $2::date)', [j + '-90001', HEUTE]), /kann nicht als bezahlt/);
  await assert.rejects(db.abfrage('select rechnung.zahlung_zuruecknehmen($1)', [j + '-90003']), /nicht als bezahlt/);
  await assert.rejects(q.alsBezahlt(j + '-90003', plus(HEUTE, 1)), /Zukunft/);
  assert.equal((await pruefen(db)).ok, true);
  await db.schliessen();
});

test('Nur-Lesen: Anzeigen ja, Abhaken gesperrt', async () => {
  const { db, j } = await bereit();
  const q = await datenbankQuelle(db.abfrage, { nurLesen: true });
  assert.equal((await q.rechnungen()).length, 3);
  await assert.rejects(q.alsBezahlt(j + '-90001', HEUTE), /nur zum Lesen/);
  assert.equal((await status(db, j + '-90001')).status, 'versendet');
  await db.schliessen();
});
