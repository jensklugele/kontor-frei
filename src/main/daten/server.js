'use strict';
/* Datenquelle „Mit Server“: Supabase oder eigener PostgreSQL-Server (z. B. später auf dem NAS). */
const { Pool, types } = require('pg');
const { PARSER } = require('./typen');

const getTypeParser = (oid, format) => (PARSER[oid] && format !== 'binary') ? PARSER[oid] : types.getTypeParser(oid, format);

/* Verbindungswege: eigene Adresse oder Supabase-Projekt (Pooler, Sitzungsmodus, Port 5432). */
function kandidaten({ adresse, projekt, region = 'eu-central-1', passwort, benutzer = 'postgres' }) {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(benutzer)) throw new Error('Ungültiger Datenbank-Benutzer.');
  if (adresse && benutzer !== 'postgres') { const u = new URL(adresse); u.username = benutzer; u.password = passwort || ''; return [{ connectionString: u.toString() }]; }   // eigener Zugang dieses Rechners
  if (adresse) return [{ connectionString: passwort ? adresse.replace('[YOUR-PASSWORD]', encodeURIComponent(passwort)) : adresse }];
  if (!/^[a-z0-9]{15,30}$/.test(projekt || '')) throw new Error('Bitte die Projekt-ID der Supabase-Datenbank angeben (20 Zeichen).');
  return ['aws-1-', 'aws-0-'].map(p => ({ host: p + region + '.pooler.supabase.com', port: 5432, user: benutzer + '.' + projekt, password: passwort, database: 'postgres' }));
}

/* nurLesen: jede Sitzung wird schreibgeschützt geöffnet. Die Entwicklungsfassung nutzt das, damit sie echte Daten nie verändern kann. */
async function oeffneServer(cfg = {}) {
  const { nurLesen = true, zertifikatErzwingen = false, programm = 'Kontor', ca, max = 3, wartezeit = 12000 } = cfg;
  let letzter = null;
  for (const k of kandidaten(cfg)) {
    const ohneSsl = !!(k.connectionString && /sslmode=disable/.test(k.connectionString));
    for (const streng of ohneSsl ? [null] : (zertifikatErzwingen ? [true] : [true, false])) {
      const ssl = ohneSsl ? false : { rejectUnauthorized: streng, ...(ca ? { ca } : {}) };
      const pool = new Pool({ ...k, ssl, max, idleTimeoutMillis: 30000, connectionTimeoutMillis: wartezeit, keepAlive: true, keepAliveInitialDelayMillis: 10000,
        application_name: programm, types: { getTypeParser } });
      pool.on('error', () => {});
      try {
        await mitVerbindung(pool, nurLesen, c => c.query('select 1'));
        return baue(pool, { nurLesen, zertifikatGeprueft: ohneSsl ? null : streng, ziel: k.host || 'eigene Adresse' });
      } catch (e) {
        letzter = e; try { await pool.end(); } catch (x) {}
        if (!/self.signed|certificate|SSL|TLS/i.test(String(e.message))) break;
      }
    }
  }
  throw letzter || new Error('Keine Verbindung');
}

/* Jede Verbindung wird vor der ersten Abfrage eingerichtet (Zeitzone, ggf. Schreibschutz) – abgewartet, nicht nebenher. */
async function mitVerbindung(pool, nurLesen, fn) {
  const c = await pool.connect();
  let kaputt = false;
  /* Reißt die Leitung mitten in einer Abfrage, meldet sich die Verbindung zusätzlich selbst. Hört ihr niemand zu, hält das Programm mit einem Fehlerfenster an. */
  if (!c.kontorHoert) { c.kontorHoert = true; c.on('error', () => { c.kontorTot = true; }); }
  try {
    if (!c.kontorBereit) {
      await c.query("set time zone 'Europe/Berlin'");
      if (nurLesen) await c.query('set default_transaction_read_only = on');
      c.kontorBereit = true;
    }
    return await fn(c);
  } catch (e) { kaputt = !c.kontorBereit; throw e; }
  finally { c.release(kaputt || !!c.kontorTot); }
}

function baue(pool, { nurLesen, zertifikatGeprueft, ziel }) {
  const quelle = (c) => ({
    abfrage: async (sql, werte = []) => (await c.query(sql, werte)).rows,
    ausfuehren: async (skript) => { await c.query(skript); }
  });
  return {
    art: 'server',
    beschreibung: 'Server: ' + ziel + (nurLesen ? ' (nur lesen)' : ''),
    nurLesen,
    zertifikatGeprueft,
    abfrage: (sql, werte = []) => mitVerbindung(pool, nurLesen, async c => (await c.query(sql, werte)).rows),
    ausfuehren: (skript) => mitVerbindung(pool, nurLesen, async c => { await c.query(skript); }),
    transaktion: (fn) => mitVerbindung(pool, nurLesen, async c => {
      await c.query('begin');
      try { const r = await fn(quelle(c)); await c.query('commit'); return r; }
      catch (e) { try { await c.query('rollback'); } catch (x) {} throw e; }
    }),
    schliessen: () => pool.end()
  };
}
module.exports = { oeffneServer, kandidaten };
