/* Kontor – Datenquelle für die Übersicht aus der echten Datenbank (lokal oder Server).
   JK Soft · Jens Kutzscher, Leipzig · Apache 2.0
   Gleiche Schnittstelle wie daten/beispiel.js. Schreiben geht nur über die geprüften Datenbank-Funktionen
   rechnung.zahlung_eingang() und rechnung.zahlung_zuruecknehmen() (Migration 0005) – die schreiben Status
   und Protokolleintrag in einem Vorgang. */
import { abfrage, liste } from '../kern/speicher.js';
import { belegAusZeile, alsBezahlt, zahlungZuruecknehmen, heuteIso, STANDARD_ZIEL } from '../bereiche/auswertung/zahlungseingaenge/rechnen.js';

import { ZAHLBUCH_SQL, zahlbuch, gezahlt } from '../bereiche/bank/zahlbuch.js';

const QUELLE_TEXT = 'Übersicht · Erwartete Zahlungseingänge';

/* abfrage(sql, werte) → Zeilen. nurLesen: Abhaken gesperrt (z. B. Entwicklungsfassung am echten Server). */
export async function datenbankQuelle(abfrage, { nurLesen = false, jetzt = () => new Date(), alle = () => abfrage('select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen') } = {}) {
  const zuhoerer = new Set();
  const melden = () => zuhoerer.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  let standardZiel = STANDARD_ZIEL;
  try {
    const f = (await abfrage("select doc->>'zahlungszielTage' as tage from rechnung.firma order by id limit 1"))[0];
    if (f && Number(f.tage) > 0) standardZiel = Number(f.tage);
  } catch (e) { /* ohne Firmenprofil gilt 14 Tage */ }

  const laden = async () => { const [zeilen, buch] = await Promise.all([alle(), abfrage(ZAHLBUCH_SQL).then(zahlbuch)]); return zeilen.map(z => ({ ...belegAusZeile(z), gezahlt: gezahlt(buch, z.nr) })); };
  const finden = async nr => (await abfrage('select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen where nr = $1', [nr])).map(belegAusZeile)[0];
  const sperre = () => { if (nurLesen) throw new Error('Die Datenbank ist nur zum Lesen geöffnet – Abhaken ist hier gesperrt.'); };
  const dbFehler = e => new Error(String((e && e.message) || e).replace(/^.*?Error: /, '').replace(/^Error invoking remote method '[^']+': /, ''));

  return {
    art: 'datenbank',
    nurLesen,
    standardZiel,
    heute: () => heuteIso(jetzt()),
    rechnungen: async () => (await laden()).map(r => ({ ...r })),
    async alsBezahlt(nr, bezahltAm) {
      sperre();
      const r = await finden(nr); if (!r) throw new Error('Rechnung ' + nr + ' nicht gefunden');
      alsBezahlt(r, { bezahltAm, heute: heuteIso(jetzt()) });            // gleiche Prüfung wie in der Datenbank, mit klarer Meldung
      try { await abfrage('select rechnung.zahlung_eingang($1, $2::date, $3::jsonb) as r', [nr, bezahltAm, JSON.stringify({ vorher: r.status, brutto: r.brutto, quelle: QUELLE_TEXT })]); }
      catch (e) { throw dbFehler(e); }
      melden();
    },
    async zahlungZuruecknehmen(nr) {
      sperre();
      const r = await finden(nr); if (!r) throw new Error('Rechnung ' + nr + ' nicht gefunden');
      zahlungZuruecknehmen(r);
      try { await abfrage('select rechnung.zahlung_zuruecknehmen($1, $2::jsonb) as r', [nr, JSON.stringify({ brutto: r.brutto, quelle: QUELLE_TEXT })]); }
      catch (e) { throw dbFehler(e); }
      melden();
    },
    async protokoll(nr) {
      return abfrage('select seq, zeit, aktion, nr, details from rechnung.protokoll where ($1::text is null or nr = $1) order by seq', [nr ?? null]);
    },
    abonnieren(fn) { zuhoerer.add(fn); return () => zuhoerer.delete(fn); }
  };
}

/* Im Programm: echte Datenbank verwenden, wenn sie bereit ist und Rechnungen enthält – sonst null (dann Beispieldaten). */
export async function kontorQuelle() {
  const d = window.kontor && window.kontor.daten;
  if (!d) return null;
  let s;
  try { s = await d.status(); } catch (e) { return null; }
  if (!s || !s.bereit) return null;
  try {
    const n = (await abfrage('select count(*)::int n from rechnung.rechnungen'))[0].n;
    if (!n) return null;
  } catch (e) { return null; }
  return datenbankQuelle(abfrage, { nurLesen: !!s.nurLesen, alle: () => liste('rechnungen') });
}
