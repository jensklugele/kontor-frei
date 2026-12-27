// Befunde aus dem Prüfbericht zu 3.2.52, jeder als Test (erfundene Daten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { auswerten, kundeFinden } from '../src/renderer/bereiche/diktat/kern.js';
import { datevDatei } from '../src/renderer/bereiche/sicherung/kern.js';
import { raten, texte, eintrag } from '../src/renderer/bereiche/mahnungen/kern.js';
import { kacheln, zahlStatus, belegAusZeile } from '../src/renderer/bereiche/auswertung/zahlungseingaenge/rechnen.js';
import { monatsDaten } from '../src/renderer/bereiche/start/monatsblick.js';
import { satzZuAusdruck, uebernahmeZiel } from '../src/renderer/kern/sprechrechnen.js';
import { rechne } from '../src/renderer/kern/rechner.js';
import { deNum } from '../src/renderer/bereiche/import/kern.js';
import { stornoAus } from '../src/renderer/bereiche/rechnungen/schreiben.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public/rechenkern');
globalThis.qrcode = require(path.join(P, 'qrcode.js')); for (const f of ['hms-kern.js', 'hms-datev.js']) vm.runInThisContext(fs.readFileSync(path.join(P, f), 'utf8'));
const { HMS, HMS_DATEV } = globalThis;

