// Kontakte – Rechenteil ohne Oberfläche (1:1 wie Kontor 2.2.1: Felder, Kd-Nr., Debitor, Sevdesk-CSV).
export const KFELDER = [['debitor', 'Debitoren-Nr.'], ['kategorie', 'Kategorie'], ['telefon', 'Telefon'], ['mobil', 'Mobil'], ['fax', 'Fax'], ['web', 'Webseite'], ['ustId', 'USt-IdNr.'], ['steuernr', 'Steuernummer']];

export const SV_H = ['Kunden-Nr.', 'Anrede', 'Titel', 'Nachname', 'Vorname', 'Organisation', 'Namenszusatz', 'Position ', 'Kategorie', 'IBAN', 'BIC', 'UmSt.-ID', 'Strasse', 'PLZ', 'Ort', 'Land', 'Adresse-Kategorie', 'Telefon', 'Telefon-Kategorie', 'Mobil', 'Fax', 'E-Mail', 'E-Mail-Kategorie', 'Webseite', 'Webseite-Kategorie', 'Beschreibung', 'Geburtstag', 'Tags', 'Debitoren-Nr.', 'Kreditoren-Nr.', 'Leitweg-ID / Leitwegsnummer', 'Steuernummer', 'Skonto Tage', 'Skonto Prozent', 'Zahlungsziel Tage', 'Kundenrabatt', 'Ist Kundenrabatt prozentual'];

export const csvQ = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';

/* Anschrift zerlegen: erste Zeile Name, letzte „PLZ Ort“, davor Straße, Rest Namenszusatz */
export function adrTeile(k) {
  const a = [...(k.adresse || [])];
  const plzOrt = a.length > 1 && /^\d{4,5}\s/.test(a[a.length - 1]) ? a.pop() : '';
  const strasse = a.length > 1 ? a.pop() : '';
  const name = a.shift() || k.name || '';
  const m = /^(\S+)\s+(.*)$/.exec(plzOrt) || [];
  return { name, zusatz: a.join(', '), strasse, plz: m[1] || '', ort: m[2] || '' };
}

export function sortieren(liste) { return [...liste].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'de')); }

export function filtern(liste, suche) {
  const q = String(suche || '').trim().toLowerCase();
  if (!q) return liste;
  return liste.filter(k => [k.kdnr, k.name, (k.adresse || []).join(' '), (k.objekte || []).join(' '), k.email, k.verwaltung].join(' ').toLowerCase().includes(q));
}

export function naechsteKdnr(liste) {
  return String(Math.max(0, ...liste.map(k => Number(k.kdnr)).filter(n => !isNaN(n))) + 1);
}

export function naechsterDebitor(liste, firma) {
  let m = Number((firma && firma.datev && firma.datev.debitorStart) || 10253) - 1;
  for (const k of liste) { const n = parseInt(k.debitor, 10); if (!isNaN(n) && n > m) m = n; }
  return String(m + 1);
}

export function neuerKunde(liste, firma) {
  return { _neu: true, kdnr: naechsteKdnr(liste), name: '', adresse: [], email: '', verwaltung: '', objekte: [], hinweis: '', kategorie: 'Kunde', debitor: naechsterDebitor(liste, firma) };
}

const zeilen = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);

/* Formularwerte → Kundendatensatz (Name = erste Anschriftzeile). Liefert { kunde, fehler } */
export function ausFormular(w, { liste = [], firma = null, neu = false } = {}) {
  const k = { kdnr: String(w.kdnr || '').trim(), email: String(w.email || '').trim(), adresse: zeilen(w.adresse), verwaltung: String(w.verwaltung || '').trim(),
    objekte: zeilen(w.objekte), leitwegId: String(w.leitwegId || '').trim(), xrechnung: !!w.xrechnung, hinweis: String(w.hinweis || '').trim() };
  k.name = k.adresse[0] || '';
  for (const [f] of KFELDER) k[f] = String(w[f] || '').trim();
  if (!k.debitor) k.debitor = naechsterDebitor(liste, firma);
  if (!k.kategorie) k.kategorie = 'Kunde';
  const fehler = [];
  if (!k.name) fehler.push('Name fehlt (erste Zeile der Anschrift).');
  if (!/^[A-Za-z0-9_\-]+$/.test(k.kdnr)) fehler.push('Kd-Nr. ungültig (nur Buchstaben, Ziffern, - und _).');
  if (neu && liste.some(x => String(x.kdnr) === k.kdnr)) fehler.push('Kd-Nr. ' + k.kdnr + ' gibt es schon.');
  if (k.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k.email)) fehler.push('E-Mail-Adresse sieht nicht gültig aus.');
  return { kunde: k, fehler };
}

