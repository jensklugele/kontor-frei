/* Kontor – Zugangs-Tresor: von jedem Rechner aus anmelden, ohne Umzugsdatei.
   Idee: Die Zugangsdaten (Datenbank-Passwort, Kontor-Server-Schlüssel, Mail-Passwort) liegen verschlüsselt in der eigenen
   Supabase-Datenbank. Ein neuer Rechner braucht nur die Kontor-Kennung (= Projekt-ID) und das Kontor-Kennwort.
   - Aus dem Kennwort entstehen zwei getrennte Schlüssel (scrypt → HKDF): ein Anmelde-Passwort für eine eigene, stark
     eingeschränkte Datenbank-Rolle und ein Tresor-Schlüssel für AES-256-GCM.
   - Die Rolle „kontor_anmeldung“ darf nur eine einzige Funktion aufrufen: das verschlüsselte Paket abholen. Sonst nichts.
   - Das Kennwort selbst verlässt den Rechner nie; die Datenbank sieht nur einen SCRAM-Prüfwert und verschlüsselte Bytes.
   - Raten geht nur online über die Datenbank-Anmeldung (jede Probe kostet scrypt), nicht offline an einer Datei. */
'use strict';
const crypto = require('node:crypto');

const FORMAT = 'kontor-tresor-1';
const ROLLE = 'kontor_anmeldung';
const SCHEMA = 'kontor_anmeldung';
const MIN_KENNWORT = 12;
const SCRYPT = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const REGIONEN = ['eu-central-1', 'eu-central-2', 'eu-west-1', 'eu-west-2', 'eu-west-3', 'eu-north-1', 'us-east-1'];

/* Kennung: Projekt-ID (20 Kleinbuchstaben). Auch eine eingefügte Supabase-Adresse wird erkannt. */
function kennungNorm(k) {
  const s = String(k || '').trim().toLowerCase();
  const m = s.match(/(?:^|[/.@])([a-z0-9]{20})(?=$|[/.?:#])/) || s.match(/^([a-z0-9]{20})$/);
  if (!m) throw new Error('Die Kontor-Kennung hat 20 Buchstaben (z. B. „abcdefghijklmnopqrst“).');
  return m[1];
}
function kennwortPruefen(kw) {
  if (typeof kw !== 'string' || kw.length < MIN_KENNWORT) throw new Error('Das Kontor-Kennwort braucht mindestens ' + MIN_KENNWORT + ' Zeichen.');
}

/* Kennwort → { login (Text für die Datenbank-Rolle), schluessel (32 Byte für den Tresor) } */
function ableiten(kennung, kennwort) {
  const salz = Buffer.from(FORMAT + ':' + kennungNorm(kennung), 'utf8');
  return new Promise((ok, nein) => crypto.scrypt(String(kennwort), salz, 64, SCRYPT, (e, haupt) => {
    if (e) return nein(e);
    const teil = info => Buffer.from(crypto.hkdfSync('sha256', haupt, Buffer.alloc(0), Buffer.from(FORMAT + ':' + info), 32));
    ok({ login: teil('anmeldung').toString('hex'), schluessel: teil('tresor') });
  }));
}

/* SCRAM-SHA-256-Prüfwert wie PostgreSQL ihn speichert – so steht das Anmelde-Passwort nie im Klartext in einer SQL-Anweisung. */
function scram(passwort, salz = crypto.randomBytes(16), runden = 4096) {
  const salted = crypto.pbkdf2Sync(Buffer.from(String(passwort), 'utf8'), salz, runden, 32, 'sha256');
  const hmac = (k, t) => crypto.createHmac('sha256', k).update(t).digest();
  const stored = crypto.createHash('sha256').update(hmac(salted, 'Client Key')).digest();
  const server = hmac(salted, 'Server Key');
  return `SCRAM-SHA-256$${runden}:${salz.toString('base64')}$${stored.toString('base64')}:${server.toString('base64')}`;
}

function verpacken(inhalt, schluessel) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', schluessel, iv); c.setAAD(Buffer.from(FORMAT));
  const daten = Buffer.concat([c.update(JSON.stringify(inhalt), 'utf8'), c.final()]);
  return JSON.stringify({ format: FORMAT, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), daten: daten.toString('base64') });
}
function auspacken(text, schluessel) {
  let h; try { h = JSON.parse(String(text)); } catch (e) { throw new Error('Der Tresor ist beschädigt.'); }
  if (!h || h.format !== FORMAT) throw new Error('Unbekanntes Tresor-Format.');
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', schluessel, Buffer.from(h.iv, 'base64')); d.setAAD(Buffer.from(FORMAT)); d.setAuthTag(Buffer.from(h.tag, 'base64'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(h.daten, 'base64')), d.final()]).toString('utf8'));
  } catch (e) { throw new Error('Kennwort falsch oder Tresor beschädigt.'); }
}

