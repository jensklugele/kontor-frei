// Tote Leitung ist kein fehlendes Internet: Laptop zugeklappt, WLAN gewechselt (Kontor 3.2.66)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../src/main/daten/leitung.js');
const { NETZFEHLER } = require('../src/main/daten/offline.js');
const quelle = (name, extra = {}) => ({ name, art: 'server', zu: 0, schliessen() { this.zu++; }, ...extra });
const bau = (oeffnen, start = quelle('alt')) => { let db = start; const l = L.leitung({ aktuell: () => db, setzen: n => { db = n; }, oeffnen, pause: 1 }); return { l, start, jetzt: () => db, setze: x => { db = x; } }; };

test('Nur reines Lesen wird still wiederholt, nie etwas, das speichern könnte', () => {
  for (const s of ['select 1', ' SELECT doc from rechnung.rechnungen where nr = $1', 'with a as (select 1) select * from a']) assert.equal(L.istLesen(s), true, s);
  for (const s of ["select rechnung.festschreiben($1)", "select rechnung.speichern('kunden', $1, $2::jsonb)", "select * from rechnung.jahre_abschliessen()", 'insert into rechnung.spickzettel (text) values ($1)', 'update rechnung.spickzettel set erledigt_am = now()', 'delete from rechnung.kunden', 'with a as (delete from rechnung.kunden returning 1) select * from a', '', null]) assert.equal(L.istLesen(s), false, String(s));
});
test('Anderes WLAN: die alte Netzadresse fehlt, eine zusätzliche stört nicht', () => {
  const n = { en0: [{ family: 'IPv4', address: '192.168.1.5', internal: false }, { family: 'IPv6', address: 'fe80::1', internal: false }], lo0: [{ family: 'IPv4', address: '127.0.0.1', internal: true }] };
  assert.deepEqual(L.adressen(n), ['192.168.1.5']);
  assert.equal(L.verloren(['192.168.1.5'], ['10.0.0.7']), true); assert.equal(L.verloren(['192.168.1.5'], []), true);
  assert.equal(L.verloren(['192.168.1.5'], ['10.0.0.7', '192.168.1.5']), false); assert.equal(L.verloren([], ['10.0.0.7']), false);
});
test('Tote Leitung: eine frische, auch wenn zehn Abfragen zugleich scheitern', async () => {
  let n = 0; const b = bau(async () => { n++; await new Promise(r => setTimeout(r, 5)); return quelle('neu'); });
  assert.deepEqual(new Set(await Promise.all(Array.from({ length: 10 }, () => b.l.erneuern(b.start)))), new Set([true]));
  assert.equal(n, 1); assert.equal(b.jetzt().name, 'neu');
  assert.equal(await b.l.erneuern(b.start), true); assert.equal(n, 1);   // Nachzügler mit der alten Leitung: keine zweite
});
test('Erster Versuch zu früh (WLAN noch nicht da), zweiter klappt; gar kein Netz bleibt ehrlich falsch', async () => {
  let n = 0; const a = bau(async () => { if (!n++) throw new Error('ENOTFOUND'); return quelle('neu'); });
  assert.equal(await a.l.erneuern(a.start), true); assert.equal(n, 2);
  const c = bau(async () => { throw new Error('ENETUNREACH'); }); assert.equal(await c.l.erneuern(c.start), false); assert.equal(c.jetzt(), c.start);
});
test('Schaltet Kontor inzwischen auf die lokale Kopie um, wird die neue Leitung wieder geschlossen', async () => {
  const neu = quelle('neu'), b = bau(async () => { b.setze(quelle('kopie', { offline: true })); return neu; });
  assert.equal(await b.l.erneuern(b.start), false); assert.equal(neu.zu, 1); assert.equal(b.jetzt().name, 'kopie');
  assert.equal(await b.l.erneuern(quelle('kopie', { offline: true })), false); assert.equal(await b.l.erneuern(null), false);
});
test('Ein geschlossener Verbindungstopf ist ein Netzfehler, keine abgelehnte Änderung', () => {
  assert.match('Cannot use a pool after calling end on the pool', NETZFEHLER);
  assert.doesNotMatch('Der Schlüsselbund gibt das gespeicherte Datenbank-Passwort nicht heraus', NETZFEHLER);
});
