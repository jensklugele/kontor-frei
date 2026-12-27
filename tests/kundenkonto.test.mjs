// Kundenkonto: Zuordnung, Beträge, Bewertung, Dateien, Karte und Datenbank. Alle Daten sind erfunden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import * as K from '../src/renderer/bereiche/kundenkonto/kern.js';
import { akteAusFormular } from '../src/renderer/bereiche/kundenkonto/akte.js';
import { hausNummer, hausSuchen, kachelLesen, kachelX, kachelY, GEBIET } from '../src/renderer/bereiche/kundenkonto/karte/kacheln.js';
import { stil } from '../src/renderer/bereiche/kundenkonto/karte/stil.js';
const require = createRequire(import.meta.url);
const { oeffneLokal } = require('../src/main/daten/lokal.js'), { migrieren } = require('../src/main/daten/migrationen.js'), OFF = require('../src/main/daten/offline.js');
const WURZEL = path.resolve(import.meta.dirname, '..'), MIG = path.join(WURZEL, 'db/migrations');

const jr = (nr, kdnr, objekt, preise, extra = {}) => ({ nr, status: extra.status || 'versendet', art: 'jahresrechnung', doc: { nr, kdnr, objekt, von: '2027-01-01', bis: '2027-12-31', ustSatz: 19, positionen: preise.map(ep => ({ text: 'Dienst', menge: 12, einheit: 'Monat', ep })), ...extra.doc } });
const KUNDEN = [{ kdnr: '1', name: 'WEG Musterweg 5', verwaltung: 'Muster GmbH', objekte: ['Musterweg 5'], email: 'a@beispiel.de, b@beispiel.de' }, { kdnr: '2', name: 'Erika Beispiel', verwaltung: '– (direkt)', objekte: ['Beispielstraße 7a', 'Probeweg 1'] }];
const GUT = { vorhanden: true, monatNetto: 100, unterschrift: 'beide', winter: 'einsatz', preisanpassung: 'ja', kuendigungMonate: 3, extras: 'extra' };