/* Kundenliste im Sevdesk-Format (Semikolon, UTF-8 mit BOM, Windows-Zeilenenden) – Wunsch der Steuerberaterin */
export function kundenCsv(liste) {
  const L = [...liste].sort((a, b) => Number(a.kdnr) - Number(b.kdnr) || String(a.kdnr).localeCompare(String(b.kdnr)));
  const out = [SV_H.map(csvQ).join(';') + ';'];
  for (const k of L) {
    const a = adrTeile(k); const r = Object.fromEntries(SV_H.map(h => [h, '']));
    Object.assign(r, { 'Kunden-Nr.': k.kdnr, 'Organisation': a.name, 'Namenszusatz': a.zusatz, 'Kategorie': k.kategorie || 'Kunde', 'UmSt.-ID': k.ustId || '', 'Strasse': a.strasse, 'PLZ': a.plz, 'Ort': a.ort, 'Land': 'Deutschland', 'Adresse-Kategorie': 'Rechnungsanschrift',
      'Telefon': k.telefon || '', 'Telefon-Kategorie': k.telefon ? 'Arbeit' : '', 'Mobil': k.mobil || '', 'Fax': k.fax || '', 'E-Mail': k.email || '', 'E-Mail-Kategorie': k.email ? 'Rechnungsadresse' : '', 'Webseite': k.web || '', 'Webseite-Kategorie': k.web ? 'Arbeit' : '',
      'Beschreibung': [(k.objekte || []).length ? 'Objekte: ' + k.objekte.join(', ') : '', k.verwaltung ? 'Verwaltung: ' + k.verwaltung : '', k.hinweis || ''].filter(Boolean).join(' | '), 'Debitoren-Nr.': k.debitor || '', 'Leitweg-ID / Leitwegsnummer': k.leitwegId || '', 'Steuernummer': k.steuernr || '', 'Zahlungsziel Tage': k.zahlungszielTage || '' });
    out.push(SV_H.map(h => csvQ(r[h])).join(';') + ';');
  }
  return '﻿' + out.join('\r\n') + '\r\n';
}

/* Kunden-CSV im Sevdesk-Format einlesen und abgleichen (wie kundenCsvImport in 2.2.4): ergänzt nur leere Felder, meldet Abweichungen, legt auf Wunsch neue an.
   rows: CSV-Zeilen, kunden: Map kdnr → Kunde. Liefert die zu speichernden Kunden und eine Zusammenfassung. */
export function csvAbgleich(rows, kunden, firma, neueAnlegen) {
  if (!rows.length) throw new Error('Datei ist leer');
  const H = rows[0].map(h => String(h).trim()); const ix = n => H.indexOf(n);
  if (ix('Kunden-Nr.') < 0) throw new Error('Keine Sevdesk-Kontaktdatei (Spalte „Kunden-Nr.“ fehlt)');
  const best = new Map();
  for (const r of rows.slice(1)) { const g = n => String(r[ix(n)] || '').trim(); const nr = g('Kunden-Nr.'); if (!nr) continue; const sc = r.filter(v => String(v).trim()).length; if (!best.has(nr) || sc > best.get(nr).sc) best.set(nr, { sc, g }); }
  const eigeneUst = String((firma && firma.ustid) || '').replace(/\s/g, ''); let erg = 0, neu = 0, gleich = 0; const konf = [], speichern = [];
  const liste = [...kunden.values()];
  for (const [nr, { g }] of best) {
    const val = v => (v && v !== '0' && v !== '00' ? v : '');
    const d = { debitor: val(g('Debitoren-Nr.')), kategorie: val(g('Kategorie')), telefon: val(g('Telefon')), mobil: val(g('Mobil')), fax: val(g('Fax')), web: val(g('Webseite')), ustId: val(g('UmSt.-ID')), steuernr: val(g('Steuernummer')), leitwegId: val(g('Leitweg-ID / Leitwegsnummer')), email: val(g('E-Mail')) };
    if (d.ustId.replace(/\s/g, '') === eigeneUst) d.ustId = ''; if (d.steuernr === String((firma && firma.steuernr) || '')) d.steuernr = '';
    const k = kunden.get(nr);
    if (k) {
      const p = {};
      for (const [f, v] of Object.entries(d)) { if (!v) continue; if (!k[f]) p[f] = v; else if (String(k[f]).trim().toLowerCase() !== v.toLowerCase() && f !== 'kategorie') konf.push(nr + ' ' + f + ': Programm „' + k[f] + '“ / Datei „' + v + '“'); }
      if (Object.keys(p).length) { speichern.push({ kdnr: nr, doc: { ...k, ...p } }); erg++; } else gleich++;
    } else if (neueAnlegen) {
      const name = [g('Organisation'), [g('Titel'), g('Vorname'), g('Nachname')].filter(Boolean).join(' ')].find(Boolean) || ('Kunde ' + nr);
      const adresse = [name, g('Namenszusatz'), g('Strasse'), [g('PLZ'), g('Ort')].filter(Boolean).join(' ')].filter(Boolean);
      const doc = { kdnr: nr, name, adresse, email: d.email, verwaltung: '', objekte: [], hinweis: 'Aus Sevdesk übernommen – bitte prüfen', ...Object.fromEntries(Object.entries(d).filter(([f, v]) => v && f !== 'email')) };
      if (!doc.debitor) doc.debitor = naechsterDebitor(liste, firma);
      liste.push(doc); speichern.push({ kdnr: nr, doc }); neu++;
    }
  }
  return { speichern, erg, neu, gleich, konf };
}

