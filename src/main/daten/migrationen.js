'use strict';
/* Nummerierte Migrationen (db/migrations/NNNN_name.sql).
   - Jede Migration läuft genau einmal und wird in rechnung.schema_migrationen vermerkt.
   - Bestehende Datenbanken (eingerichtet mit Kontor 1.x/2.x): ist eine Migration schon vorhanden
     (Kopfzeile „kontor:vorhanden-wenn“), wird sie nur vermerkt, NICHT erneut ausgeführt. Daten bleiben unberührt.
   - „kontor:nur-server“ läuft nicht im lokalen Betrieb.
   - „kontor:von-hand“ läuft nie von selbst, sondern erst nach ausdrücklichem Ja des Inhabers. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function lies(ordner) {
  return fs.readdirSync(ordner).filter(f => /^\d{4}_.+\.sql$/.test(f)).sort().map(f => {
    const text = fs.readFileSync(path.join(ordner, f), 'utf8');
    const vorhanden = (text.match(/^-- kontor:vorhanden-wenn: (.+)$/m) || [])[1] || null;
    return { nr: parseInt(f.slice(0, 4), 10), name: f, text, vorhanden, nurServer: /^-- kontor:nur-server\s*$/m.test(text), vonHand: /^-- kontor:von-hand\s*$/m.test(text),
      sha256: crypto.createHash('sha256').update(text).digest('hex') };
  });
}

const STEUER = `create schema if not exists rechnung;
create table if not exists rechnung.schema_migrationen (
  nr int primary key, name text not null, sha256 text not null,
  art text not null check (art in ('ausgefuehrt','vorhanden')),
  angewendet_am timestamptz not null default now(), programm text)`;

async function migrieren(db, { ordner, version = '?', simulieren = false } = {}) {
  const liste = lies(ordner);
  const bericht = { ausgefuehrt: [], vorhanden: [], uebersprungen: [], offen: [], fehler: null };
  if (db.nurLesen || db.nurRechner) simulieren = true;   // ein einzelner Rechner darf die Datenbank nicht umbauen, er meldet nur, was fehlt
  const hatSteuer = (await db.abfrage("select to_regclass('rechnung.schema_migrationen') is not null as da"))[0].da;
  const erledigt = new Map(hatSteuer ? (await db.abfrage('select nr, sha256 from rechnung.schema_migrationen')).map(r => [r.nr, r.sha256]) : []);
  if (!simulieren && !hatSteuer) await db.ausfuehren(STEUER);

  for (const m of liste) {
    if (erledigt.has(m.nr)) {
      if (erledigt.get(m.nr) !== m.sha256) bericht.fehler = bericht.fehler || `Migration ${m.name} wurde nach dem Einspielen verändert`;
      continue;
    }
    if (m.nurServer && db.art === 'lokal') { bericht.uebersprungen.push(m.name); continue; }
    if (m.vonHand && !simulieren) { bericht.uebersprungen.push(m.name); continue; }
    let schonDa = false;
    if (m.vorhanden) { try { schonDa = !!(await db.abfrage(`select (${m.vorhanden}) as da`))[0].da; } catch (e) { schonDa = false; } }
    if (simulieren) { (schonDa ? bericht.vorhanden : bericht.offen).push(m.name); continue; }
    try {
      await db.transaktion(async t => {
        if (!schonDa) await t.ausfuehren(m.text.replace(/__VERSION__/g, version));
        await t.abfrage('insert into rechnung.schema_migrationen(nr, name, sha256, art, programm) values ($1,$2,$3,$4,$5)',
          [m.nr, m.name, m.sha256, schonDa ? 'vorhanden' : 'ausgefuehrt', 'Kontor ' + version]);
      });
      (schonDa ? bericht.vorhanden : bericht.ausgefuehrt).push(m.name);
    } catch (e) { bericht.fehler = `${m.name}: ${e.message}`; break; }
  }
  return bericht;
}
module.exports = { migrieren, lies };
