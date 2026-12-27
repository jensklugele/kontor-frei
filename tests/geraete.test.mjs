// Meine Geräte: eigener Schlüssel je Rechner, Vergleichscode, Umstellen nur mit Beweis (Kontor 3.2.67). Rechte in der Datenbank: tests/geraete-datenbank.manuell.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const G = require('../src/main/geraete.js'), T = require('../src/main/tresor.js'), S = require('../src/main/daten/server.js'), O = require('../src/main/daten/offline.js');
const lies = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('Jeder Schlüssel ist neu, die Datenbank sieht nur den Prüfwert, der Code hat sechs Ziffern', () => {
  const a = G.neuerSchluessel(), b = G.neuerSchluessel();
  assert.match(a.pw, /^[0-9a-f]{64}$/); assert.notEqual(a.pw, b.pw); assert.ok(!a.pruefwert.includes(a.pw)); assert.match(a.pruefwert, /^SCRAM-SHA-256\$/);
  for (let i = 0; i < 50; i++) assert.match(G.code('x' + i), /^\d{6}$/);
  assert.equal(G.code(a.pruefwert), G.code(a.pruefwert)); assert.notEqual(G.code('a'), G.code('b'));
});
test('Eigener Zugang bei Supabase und beim eigenen Server, kein Befehl im Benutzernamen', () => {
  const p = 'abcdefghijklmnopqrst';
  assert.equal(S.kandidaten({ projekt: p, passwort: 'x' })[0].user, 'postgres.' + p);
  assert.equal(S.kandidaten({ projekt: p, passwort: 'x', benutzer: 'kontor_g_0123456789abcdef' })[0].user, 'kontor_g_0123456789abcdef.' + p);
  assert.match(S.kandidaten({ adresse: 'postgres://nas:5432/k', passwort: 'p@s', benutzer: 'kontor_g_1' })[0].connectionString, /^postgres:\/\/kontor_g_1:p%40s@nas/);
  assert.throws(() => S.kandidaten({ projekt: p, benutzer: 'x; drop' }));
});
test('Mit eigenen Zugängen steht kein Datenbank-Passwort mehr im Anmeldepaket', () => {
  const i = T.inhaltBauen({ projekt: 'p', region: 'r', dbPasswort: 'GEHEIM', eigeneZugaenge: true }); assert.ok(!JSON.stringify(i).includes('GEHEIM')); assert.ok(!('passwort' in i.verbindung));
  assert.equal(T.inhaltBauen({ projekt: 'p', region: 'r', dbPasswort: 'x' }).verbindung.passwort, 'x'); assert.throws(() => T.inhaltBauen({ projekt: 'p' }));
});
const db = (z, extra = {}) => ({ sql: [], zu: 0, schliessen() { this.zu++; }, async abfrage(q) { this.sql.push(q); if (/geraet_eintragen/.test(q)) return [{ g: { id: 'i', rolle: 'kontor_g_1' } }]; if (/melden/.test(q)) return [{ m: { status: 'frei' } }]; if (/count/.test(q)) return [z]; return [{}]; }, ...extra });
test('Umgestellt wird erst, wenn der neue Zugang dieselben Rechnungen und Kunden sieht', async () => {
  const alt = db({ r: 5, k: 3 }), neu = db({ r: 5, k: 3 }); const e = await G.eintragen(alt, { name: 'PC', version: '1', platform: 'win32', oeffnen: async z => { assert.equal(z.benutzer, 'kontor_g_1'); assert.equal(z.passwort.length, 64); return neu; } });
  assert.equal(e.benutzer, 'kontor_g_1'); assert.equal(neu.zu, 0);
  const alt2 = db({ r: 5, k: 3 }), blind = db({ r: 0, k: 0 }); await assert.rejects(G.eintragen(alt2, { name: 'PC', version: '1', oeffnen: async () => blind }), /bleibt alles beim Alten/);
  assert.equal(blind.zu, 1); assert.ok(alt2.sql.some(q => /'sperren'/.test(q))); assert.equal(alt2.zu, 0);
});
test('Gesperrt heißt: kein Netzfehler, und wartende Änderungen bleiben liegen', async () => {
  assert.equal(G.verweigert({ code: '42501', message: 'permission denied' }), true); assert.equal(G.verweigert({ message: 'timeout' }), false); assert.doesNotMatch('Dieser Rechner ist für Kontor gesperrt', O.NETZFEHLER);
  const L = [{ id: '1', sql: "select rechnung.speichern('kunden', $1, $2::jsonb)", werte: ['1', '{}'], basis: null }]; let weg = 0;
  await assert.rejects(O.abgleichen({ transaktion: async () => { throw Object.assign(new Error('permission denied'), { code: '42501' }); } }, { alle: () => L, kennungen() {}, weg() { weg++; }, umleiten() {} }, {})); assert.equal(weg, 0);
});
test('Die Datenbankänderung läuft nie von selbst und öffnet nichts für alle', () => {
  const m = lies('db/migrations/0013_geraete.sql'); assert.match(m, /^-- kontor:von-hand$/m); assert.match(m, /^-- kontor:nur-server$/m); assert.doesNotMatch(m, /grant [^;]+ to (public|anon|authenticated)/i);
  for (const f of m.matchAll(/security definer(?! set search_path = '')/g)) assert.fail('ohne festen Suchpfad: ' + f.index);
});
