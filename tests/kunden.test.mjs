// Kontakte: gleiche Regeln wie Kontor 2.2.1 (nur erfundene Beispieldaten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adrTeile, filtern, naechsteKdnr, naechsterDebitor, ausFormular, kundenCsv, SV_H, sortieren } from '../src/renderer/bereiche/kunden/kern.js';

const LISTE = [
  { kdnr: '10', name: 'WEG Lindenallee 12', adresse: ['WEG Lindenallee 12', 'c/o Verwaltung Muster', 'Lindenallee 12', '04103 Leipzig'], email: 'info@muster.example', verwaltung: 'Muster GmbH', objekte: ['Lindenallee 12'], debitor: '10260' },
  { kdnr: '7', name: 'Beispiel Immobilien KG', adresse: ['Beispiel Immobilien KG', 'Hauptstraße 1', '04318 Leipzig'], email: '', verwaltung: '', objekte: ['Parkstraße 7', 'Ringweg 3'], debitor: '10254' }
];

test('Anschrift wird wie bisher zerlegt', () => {
  assert.deepEqual(adrTeile(LISTE[0]), { name: 'WEG Lindenallee 12', zusatz: 'c/o Verwaltung Muster', strasse: 'Lindenallee 12', plz: '04103', ort: 'Leipzig' });
  assert.deepEqual(adrTeile({ adresse: ['Nur Name'] }), { name: 'Nur Name', zusatz: '', strasse: '', plz: '', ort: '' });
});

test('Suche über Kd-Nr., Name, Anschrift, Objekte, E-Mail, Verwaltung', () => {
  assert.equal(filtern(LISTE, 'ringweg').length, 1);
  assert.equal(filtern(LISTE, 'MUSTER').length, 1);
  assert.equal(filtern(LISTE, '').length, 2);
  assert.deepEqual(sortieren(LISTE).map(k => k.kdnr), ['7', '10']);
});

test('Nächste Kd-Nr. und Debitoren-Nr.', () => {
  assert.equal(naechsteKdnr(LISTE), '11');
  assert.equal(naechsteKdnr([]), '1');
  assert.equal(naechsterDebitor(LISTE, null), '10261');
  assert.equal(naechsterDebitor([], null), '10253');
  assert.equal(naechsterDebitor([], { datev: { debitorStart: 20000 } }), '20000');
});

test('Formular: Name aus erster Anschriftzeile, Prüfungen', () => {
  const { kunde, fehler } = ausFormular({ kdnr: '11', adresse: 'Neue Verwaltung\n Straße 1 \n\n04103 Leipzig', objekte: 'A\nB', email: 'x@y.de' }, { liste: LISTE, neu: true });
  assert.deepEqual(fehler, []);
  assert.equal(kunde.name, 'Neue Verwaltung');
  assert.deepEqual(kunde.adresse, ['Neue Verwaltung', 'Straße 1', '04103 Leipzig']);
  assert.equal(kunde.debitor, '10261');
  assert.equal(kunde.kategorie, 'Kunde');
  assert.equal(ausFormular({ kdnr: '10', adresse: 'X' }, { liste: LISTE, neu: true }).fehler.length, 1);
  assert.equal(ausFormular({ kdnr: 'a b', adresse: '' }, { liste: LISTE }).fehler.length, 2);
  assert.equal(ausFormular({ kdnr: '12', adresse: 'X', email: 'kaputt' }, { liste: LISTE }).fehler.length, 1);
});

test('Sevdesk-CSV: Kopfzeile, Reihenfolge nach Kd-Nr., Felder', () => {
  const csv = kundenCsv(LISTE);
  assert.ok(csv.startsWith('﻿"Kunden-Nr.";'));
  const zeilen = csv.slice(1).trim().split('\r\n');
  assert.equal(zeilen.length, 3);
  assert.equal(zeilen[0].split(';').length, SV_H.length + 1);
  assert.match(zeilen[1], /^"7";/);
  assert.match(zeilen[2], /"WEG Lindenallee 12";"c\/o Verwaltung Muster"/);
  assert.match(zeilen[2], /"Objekte: Lindenallee 12 \| Verwaltung: Muster GmbH"/);
});

import { csvAbgleich } from '../src/renderer/bereiche/kunden/kern.js';
test('Kunden-CSV abgleichen: nur leere Felder ergänzen, Abweichungen melden, neue anlegen', () => {
  const H = ['Kunden-Nr.', 'Organisation', 'Vorname', 'Nachname', 'Strasse', 'PLZ', 'Ort', 'E-Mail', 'Telefon', 'Debitoren-Nr.', 'UmSt.-ID'];
  const rows = [H, ['1001', 'WEG A', '', '', 'Weg 1', '04103', 'Leipzig', 'neu@a.de', '0341 1', '10001', 'DE000000000'], ['1001', '', '', '', '', '', '', '', '', '', ''], ['2000', '', 'Erika', 'Muster', 'Am See 5', '04159', 'Leipzig', 'e@m.de', '', '', '']];
  const kunden = new Map([['1001', { kdnr: '1001', name: 'WEG A', email: 'alt@a.de', debitor: '' }]]);
  const r = csvAbgleich(rows, kunden, { ustid: 'DE000000000', debitorStart: 10000 }, true);
  assert.equal(r.erg, 1); assert.equal(r.neu, 1); assert.equal(r.gleich, 0);
  assert.deepEqual(r.konf, ['1001 email: Programm „alt@a.de“ / Datei „neu@a.de“']);
  const a = r.speichern.find(s => s.kdnr === '1001').doc; assert.equal(a.email, 'alt@a.de'); assert.equal(a.telefon, '0341 1'); assert.equal(a.debitor, '10001'); assert.equal(a.ustId, undefined, 'eigene USt-Id wird nicht übernommen');
  const n = r.speichern.find(s => s.kdnr === '2000').doc; assert.deepEqual(n.adresse, ['Erika Muster', 'Am See 5', '04159 Leipzig']); assert.ok(n.debitor);
  assert.throws(() => csvAbgleich([['x']], kunden, {}, false), /Kunden-Nr/);
});
