// Steuerberater-Paket aus Kalender und Suche, Schnellansicht „CSV aktuell“ (erfundene Daten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { paketSuche, paketName, paketOrdner, paketMoeglich, monatPlus } from '../src/renderer/bereiche/steuerberater/paket-kern.js';
import { zeitraum, daten, tabellen, csv, KOPF } from '../src/renderer/bereiche/steuerberater/kern.js';
import { suchtreffer } from '../src/renderer/kern/kopfzeile.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const lies = p => fs.readFileSync(new URL('../src/renderer/bereiche/steuerberater/' + p, import.meta.url), 'utf8');
/* ansicht.js zieht über index.js Fenster und Schriften nach; geprüft wird hier nur der reine Tabellenteil */
const q0 = lies('ansicht.js'); const teil = q0.slice(q0.indexOf('const KURZ'), q0.indexOf('/* Kleine Vorschau')).replace(/export /g, '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { tabelleHtml, tabellenVon } = new Function('esc', 'zeitraum', 'daten', 'tabellen', teil + '; return { tabelleHtml, tabellenVon };')(esc, zeitraum, daten, tabellen);
const H = new Date(2026, 11, 26), M = new Date(2026, 4, 3); const w = (q, h = H) => paketSuche(q, h).map(t => t.wert);

test('Suche: Stichwort mit Monat, Jahr oder beidem', () => {
  assert.deepEqual(w('CSV 12/2026'), ['2026-12', '2026']); assert.deepEqual(w('csv 2026-12'), ['2026-12', '2026']); assert.deepEqual(w('Steuerberater November 2026'), ['2026-11', '2026']);
  assert.deepEqual(w('CSV aktuell'), ['2026-12', '2026']); assert.deepEqual(w('CSV Dezember'), ['2026-12', '2025-12']); assert.deepEqual(w('csv dez', M), ['2025-12', '2024-12']);
  assert.deepEqual(w('CSV März 2026'), ['2026-03', '2026']); assert.deepEqual(w('csv maerz 2026'), ['2026-03', '2026']);
  const J = w('CSV 2026'); assert.equal(J[0], '2026'); assert.equal(J[1], '2026-12'); assert.equal(J.length, 13);
  assert.deepEqual(w('DATEV 2026'), ['2026']); assert.deepEqual(w('datev'), ['2026', '2025']); assert.deepEqual(w('Datei Finanzamt 2025').slice(0, 2), ['2025', '2025-12']);
});
test('Suche: nichts Künftiges, nichts Falsches, ohne Stichwort gar nichts', () => {
  assert.deepEqual(w('csv 2027'), []); assert.deepEqual(w('csv 12/2026', M), ['2026']); assert.deepEqual(w('csv 13/2026'), []); assert.equal(w('csv 2026', M).length, 6);
  for (const q of ['', '2026', 'Dezember', 'Mai', '230', 'csv Musterstraße']) assert.deepEqual(w(q), [], q);
});
test('Kundennummer bleibt zuerst, Pakete stehen vor den Rechnungen', () => {
  const K = [{ kdnr: '230', name: 'Steuerberater Muster' }], R = [{ nr: '2026-1', objekt: 'Steuerberater', status: 'bezahlt' }];
  assert.deepEqual(suchtreffer('230', R, K).map(t => t.art), ['kunde']);
  const T = suchtreffer('steuerberater', R, K); assert.equal(T[0].art, 'kunde'); assert.equal(T[1].art, 'paket'); assert.equal(T.at(-1).art, 'rechnung');
  const j = String(new Date().getFullYear()); assert.match(suchtreffer('csv ' + j, [], [], 8, new Map([[j, '2026-12-26T10:00:00Z']]))[0].unter, /DATEV.*gespeichert am/);
});
test('Name, Ordner, Beginn und Blättern über den Jahreswechsel', () => {
  assert.equal(paketName('monat', '2026-03'), 'März 2026'); assert.equal(paketName('jahr', '2026'), 'Ganzes Jahr 2026');
  assert.equal(paketOrdner('monat', '2026-12'), 'Steuerberater/2026/2026-12'); assert.equal(paketOrdner('jahr', '2026'), 'Steuerberater/2026/Jahr');
  assert.equal(paketMoeglich('monat', '2027-01', H), false); assert.equal(paketMoeglich('monat', '2026-12', H), true); assert.equal(paketMoeglich('jahr', '2027', H), false);
  assert.equal(monatPlus('2026-01', -1), '2025-12'); assert.equal(monatPlus('2026-12', 1), '2027-01');
});

const L = [
  { nr: '2026-1', jahr: 2026, datum: '2026-03-10', status: 'bezahlt', bezahltAm: '2026-03-20', empfaenger: ['Muster & Söhne; "Haus" <A>'], objekt: 'Musterweg 1', ustSatz: 19, positionen: [{ text: 'A', menge: 1, ep: 100 }] },
  { nr: '2026-2', jahr: 2026, datum: '2026-01-02', von: '2026-01-01', bis: '2026-12-31', art: 'jahresrechnung', abschlag: true, status: 'versendet', ustSatz: 19, positionen: [{ text: 'Pauschale', menge: 12, ep: 100 }] },
  { nr: '2026-3', jahr: 2026, datum: '2026-03-15', status: 'storniert', storniertDurch: 'ST-2026-1', ustSatz: 19, positionen: [{ text: 'B', menge: 1, ep: 50 }] },
  { nr: 'ST-2026-1', jahr: 2026, datum: '2026-03-16', art: 'storno', status: 'offen', bezug: { nr: '2026-3' }, ustSatz: 19, positionen: [{ text: 'B', menge: 1, ep: 50 }] },
  { nr: '2026-4', jahr: 2026, datum: '2026-03-30', status: 'entwurf', ustSatz: 19, positionen: [{ text: 'C', menge: 1, ep: 999 }] }];
const csvLesen = t => { const Z = [[]]; let f = '', in_ = false; t = t.replace(/^\uFEFF/, ''); for (let i = 0; i < t.length; i++) { const c = t[i]; if (in_) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else in_ = false; } else f += c; } else if (c === '"') in_ = true; else if (c === ';') { Z.at(-1).push(f); f = ''; } else if (c === '\r') { Z.at(-1).push(f); f = ''; Z.push([]); i++; } else f += c; } Z.at(-1).push(f); return Z; };
const klar = t => t.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
test('Anzeige und Datei: jede Zelle gleich, in allen drei Dateien, Monat und Jahr', () => {
  for (const [a, z] of [['monat', '2026-03'], ['monat', '2026-07'], ['jahr', '2026']]) for (const t of tabellenVon(L, a, z, HMS.calc).T) {
    const datei = csvLesen(csv(t.zeilen)); const html = tabelleHtml(t.zeilen, true);
    const anzeige = html.split('<tr').slice(1).map(r => [...r.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/gs)].map(m => klar(m[1])));
    assert.deepEqual(anzeige, datei, t.name); assert.deepEqual(datei[0], KOPF);
    const cent = s => Math.round(Number(s.replace(',', '.')) * 100); for (const [spalte, k] of [[10, 'n'], [12, 'u'], [13, 'b']]) assert.equal(datei.slice(1).reduce((s, r) => s + cent(r[spalte]), 0), Math.round(t.summe[k] * 100), t.name + ' Summe ' + k);
  }
});
test('das Paket baut seine Dateien aus genau diesen Tabellen', () => {
  assert.match(lies('index.js'), /tabellen\(Z, D\)\.forEach\(t => teile\.push\(\{ name: t\.name, data: csv\(t\.zeilen\)/); assert.doesNotMatch(lies('index.js'), /\[KOPF\]/);
  assert.deepEqual(tabellenVon(L, 'monat', '2026-03', HMS.calc).T.map(t => t.name), ['02_Rechnungsausgangsbuch_2026-03.csv', '03_Zahlungseingaenge_2026-03.csv', '04_Offene_Posten_zum_2026-03-31.csv']);
});
test('Stornos sind erkennbar, Entwürfe fehlen', () => {
  const h = tabelleHtml(tabellenVon(L, 'monat', '2026-03', HMS.calc).T[0].zeilen);
  assert.equal(h.match(/class="csv-storno"/g).length, 1); assert.match(h, /csv-marke">Storno/); assert.equal(h.match(/class="csv-weg"/g).length, 1); assert.match(h, /-59,50/); assert.doesNotMatch(h, /2026-4/);
});
test('Fenster: Ausweg vorhanden, gesendet wird nur im Mailfenster, kein Name im Quelltext', () => {
  assert.match(lies('paket.js'), /data-nein>Abbrechen/); assert.match(lies('ansicht.js'), /data-nein>Schließen/);
  for (const f of ['paket.js', 'ansicht.js']) assert.doesNotMatch(lies(f), /\bsende\(|@[a-z]/);
});
