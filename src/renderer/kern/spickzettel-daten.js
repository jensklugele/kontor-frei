// Arbeitsnotizen – Daten und Stichwort-Erkennung (ohne Oberfläche, damit testbar).
// Heißen in der Oberfläche „Arbeitsnotizen“; Tabelle und Dateinamen heißen weiter spickzettel, damit nichts bricht.
// Einträge liegen in rechnung.spickzettel (Migration 0007) auf dem Server: Mac, Windows und später das Handy sehen dasselbe.

/* Stichwort am Anfang des Diktats:
   „Notiz und Entwurf …“ → beides, „Notiz …“ (auch Memo, Spickzettel) → nur notieren, „Entwurf …“ → nur Entwurf.
   Ohne Stichwort entscheidet der Knopf (standard). Liefert { spick, entwurf, rest }. */
export function stichwort(text, standard = 'entwurf') {
  const t = String(text || '').trim();
  const SP = '(?:arbeitsnotiz(?:en)?|notizen?|merk ?zettel|memos?|spick ?zettel|spick zettel)';
  const EN = '(?:entwurf|rechnungsentwurf|rechnung)';
  const trenner = '[\\s:,.\\-–]*';
  let m = new RegExp(`^${SP}\\s+(?:und|plus|&)\\s+${EN}${trenner}`, 'i').exec(t) || new RegExp(`^${EN}\\s+(?:und|plus|&)\\s+${SP}${trenner}`, 'i').exec(t);
  if (m) return { spick: true, entwurf: true, rest: t.slice(m[0].length).trim() };
  m = new RegExp(`^${SP}${trenner}`, 'i').exec(t);
  if (m) return { spick: true, entwurf: false, ...(/^(?:merk|memo)/i.test(t) ? { merk: true } : {}), rest: t.slice(m[0].length).trim() };
  m = new RegExp(`^(?:entwurf|rechnungsentwurf)${trenner}`, 'i').exec(t);
  if (m) return { spick: false, entwurf: true, rest: t.slice(m[0].length).trim() };
  return { spick: standard === 'spick', entwurf: standard !== 'spick', rest: t };
}

/* Zwei Sorten Notizen: 'rechnung' = wird noch abgerechnet (gelb), 'merk' = nur zum Nachlesen (lila).
   Von Hand gewählt steht es hinter der Quelle („hand · Merkzettel“), dafür braucht es keine neue Spalte. Ohne Wahl entscheidet der Text:
   Memo, Entscheidung, „nur zum Nachlesen“ oder ein sehr langer Text ist ein Merkzettel. */
export const ART_TEXT = { rechnung: 'Zum Abrechnen', merk: 'Merkzettel' };
export function notizArt(e) {
  const w = String((e && e.quelle) || '').split(' · ');
  if (w.includes(ART_TEXT.merk)) return 'merk'; if (w.includes(ART_TEXT.rechnung)) return 'rechnung';
  const t = String((e && e.text) || '').trim();
  return /^(?:memo|merkzettel|entscheidung)\b/i.test(t) || /nur zum nachlesen|nicht als rechnung/i.test(t) || t.length > 900 ? 'merk' : 'rechnung';
}
export const quelleMitArt = (quelle, art) => [...String(quelle || '').split(' · ').filter(x => x && !Object.values(ART_TEXT).includes(x)), ART_TEXT[art] || ART_TEXT.rechnung].join(' · ');
/* Farbe der Notiz: erledigt (grau) · merk (lila) · entwurf (rot, daraus ist schon ein Entwurf geworden) · rechnung (gelb).
   Ein gelöschter Entwurf zählt nicht: dann wird die Notiz wieder gelb, damit nichts vergessen wird. */
export function notizStand(e, offenerEntwurf = null) {
  if (e.erledigt_am) return 'erledigt';
  if ((e.rechnung_nr && e.re_status) || (offenerEntwurf != null && Number(e.id) === Number(offenerEntwurf))) return 'entwurf';
  return notizArt(e);
}