test('Gleiches Haus in verschiedenen Schreibweisen, verschiedene Häuser bleiben getrennt', () => {
  const s = K.hausSchluessel;
  for (const x of ['Beispielstr. 7a', 'Beispielstrasse 7 a', 'Beispielstraße 7a (Hof)', 'Beispielstraße 7a – Reinigung', 'Beispielstraße 7a, Leipzig']) assert.equal(s(x), s('Beispielstraße 7a'), x);
  assert.notEqual(s('Beispielstraße 7'), s('Beispielstraße 7a')); assert.notEqual(s('Beispielstraße 17/19'), s('Beispielstraße 17'));
  assert.equal(s('Karl-Muster-Straße 5'), s('Karl-Muster-Str. 5')); assert.equal(K.hausName('Musterweg 5 (ab 07/2026)'), 'Musterweg 5');
});
test('Beträge: Monat, Jahr, brutto, Rang und Summe; zwei Rechnungen für ein Haus zählen zusammen', () => {
  const O = K.kontenBauen({ kunden: KUNDEN, jahr: 2027, rechnungen: [jr('2027-1', '1', 'Musterweg 5 – Hausmeister', [100, 50.5]), jr('2027-2', '1', 'Musterweg 5 – Reinigung', [20]), jr('2027-3', '2', 'Beispielstr. 7a', [300])] });
  const [a, b, c] = O; assert.deepEqual([a.titel, a.rang, a.monatNetto, a.jahrNetto, a.jahrBrutto], ['Beispielstr. 7a', 1, 300, 3600, 4284]);
  assert.deepEqual([b.monatNetto, b.jahrNetto, b.leistungen.length, b.zahlen.length], [170.5, 2046, 3, 2]); assert.equal(a.verwaltung, '');
  assert.equal(c.titel, 'Probeweg 1'); assert.equal(c.monatNetto, null); assert.equal(c.rang, undefined);
  assert.deepEqual([K.summen(O).objekte, K.summen(O).monatNetto], [2, 470.5]);
});
test('Entwurf neben einer versendeten Rechnung zählt nicht doppelt, Stornos und andere Jahre gar nicht', () => {
  const O = K.kontenBauen({ kunden: KUNDEN, jahr: 2027, rechnungen: [jr('2027-1', '1', 'Musterweg 5', [100]), jr('E-1', '1', 'Musterweg 5', [100], { status: 'entwurf' }), jr('2027-9', '1', 'Musterweg 5', [70], { status: 'storniert' }), { ...jr('ST-1', '1', 'Musterweg 5', [-70]), art: 'storno' }, jr('2026-1', '1', 'Musterweg 5', [90], { doc: { von: '2026-01-01', bis: '2026-12-31' } })] });
  assert.equal(O[0].monatNetto, 100); assert.deepEqual(O[0].daneben, ['E-1']); assert.equal(O[0].rechnungen.length, 5);
  assert.deepEqual(K.jahre([jr('x', '1', 'a', [1]), jr('y', '1', 'a', [1], { doc: { von: '2026-01-01' } })]), [2027, 2026]);
  assert.equal(K.rechnungZahlen(jr('z', '1', 'a', [60], { doc: { von: '2026-08-01', bis: '2026-12-31', positionen: [{ menge: 5, ep: 410, einheit: 'Monat' }] } }).doc).monat, 410);
});
test('Abweichung vom Vertrag wird genannt; erlaubte Erhöhung bis 5 % ist erklärt; Vertrag ohne Rechnung fällt auf', () => {
  const bau = (v, preis) => K.kontenBauen({ kunden: KUNDEN, jahr: 2027, rechnungen: preis ? [jr('2027-1', '1', 'Musterweg 5', [preis])] : [], akten: [{ id: 'm5', kdnr: '1', doc: { titel: 'Musterweg 5', vertrag: v } }] }).find(o => o.id === 'm5');
  const a = bau(GUT, 105); assert.deepEqual([a.abweichung, a.abweichungProzent, a.erklaert, K.istAuffaellig(a)], [5, 5, true, false]);
  assert.equal(K.istAuffaellig(bau({ ...GUT, preisanpassung: 'nein' }, 105)), true); assert.equal(K.istAuffaellig(bau(GUT, 84.03)), true); assert.equal(bau(GUT, 100).abweichung, null);
  const o = bau(GUT, 0); assert.deepEqual([o.quelle, o.monatNetto, o.jahrNetto], ['vertrag', 100, null]); assert.equal(K.summen([o]).monatNetto, 0, 'Vertrag ohne Rechnung zählt nicht als Einnahme');
});
test('Bewertung folgt der offenen Regel, Unbekanntes wird nicht geraten', () => {
  assert.equal(K.bewerten(GUT).stufe, 'stark'); assert.equal(K.bewerten({ ...GUT, winter: 'pauschal' }).stufe, 'solide'); assert.equal(K.bewerten({ ...GUT, winter: 'pauschal', unterschrift: 'fehlt' }).stufe, 'schwach');
  assert.equal(K.bewerten({ vorhanden: true, unterschrift: 'beide' }).stufe, 'offen'); assert.equal(K.bewerten(null).stufe, 'ohne'); assert.equal(K.bewerten({ ...GUT, vorhanden: false }).stufe, 'ohne');
  assert.equal(K.bewerten({ ...GUT, winter: 'keiner' }).liste.find(x => x.k === 'winter').stand, 'entfaellt'); assert.equal(K.bewerten({ ...GUT, winter: '' }).liste.find(x => x.k === 'winter').stand, 'offen');
});
test('Kündigungstag nur bei festem Ende', () => {
  assert.equal(K.kuendigenBis({ ende: '2027-09-30', kuendigungMonate: 3 }), '2027-06-30'); assert.equal(K.kuendigenBis({ ende: '2027-12-31', kuendigungMonate: 3 }), '2027-09-30');
  assert.equal(K.kuendigenBis({ ende: '2028-02-29', kuendigungMonate: 6 }), '2027-08-31'); assert.equal(K.kuendigenBis({ kuendigungMonate: 3 }), null);
});
test('Verwaltungen, Suche und Erlös je Stunde', () => {
  const O = K.kontenBauen({ kunden: KUNDEN, jahr: 2027, rechnungen: [jr('2027-1', '1', 'Musterweg 5', [130]), jr('2027-3', '2', 'Beispielstr. 7a', [300])], akten: [{ id: 'm5', kdnr: '1', doc: { titel: 'Musterweg 5', stundenMonat: 6.5 } }] });
  assert.equal(O.find(o => o.id === 'm5').jeStunde, 20); assert.deepEqual(K.verwaltungen(O).find(v => v.name === 'Muster GmbH').mails, ['a@beispiel.de', 'b@beispiel.de']);
  assert.equal(K.filtern(O, { q: 'muster gmbh' }).length, 1); assert.equal(K.filtern(O, { nur: 'fest', ordnung: 'stunde' })[0].id, 'm5'); assert.equal(K.filtern(O, { nur: 'fest' }).length, 2);
});
test('Dateien: Prüfung, Prüfsumme, Zuordnung und Vorlagen', async () => {
  assert.equal(K.dateiPruefen({ name: 'a.pdf', size: 5 }), ''); assert.match(K.dateiPruefen({ name: 'a.pdf', size: K.MAX_DATEI + 1 }), /25 MB/); assert.equal(K.dateiPruefen({ name: '~$a.docx', size: 5 }), 'Hilfsdatei'); assert.match(K.dateiPruefen({ name: 'a.exe', size: 5 }), /nicht vorgesehen/);
  const h = await K.pruefsumme(new TextEncoder().encode('abc')); assert.equal(h, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const Z = K.dateienZuordnen([{ sha256: h }, { sha256: h }, { sha256: 'b' }, { sha256: 'c' }, { sha256: '', fehler: 'x' }], [{ id: 'm5', doc: { titel: 'M', dateien: [{ sha256: h, art: 'Vertrag' }] } }], ['c']);
  assert.deepEqual(Z.map(z => z.stand), ['ausgewertet', 'doppelt', 'offen', 'schon da', 'geht nicht']); assert.equal(Z[0].zu.titel, 'M');
  assert.equal(K.istVorlage('Verträge/Entwürfe/a.pdf'), true); assert.equal(K.istVorlage('Verträge/Entwürfe/a.pdf'), true, 'auch zerlegte Umlaute'); assert.equal(K.istVorlage('Verträge/Musterweg/Vorlage.pdf'), false);
  assert.throws(() => K.auswertungLesen('{}'), /keine Auswertungsdatei/); assert.throws(() => K.auswertungLesen('x'), /keine Auswertungsdatei/);
});
test('Formular: deutsche Zahlen, leere Felder bleiben leer, Unbekanntes bleibt erhalten', () => {
  const d = akteAusFormular({ titel: 'M', lat: 51, vertrag: { quelle: 'Scan' } }, { monatNetto: '1.125,50', kuendigungMonate: '', punkte: 'a\n\n b ', vorhanden: 'on' });
  assert.deepEqual([d.titel, d.lat, d.vertrag.quelle, d.vertrag.monatNetto, d.vertrag.kuendigungMonate, d.vertrag.vorhanden], ['M', 51, 'Scan', 1125.5, null, true]); assert.deepEqual(d.punkte, ['a', 'b']); assert.equal(d.vertrag.winter, '');
});

test('Karte: Kacheln lesbar, jedes Merkmal hat Werte, Häuser haben Höhen, Hausfindung', async () => {
  const x = Math.floor(kachelX(12.3731, 14)), y = Math.floor(kachelY(51.3397, 14));   // Stadtmitte
  const g = await kachelLesen('grund', 14, x, y), h = await kachelLesen('haus', 14, x, y); assert.ok(g.layers.strassen.length > 20); assert.ok(h.layers.haeuser.length > 100);
  for (let i = 0; i < h.layers.haeuser.length; i++) { const f = h.layers.haeuser.feature(i); assert.ok(f.id > 0 && f.properties.h > 0 && f.properties.h < 200); }
  for (let i = 0; i < g.layers.strassen.length; i++) assert.ok(g.layers.strassen.feature(i).properties.k > 0);
  assert.equal(await hausNummer(48, 11), null, 'außerhalb der Karte'); assert.equal(await kachelLesen('haus', 14, 1, 1), null);
  const e = { length: 2, feature: i => [{ id: 7, properties: { h: 10 }, loadGeometry: () => [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 0 }]] }, { id: 8, properties: { h: 3 }, loadGeometry: () => [[{ x: 11, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 9 }, { x: 11, y: 0 }]] }][i] };
  assert.equal(hausSuchen(e, 5, 5, 1), 7); assert.equal(hausSuchen(e, 13, 5, 1), 7, 'Garagen zählen nicht'); assert.equal(hausSuchen(e, 200, 5, 1), null); assert.ok(GEBIET.nord > GEBIET.sued);
});
test('Karte: kein Netzzugriff, Quelle genannt, Sicherheitsregel unverändert', () => {
  for (const d of [true, false]) { const s = stil(d); assert.equal(s.glyphs, undefined); assert.equal(s.sprite, undefined); for (const q of Object.values(s.sources)) for (const t of q.tiles) assert.match(t, /^kontorkarte:\/\//); }
  const lies = p => fs.readFileSync(path.join(WURZEL, p), 'utf8'), k = lies('src/renderer/bereiche/kundenkonto/karte/index.js');
  assert.match(k, /© OpenStreetMap-Mitwirkende/); assert.match(lies('NOTICE'), /ODbL/); assert.match(lies('NOTICE'), /MapLibre/);
  assert.match(lies('src/renderer/index.html'), /script-src 'self' 'wasm-unsafe-eval'; style-src 'self';.*connect-src 'self'; worker-src 'self'/);
  assert.deepEqual([...k.matchAll(/https?:\/\/[^'"/]+/g)].map(m => m[0]), ['https://maps.apple.com'], 'nur der Link zu Apple, und der erst auf Klick');
});
test('Oben rechts der Knopf Kundenkonto, im Menü nach den Kontakten', () => {
  const lies = p => fs.readFileSync(path.join(WURZEL, p), 'utf8');
  assert.match(lies('src/renderer/kern/kopfzeile.js'), /id="kopf-neu".*id="kopf-konto"/); assert.match(lies('src/renderer/bereiche/liste.js'), /b3, kk, b4/);
});

test('Datenbank: Tabellen mit Zeilenschutz, Dateien unverändert zurück, Sicherung und Wiederherstellung', async () => {
  const db = await oeffneLokal(); assert.equal((await migrieren(db, { ordner: MIG, version: 'test' })).fehler, null);
  const rls = await db.abfrage("select relname, relrowsecurity r, (select count(*)::int from pg_policies p where p.schemaname = 'rechnung' and p.tablename = c.relname) p from pg_class c where oid in ('rechnung.objektakten'::regclass, 'rechnung.vertragsdateien'::regclass)");
  assert.equal(rls.length, 2); assert.ok(rls.every(x => x.r === true && x.p === 0));
  const bytes = new Uint8Array([37, 80, 68, 70, 0, 255, 10]), sha = await K.pruefsumme(bytes);
  await db.abfrage('insert into rechnung.objektakten(id, kdnr, doc) values ($1, $2, $3::jsonb)', ['m5', '1', JSON.stringify({ titel: 'Musterweg 5' })]);
  const ein = "insert into rechnung.vertragsdateien(sha256, objekt, name, art, typ, groesse, inhalt) values ($1, 'm5', 'V.pdf', 'Vertrag', 'application/pdf', $2, $3::bytea)";
  await db.abfrage(ein, [sha, bytes.length, bytes]); assert.deepEqual(new Uint8Array((await db.abfrage('select inhalt from rechnung.vertragsdateien'))[0].inhalt), bytes);
  await assert.rejects(db.abfrage(ein, ['kurz', 7, bytes])); await assert.rejects(db.abfrage(ein, ['a'.repeat(64), 8, bytes]), 'Größe muss stimmen'); await assert.rejects(db.abfrage(ein, ['b'.repeat(64), 26214401, bytes]));
  const s = (await db.abfrage('select rechnung.sicherung() s'))[0].s; assert.equal(s.objektakten.length, 1); assert.equal(s.vertragsdateien.length, 1); assert.equal('inhalt' in s.vertragsdateien[0], false, 'Dateiinhalt nicht in der Sicherung'); assert.equal(s.spickzettel.length, 0);
  const neu = await oeffneLokal(); await migrieren(neu, { ordner: MIG, version: 'test' }); await neu.abfrage('select rechnung.wiederherstellen($1::jsonb)', [JSON.stringify(s)]);
  assert.equal((await neu.abfrage('select doc from rechnung.objektakten'))[0].doc.titel, 'Musterweg 5'); assert.deepEqual((await neu.abfrage('select sha256, inhalt from rechnung.vertragsdateien'))[0], { sha256: sha, inhalt: null });
  /* Sicherung aus der Zeit vor 0011 bleibt einspielbar */
  const alt = { ...s }; delete alt.objektakten; delete alt.vertragsdateien; const dritte = await oeffneLokal(); await migrieren(dritte, { ordner: MIG, version: 'test' }); await dritte.abfrage('select rechnung.wiederherstellen($1::jsonb)', [JSON.stringify(alt)]);
  await db.schliessen(); await neu.schliessen(); await dritte.schliessen();
});
test('Kopie für unterwegs: ein älteres Grundprogramm ohne 0011 kommt mit der neuen Sicherung zurecht; offline kein Speichern', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-')); const alt = path.join(tmp, 'mig'); fs.mkdirSync(alt); for (const f of fs.readdirSync(MIG)) if (/^00(0\d|10)_/.test(f)) fs.copyFileSync(path.join(MIG, f), path.join(alt, f));
  const server = await oeffneLokal(); await migrieren(server, { ordner: MIG, version: 'test' }); await server.abfrage("insert into rechnung.objektakten(id, doc) values ('m5', '{}')");
  const ordner = path.join(tmp, 'spiegel'); await OFF.spiegelBauen(server, { ordner, oeffneLokal, migrieren, migrationen: alt, version: 'test' }); const sp = await oeffneLokal({ ordner });
  assert.equal((await sp.abfrage("select to_regclass('rechnung.objektakten') is not null da"))[0].da, false); await sp.schliessen(); await server.schliessen(); fs.rmSync(tmp, { recursive: true, force: true });
  assert.equal(OFF.pruefeOffline("insert into rechnung.objektakten(id) values ('x')").ok, false);
});
