// Die Hexenwelt: eine eigene PostgreSQL-Datenbank, nur im Arbeitsspeicher der Oberfläche, gefüllt mit erfundenen Daten (hexendaten.js).
// Sie kennt die echte Datenbank nicht und verschwindet mit dem Zauber. Wird nur geladen, wenn Kontor verhext ist.
import { PGlite } from '@electric-sql/pglite';
import wasm from '../../../node_modules/@electric-sql/pglite/dist/pglite.wasm?url';
import initdb from '../../../node_modules/@electric-sql/pglite/dist/initdb.wasm?url';
import daten from '../../../node_modules/@electric-sql/pglite/dist/pglite.data?url';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { HEXENFIRMA, hexenKunden, hexenProdukte, hexenRechnungen, hexenHaeuser } from './hexendaten.js';
const SQL = import.meta.glob('../../../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
/* Gleiche Datentypen wie im Hauptprogramm (src/main/daten/typen.js) */
const zahl = v => (v === null ? null : parseFloat(v)), ganz = v => (v === null ? null : Number(v)), text = v => v;
const PARSER = { 1700: zahl, 20: ganz, 1184: text, 1114: text, 1082: text };
const holen = async u => (await fetch(u)).arrayBuffer();
let W = null;
export const welt = () => (W = W || bauen());
async function bauen() {
  const [a, b, c] = await Promise.all([holen(wasm), holen(initdb), holen(daten)]);
  const db = await PGlite.create({ extensions: { pgcrypto }, parsers: PARSER, pgliteWasmModule: await WebAssembly.compile(a), initdbWasmModule: await WebAssembly.compile(b), fsBundle: new Blob([c]) });
  for (const name of Object.keys(SQL).sort()) { const s = SQL[name]; if (/^-- kontor:(nur-server|von-hand)\s*$/m.test(s)) continue; await db.exec(s.replace(/__VERSION__/g, 'Vorführung')); }
  const q = async (sql, werte = []) => (await db.query(sql, werte)).rows, J = JSON.stringify;
  await q("select rechnung.speichern('firma', '1', $1::jsonb)", [J(HEXENFIRMA)]);
  await q("select rechnung.speichern('kunden', d->>'kdnr', d) from jsonb_array_elements($1::jsonb) d", [J(hexenKunden())]);
  await q("select rechnung.speichern('bausteine', d->>'id', d) from jsonb_array_elements($1::jsonb) d", [J(hexenProdukte())]);
  const H = hexenHaeuser();
  /* Bezahlte und versendete Belege darf man sonst nur über das Festschreiben anlegen. Hier füllen wir eine erfundene Welt, danach gilt die Sperre wieder. */
  await db.exec('alter table rechnung.rechnungen disable trigger rechnungen_gobd');
  await q("select rechnung.speichern('rechnungen', d->>'nr', d) from jsonb_array_elements($1::jsonb) d", [J([...hexenRechnungen(), ...H.map(h => h.rechnung)])]);
  await db.exec('alter table rechnung.rechnungen enable trigger rechnungen_gobd');
  await q("insert into rechnung.objektakten(id, kdnr, doc) select d->>'id', d->>'kdnr', d->'doc' from jsonb_array_elements($1::jsonb) d", [J(H.map(h => h.akte))]);
  return { abfrage: q };
}