/* Kundenliste als PDF (Querformat, alle Angaben) – wie kundenPdf in 2.2.4, Kopfzeile in Kontor-Lila */
export function kundenPdf(jsPDF, liste, firma = {}) {
  const d = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); const W = 297, M = 10;
  const L = [...liste].sort((a, b) => Number(a.kdnr) - Number(b.kdnr) || String(a.kdnr).localeCompare(String(b.kdnr)));
  const cols = [['Kd-Nr.', 14], ['Debitor', 16], ['Anschrift', 66], ['Objekte', 50], ['Verwaltung', 34], ['E-Mail', 52], ['Telefon / Web', 30], ['Hinweis', 15]];
  let y = 0, seite = 0;
  const kopf = () => {
    seite++; d.setFont('helvetica', 'bold'); d.setFontSize(13); d.setTextColor(0); d.text('Kundenliste – ' + (firma.name || ''), M, 14);
    d.setFont('helvetica', 'normal'); d.setFontSize(8); d.text('Stand: ' + new Date().toLocaleString('de-DE') + ' · ' + L.length + ' Kunden · Vertraulich: enthält personenbezogene Daten (DSGVO) – nur für interne Zwecke und die Steuerberatung', M, 19);
    y = 24; d.setFillColor(109, 40, 217); d.rect(M, y, W - 2 * M, 6, 'F'); d.setTextColor(255); d.setFont('helvetica', 'bold'); let x = M + 1; for (const [t, w] of cols) { d.text(t, x, y + 4.2); x += w; } y += 8; d.setTextColor(0); d.setFont('helvetica', 'normal');
  };
  const fuss = () => { d.setFontSize(7); d.setTextColor(120); d.text('Seite ' + seite, W - M, 203, { align: 'right' }); d.setTextColor(0); };
  kopf();
  L.forEach((k, i) => {
    const zellen = [[String(k.kdnr)], [k.debitor || ''], (k.adresse && k.adresse.length ? k.adresse : [k.name || '']), (k.objekte || []), [k.verwaltung || ''], String(k.email || '').split(/\s*[,;]\s*/).filter(Boolean),
      [k.telefon ? 'Tel. ' + k.telefon : '', k.mobil ? 'Mobil ' + k.mobil : '', k.fax ? 'Fax ' + k.fax : '', k.web || '', k.ustId ? 'USt-Id ' + k.ustId : '', k.leitwegId ? 'Leitweg ' + k.leitwegId : ''].filter(Boolean), [k.hinweis ? 'siehe unten' : '']];
    d.setFontSize(7.5); const zl = zellen.map((z, j) => d.splitTextToSize(z.join('\n') || '', cols[j][1] - 2)); const h = Math.max(...zl.map(z => z.length)) * 3.3 + 2;
    if (y + h > 198) { fuss(); d.addPage(); kopf(); }
    if (i % 2) { d.setFillColor(246, 242, 252); d.rect(M, y - 1, W - 2 * M, h, 'F'); }
    let x = M + 1; zl.forEach((z, j) => { d.text(z, x, y + 2.2); x += cols[j][1]; }); y += h;
  });
  const mitH = L.filter(k => k.hinweis);
  if (mitH.length) {
    d.setFontSize(7.5); if (y + 8 > 198) { fuss(); d.addPage(); kopf(); } y += 3; d.setFont('helvetica', 'bold'); d.text('Hinweise', M, y); d.setFont('helvetica', 'normal'); y += 4;
    for (const k of mitH) { const t = d.splitTextToSize(k.kdnr + ' ' + k.name + ': ' + k.hinweis, W - 2 * M); if (y + t.length * 3.3 > 198) { fuss(); d.addPage(); kopf(); } d.text(t, M, y); y += t.length * 3.3 + 1; }
  }
  fuss(); return new Uint8Array(d.output('arraybuffer'));
}
