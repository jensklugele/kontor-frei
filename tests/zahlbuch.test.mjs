// Zahlbuch: Welche Zahlung darf Kontor allein verbuchen, welche nicht? (erfundene Beispiele) Dazu Teilzahlung, Abschlag und Rückgängig gegen die echte Datenbank-Logik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module'; import crypto from 'node:crypto';
import { trennen } from '../src/renderer/bereiche/bank/kern.js';
import { zahlbuch, ZAHLBUCH_SQL, plan, einstufen, rueckgaenge, gezahlt, belege, TEIL, TEIL_ZURUECK } from '../src/renderer/bereiche/bank/zahlbuch.js';
import { wofuer } from '../src/renderer/bereiche/rechnungen/kern.js';
import { erwartet, zuletzt } from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';
import { datenbankQuelle } from '../src/renderer/daten/kontor-quelle.js';
import { raten, texte } from '../src/renderer/bereiche/mahnungen/kern.js';
const require = createRequire(import.meta.url), P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const calc = HMS.calc;
const R = (nr, ep, x = {}) => ({ nr, datum: '2026-12-10', status: 'versendet', ustSatz: 19, empfaenger: ['WEG Lindenallee 12'], objekt: 'Lindenallee 12', betreff: 'Erneuerung der Deckenspots und Wartung der Fenster, Wohnung Beispielmann', positionen: [{ text: 'L', menge: 1, ep }], ...x });
let lauf = 0; const U = (betrag, zweck, name = 'Zahler', datum = '2026-12-21') => ({ datum, betrag, zweck, name, abdruck: 'a' + (++lauf) });
const eins = (u, O, b) => { const m = einstufen(u, O, calc, b); return m && { nr: m.inv.nr, art: m.art, sicher: m.sicher }; };

test('Allein verbucht: Nummer und Betrag, Kurznummer und Betrag, Betrag mit passendem Text', () => {
  const O = [R('2026-90001', 100), R('2026-90002', 200, { objekt: 'Parkstr. 7', betreff: 'Heizung' })];
  assert.deepEqual(eins(U(119, 'RG Nr. 2026-90001 WEG'), O), { nr: '2026-90001', art: 'voll', sicher: true });
  assert.deepEqual(eins(U(238, 'Rechnung 90002'), O), { nr: '2026-90002', art: 'voll', sicher: true });
  assert.deepEqual(eins(U(119, 'Wohnung Beispielmann neue Deckenspots Fenster'), O), { nr: '2026-90001', art: 'voll', sicher: true });
  assert.ok(belege(U(1, 'LINDENALLEE Fenster'), O[0]).length >= 2);
});

test('Nicht allein: nur der Betrag, fremde Nummer, zu viel, zurückgenommen, vor dem Rechnungsdatum, zwei gleiche Beträge', () => {
  const O = [R('2026-90001', 100)];
  assert.equal(eins(U(119, 'Danke'), O).sicher, false);
  assert.equal(eins(U(119, 'Deckenspots Fenster RE 2025-1044'), O).sicher, false);
  assert.equal(eins(U(119, '2026-90001 und 2026-80000'), O).sicher, false);
  assert.deepEqual(eins(U(130, '2026-90001'), O), { nr: '2026-90001', art: 'ueber', sicher: false });
  assert.equal(eins(U(119, '2026-90001', 'Z', '2026-12-01'), O).sicher, false);
  assert.equal(eins(U(119, '2026-90001'), O, zahlbuch([{ nr: '2026-90001', aktion: 'Zahlung zurückgenommen', details: {} }])).sicher, false);
  assert.equal(eins(U(119, 'Deckenspots Fenster'), [R('2026-90001', 100), R('2026-90003', 100)]), null);
  assert.equal(eins(U(-119, '2026-90001'), O), null); assert.equal(eins({ ...U(119, '2026-90001'), vorgemerkt: true }, O), null);
  assert.equal(eins(U(119, '2026-90001'), [R('2026-90001', 100, { art: 'storno' })]), null);
});

