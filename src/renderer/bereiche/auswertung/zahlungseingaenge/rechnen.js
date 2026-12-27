/* Kontor – Modul „Erwartete Zahlungseingänge“: Rechenteil ohne Oberfläche.
   JK Soft · Jens Kutzscher, Leipzig · Apache 2.0

   Arbeitet mit einfachen Rechnungs-Datensätzen („Belegen“), wie sie die Datenschicht liefert:
     { nr, datum, kunde, brutto, status, art, abschlag, tage?, faellig?, festgeschriebenAm?, versendetAm?, bezahltAm? }
   Aus einer Datenbankzeile (rechnung.rechnungen) macht belegAusZeile() so einen Datensatz.
   status: entwurf | offen (festgeschrieben, nicht versendet) | versendet | bezahlt | storniert | archiv

   Grundsätze:
   - Fällig am = eigenes Fälligkeitsdatum der Rechnung, sonst Rechnungsdatum + Zahlungsziel (Standard 14 Tage).
   - Jahresrechnungen mit monatlichen Abschlägen zählen NICHT in die erwartete Summe (sonst stehen dort
     auf einen Schlag über 200.000 € und die Zahl sagt nichts). Sie werden nur getrennt genannt.
   - Stornorechnungen (art „storno“) und stornierte Rechnungen zählen nie als erwarteter Eingang.
   - „Bezahlt“ ändert nur den Zahlungsstatus (status, bezahltAm) – nie Positionen, Beträge oder Nummer
     der festgeschriebenen Rechnung (GoBD). Jede Änderung erzeugt einen Protokolleintrag.
     In der Datenbank erzwingen das rechnung.zahlung_eingang() / rechnung.zahlung_zuruecknehmen() (Migration 0005). */

export const ZEITRAEUME = [7, 14, 30];
export const STANDARD_ZEITRAUM = 14;
export const STANDARD_ZIEL = 14;
const UNBEZAHLT = ['offen', 'versendet'];

/* ---------- Datum (immer als Text JJJJ-MM-TT, unabhängig von Zeitzone) ---------- */
const istIso = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').slice(0, 10));
export function plusTage(iso, n) {
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + Number(n || 0));
  return d.toISOString().slice(0, 10);
}
export function tageZwischen(von, bis) {
  return Math.round((Date.parse(String(bis).slice(0, 10) + 'T12:00:00Z') - Date.parse(String(von).slice(0, 10) + 'T12:00:00Z')) / 864e5);
}
/* „Heute“ nach deutscher Zeit – genau wie die Datenbank prüft (sonst passt es kurz nach Mitternacht nicht zusammen) */
export function heuteIso(jetzt = new Date()) {
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt); }
  catch (e) { return jetzt.getFullYear() + '-' + String(jetzt.getMonth() + 1).padStart(2, '0') + '-' + String(jetzt.getDate()).padStart(2, '0'); }
}

/* ---------- Geld in Cent rechnen, damit keine Rundungsfehler entstehen ---------- */
const cent = x => Math.round(Number(x || 0) * 100);
const euro = c => c / 100;
const summeVon = liste => euro(liste.reduce((s, r) => s + cent(r.brutto), 0));
/* Was auf eine Rechnung noch fehlt: Brutto abzüglich gebuchter Teilzahlungen und Abschläge (gezahlt kommt aus dem Zahlbuch) */
export const offenVon = r => (r.gezahlt ? euro(Math.max(0, cent(r.brutto) - cent(r.gezahlt))) : r.brutto);
const offenSumme = liste => euro(liste.reduce((s, r) => s + cent(offenVon(r)), 0));

/* ---------- Bruttobetrag – genau wie im Rechnungs-Kern von Kontor 2.2.1 (calc) ---------- */
const r2alt = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const r2neu = v => { const x = Number(v) || 0; const s = x < 0 ? -1 : 1; return s * Math.round(Number((Math.abs(x) * 100).toPrecision(15))) / 100; };
export function bruttoVon(doc) {
  /* Immer genau wie die Rechnung selbst rechnen (inkl. korrigierter Cent-Rundung) */
  if (typeof globalThis !== 'undefined' && globalThis.HMS && typeof globalThis.HMS.calc === 'function') return globalThis.HMS.calc(doc).brutto;
  const r2 = doc.altRundung || (doc.festgeschrieben && !doc.rundung) ? r2alt : r2neu;   // wie rundungFuer im Rechenkern
  const pos = (doc.positionen || []).filter(p => p.typ !== 'kommentar').map(p => r2(Number(p.ep || 0) * Number(p.menge || 0)));
  const netto = r2(pos.reduce((s, x) => s + x, 0));
  const satz = doc.ustSatz == null ? 19 : Number(doc.ustSatz);
  return r2(netto + r2(netto * satz / 100));
}

