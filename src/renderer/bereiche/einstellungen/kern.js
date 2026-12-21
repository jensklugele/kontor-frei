// Einstellungen – Firmendaten aus dem Formular übernehmen (Regeln wie Kontor 2.2.4). Unbekannte Felder bleiben erhalten.
export const FIRMENFELDER = [
  ['name', 'Firmenname'], ['inhaber', 'Inhaber'], ['slogan', 'Zusatzzeile im Kopf'], ['strasse', 'Straße'], ['plz', 'PLZ'], ['ort', 'Ort'], ['tel', 'Telefon'], ['email', 'E-Mail', 'email'],
  ['bank', 'Bank'], ['iban', 'IBAN'], ['bic', 'BIC'], ['fax', 'Fax (optional)'], ['web', 'Internetseite (optional)'],
  ['ustid', 'USt-IdNr.'], ['steuernr', 'Steuernummer'], ['finanzamt', 'Finanzamt'], ['hwk', 'Handwerkskammer-Zeile'], ['freistellungBis', 'Freistellungsbescheinigung gültig bis', 'date']
];
export const STBFELDER = [['stbName', 'Name Steuerberater/in'], ['stbKanzlei', 'Kanzlei'], ['stbEmail', 'E-Mail Steuerberater/in', 'email'], ['stbAnrede', 'Anrede in der Mail (z. B. „Sehr geehrte Frau …,“)']];
export const VERSANDFELDER = [['versandVon', 'Absender-Adresse', 'email'], ['versandName', 'Absendername'], ['versandBcc', 'Kopie jeder Rechnung an (BCC)', 'email'], ['smtpHost', 'Postausgangsserver'], ['smtpPort', 'Port', 'number'], ['smtpUser', 'Benutzername (meist = Absender-Adresse)']];

export function layoutJahre(firma, rechnungsJahre = [], jetzt = new Date().getFullYear()) {
  const f = firma || {};
  return [...new Set([...Object.keys(f.farben || {}), ...Object.keys(f.layouts || {}), ...rechnungsJahre.map(String), String(jetzt), String(jetzt + 1), String(jetzt + 2)])].filter(j => /^\d{4}$/.test(j)).sort();
}

/* w: Formularwerte. Liefert { firma, fehler } */
export function firmaAusFormular(alt, w) {
  const d = { ...(alt || {}) }; delete d._id;
  for (const [k] of [...FIRMENFELDER, ...VERSANDFELDER, ...STBFELDER]) if (k in w) d[k] = String(w[k] ?? '').trim();
  d.nummernFormat = String(w.nummernFormat || '').trim() || '{JAHR}-{NR}';
  d.stornoFormat = String(w.stornoFormat || '').trim() || 'ST-{JAHR}-{NR}';
  d.naechsteNr = { ...(alt.naechsteNr || {}) }; for (const [j, n] of Object.entries(w.naechsteNr || {})) if (Number(n) > 0) d.naechsteNr[j] = Number(n);
  d.farben = { ...(alt.farben || {}) }; d.layouts = { ...(alt.layouts || {}) };
  for (const [j, ly] of Object.entries(w.layouts || {})) { d.farben[j] = ly.farbe; d.layouts[j] = { ...(d.layouts[j] || {}), farbe: ly.farbe, theme: ly.theme || 'klassisch' }; }
  d.zahlungszielTage = Number(w.zahlungszielTage) || 14; d.qr = true;
  d.titelJahresrechnung = String(w.titelJahresrechnung ?? alt.titelJahresrechnung ?? '').trim();
  d.einleitung = String(w.einleitung ?? '').trim(); d.textAbschlag = String(w.textAbschlag ?? '').trim(); d.textZahlung = String(w.textZahlung ?? '').trim();
  d.textFuss = String(w.textFuss ?? '').split('\n').map(s => s.trim()).filter(Boolean);
  d.datenschutzHinweis = String(w.datenschutzHinweis ?? '').trim(); d.textStorno = String(w.textStorno ?? '').trim();
  d.mailBetreff = String(w.mailBetreff ?? '').trim(); d.mailText = String(w.mailText ?? '');
  if ('mailSignaturText' in w) d.mailSignaturText = String(w.mailSignaturText ?? '').replace(/\s+$/, '');
  if ('mailSignaturHtml' in w) d.mailSignaturHtml = String(w.mailSignaturHtml ?? '').trim();
  d.ust = { satz: w.ustSatz === '' || w.ustSatz == null ? 19 : Number(w.ustSatz), neuSatz: w.ustNeu === '' || w.ustNeu == null ? null : Number(w.ustNeu), neuAb: w.ustAb || null };
  const fehler = [];
  if (!d.name) fehler.push('Firmenname fehlt.');
  if (!/\{NR\d?\}/.test(d.nummernFormat)) fehler.push('Das Nummernformat braucht den Platzhalter {NR} (oder {NR4}, {NR5}, {NR6}).');
  if (!/\{NR\d?\}/.test(d.stornoFormat)) fehler.push('Das Storno-Nummernformat braucht den Platzhalter {NR} (oder {NR4}, {NR5}, {NR6}).');
  if (d.nummernFormat.replace('{JAHR}', '2026').replace('{NR}', '1') === d.stornoFormat.replace('{JAHR}', '2026').replace('{NR}', '1')) fehler.push('Rechnungs- und Stornonummern müssen sich unterscheiden.');
  if (d.iban && !/^[A-Z]{2}\d{2}[A-Z0-9 ]{10,34}$/i.test(d.iban.replace(/\s/g, ''))) fehler.push('IBAN sieht nicht gültig aus.');
  if (!(d.ust.satz >= 0 && d.ust.satz <= 30)) fehler.push('Umsatzsteuersatz unplausibel.');
  if (d.ust.neuSatz != null && !d.ust.neuAb) fehler.push('Für den neuen Umsatzsteuersatz fehlt das Datum „gilt ab“.');
  for (const k of ['versandVon', 'versandBcc', 'email']) if (d[k] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d[k])) fehler.push(`E-Mail-Adresse „${d[k]}“ sieht nicht gültig aus.`);
  return { firma: d, fehler };
}

/* Musterrechnung für die Layout-Vorschau eines Jahres */
export function musterRechnung(jahr) {
  return { nr: jahr + '-1001', jahr: Number(jahr), datum: jahr + '-03-15', von: jahr + '-03-01', bis: jahr + '-03-15', status: 'entwurf', art: 'einzelrechnung', kdnr: '1001',
    empfaenger: ['Musterverwaltung GmbH', 'Musterstraße 1', '04109 Leipzig'], objekt: 'Musterobjekt', ustSatz: 19,
    positionen: [{ text: 'Hausmeisterleistung', menge: 2, einheit: 'Std.', ep: 55 }, { text: 'Fahrzeugkosten – An- und Abfahrt', menge: 1, einheit: 'Stk.', ep: 45.5 }, { text: 'Kleinmaterial', menge: 1, einheit: 'pauschal', ep: 12, material: true }] };
}