test('Teilzahlungen summieren sich im selben Auszug, der Rest macht die Rechnung voll', () => {
  const p = plan([U(69, '2026-90001', 'Z', '2026-12-22'), U(50, '2026-90001', 'Z', '2026-12-20')], [R('2026-90001', 100)], calc);
  assert.deepEqual(p.map(z => [z.m.art, z.m.betrag, z.m.sicher]), [['teil', 50, true], ['voll', 69, true]]); assert.equal(p[0].m.rest, 69);
  assert.equal(plan([U(119, '2026-90001'), U(119, '2026-90001')], [R('2026-90001', 100)], calc)[1].m, null, 'zweite gleiche Zahlung wird nicht noch einmal gebucht');
});

test('Sammelüberweisung: Summe muss auf den Cent stimmen', () => {
  const O = [R('2026-90001', 100), R('2026-90002', 200)];
  assert.deepEqual(eins(U(357, '2026-90001, 2026-90002'), O), { nr: '2026-90001', art: 'sammel', sicher: true });
  assert.equal(eins(U(356.99, '2026-90001, 2026-90002'), O).sicher, false);
});

test('Monatlicher Abschlag: mit Nummer sofort, ohne Nummer erst nach einmal Bestätigen; alte Nummer im Dauerauftrag fragt nach', () => {
  const J = R('2027-9001', 1200, { abschlag: true, art: 'jahresrechnung', datum: '2027-01-02' }), rate = calc(J).abschlag, u = (z, n = 'WEG Lindenallee', d = '2027-01-05') => U(rate, z, n, d);
  assert.deepEqual(eins(u('2027-9001 Januar'), [J]), { nr: '2027-9001', art: 'abschlag', sicher: true });
  assert.equal(eins(u('Hausmeister Lindenallee'), [J]).sicher, false); assert.equal(eins(u('RE 2026-1066'), [J]).sicher, false);
  const b = zahlbuch([{ nr: '2027-9001', aktion: TEIL, details: { id: 'x', abdruck: 'x', betrag: rate, art: 'abschlag', zahler: 'weg lindenallee' } }]);
  assert.equal(eins(u('RE 2026-1066'), [J], b).sicher, true, 'gleicher Zahler, gleicher Betrag'); assert.equal(eins(u('Februar', 'Jemand anders'), [J], b).sicher, false);
  assert.equal(einstufen(U(rate * 3, '2027-9001', 'Z', '2027-01-05'), [J], calc).raten, 3); assert.equal(eins(U(77.77, '2027-9001', 'Z', '2027-01-05'), [J]).sicher, false);
});

test('Zahlbuch: derselbe Eingang zählt einmal, Zurücknehmen wirkt, Rückläufer werden erkannt', () => {
  const t = (id, betrag) => ({ nr: 'A', aktion: TEIL, details: { id, abdruck: id, betrag } });
  assert.equal(gezahlt(zahlbuch([t('1', 0.1), t('1', 0.1), t('2', 0.2)]), 'A'), 0.3);
  const b = zahlbuch([t('1', 10), t('2', 5), { nr: 'A', aktion: TEIL_ZURUECK, details: { id: '1' } }]); assert.equal(gezahlt(b, 'A'), 5); assert.ok(b.abdruecke.has('1'), 'wird nicht von selbst neu gebucht');
  assert.equal(rueckgaenge([U(-119, 'Rueckueberweisung 2026-90001'), U(-50, 'Strom')], [R('2026-90001', 100, { status: 'bezahlt' })], calc).length, 1);
});

test('Übersicht: Teilzahlung mindert die Erwartung, die Liste trennt bezahlt und offen', () => {
  const r = (nr, brutto, x = {}) => ({ nr, datum: '2026-12-16', brutto, status: 'versendet', art: 'einzelrechnung', ...x });
  const L = [r('a', 100, { gezahlt: 40 }), r('b', 50, { status: 'bezahlt' }), r('c', 10, { datum: '2026-12-27' })], e = erwartet(L, { heute: '2026-12-27', tage: 7 });
  assert.equal(e.summe, 60); assert.deepEqual(e.spaeter, { summe: 10, anzahl: 1 });
  const z = zuletzt(L, { heute: '2026-12-27' }); assert.equal(z.summe, 160); assert.deepEqual(z.bezahlt, { summe: 50, anzahl: 1 }); assert.deepEqual(z.offen, { summe: 70, anzahl: 2 });
});

