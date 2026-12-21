import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const T = req('../src/main/tresor.js');
const { sperre } = req('../src/main/sperre.js');

const PROJ = 'abcdefghijklmnopqrst';

test('Tresor: Kennung wird aus ID oder Supabase-Adresse erkannt', () => {
  assert.equal(T.kennungNorm(PROJ), PROJ);
  assert.equal(T.kennungNorm('  ABCDEFGHIJKLMNOPQRST '), PROJ);
  assert.equal(T.kennungNorm('https://supabase.com/dashboard/project/' + PROJ), PROJ);
  assert.equal(T.kennungNorm('db.' + PROJ + '.supabase.co'), PROJ);
  assert.throws(() => T.kennungNorm('kurz'), /20 Buchstaben/);
  assert.throws(() => T.kennwortPruefen('zu kurz'), /12 Zeichen/);
});

test('Tresor: zwei getrennte Schlüssel, gleich für gleiche Eingabe, anders bei anderem Kennwort oder Projekt', async () => {
  const a = await T.ableiten(PROJ, 'Mein langes Kennwort');
  const b = await T.ableiten(PROJ, 'Mein langes Kennwort');
  const c = await T.ableiten(PROJ, 'Mein langes Kennwort!');
  const d = await T.ableiten('zyxwvutsrqponmlkjihg', 'Mein langes Kennwort');
  assert.equal(a.login, b.login); assert.ok(a.schluessel.equals(b.schluessel));
  assert.notEqual(a.login, c.login); assert.notEqual(a.login, d.login);
  assert.notEqual(a.login, a.schluessel.toString('hex'), 'Anmelde-Passwort und Tresor-Schlüssel dürfen nicht gleich sein');
  assert.match(a.login, /^[0-9a-f]{64}$/);
});

test('Tresor: Paket nur mit Schlüssel lesbar, keine Klartexte', async () => {
  const { schluessel } = await T.ableiten(PROJ, 'Mein langes Kennwort');
  const inhalt = T.inhaltBauen({ projekt: PROJ, region: 'eu-central-1', dbPasswort: 'DB-geheim', server: { adresse: 'https://srv.example' }, serverToken: 'T-geheim', smtpPasswort: 'M-geheim' });
  assert.deepEqual(inhalt.verbindung, { art: 'server', projekt: PROJ, region: 'eu-central-1', passwort: 'DB-geheim' });
  assert.deepEqual(inhalt.server, { adresse: 'https://srv.example', token: 'T-geheim' });
  assert.deepEqual(inhalt.smtp, { pw: 'M-geheim' });
  const p = T.verpacken(inhalt, schluessel);
  for (const geheim of ['DB-geheim', 'T-geheim', 'M-geheim', PROJ]) assert.ok(!p.includes(geheim));
  assert.deepEqual(T.auspacken(p, schluessel), inhalt);
  const falsch = (await T.ableiten(PROJ, 'Anderes langes Kennwort')).schluessel;
  assert.throws(() => T.auspacken(p, falsch), /Kennwort falsch/);
  assert.throws(() => T.inhaltBauen({ projekt: '', dbPasswort: '' }), /Supabase-Projekt/);
});

test('Tresor: SCRAM-Prüfwert im PostgreSQL-Format, SQL ohne Klartext-Passwort', async () => {
  const { login } = await T.ableiten(PROJ, 'Mein langes Kennwort');
  const v = T.scram(login);
  assert.match(v, /^SCRAM-SHA-256\$4096:[A-Za-z0-9+/=]{24}\$[A-Za-z0-9+/=]{44}:[A-Za-z0-9+/=]{44}$/);
  const sql = T.einrichtenSql(v);
  assert.ok(!sql.includes(login));
  assert.match(sql, /security definer/); assert.match(sql, /enable row level security/);
  assert.match(sql, /grant execute on function kontor_anmeldung\.holen\(\) to kontor_anmeldung/);
  assert.doesNotMatch(sql, /grant [^;]*schema rechnung/i, 'Die Anmelde-Rolle darf nicht an die Rechnungsdaten');
  assert.throws(() => T.einrichtenSql("x'; drop table y; --"), /Ungültiger Prüfwert/);
});

test('Tresor: Anmelden sucht die Region selbst und meldet falsches Kennwort verständlich', async () => {
  const kw = 'Mein langes Kennwort';
  const k = await T.ableiten(PROJ, kw);
  const paket = T.verpacken(T.inhaltBauen({ projekt: PROJ, region: 'eu-west-2', dbPasswort: 'DB' }), k.schluessel);
  const versuche = [];
  class Client {
    constructor(c) { this.c = c; versuche.push(c.host); }
    on() {}
    async connect() {
      if (!this.c.host.includes('eu-west-2')) throw new Error('Tenant or user not found');
      if (this.c.user !== 'kontor_anmeldung.' + PROJ) throw new Error('Tenant or user not found');
      if (this.c.password !== k.login) throw new Error('password authentication failed for user "kontor_anmeldung"');
    }
    async query(sql) { assert.match(sql, /kontor_anmeldung\.holen\(\)/); return { rows: [{ paket }] }; }
    async end() {}
  }
  const r = await T.holen(PROJ, kw, { Client });
  assert.equal(r.inhalt.verbindung.passwort, 'DB'); assert.equal(r.projekt, PROJ); assert.ok(r.schluessel.equals(k.schluessel));
  assert.ok(versuche.some(h => h.includes('eu-central-1')) && versuche.at(-1).includes('eu-west-2'));
  await assert.rejects(T.holen(PROJ, 'Falsches langes Kennwort', { Client }), /Kennung oder Kennwort stimmen nicht/);
  await assert.rejects(T.holen('zyxwvutsrqponmlkjihg', kw, { Client }), /Kennung oder Kennwort stimmen nicht/);
});

test('Sperre: 4-stellige PIN, Fehlversuche, danach nur noch Passwort', () => {
  const datei = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-sperre-')), 'sperre.json');
  const s = sperre(datei, { touchIdMoeglich: () => true });
  assert.equal(s.status().pin, false);
  assert.equal(s.pruefen('0000').ok, true, 'ohne PIN ist nichts gesperrt');
  assert.throws(() => s.setzen('12a4'), /4 Ziffern/);
  s.setzen('4711');
  assert.equal(s.status().pin, true); assert.equal(s.status().touchId, true);
  assert.ok(!fs.readFileSync(datei, 'utf8').includes('4711'));
  assert.equal(s.pruefen('4711').ok, true);
  for (let i = 1; i <= 4; i++) assert.deepEqual(s.pruefen('0000'), { ok: false, rest: 5 - i, nurPasswort: false });
  assert.equal(s.pruefen('4711').ok, true, 'richtige PIN setzt Zähler zurück');
  for (let i = 0; i < 5; i++) s.pruefen('1111');
  assert.equal(s.status().nurPasswort, true);
  assert.equal(s.pruefen('4711').ok, false, 'nach 5 Fehlversuchen hilft die PIN nicht mehr');
  s.zuruecksetzen(); assert.equal(s.pruefen('4711').ok, true);
  s.touchId(false); assert.equal(s.status().touchId, false);
  assert.equal(s.minuten(5).minuten, 5); assert.equal(s.minuten(7).minuten, 10);
  s.entfernen(); assert.equal(s.status().pin, false);
});