/* Netto und Umsatzsteuer für den Monatsblick – nur wenn der Rechenkern geladen ist */
function nettoUst(doc) {
  try { if (globalThis.HMS && typeof globalThis.HMS.calc === 'function') { const c = globalThis.HMS.calc(doc); return { netto: c.netto, ust: c.ust }; } } catch (e) { /* ohne */ }
  return {};
}
/* Für welches Jahr ist die Rechnung? Es zählt der Leistungszeitraum (bis, sonst von), sonst das Rechnungsdatum.
   Eine Jahresrechnung für 2027, die schon im Dezember 2026 geschrieben wurde, gehört also zu 2027. */
export function leistungsjahr(r) { const t = [r.bis, r.von, r.datum].find(istIso); return t ? String(t).slice(0, 4) : ''; }

/* Datenbankzeile (nr, status, art, doc, festgeschrieben_am) → Beleg für dieses Modul */
export function belegAusZeile(z) {
  const d = z.doc || {};
  const empf = Array.isArray(d.empfaenger) ? d.empfaenger : String(d.empfaenger || '').split('\n');
  return {
    nr: z.nr, datum: d.datum || null, von: d.von || null, bis: d.bis || null, kunde: String(empf.find(x => String(x || '').trim()) || d.kdnr || '').trim(),
    brutto: bruttoVon(d), ...nettoUst(d), status: z.status || d.status, art: z.art || d.art || null, abschlag: d.abschlag === true || d.abschlag === 'true',
    tage: d.tage ?? null, faellig: d.faellig || null, festgeschriebenAm: z.festgeschrieben_am || null,
    bezugNr: (d.bezug && d.bezug.nr) || null, versendetAm: d.versendetAm || null, bezahltAm: d.bezahltAm || null
  };
}

/* ---------- Einzelne Rechnung ---------- */
export function faelligAm(r, standardZiel = STANDARD_ZIEL) {
  if (istIso(r.faellig)) return String(r.faellig).slice(0, 10);
  if (!istIso(r.datum)) return null;
  const tage = Number.isFinite(Number(r.tage)) && r.tage !== null && r.tage !== '' ? Number(r.tage) : standardZiel;
  return plusTage(r.datum, tage);
}
export const istStornobeleg = r => r.art === 'storno';
export const istAbschlagsrechnung = r => r.abschlag === true || r.abschlag === 'true';
/* festgeschrieben und noch nicht bezahlt */
export const istUnbezahlt = r => UNBEZAHLT.includes(r.status) && !istStornobeleg(r);
/* Rechnung, die „rausgegangen“ ist (für die Liste): festgeschrieben, kein Entwurf, kein Storno */
export const istGeschrieben = r => [...UNBEZAHLT, 'bezahlt'].includes(r.status) && !istStornobeleg(r);

/* Anzeige-Status: offen | bezahlt | ueberfaellig */
export function zahlStatus(r, heute, standardZiel = STANDARD_ZIEL) {
  if (r.status === 'bezahlt') return 'bezahlt';
  if (istAbschlagsrechnung(r)) return 'offen';   // läuft in Monatsraten, der Jahresbetrag ist nie auf einmal überfällig (wie im Mahnwesen)
  const f = faelligAm(r, standardZiel);
  return f && f < heute ? 'ueberfaellig' : 'offen';
}

/* Zeitpunkt, an dem die Rechnung geschrieben (festgeschrieben) wurde – für „zuletzt geschrieben“. */
export function geschriebenAm(r) {
  return String(r.festgeschriebenAm || r.versendetAm || r.datum || '');
}