/* Nur was ein anderer Rechner braucht */
function inhaltBauen({ projekt, region, dbPasswort, server, serverToken, smtpPasswort, eigeneZugaenge = false }) {
  if (!projekt || (!dbPasswort && !eigeneZugaenge)) throw new Error('Kontor ist nicht mit einem Supabase-Projekt verbunden – erst unter „Sicherung → Datenquelle“ verbinden.');
  return {
    v: 1,
    verbindung: { art: 'server', projekt, region: region || 'eu-central-1', ...(eigeneZugaenge ? {} : { passwort: dbPasswort }) },
    server: server && server.adresse ? { adresse: server.adresse, token: serverToken || '' } : null,
    smtp: smtpPasswort ? { pw: smtpPasswort } : null,
    stand: new Date().toISOString()
  };
}

/* SQL zum Einrichten/Aktualisieren (läuft mit dem normalen Datenbank-Zugang des Rechners, in einer Transaktion).
   Die Rolle darf nur das Schema „kontor_anmeldung“ benutzen und dort nur holen() aufrufen. */
function einrichtenSql(verifier) {
  if (!/^SCRAM-SHA-256\$\d+:[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/.test(verifier)) throw new Error('Ungültiger Prüfwert');
  return `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = '${ROLLE}') then
    create role ${ROLLE} login noinherit nocreatedb nocreaterole connection limit 4;
  end if;
end $$;
alter role ${ROLLE} with login noinherit nocreatedb nocreaterole connection limit 4 password '${verifier}';
alter role ${ROLLE} set statement_timeout = '5s';
create schema if not exists ${SCHEMA};
create table if not exists ${SCHEMA}.tresor (id int primary key default 1 check (id = 1), paket text not null, geaendert timestamptz not null default now());
alter table ${SCHEMA}.tresor enable row level security;
revoke all on schema ${SCHEMA} from public;
revoke all on all tables in schema ${SCHEMA} from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on schema ${SCHEMA} from anon, authenticated; revoke all on all tables in schema ${SCHEMA} from anon, authenticated'; end if;
end $$;
create or replace function ${SCHEMA}.holen() returns text language sql stable security definer set search_path = '' as $f$ select paket from ${SCHEMA}.tresor where id = 1 $f$;
revoke all on function ${SCHEMA}.holen() from public;
grant usage on schema ${SCHEMA} to ${ROLLE};
grant execute on function ${SCHEMA}.holen() to ${ROLLE};`;
}
const ablegenSql = `insert into ${SCHEMA}.tresor (id, paket) values (1, $1) on conflict (id) do update set paket = excluded.paket, geaendert = now()`;
const entfernenSql = `drop schema if exists ${SCHEMA} cascade; do $$ begin if exists (select 1 from pg_roles where rolname = '${ROLLE}') then execute 'drop role ${ROLLE}'; end if; end $$;`;

/* Anmelden von einem neuen Rechner: Rolle über den Supabase-Pooler, Region wird selbst gesucht. */
async function holen(kennung, kennwort, { Client = require('pg').Client, regionen = REGIONEN, zeit = 9000 } = {}) {
  const projekt = kennungNorm(kennung); kennwortPruefen(kennwort);
  const k = await ableiten(projekt, kennwort);
  let falschesKennwort = false, letzter = null;
  for (const region of regionen) {
    for (const p of ['aws-1-', 'aws-0-']) {
      for (const streng of [true, false]) {
        const c = new Client({ host: p + region + '.pooler.supabase.com', port: 5432, database: 'postgres', user: ROLLE + '.' + projekt, password: k.login,
          ssl: { rejectUnauthorized: streng }, connectionTimeoutMillis: zeit, application_name: 'Kontor Anmeldung' });
        c.on('error', () => {});
        try {
          await c.connect();
          const r = await c.query(`select ${SCHEMA}.holen() as paket`);
          const paket = r.rows[0] && r.rows[0].paket;
          if (!paket) throw new Error('Für diese Kennung ist noch keine Anmeldung eingerichtet.');
          const inhalt = auspacken(paket, k.schluessel);
          if (inhalt.verbindung) inhalt.verbindung.region = inhalt.verbindung.region || region;
          return { inhalt, projekt, schluessel: k.schluessel };
        } catch (e) {
          letzter = e; const m = String(e.message || '');
          if (/password authentication failed|SASL|authentication/i.test(m)) { falschesKennwort = true; break; }
          if (/Kennwort falsch|noch keine Anmeldung|beschädigt|Tresor-Format/.test(m)) throw e;
          if (!/self.signed|certificate|SSL|TLS/i.test(m)) break;   // nur bei Zertifikatsfehlern locker wiederholen
        } finally { try { await c.end(); } catch (x) {} }
      }
      if (falschesKennwort) break;
    }
    if (falschesKennwort) break;
  }
  if (falschesKennwort) throw new Error('Kennung oder Kennwort stimmen nicht.');
  if (letzter && /Tenant or user not found/i.test(String(letzter.message))) throw new Error('Kennung oder Kennwort stimmen nicht (oder die Anmeldung von überall ist für dieses Kontor noch nicht eingerichtet).');
  throw new Error('Keine Verbindung zum Kontor-Server: ' + (letzter ? letzter.message : 'unbekannt'));
}

/* Neuer Weg (ab Migration 0013): Der Rechner klopft mit seinem eigenen Prüfwert an und wartet, bis ihn ein bekannter Rechner freigibt.
   sitzung() liefert eine offene Verbindung zur Anmeldung; danach anfragen() und stand(). */
async function sitzung(kennung, kennwort, { Client = require('pg').Client, regionen = REGIONEN, zeit = 9000 } = {}) {
  const projekt = kennungNorm(kennung); kennwortPruefen(kennwort);
  const k = await ableiten(projekt, kennwort); let letzter = null;
  for (const region of regionen) for (const p of ['aws-1-', 'aws-0-']) for (const streng of [true, false]) {
    const c = new Client({ host: p + region + '.pooler.supabase.com', port: 5432, database: 'postgres', user: ROLLE + '.' + projekt, password: k.login, ssl: { rejectUnauthorized: streng }, connectionTimeoutMillis: zeit, application_name: 'Kontor Anmeldung' });
    c.on('error', () => {});
    try { await c.connect(); return { c, projekt, region, schluessel: k.schluessel }; }
    catch (e) {
      letzter = e; try { await c.end(); } catch (x) {}
      if (/password authentication failed|SASL|authentication|not permitted to log in/i.test(String(e.message))) throw new Error('Kennung oder Kennwort stimmen nicht, oder die Anmeldung von überall ist ausgeschaltet.');
      if (!/self.signed|certificate|SSL|TLS/i.test(String(e.message))) break;
    }
  }
  if (letzter && /Tenant or user not found/i.test(String(letzter.message))) throw new Error('Kennung oder Kennwort stimmen nicht (oder die Anmeldung von überall ist für dieses Kontor noch nicht eingerichtet).');
  throw new Error('Keine Verbindung zum Kontor-Server: ' + (letzter ? letzter.message : 'unbekannt'));
}
const kannAnfragen = async c => !!(await c.query("select to_regprocedure('kontor_anmeldung.anfragen(text,text,text,text)') is not null as da")).rows[0].da;
const anfragen = async (c, { name, art, version, pruefwert }) => (await c.query('select kontor_anmeldung.anfragen($1,$2,$3,$4) as id', [name, art, version, pruefwert])).rows[0].id;
const stand = async (c, id) => (await c.query('select kontor_anmeldung.stand($1) as s', [id])).rows[0].s;

module.exports = { sitzung, kannAnfragen, anfragen, stand, FORMAT, ROLLE, SCHEMA, MIN_KENNWORT, REGIONEN, kennungNorm, kennwortPruefen, ableiten, scram, verpacken, auspacken, inhaltBauen, einrichtenSql, ablegenSql, entfernenSql, holen };
