'use strict';
/* Datenquelle „Lokal auf diesem Rechner“: PostgreSQL im Programm (PGlite), Daten in einem Ordner auf der Festplatte. */
const { PARSER } = require('./typen');

async function oeffneLokal({ ordner } = {}) {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
  const db = await PGlite.create({ dataDir: ordner || undefined, extensions: { pgcrypto }, parsers: PARSER });
  const quelle = (q) => ({
    abfrage: async (sql, werte = []) => (await q.query(sql, werte)).rows,
    ausfuehren: async (skript) => { await q.exec(skript); }
  });
  return {
    art: 'lokal',
    beschreibung: ordner ? 'Lokal: ' + ordner : 'Lokal (nur im Arbeitsspeicher)',
    nurLesen: false,
    zertifikatGeprueft: null,
    ...quelle(db),
    transaktion: (fn) => db.transaction(tx => fn(quelle(tx))),
    schliessen: () => db.close()
  };
}
module.exports = { oeffneLokal };