const JR = { nr: '2026-1', kdnr: '7', jahr: 2026, datum: '2026-12-10', von: '2027-01-01', bis: '2027-12-31', status: 'versendet', art: 'jahresrechnung', abschlag: true, ustSatz: 19, empfaenger: ['WEG Beispiel'], positionen: [{ text: 'Betreuung', menge: 12, einheit: 'Monat', ep: 100 }] };
const datev = (liste, jahr, d = {}) => datevDatei(HMS_DATEV, HMS.calc, { liste, kunden: [], firma: { datev: d }, jahr });
const zeilen = r => r.text.trim().split('\r\n').slice(2).map(z => { const f = z.split(';'); return { betrag: f[0], sh: f[1].replace(/"/g, ''), konto: f[7], tag: f[9] }; });

test('DATEV: Jahresrechnung fürs nächste Jahr steht genau einmal im richtigen Jahr', () => {
  assert.equal(datev([JR], 2026).zeilen, 0); const z = zeilen(datev([JR], 2027)); assert.deepEqual(z, [{ betrag: '1428,00', sh: 'S', konto: '8400', tag: '0101' }]);
  assert.equal(datev([JR], 2027, { monatlich: true }).zeilen, 12);
});
test('DATEV: Storno einer Jahresrechnung hebt sich im selben Jahr auf', () => {
  const st = { ...stornoAus({ ...JR }, { nr: 'ST-1', iso: '2026-12-20' }), status: 'offen' }, alt = { ...JR, status: 'storniert' };
  for (const monatlich of [false, true]) {
    assert.equal(datev([alt, st], 2026, { monatlich }).zeilen, 0); const z = zeilen(datev([alt, st], 2027, { monatlich }));
    assert.equal(z.reduce((s, x) => s + (x.sh === 'S' ? 1 : -1) * Math.round(Number(x.betrag.replace(',', '.')) * 100), 0), 0); assert.equal(z.length, monatlich ? 24 : 2);
  }
  const spaet = { ...st, datum: '2027-05-15' }; assert.ok(zeilen(datev([alt, spaet], 2027, { monatlich: true })).filter(z => z.sh === 'H').every(z => Number(z.tag.slice(2)) >= 5), 'Storno nie vor seinem Datum');
});
test('DATEV: Erlöskonto nach Steuersatz und Jahr', () => {
  const r = (satz, jahr) => ({ ...JR, abschlag: false, datum: jahr + '-03-01', von: jahr + '-03-01', bis: jahr + '-03-01', ustSatz: satz }); const k = (satz, jahr, d) => zeilen(datev([r(satz, jahr)], jahr, d))[0].konto;
  assert.deepEqual([k(19, 2026), k(7, 2026), k(0, 2026), k(0, 2025), k(16, 2020)], ['8400', '8300', '8192', '8195', '8200']);
  assert.deepEqual([k(19, 2026, { skr: '04' }), k(7, 2026, { skr: '04' }), k(0, 2026, { skr: '04' }), k(0, 2025, { skr: '04' })], ['4400', '4300', '4184', '4185']); assert.equal(k(19, 2026, { erloes19: '8405' }), '8405');
});
test('Mahnung bei Abschlägen: nur fällige Raten', () => {
  const c = HMS.calc(JR), f = { zahlungszielTage: 14 };
  assert.deepEqual([raten(JR, f, c, '2026-12-24').anzahl, raten(JR, f, c, '2026-12-25').anzahl, raten(JR, f, c, '2027-03-01').anzahl], [0, 1, 3]);
  assert.equal(raten(JR, f, c, '2027-03-01').summe, 357); assert.equal(raten(JR, f, c, '2028-06-01').summe, 1428);
  assert.equal(raten({ ...JR, datum: '2027-01-17' }, f, c, '2027-03-02').anzahl, 2, '31. eines Monats: im Februar gilt der letzte Tag');
  for (const st of [1, 2, 3]) { const T = texte(JR, st, '2027-03-08', 0, { firma: f, brutto: 357, rate: 119 }); assert.match(T.absaetze[0], /Abschläge/); assert.equal(T.gesamt, 357); assert.doesNotMatch(T.absaetze.join(' '), /1\.428/); }
  assert.equal(eintrag(1, 'x', 0, 'mail', 'a', 'y', 357).betrag, 357);
});
test('Übersicht: Abschlagsrechnungen sind nie mit dem Jahresbetrag überfällig, Zahlungsziel der Firma gilt', () => {
  const b = belegAusZeile({ nr: JR.nr, status: 'versendet', art: JR.art, doc: JR }); assert.equal(zahlStatus(b, '2027-06-01'), 'offen'); assert.equal(kacheln([b], { heute: '2027-06-01' }).ueberfaellig.anzahl, 0); assert.equal(kacheln([b], { heute: '2027-06-01' }).offeneForderungen.summe, 1428);
  const e = belegAusZeile({ nr: 'E', status: 'offen', doc: { ...JR, abschlag: false, datum: '2026-12-01' } }); assert.equal(kacheln([e], { heute: '2026-12-20' }).ueberfaellig.anzahl, 1); assert.equal(kacheln([e], { heute: '2026-12-20', standardZiel: 30 }).ueberfaellig.anzahl, 0);
});
test('Monatsblick: Storno einer Abschlagsrechnung erzeugt keinen negativen Umsatz', () => {
  const st = stornoAus(JR, { nr: 'ST-1', iso: '2026-12-20' }); const L = [{ nr: JR.nr, status: 'storniert', art: JR.art, doc: JR }, { nr: 'ST-1', status: 'offen', art: 'storno', doc: st }].map(belegAusZeile);
  const d = monatsDaten(L, '2026-12', { heute: '2026-12-27' }); assert.equal(d.n, 0); assert.equal(d.u, 0);
});
test('Storno sehr alter Rechnungen rundet wie das Original', () => {
  const alt = { ...JR, abschlag: false, festgeschrieben: { am: 'x' }, positionen: [{ text: 'x', menge: 7.5, ep: 0.29 }] }; const st = stornoAus(alt, { nr: 'ST', iso: '2026-12-20' });
  assert.equal(HMS.calc(st).netto, HMS.calc(alt).netto); assert.equal(HMS.calc({ ...st, festgeschrieben: {}, rundung: 2 }).netto, HMS.calc(alt).netto); assert.equal(stornoAus({ ...alt, rundung: 2 }, { nr: 'S', iso: '2026-12-20' }).altRundung, undefined);
});
const KD = [{ kdnr: '1', name: 'Müller', objekte: [] }, { kdnr: '2', name: 'Jan Berg', objekte: [] }], PR = [{ text: 'Armatur getauscht', einheit: 'Stk.', ep: 80 }], FI = { saetze: [{ art: 'stunde', text: 'Hausmeisterstunde', wert: 40 }] };
const D = t => auswerten(t, { kunden: KD, produkte: PR, firma: FI }), Q = t => D(t).E.positionen.map(p => [p.text, p.menge, p.ep]);
test('Diktat: Straße ist kein Nachname', () => { assert.equal(kundeFinden('Bergstraße 5, 2 Stunden', KD).kunde, null); assert.equal(kundeFinden('Rechnung an Jan Berg, Licht', KD).kunde.kdnr, '2'); });
test('Diktat: Stunden in allen Schreibweisen', () => {
  for (const [t, h] of [['Zwei und eine halbe Stunde', 2.5], ['zweieinhalb Stunden', 2.5], ['2 1/2 Stunden', 2.5], ['Fünfzehn Stunden', 15], ['Fünfundzwanzig Stunden', 25], ['Eine Stunde und 30 Minuten', 1.5], ['45 Minuten Arbeit', 0.75], ['eine dreiviertel Stunde', 0.75], ['eine Viertelstunde', 0.25], ['eine halbe Stunde', 0.5]]) assert.deepEqual(Q(t), [['Hausmeisterstunde', h, 40]], t);
  assert.deepEqual(Q('Zeitschaltuhr auf 30 Minuten gestellt'), [['Zeitschaltuhr auf 30 Minuten gestellt', 1, 0]]);
});
test('Diktat: nichts geht verloren, nichts kommt dazu', () => {
  assert.deepEqual(Q('Rechnung an Müller drei Stunden Arbeit'), [['Hausmeisterstunde', 3, 40]]); assert.deepEqual(Q('Rechnung an Müller Siphon getauscht'), [['Siphon getauscht', 1, 0]]); assert.deepEqual(Q('Rechnung an Müller'), []);
  assert.deepEqual(Q('An und Abfahrt, 2 Stunden'), [['An- und Abfahrt', 1, 0], ['Hausmeisterstunde', 2, 40]]); assert.deepEqual(Q('Anfahrt 2 Stunden gearbeitet'), [['An- und Abfahrt', 1, 0], ['Hausmeisterstunde', 2, 40]]);
  assert.deepEqual(Q('Siphon getauscht und Anfahrt und 2 Stunden').map(p => p[0]), ['Siphon getauscht', 'An- und Abfahrt', 'Hausmeisterstunde']);
  assert.deepEqual(Q('Heizung repariert 2 Stunden'), [['Heizung repariert', 2, 40]]); assert.deepEqual(Q('Keine Anfahrt'), []); assert.deepEqual(Q('2 Stunden ohne Anfahrt'), [['Hausmeisterstunde', 2, 40]]);
});
test('Diktat: Preise, Mengen und Produkte', () => {
  assert.deepEqual(Q('3 Stunden à 55 Euro'), [['Hausmeisterstunde', 3, 55]]); assert.match(D('2 Stunden Arbeit 100 Euro').hinweise.join(), /Betrag 100 €/);
  assert.deepEqual(Q('Waschbecken getauscht'), [['Waschbecken getauscht', 1, 0]]); assert.deepEqual(Q('Armatur gereinigt'), [['Armatur gereinigt', 1, 0]]); assert.deepEqual(Q('Armatur gewechselt'), [['Armatur getauscht', 1, 80]]);
  assert.deepEqual(Q('Lampen 4 Stück je 25 Euro'), [['Lampen', 4, 25]]); assert.deepEqual(Q('4 Stück Lampen je 25 Euro'), [['Lampen', 4, 25]]); assert.deepEqual(Q('vier Stück Lampen je 25 Euro'), [['Lampen', 4, 25]]);
});
test('Sprechrechnen und Import', () => {
  assert.equal(rechne(satzZuAusdruck('100 plus 50 plus Mehrwertsteuer')), 178.5); assert.equal(rechne(satzZuAusdruck('hundert plus Mehrwertsteuer')), 119); assert.equal(rechne(satzZuAusdruck('3 mal 100 plus Mehrwertsteuer')), 357);
  assert.equal(uebernahmeZiel('3 Stunden mal 55, übernimm das als Preis'), 'ep'); assert.equal(uebernahmeZiel('3 mal 4, trag das als Menge ein'), 'menge');
  assert.deepEqual(['1.500', '1.234.567', '-2.000', '1.500,50', '12.5', '1,500.25', '45,5'].map(deNum), [1500, 1234567, -2000, 1500.5, 12.5, 1500.25, 45.5]);
});
test('Unterwegs (0012): Nummernformat ohne Endlosschleife, Kunde nur wenn eindeutig', async () => {
  const { oeffne } = require('../src/main/daten/index.js'); const { migrieren } = require('../src/main/daten/migrationen.js'); const O = path.resolve(import.meta.dirname, '../db/migrations');
  const db = await oeffne({ art: 'lokal' }); assert.equal((await migrieren(db, { ordner: O, version: 'test' })).fehler, null); await db.ausfuehren(fs.readFileSync(path.join(O, '0012_sprache_nummer_und_kunde.sql'), 'utf8'));
  const nb = async (f, n) => (await db.abfrage('select rechnung.nummer_bauen($1, 2026, $2, $3::date) as x', [f, n, '2026-03-05']))[0].x;
  assert.deepEqual([await nb('{JAHR}-{NR}', 7), await nb('RE{JJ}{MONAT}-{NR4}', 7), await nb('{NR4}', 12345), await nb('FEST', 7), await nb(null, 7)], ['2026-7', 'RE2603-0007', '12345', 'FEST-7', '2026-7']);
  for (const [n, d] of [['1', 'WEG Ahornweg 1'], ['2', 'WEG Ahornweg 11'], ['3', 'Frau Beispiel']]) await db.abfrage("select rechnung.speichern('kunden', $1, $2::jsonb)", [n, JSON.stringify({ kdnr: n, name: d, adresse: [d] })]);
  const notiz = async k => { const v = (await db.abfrage('select rechnung.sprach_notiz($1, $2) as v', ['Licht', k]))[0].v; return [v.kdnr, v.kunde]; };
  assert.deepEqual([await notiz('WEG Ahornweg 1'), await notiz('Ahornweg'), await notiz('beispiel'), await notiz('Unbekannt')], [['1', 'WEG Ahornweg 1'], [null, 'Ahornweg'], ['3', 'Frau Beispiel'], [null, 'Unbekannt']]);
  await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify({ nummernFormat: 'RE-{JAHR}-{NR4}' })]);
  const e = async () => (await db.abfrage("select rechnung.sprach_entwurf('3', $1::jsonb, 'Licht') as d", [JSON.stringify([{ text: 'Licht', menge: 1, ep: 10 }])]))[0].d.nr;
  const a = await e(), b = await e(); assert.match(a, /^RE-\d{4}-1001$/); assert.match(b, /-1002$/); await db.schliessen();
});