/* Materialkosten aus dem Text: „Material 38 Euro“, „Materialkosten 12,50 €“ */
export function materialAus(text) {
  const m = /material(?:kosten)?\D{0,20}?(\d+(?:[.,]\d{1,2})?)\s*(?:euro|eur|€)/i.exec(String(text || '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'));
  return m ? Number(m[1].replace(',', '.')) : null;
}

const q = (sql, werte) => window.kontor.daten.abfrage(sql, werte);   // eigene Tabelle, braucht den Listenspeicher nicht
const fehltTabelle = e => /spickzettel.*does not exist|relation .*spickzettel/i.test(String((e && e.message) || e));
export const HINWEIS_FEHLT = 'Die Arbeitsnotizen brauchen die neue Datenbanktabelle. Bitte Kontor einmal mit dem aktuellen Grundprogramm starten.';

export async function laden() {
  try {
    return await q(`select id, erstellt, text, kdnr, kunde, objekt, material::float8 as material, rechnung_nr, erledigt_am, quelle,
        (select r.status from rechnung.rechnungen r where r.nr = s.rechnung_nr) as re_status
      from rechnung.spickzettel s order by (erledigt_am is not null), erstellt desc limit 300`);
  } catch (e) { if (fehltTabelle(e)) throw new Error(HINWEIS_FEHLT); throw e; }
}

export async function anlegen({ text, kdnr = null, kunde = '', objekt = '', material = null, quelle = 'diktat' }) {
  if (!String(text || '').trim()) throw new Error('Die Notiz ist leer.');
  try {
    const r = await q(`insert into rechnung.spickzettel (text, kdnr, kunde, objekt, material, quelle) values ($1,$2,$3,$4,$5,$6) returning id`,
      [String(text).trim(), kdnr ? String(kdnr) : null, kunde || '', objekt || '', material, quelle]);
    geaendert(); return r[0].id;
  } catch (e) { if (fehltTabelle(e)) throw new Error(HINWEIS_FEHLT); throw e; }
}

export async function abhaken(id, an = true) {
  await q('update rechnung.spickzettel set erledigt_am = case when $2::boolean then now() else null end where id = $1', [id, !!an]); geaendert();
}
export async function artSetzen(id, quelle, art) { await q('update rechnung.spickzettel set quelle = $2 where id = $1', [id, quelleMitArt(quelle, art)]); geaendert(); }
export async function loeschen(id) { await q('delete from rechnung.spickzettel where id = $1', [id]); geaendert(); }

/* Entwurf gespeichert: Einträge merken sich die (vorläufige) Nummer */
export async function mitEntwurfVerbinden(ids, nr) {
  if (!ids || !ids.length || !nr) return;
  try { await q('update rechnung.spickzettel set rechnung_nr = $2 where id = any($1::bigint[]) and erledigt_am is null', [ids.map(Number), String(nr)]); geaendert(); } catch (e) { /* ohne Tabelle: still */ }
}
/* Entwurf umbenannt (vorläufige → andere Nummer): Verknüpfung mitnehmen */
export async function nummerGeaendert(alt, neu) {
  if (!alt || !neu || alt === neu) return;
  try { await q('update rechnung.spickzettel set rechnung_nr = $2 where rechnung_nr = $1 and erledigt_am is null', [String(alt), String(neu)]); } catch (e) { /* ohne Tabelle: still */ }
}
/* Rechnung festgeschrieben: alle Einträge des Entwurfs werden erledigt und tragen die echte Nummer */
export async function beimFestschreiben({ ids = [], alteNr = '', nr }) {
  try {
    await q(`update rechnung.spickzettel set erledigt_am = now(), rechnung_nr = $3
      where erledigt_am is null and (id = any($1::bigint[]) or (rechnung_nr is not null and rechnung_nr in ($2, $3)))`, [ids.map(Number), String(alteNr || nr), String(nr)]);
    geaendert();
  } catch (e) { /* ohne Tabelle: still */ }
}

function geaendert() { try { window.dispatchEvent(new Event('kontor:spickzettel')); } catch (e) { /* ohne Fenster (Test) */ } }
