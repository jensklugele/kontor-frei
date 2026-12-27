// Sicherung & DATEV – Dateinamen und Formate wie Kontor 2.2.4.
export const zweistellig = n => String(n).padStart(2, '0');
export function stempel(d = new Date()) { return d.getFullYear() + '-' + zweistellig(d.getMonth() + 1) + '-' + zweistellig(d.getDate()) + '_' + zweistellig(d.getHours()) + zweistellig(d.getMinutes()); }
export const sicherungsName = (d = new Date()) => 'Kontor-Sicherung_' + stempel(d) + '.json.gz';
export const huelle = (daten, d = new Date()) => ({ kontor: 'Sicherung', erstellt: d.toISOString(), daten });
export const jahresordner = jahr => 'Rechnungen ' + jahr;

/* DATEV-Datei eines Jahres. Welche Buchung ins Jahr gehört, entscheidet der Buchungstag im Kern, nicht das Rechnungsjahr:
   Eine im Dezember geschriebene Jahresrechnung fürs nächste Jahr wird im Januar gebucht. liste: Rechnungen ALLER Jahre, kunden: [{kdnr, debitor}] */
export function datevDatei(DATEV, calc, { liste, kunden, firma, jahr, probe = false }) {
  const debitoren = {}; for (const k of kunden) if (k.debitor) debitoren[String(k.kdnr)] = k.debitor;
  const r = DATEV.csv(liste, calc, { ...DATEV.DEFAULTS, ...((firma && firma.datev) || {}), jahr, probe: !!probe, debitoren });
  return { ...r, bytes: DATEV.cp1252(r.text) };
}
/* Sicherung ist fällig, wenn die letzte PC-Sicherung älter als 20 Stunden ist (wie die Tagessicherung in 2.2.4) */
export const faellig = (letzte, jetzt = Date.now()) => !letzte || (jetzt - new Date(letzte).getTime()) > 20 * 3600 * 1000;
