// Zahlungen verbuchen: die einzige Stelle, die Zahlungseingänge vom Kontoauszug oder von Hand in die Datenbank schreibt.
import { db } from '../../kern/oberflaeche.js';
import { heuteIso } from '../auswertung/zahlungseingaenge/rechnen.js';
import { ZAHLBUCH_SQL, zahlbuch, TEIL, TEIL_ZURUECK, zahlerSchluessel } from './zahlbuch.js';

export const buchLaden = async () => zahlbuch(await db.abfrage(ZAHLBUCH_SQL));
/* Die Bank bucht manchmal mit dem Datum von morgen, die Datenbank nimmt aber keine Zukunft an */
const tag = d => { const h = heuteIso(); return d && d <= h ? d : h; };
const melden = () => window.dispatchEvent(new Event('kontor:geaendert'));

export const vollBuchen = (nr, datum, details) => db.abfrage('select rechnung.zahlung_eingang($1, $2::date, $3::jsonb)', [nr, tag(datum), JSON.stringify(details)]);
/* id = Fingerabdruck des Eingangs, damit derselbe Eingang nur einmal gebucht wird */
export async function teilBuchen(nr, { id, datum, betrag, art = 'teil', ...mehr }) {
  if (!(Number(betrag) > 0)) throw new Error('Bitte einen Betrag über 0 eintragen.');
  const r = await db.abfrage(`select rechnung.protokollieren($1, $2, $3::jsonb) where not exists (select 1 from rechnung.protokoll where aktion = '${TEIL}' and nr = $2 and details->>'id' = $4)`,
    [TEIL, nr, JSON.stringify({ id, datum: tag(datum), betrag: Number(betrag), art, ...mehr }), id]);
  melden(); return r.length > 0;
}
export async function teilZurueck(nr, id) { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', [TEIL_ZURUECK, nr, JSON.stringify({ id })]); melden(); }
export const vollZurueck = (nr, quelle) => db.abfrage('select rechnung.zahlung_zuruecknehmen($1, $2::jsonb)', [nr, JSON.stringify({ quelle })]);

/* Einen Vorschlag aus zahlbuch.js ausführen → Liste der Rechnungsnummern */
export async function vorschlagBuchen({ u, m }, { datei = '', automatisch = false } = {}) {
  const d = { quelle: 'Bankabgleich', automatisch, datei, grund: m.grund, abdruck: u.abdruck, zahler: zahlerSchluessel(u) };
  if (m.art === 'sammel') { for (const i of m.alle) await vollBuchen(i.nr, u.datum, { ...d, sammelbetrag: u.betrag, mit: m.alle.map(x => x.nr) }); return m.alle.map(i => i.nr); }
  if (m.art === 'voll' || m.art === 'ueber') await vollBuchen(m.inv.nr, u.datum, { ...d, betrag: u.betrag, ...(m.zuviel ? { zuviel: m.zuviel } : {}) });
  else await teilBuchen(m.inv.nr, { ...d, id: u.abdruck, datum: u.datum, betrag: m.betrag, art: m.art });
  return [m.inv.nr];
}
