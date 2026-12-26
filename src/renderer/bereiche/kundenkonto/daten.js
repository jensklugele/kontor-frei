// Kundenkonto: alles, was die Datenbank angeht. Fehlen die Tabellen noch (Migration 0011), läuft der Bereich nur zum Ansehen.
import { db } from '../../kern/oberflaeche.js';
import { kontenBauen, jahre } from './kern.js';

let AKTEN_DA = false;
export async function laden(jahr) {
  const [kunden, rechnungen, status, da] = await Promise.all([
    db.liste('kunden'), db.liste('rechnungen'), db.status(),
    db.abfrage("select to_regclass('rechnung.objektakten') is not null and to_regclass('rechnung.vertragsdateien') is not null as da").then(r => !!r[0].da).catch(() => false)
  ]);
  AKTEN_DA = da;
  const [akten, dateien] = da ? await Promise.all([
    db.abfrage('select id, kdnr, doc, geaendert from rechnung.objektakten'),
    db.abfrage('select sha256, objekt, name, art, typ, groesse, hochgeladen, inhalt is not null as vorhanden from rechnung.vertragsdateien order by name')]) : [[], []];
  const K = kunden.map(z => ({ ...z.doc, kdnr: z.kdnr })), J = jahre(rechnungen), heute = new Date().getFullYear(), offline = !!(status.offline || (status.lokal && status.lokal.zustand === 'offline'));
  const j = J.includes(jahr) ? jahr : J[0] || heute;
  return { jahre: J, jahr: j, kunden: K, akten, dateien, eingerichtet: da, offline, schreiben: da && !status.nurLesen && !offline, warum: !da ? 'Die Ablage für Verträge ist in der Datenbank noch nicht eingerichtet.' : status.nurLesen ? 'Die Datenbank ist nur zum Lesen geöffnet.' : offline ? 'Kein Internet: Ansehen geht, Speichern erst wieder mit Netz.' : '',
    konten: kontenBauen({ kunden: K, rechnungen, akten, jahr: j }) };
}
const merken = (text, details) => db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', [text, '', JSON.stringify(details)]).catch(() => { /* Protokoll ist Zusatz */ });

export async function akteSpeichern(id, kdnr, doc, still = false) {
  if (!AKTEN_DA) throw new Error('Die Ablage für Verträge ist in der Datenbank noch nicht eingerichtet.');
  await db.abfrage('insert into rechnung.objektakten(id, kdnr, doc) values ($1, $2, $3::jsonb) on conflict (id) do update set kdnr = excluded.kdnr, doc = excluded.doc, geaendert = now()', [id, kdnr || null, JSON.stringify(doc)]);
  if (!still) await merken('Kundenkonto: Objektakte gespeichert', { objekt: doc.titel || id });
}
export async function auswertungEinspielen(j, akten) {
  const vonHand = new Set(akten.filter(a => a.doc.vonHand).map(a => a.id)), stunden = new Map(akten.map(a => [a.id, a.doc.stundenMonat])); let neu = 0, gelassen = 0;
  for (const a of j.akten) { if (vonHand.has(a.id)) { gelassen++; continue; } await akteSpeichern(a.id, a.kdnr, { ...a.doc, ...(stunden.get(a.id) ? { stundenMonat: stunden.get(a.id) } : {}) }, true); neu++; }
  await merken('Kundenkonto: Auswertung eingespielt', { objekte: neu, unveraendert: gelassen }); return { neu, gelassen };
}
export async function dateiAblegen({ sha256, name, art, typ, bytes, objekt }) {
  await db.abfrage(`insert into rechnung.vertragsdateien(sha256, objekt, name, art, typ, groesse, inhalt) values ($1, $2, $3, $4, $5, $6, $7::bytea)
    on conflict (sha256) do update set inhalt = coalesce(rechnung.vertragsdateien.inhalt, excluded.inhalt), objekt = coalesce(excluded.objekt, rechnung.vertragsdateien.objekt), art = case when rechnung.vertragsdateien.art = '' then excluded.art else rechnung.vertragsdateien.art end`,
    [sha256, objekt || null, name, art || '', typ, bytes.length, bytes]);
}
export const dateiZuordnen = (sha256, objekt, art) => db.abfrage('update rechnung.vertragsdateien set objekt = $2, art = $3 where sha256 = $1', [sha256, objekt || null, art || '']);
export async function dateiEntfernen(d) { await db.abfrage('delete from rechnung.vertragsdateien where sha256 = $1', [d.sha256]); await merken('Kundenkonto: Datei entfernt', { name: d.name, sha256: d.sha256 }); }
export const abgelegt = (n, art) => merken('Kundenkonto: Dateien abgelegt', { anzahl: n, art });
export async function dateiHolen(sha256) {
  const r = (await db.abfrage('select inhalt from rechnung.vertragsdateien where sha256 = $1', [sha256]))[0];
  if (!r || !r.inhalt) throw new Error('Die Datei selbst fehlt noch. Bitte den Vertragsordner unter „Verträge“ einmal neu einlesen.');
  return r.inhalt instanceof Uint8Array ? r.inhalt : new Uint8Array(r.inhalt);
}