test('Mahnwesen zieht Gezahltes ab', () => {
  const J = R('J', 1200, { abschlag: true, datum: '2027-01-02' }), c = calc(J);
  assert.equal(raten(J, {}, c, '2027-02-20').summe, Math.round(c.abschlag * 200) / 100); assert.equal(raten(J, {}, c, '2027-02-20', c.abschlag * 2).summe, 0);
  assert.match(texte(R('X', 100), 1, '2027-01-10', 0, { brutto: 69, schon: 50 }).absaetze[0], /Teilzahlung von 50,00 € ist dabei schon abgezogen/);
});

test('Kein Objekt: Kundenname, sonst E-Mail, sonst Kundennummer', () => {
  assert.equal(wofuer({ objekt: 'Lindenallee 12', empfaenger: ['X'] }), 'Lindenallee 12'); assert.equal(wofuer({ objekt: ' ', empfaenger: ['', 'Herr Max Beispiel'] }), 'Herr Max Beispiel');
  assert.equal(wofuer({ email: 'a@beispiel.de' }), 'a@beispiel.de'); assert.equal(wofuer({ kdnr: '7' }), 'Kunde 7'); assert.equal(wofuer({}), '');
});

test('Gegen die Datenbank: Auszug zweimal eingelesen bucht nur einmal, Protokollkette bleibt gültig', async () => {
  const { oeffne, migrieren } = require('../src/main/daten/index.js'), db = await oeffne({ art: 'lokal' });
  assert.equal((await migrieren(db, { ordner: path.resolve(import.meta.dirname, '../db/migrations'), version: 'test' })).fehler, null);
  globalThis.window = Object.assign(new EventTarget(), { kontor: { daten: { abfrage: db.abfrage, status: async () => ({}) } } }); globalThis.document = globalThis.document || { documentElement: { classList: { contains: () => false } } };
  const { vorschlagBuchen, buchLaden, teilZurueck } = await import('../src/renderer/bereiche/bank/buchen.js');
  const XML = '<?xml version="1.0" encoding="UTF-8"?><rsm:CrossIndustryInvoice>' + 'x'.repeat(300) + '</rsm:CrossIndustryInvoice>', sha = crypto.createHash('sha256').update(XML, 'utf8').digest('hex');
  for (const d of [R('2026-90001', 100), R('2026-90002', 200), R('2026-90003', 300)]) { const doc = { ...d, datum: '2026-01-10', status: 'entwurf', art: 'einzelrechnung' };
    await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [d.nr, JSON.stringify(doc)]); await db.abfrage('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb)', [d.nr, JSON.stringify({ ...doc, festgeschrieben: { xmlHash: sha, hash: 'h' } }), XML, '{}']); }
  const A = [U(119, 'RE 2026-90001', 'A', '2026-01-20'), U(100, 'RE 2026-90002', 'B', '2026-01-21'), U(357, 'Danke', 'C', '2026-01-22')].map(({ abdruck, ...u }) => u);
  const lesen = async () => { const { neu } = trennen(A.map(u => ({ ...u }))); const O = (await db.abfrage("select nr, status, art, doc from rechnung.rechnungen where status in ('offen','versendet')")).map(z => ({ ...z.doc, nr: z.nr, status: z.status, art: z.art }));
    const P = plan(neu, O, calc, await buchLaden()).filter(z => z.m && z.m.sicher); for (const z of P) await vorschlagBuchen(z, { automatisch: true }); return P.map(z => z.m.inv.nr + ' ' + z.m.art); };
  assert.deepEqual(await lesen(), ['2026-90001 voll', '2026-90002 teil']); assert.deepEqual(await lesen(), []);
  const st = Object.fromEntries((await db.abfrage('select nr, status from rechnung.rechnungen')).map(z => [z.nr, z.status])); assert.deepEqual(st, { '2026-90001': 'bezahlt', '2026-90002': 'offen', '2026-90003': 'offen' });
  const q = await datenbankQuelle(db.abfrage); assert.equal((await q.rechnungen()).find(r => r.nr === '2026-90002').gezahlt, 100);
  const b = await buchLaden(); await teilZurueck('2026-90002', b.rechnungen.get('2026-90002').buchungen[0].id); assert.equal(gezahlt(await buchLaden(), '2026-90002'), 0); assert.deepEqual(await lesen(), [], 'Zurückgenommenes bucht Kontor nicht von selbst wieder');
  assert.equal((await db.abfrage('select rechnung.pruefen() p'))[0].p.ok, true); assert.equal((await db.abfrage(ZAHLBUCH_SQL)).length, 3); await db.schliessen();
});
