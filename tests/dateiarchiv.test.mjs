// Dateiarchiv: Stand der Pakete, Nummernfolge, Storno-Kette (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jahre, monatsliste, jahresstand, nummernfolge, ketten } from '../src/renderer/bereiche/dateiarchiv/kern.js';
const F = (nr, x = {}) => ({ nr, jahr: 2026, datum: '2026-11-10', status: 'versendet', art: 'einzelrechnung', _festAm: '2026-11-10T10:00:00Z', ...x });
const E = (nr, x = {}) => F(nr, { status: 'entwurf', _festAm: null, ...x });
const A = (nr, x = {}) => F(nr, { status: 'archiv', _festAm: null, ...x });
const h = new Date(2026, 11, 26, 12);

test('Monate: gespeichert, danach neue Belege, laufend, später', () => {
  const L = [F('2026-1'), F('2026-2', { _festAm: '2026-12-03T10:00:00Z' }), F('2026-3', { datum: '2026-12-05' }), E('2026-4', { datum: '2026-12-06' })];
  const P = [{ aktion: 'Steuerberater-Paket', nr: '2026-11', zeit: '2026-12-01T08:00:00Z' }, { aktion: 'Steuerberater-Paket', nr: '2026-10', zeit: '2026-10-20T08:00:00Z' }, { aktion: 'festgeschrieben', nr: '2026-12', zeit: '2026-12-01T08:00:00Z' }];
  const M = monatsliste(L, P, '2026', h);
  assert.equal(M.length, 12); assert.equal(M[10].belege, 2); assert.equal(M[10].neu, 1); assert.equal(M[10].zuFrueh, false);
  assert.equal(M[9].zuFrueh, true, 'vor Monatsende gespeichert ist nur ein Zwischenstand');
  assert.equal(M[11].lage, 'laeuft'); assert.equal(M[11].belege, 1, 'Entwürfe zählen nicht'); assert.equal(M[11].gespeichert, null);
  assert.equal(monatsliste(L, P, '2026', new Date(2026, 11, 31, 12))[11].lage, 'letzterTag');
  assert.equal(monatsliste(L, P, '2027', h)[0].lage, 'spaeter');
  assert.equal(jahresstand(L, P, '2026', h).belege, 3);
  assert.deepEqual(jahre([F('x', { jahr: 2027 }), E('y', { jahr: 2029 })], h), ['2027', '2026']);
});

test('Nummernfolge: Entwurf, gelöscht, umnummeriert, übernommen, wirklich fehlend', () => {
  const L = [F('2026-1001'), E('2026-1002'), A('2026-1004'), F('2026-1007')];
  const P = [{ aktion: 'Entwurf gelöscht', nr: '2026-1003', zeit: '2026-11-01T10:00:00Z' }, { aktion: 'Entwurf umnummeriert', nr: '2026-1007', details: { alt: '2026-1005' } }];
  const r = nummernfolge(L, P, '2026').reihen[0];
  assert.deepEqual(r.zeilen.filter(z => z.typ === 'luecke').map(z => [z.nr, z.art]), [['2026-1002', 'entwurf'], ['2026-1003', 'erklaert'], ['2026-1004', 'alt'], ['2026-1005', 'erklaert'], ['2026-1006', 'fehlt']]);
  assert.equal(r.fehlt, 1); assert.equal(r.entwuerfe, 1); assert.equal(r.erklaert, 3);
});

test('Nummernfolge: neuer Nummernkreis ist keine Lücke, 999 auf 1000 kein Wechsel', () => {
  const r = nummernfolge([F('2026-1141'), F('2026-11411'), F('2026-11412')], [{ aktion: 'Nummernkreis 2026 umgestellt', nr: '2026', details: { grund: 'Überschneidung' } }], '2026').reihen[0];
  assert.equal(r.fehlt, 0); assert.equal(r.zeilen[1].typ, 'wechsel'); assert.match(r.zeilen[1].text, /Überschneidung/);
  assert.deepEqual(nummernfolge([F('2026-999'), F('2026-1000')], [], '2026').reihen[0].zeilen.map(z => z.typ), ['beleg', 'beleg']);
});

test('Nummernfolge: Altrechnungen und fremde Nummern bilden keine Reihe', () => {
  const N = nummernfolge([A('RE-1'), A('RE-9'), F('SONDER-7'), F('ST-2026-1001', { art: 'storno', bezug: { nr: '2026-1' } })], [], '2026');
  assert.equal(N.alt.length, 2); assert.deepEqual(N.andere.map(i => i.nr), ['SONDER-7']); assert.equal(N.reihen[0].belege, 0); assert.equal(N.reihen[1].belege, 1); assert.equal(N.reihen[1].fehlt, 0);
});

test('Nummernfolge: Format mit Monat zählt über die Monate durch', () => {
  const r = nummernfolge([F('RE-202601-1'), F('RE-202602-2'), F('RE-202604-4')], [], '2026', { nummernFormat: 'RE-{JAHR}{MONAT}-{NR}' }).reihen[0];
  assert.equal(r.belege, 3); assert.equal(r.fehlt, 1); assert.equal(r.zeilen[2].nr, 'laufende Nummer 3');
});

test('Storno-Kette: Original, Storno, Ersatz aus Protokoll oder ausdrücklichem Satz', () => {
  const L = [F('2026-1', { status: 'storniert', storniertDurch: 'ST-2026-1' }), F('ST-2026-1', { art: 'storno', bezug: { nr: '2026-1' } }), F('2026-2'),
    F('2026-5'), E('ST-2026-2', { art: 'storno', bezug: { nr: '2026-5' } }), E('E-20261226-100000-ABC', { hinweis: 'Diese Rechnung ersetzt die Rechnung 2026-5, die storniert wurde.' }),
    F('2026-6', { hinweis: 'Bezieht sich auf 2026-1.' }), F('2026-7'), F('ST-2026-3', { art: 'storno', bezug: { nr: '2026-7' } })];
  const K = ketten(L, [{ aktion: 'Entwurf angelegt', nr: '2026-2', details: { ersetzt: '2026-1' } }]);
  const k = K.get('2026-1'); assert.equal(k.storno.nr, 'ST-2026-1'); assert.deepEqual(k.ersatz.map(i => i.nr), ['2026-2']); assert.deepEqual(k.hinweise, []);
  assert.equal(K.get('2026-2'), k); assert.equal(K.get('2026-6'), undefined);
  assert.deepEqual(K.get('2026-5').ersatz.map(i => i.nr), ['E-20261226-100000-ABC']); assert.match(K.get('2026-5').hinweise[0], /noch ein Entwurf/);
  assert.match(K.get('2026-7').hinweise[0], /noch nicht als storniert/);
});
