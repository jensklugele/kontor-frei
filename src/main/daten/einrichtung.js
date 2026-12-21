'use strict';
/* Erste Schritte in einer leeren Datenbank: entweder neu anfangen oder eine Kontor-Sicherung übernehmen. */
async function istLeer(db) {
  const r = (await db.abfrage('select (select count(*) from rechnung.rechnungen)::int r, (select count(*) from rechnung.protokoll)::int p, (select count(*) from rechnung.kunden)::int k'))[0];
  return r.r === 0 && r.p === 0 && r.k === 0;
}
/* firma: optionales Firmenprofil (Felder wie rechnung.firma.doc in Kontor 2.x) – wird im selben Vorgang gespeichert. */
async function neuAnfangen(db, version, firma) {
  if (!(await istLeer(db))) return false;
  await db.transaktion(async t => {
    if (firma) await t.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(firma)]);
    await t.abfrage("insert into rechnung.protokoll(aktion, details) values ('Datenbank eingerichtet', jsonb_build_object('programm', $1::text))", ['Kontor ' + version]);
  });
  return true;
}
/* sicherung: Inhalt einer Kontor-Sicherung (Teil „daten“, Format hms-rechnung-backup). Ergebnis: rechnung.pruefen() */
async function wiederherstellen(db, sicherung) {
  if (!(await istLeer(db))) throw new Error('Wiederherstellen nur in eine leere Datenbank');
  return (await db.abfrage('select rechnung.wiederherstellen($1::jsonb) as p', [JSON.stringify(sicherung)]))[0].p;
}
module.exports = { istLeer, neuAnfangen, wiederherstellen };
