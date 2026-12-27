// Import aus Sevdesk (CSV): Spalten erkennen, Kunden und Archiv-Rechnungen bauen – Regeln 1:1 wie Kontor 2.2.4 (ohne Oberfläche).
import { kat } from '../rechnungen/schreiben.js';

export const FELDER = {
  kunden: [['kdnr', 'Kundennummer', ['kundennummer', 'kundennr', 'kdnr', 'kundenummer', 'nummer', 'nr']], ['name', 'Name / Firma', ['organisation', 'firma', 'firmenname', 'name', 'unternehmen', 'kunde']], ['vorname', 'Vorname', ['vorname']], ['nachname', 'Nachname', ['nachname']], ['zusatz', 'Adresszusatz', ['adresszusatz', 'zusatz', 'co']], ['strasse', 'Straße', ['strasse', 'straße', 'adresse', 'strassehausnummer', 'anschrift']], ['plz', 'PLZ', ['plz', 'postleitzahl']], ['ort', 'Ort', ['ort', 'stadt']], ['email', 'E-Mail', ['email', 'mail', 'emailadresse']]],
  rechnungen: [['nr', 'Rechnungsnummer', ['rechnungsnummer', 'rechnungsnr', 'belegnummer', 'rechnungnr', 'nummer', 'nr']], ['datum', 'Rechnungsdatum', ['rechnungsdatum', 'belegdatum', 'datum']], ['kdnr', 'Kundennummer', ['kundennummer', 'kundennr', 'kdnr']], ['kunde', 'Kunde', ['kunde', 'kontakt', 'name', 'firma', 'empfaenger', 'empfänger']], ['betreff', 'Betreff', ['betreff', 'titel', 'kopftext', 'header']], ['leistung', 'Leistungsdatum', ['lieferdatum', 'leistungsdatum', 'leistungszeitraum']], ['netto', 'Netto', ['netto', 'nettobetrag', 'summenetto', 'betragnetto']], ['brutto', 'Brutto', ['brutto', 'bruttobetrag', 'summebrutto', 'gesamtbetrag', 'betragbrutto', 'betrag']], ['status', 'Status', ['status']]]
};
const r2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
export const norm = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');

export function parseCSV(t) {
  const k = t.split('\n')[0];
  const d = [';', '\t', ','].map(c => [c, (k.match(new RegExp(c === '\t' ? '\\t' : c, 'g')) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === d) { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += ch;
  }
  if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim()));
}
export const deNum = v => { let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (!s) return NaN; if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // „1.500“ sind eintausendfünfhundert
  else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); return Number(s); };
export const deDate = v => { const s = String(v || '').trim(); let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; } m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[0] : ''; };

/* Art der Datei aus den Spaltenköpfen */
export function typRaten(head, alt) { const H = head.map(norm); if (H.some(h => h.includes('rechnungsnummer') || h.includes('rechnungsnr'))) return 'rechnungen'; if (H.some(h => h.includes('vorname') || h.includes('organisation'))) return 'kunden'; return alt; }
/* Spaltenzuordnung raten: erst exakter Name, dann enthält */
export function zuordnungRaten(typ, head) {
  const map = {}; const H = head.map(norm);
  FELDER[typ].forEach(([k, , cands]) => {
    for (const c of cands) { const i = H.findIndex(h => h === c); if (i >= 0 && !Object.values(map).includes(i)) { map[k] = i; return; } }
    for (const c of cands) { const i = H.findIndex(h => h.includes(c)); if (i >= 0 && !Object.values(map).includes(i)) { map[k] = i; return; } }
  });
  return map;
}
const wert = (map, r, k) => (map[k] != null && map[k] >= 0 ? String(r[map[k]] || '').trim() : '');

export function bauen(typ, rows, map) {
  const out = [];
  if (typ === 'kunden') {
    rows.forEach(r => {
      const name = wert(map, r, 'name') || [wert(map, r, 'vorname'), wert(map, r, 'nachname')].filter(Boolean).join(' '); if (!name) return;
      const adr = [name, wert(map, r, 'zusatz'), wert(map, r, 'strasse'), [wert(map, r, 'plz'), wert(map, r, 'ort')].filter(Boolean).join(' ')].filter(Boolean);
      out.push({ kdnr: wert(map, r, 'kdnr'), name, adresse: adr, email: wert(map, r, 'email') });
    });
  } else {
    rows.forEach(r => {
      const nr = wert(map, r, 'nr').replace(/\s+/g, ''); if (!nr) return; const datum = deDate(wert(map, r, 'datum')); if (!datum) return;
      let n = deNum(wert(map, r, 'netto')), b = deNum(wert(map, r, 'brutto'));
      if (isNaN(n) && !isNaN(b)) n = r2(b / 1.19); if (isNaN(b) && !isNaN(n)) b = r2(n * 1.19); if (isNaN(n)) return;
      let satz = n ? Math.round(100 * (b - n) / n) : 19; satz = [0, 7, 19].reduce((a, c) => (Math.abs(c - satz) < Math.abs(a - satz) ? c : a), 19);
      out.push({ nr, datum, kdnr: wert(map, r, 'kdnr'), kunde: wert(map, r, 'kunde'), betreff: wert(map, r, 'betreff'), leistung: deDate(wert(map, r, 'leistung')) || datum, netto: n, brutto: b, satz, status: wert(map, r, 'status') });
    });
  }
  return out;
}
export const sichereNr = nr => nr.replace(/[^A-Za-z0-9_\-.]/g, '-');

/* Archiv-Rechnung (gesperrt, eine Position mit dem Gesamtbetrag) */
export function archivRechnung(x, kunde, datei) {
  const nr = sichereNr(x.nr);
  return { nr, jahr: Number(String(x.datum).slice(0, 4)) || '', datum: x.datum, kdnr: kunde ? kunde.kdnr : (x.kdnr || ''), empfaenger: kunde ? [...(kunde.adresse || [kunde.name])] : [x.kunde || 'unbekannt'],
    email: '', objekt: '', objektadresse: '', betreff: x.betreff || '', von: x.leistung || x.datum, bis: x.leistung || x.datum,
    positionen: [{ text: x.betreff || 'Gesamtbetrag laut Sevdesk-Rechnung ' + x.nr, menge: 1, einheit: 'pauschal', ep: x.netto, kategorie: kat(x.betreff) }],
    status: 'archiv', art: 'import', abschlag: false, ustSatz: x.satz, quelle: 'Sevdesk-CSV ' + datei, importStatus: x.status, importBrutto: x.brutto };
}