/* ---------- Erwartete Zahlungseingänge im Zeitraum ---------- */
export function erwartet(rechnungen, { heute, tage = STANDARD_ZEITRAUM, standardZiel = STANDARD_ZIEL } = {}) {
  if (!istIso(heute)) throw new Error('heute fehlt oder ist kein Datum (JJJJ-MM-TT)');
  if (!ZEITRAEUME.includes(Number(tage))) throw new Error('Zeitraum muss 7, 14 oder 30 Tage sein');
  const bis = plusTage(heute, Number(tage) - 1);          // „14 Tage“ = heute und die 13 folgenden Tage
  const unbezahlt = rechnungen.filter(istUnbezahlt);
  const ohneAbschlag = unbezahlt.filter(r => !istAbschlagsrechnung(r));
  const imZeitraum = [], ueberfaellig = [], spaeter = [];
  for (const r of ohneAbschlag) {
    const f = faelligAm(r, standardZiel);
    if (!f) continue;
    if (f < heute) ueberfaellig.push(r);
    else if (f <= bis) imZeitraum.push(r);
    else spaeter.push(r);
  }
  /* Zeitleiste: jeder Tag des Zeitraums, mit den an diesem Tag fälligen Rechnungen */
  const tageListe = [];
  for (let i = 0; i < Number(tage); i++) {
    const datum = plusTage(heute, i);
    const faellige = imZeitraum.filter(r => faelligAm(r, standardZiel) === datum)
      .sort((a, b) => cent(offenVon(b)) - cent(offenVon(a)));
    tageListe.push({ datum, summe: offenSumme(faellige), rechnungen: faellige });
  }
  const abschlag = unbezahlt.filter(istAbschlagsrechnung);
  return {
    von: heute, bis, zeitraum: Number(tage),
    summe: offenSumme(imZeitraum), anzahl: imZeitraum.length,
    tage: tageListe,
    ueberfaellig: { summe: offenSumme(ueberfaellig), anzahl: ueberfaellig.length },
    spaeter: { summe: offenSumme(spaeter), anzahl: spaeter.length },
    jahresrechnungen: { anzahl: abschlag.length, summe: offenSumme(abschlag) }
  };
}

/* ---------- Zuletzt geschriebene Rechnungen ---------- */
export const LISTENFILTER = [
  { id: 'zehn', titel: 'Letzte 10' },
  { id: 'drei', titel: 'Letzte 3 Tage', tage: 3 },
  { id: 'sieben', titel: 'Letzte 7 Tage', tage: 7 }
];
export function zuletzt(rechnungen, { heute, filter = 'zehn', mitJahresrechnungen = false, standardZiel = STANDARD_ZIEL } = {}) {
  if (!istIso(heute)) throw new Error('heute fehlt oder ist kein Datum (JJJJ-MM-TT)');
  let liste = rechnungen.filter(istGeschrieben);
  if (!mitJahresrechnungen) liste = liste.filter(r => !istAbschlagsrechnung(r));
  liste.sort((a, b) => geschriebenAm(b).localeCompare(geschriebenAm(a)) || String(b.nr).localeCompare(String(a.nr), 'de', { numeric: true }));
  const f = LISTENFILTER.find(x => x.id === filter) || LISTENFILTER[0];
  if (f.tage) {
    const ab = plusTage(heute, -(f.tage - 1));              // „letzte 3 Tage“ = heute, gestern, vorgestern
    liste = liste.filter(r => geschriebenAm(r).slice(0, 10) >= ab);
  } else {
    liste = liste.slice(0, 10);
  }
  const zeilen = liste.map(r => ({
    ...r, faelligAm: faelligAm(r, standardZiel), zahlStatus: zahlStatus(r, heute, standardZiel)
  }));
  const bezahlt = zeilen.filter(r => r.status === 'bezahlt'), offen = zeilen.filter(r => r.status !== 'bezahlt');
  return { zeilen, summe: summeVon(zeilen), anzahl: zeilen.length, bezahlt: { summe: summeVon(bezahlt), anzahl: bezahlt.length }, offen: { summe: offenSumme(offen), anzahl: offen.length } };
}

/* Offene Forderungen je Jahr, das laufende Jahr immer dabei (auch mit 0, dann ist alles da). Höchstens drei Zeilen:
   Gibt es mehr Jahre, werden die ältesten zusammengefasst („bis 2025“), damit keine offene Rechnung verschwindet. */
