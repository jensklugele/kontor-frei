'use strict';
/* Meine Geräte (Kontor 3.2.67) – JK Soft · Jens Kutzscher
   Jeder Rechner erzeugt seinen Schlüssel selbst und behält ihn im Schlüsselspeicher des Betriebssystems. Die Datenbank bekommt nur den Prüfwert.
   Regeln und Rechte: db/migrations/0013_geraete.sql */
const crypto = require('node:crypto');
const TRESOR = require('./tresor.js');

const ART = { win32: 'win', darwin: 'mac' };
const art = (p = process.platform) => ART[p] || 'linux';
const neuerSchluessel = () => { const pw = crypto.randomBytes(32).toString('hex'); return { pw, pruefwert: TRESOR.scram(pw) }; };
/* Gleiche Rechnung wie rechnung.geraet_code in der Datenbank */
const code = pruefwert => (BigInt('0x' + crypto.createHash('sha256').update(String(pruefwert)).digest('hex').slice(0, 12)) % 1000000n).toString().padStart(6, '0');
const vorhanden = async db => !!(await db.abfrage("select to_regclass('rechnung.geraete') is not null as da"))[0].da;
const melden = async (db, version) => (await db.abfrage('select kontor_anmeldung.melden($1) as m', [version]))[0].m;
/* Fehler, die „du darfst nicht (mehr)“ bedeuten – kein Netzproblem und kein Grund, Offline-Änderungen wegzulegen */
const verweigert = x => !!x && (/^(28|42501)/.test(x.code || '') || /ist für Kontor gesperrt/.test(String(x.message)));

/* Diesen Rechner vom Hauptpasswort auf einen eigenen Zugang umstellen. Erst wenn der neue Zugang nachweislich dieselben Daten sieht, gilt er. */
async function eintragen(db, { name, version, oeffnen, platform }) {
  const s = neuerSchluessel();
  const g = (await db.abfrage('select rechnung.geraet_eintragen($1,$2,$3,$4) as g', [name, art(platform), version, s.pruefwert]))[0].g;
  let neu = null;
  try {
    neu = await oeffnen({ benutzer: g.rolle, passwort: s.pw });
    const m = await melden(neu, version), z = 'select (select count(*) from rechnung.rechnungen)::int as r, (select count(*) from rechnung.kunden)::int as k';
    const [a, b] = [(await db.abfrage(z))[0], (await neu.abfrage(z))[0]];
    if (m.status !== 'frei' || a.r !== b.r || a.k !== b.k) throw new Error('Der neue Zugang sieht nicht alle Daten.');
    return { db: neu, benutzer: g.rolle, passwort: s.pw, id: g.id };
  } catch (x) {
    if (neu) Promise.resolve(neu.schliessen()).catch(() => {});
    try { await db.abfrage("select rechnung.geraet_entscheiden($1, 'sperren')", [g.id]); } catch (y) { /* bleibt ungenutzt */ }
    throw new Error('Umstellen hat nicht geklappt, es bleibt alles beim Alten: ' + x.message);
  }
}
module.exports = { art, neuerSchluessel, code, vorhanden, melden, verweigert, eintragen };