export function offeneJeJahr(offen, heute, hoechstens = 3) {
  const jetzt = String(heute).slice(0, 4), M = new Map([[jetzt, []]]);
  for (const r of offen) { const j = leistungsjahr(r) || jetzt; if (!M.has(j)) M.set(j, []); M.get(j).push(r); }
  const J = [...M].sort((a, b) => a[0].localeCompare(b[0])).map(([jahr, l]) => ({ jahr, bis: false, liste: l }));
  while (J.length > hoechstens) { const [a, b] = J.splice(0, 2); J.unshift({ jahr: b.jahr, bis: true, liste: [...a.liste, ...b.liste] }); }
  return J.map(({ jahr, bis, liste }) => ({ jahr, bis, summe: offenSumme(liste), anzahl: liste.length }));
}

/* ---------- Die vier Kacheln der Übersicht (unverändert in der Bedeutung wie in 2.2.1) ---------- */
export function kacheln(rechnungen, { heute, standardZiel = STANDARD_ZIEL }) {
  const jahr = String(heute).slice(0, 4);
  const offen = rechnungen.filter(istUnbezahlt);
  const bezahlt = rechnungen.filter(r => r.status === 'bezahlt' && String(r.bezahltAm || '').slice(0, 4) === jahr);
  const ueberfaellig = offen.filter(r => zahlStatus(r, heute, standardZiel) === 'ueberfaellig');
  return {
    offeneForderungen: { summe: offenSumme(offen), anzahl: offen.length, jahre: offeneJeJahr(offen, heute) },
    ueberfaellig: { summe: offenSumme(ueberfaellig), anzahl: ueberfaellig.length },
    entwuerfe: { anzahl: rechnungen.filter(r => r.status === 'entwurf').length },
    nichtVersendet: { anzahl: rechnungen.filter(r => r.status === 'offen' && !istStornobeleg(r)).length },
    bezahlt: { jahr, anzahl: bezahlt.length,
      summe: euro(bezahlt.reduce((s, r) => s + (istStornobeleg(r) ? -1 : 1) * cent(r.brutto), 0)) }
  };
}

/* ---------- Zahlungsstatus ändern (nur Status + Zahlungsdatum, mit Protokolleintrag) ---------- */
export class ZahlungsFehler extends Error {}

export function alsBezahlt(r, { bezahltAm, heute, zeit = new Date().toISOString(), wer = '' }) {
  if (!istUnbezahlt(r)) throw new ZahlungsFehler(`Rechnung ${r.nr} kann nicht als bezahlt markiert werden (Status „${r.status}“).`);
  if (!istIso(bezahltAm)) throw new ZahlungsFehler('Bitte ein gültiges Zahlungsdatum angeben.');
  if (bezahltAm > heute) throw new ZahlungsFehler('Das Zahlungsdatum darf nicht in der Zukunft liegen.');
  const aenderung = { status: 'bezahlt', bezahltAm };
  return {
    aenderung,
    protokoll: { nr: r.nr, zeit, aktion: 'als bezahlt markiert',
      details: { bezahltAm, vorher: r.status, brutto: r.brutto, quelle: 'Übersicht · Erwartete Zahlungseingänge', ...(wer ? { wer } : {}) } }
  };
}

export function zahlungZuruecknehmen(r, { zeit = new Date().toISOString(), wer = '' } = {}) {
  if (r.status !== 'bezahlt') throw new ZahlungsFehler(`Rechnung ${r.nr} ist nicht als bezahlt markiert.`);
  const zurueck = r.versendetAm ? 'versendet' : 'offen';   // gleiche Regel wie rechnung.zahlung_zuruecknehmen()
  return {
    aenderung: { status: zurueck, bezahltAm: null },
    protokoll: { nr: r.nr, zeit, aktion: 'Zahlung zurückgenommen',
      details: { warBezahltAm: r.bezahltAm || null, zurueckAuf: zurueck, brutto: r.brutto, quelle: 'Übersicht · Erwartete Zahlungseingänge', ...(wer ? { wer } : {}) } }
  };
}

/* Diese Felder darf eine Zahlungsänderung an einer festgeschriebenen Rechnung berühren – sonst nichts. */
export const ZAHLUNGSFELDER = Object.freeze(['status', 'bezahltAm']);
