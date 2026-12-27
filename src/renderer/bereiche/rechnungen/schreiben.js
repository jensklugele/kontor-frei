// Rechnungen schreiben – Regeln 1:1 aus Kontor 2.2.4 (Nummern, Prüfungen, USt-Satz, Kategorien, Storno, Kopie).
export const heute = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const EINHEITEN = ['Monat', 'Woche', 'pauschal', 'Std.', 'Stk.', 'm²', 'm', 'km'];

/* Nummernformat: {JAHR} 2027, {JJ} 27, {MONAT} 01–12, {NR} Zähler, {NR4}/{NR5}/{NR6} Zähler mit führenden Nullen; alles andere bleibt (z. B. RE-, JA-) */
export function nummerBauen(fmt, jahr, n, datum) {
  const mon = String(datum || heute()).slice(5, 7) || '01';
  return String(fmt || '{JAHR}-{NR}').replace(/\{JAHR\}/g, String(jahr)).replace(/\{JJ\}/g, String(jahr).slice(-2)).replace(/\{MONAT\}/g, mon)
    .replace(/\{NR(\d)?\}/g, (m, st) => st ? String(n).padStart(Number(st), '0') : String(n));
}
export function nummerMuster(fmt, jahr) {
  const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const teile = String(fmt || '{JAHR}-{NR}').split(/(\{JAHR\}|\{JJ\}|\{MONAT\}|\{NR\d?\})/);
  return new RegExp('^' + teile.map(t => t === '{JAHR}' ? String(jahr) : t === '{JJ}' ? String(jahr).slice(-2) : t === '{MONAT}' ? '\\d{2}' : /^\{NR\d?\}$/.test(t) ? '(\\d+)' : esc(t)).join('') + '$');
}
/* Nächste freie Nummer nach dem Muster der Firma (Zähler je Jahr) */
export function nrFuer(firma, vorhanden, jahr) {
  let n = Number(((firma || {}).naechsteNr || {})[jahr] || 1001); let nr;
  do { nr = nummerBauen((firma || {}).nummernFormat, jahr, n); n++; } while (vorhanden.has(nr));
  return nr;
}
export function stornoNr(firma, vorhanden, jahr) {
  let n = Number(((firma || {}).naechsteStorno || {})[jahr] || 1001); let nr;
  do { nr = nummerBauen((firma || {}).stornoFormat || 'ST-{JAHR}-{NR}', jahr, n); n++; } while (vorhanden.has(nr));
  return nr;
}
/* Entwürfe tragen nur einen vorläufigen Namen – die echte Nummer gibt es erst beim Festschreiben (keine Lücken durch verworfene Entwürfe) */
export function entwurfsId(d = new Date()) {
  const p = x => String(x).padStart(2, '0');
  return 'E-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
}
export const istEntwurfsId = nr => /^E-\d{8}-/.test(String(nr || ''));
/* Nummer beim Festschreiben: die nach der höchsten festgeschriebenen Nummer des Jahres; Entwürfe zählen nicht mit */
export function naechsteFeste(firma, zeilen, jahr, datum) {
  const fmt = (firma || {}).nummernFormat || '{JAHR}-{NR}'; const re = nummerMuster(fmt, jahr);
  let maxFest = null, minEntw = null;
  for (const z of zeilen) { const m = re.exec(String(z.nr)); if (!m) continue; const n = Number(m[1]);
    if (z.status === 'entwurf') { if (minEntw == null || n < minEntw) minEntw = n; } else if (maxFest == null || n > maxFest) maxFest = n; }
  let n = maxFest != null ? maxFest + 1 : Math.min(minEntw == null ? Infinity : minEntw, Number(((firma || {}).naechsteNr || {})[jahr] || 1001));
  if (!isFinite(n) || n < 1) n = 1001;
  const fest = new Set(zeilen.filter(z => z.status !== 'entwurf').map(z => String(z.nr)));
  let nr; do { nr = nummerBauen(fmt, jahr, n, datum); n++; } while (fest.has(nr));
  return nr;
}
/* Alte Entwürfe (z. B. vom Sprachzugang) tragen schon eine echte Nummer. Sind spätere Rechnungen bereits draußen, würde sie sonst als Lücke
   leer bleiben – deshalb behält so ein gespeicherter Entwurf seine Nummer. Liegt sie über der nächsten, gilt die normale Regel. */
export function eigeneLuecke(firma, zeilen, eigen, jahr, datum) {
  const z = zeilen.find(x => String(x.nr) === String(eigen)); if (!z || z.status !== 'entwurf') return null;
  const re = nummerMuster((firma || {}).nummernFormat, jahr); const m = re.exec(String(eigen)); if (!m) return null;
  const naechste = re.exec(naechsteFeste(firma, zeilen.filter(x => x !== z), jahr, datum));
  return naechste && Number(m[1]) < Number(naechste[1]) && zeilen.some(x => x.status !== 'entwurf' && re.test(String(x.nr))) ? String(eigen) : null;
}
/* Zähler nach dem Speichern einer neuen Rechnung fortschreiben (nur nach oben) */
export function zaehlerNach(firma, nr, jahr, feld = 'naechsteNr') {
  const fmt = feld === 'naechsteStorno' ? ((firma || {}).stornoFormat || 'ST-{JAHR}-{NR}') : ((firma || {}).nummernFormat || '{JAHR}-{NR}');
  const m = nummerMuster(fmt, jahr).exec(String(nr)) || /(\d+)$/.exec(nr); if (!m) return null;   // „ST-1001-2026“: gezählt wird 1001, nicht das Jahr
  const nn = { ...((firma || {})[feld] || {}) }; const j = String(jahr);
  if (Number(m[1]) >= Number(nn[j] || 0)) { nn[j] = Number(m[1]) + 1; return nn; }
  return null;
}

export function ustFuer(firma, iso) {
  const u = (firma && firma.ust) || {}; const d = String(iso || heute()).slice(0, 10);
  if (u.neuSatz != null && u.neuSatz !== '' && u.neuAb && d >= u.neuAb) return Number(u.neuSatz);
  return u.satz != null && u.satz !== '' ? Number(u.satz) : 19;
}

export function kat(t) {
  t = String(t || '').toLowerCase();
  if (t.includes('büro')) return 'Büroreinigung'; if (t.includes('notdienst')) return 'Notdienstbereitschaft';
  if (t.includes('winter') && !t.includes('hausmeister') && !t.includes('garten')) return 'Winterdienst';
  if (t.includes('gemäß leistungsverzeichnis') || t.includes('lohnkosten')) return 'Pauschale (gesamt)';
  if (/treppenhaus|reinigung/.test(t)) return 'Treppenhaus-/Hausreinigung'; if (/müll|abfall|bereit/.test(t)) return 'Abfallbehälter-Service';
  if (/garten|außen|parkplatz/.test(t)) return 'Garten / Außenanlage'; if (/abnahme|übergabe/.test(t)) return 'Wohnungsabnahme/-übergabe';
  if (/fahrzeug|anfahrt|abfahrt/.test(t)) return 'Fahrt / Anfahrt'; if (/siphon|armatur|mischbatterie|wc|badewanne|waschtisch|ventil/.test(t)) return 'Sanitär';
  if (/material/.test(t)) return 'Material'; if (/technisch/.test(t)) return 'Technische Betreuung';
  return 'Hausmeistertätigkeiten / Technik';
}

export function neueRechnung(firma, vorhanden, iso = heute()) {
  const j = Number(iso.slice(0, 4));
  return { _neu: true, nr: entwurfsId(), jahr: j, datum: iso, kdnr: '', empfaenger: [], email: '', objekt: '', objektadresse: '', betreff: '',
    von: iso, bis: iso, positionen: [], status: 'entwurf', art: 'einzelrechnung', abschlag: false, ustSatz: ustFuer(firma, iso), einleitung: (firma || {}).einleitung || '', hinweis: '' };
}

/* Produkt → Position (Art steuert Material/§ 35a wie in 2.2.4) */
export function positionAusProdukt(b) {
  const p = { text: b.text, menge: 1, einheit: b.einheit, ep: Number(b.ep) || 0, kategorie: kat(b.text) };
  if (b.art === 'material') { p.material = true; p.kategorie = 'Material'; }
  else if (b.art === 'arbeit' || b.art === 'fahrt') { p.material = false; p.art = b.art; }
  return p;
}

/* Vertauschten Leistungszeitraum richtigstellen („bis“ vor „von“ → tauschen). Liefert true, wenn getauscht wurde. */
export function zeitraumOrdnen(E) {
  if (E && E.von && E.bis && E.bis < E.von) { const v = E.von; E.von = E.bis; E.bis = v; return true; }
  return false;
}

/* Prüfung: einfach beim Speichern, streng beim Festschreiben */
export function pruefen(E, streng) {
  const p = [];
  if (!E.nr) p.push('Rechnungsnummer fehlt'); if (!(E.empfaenger || []).length) p.push('Empfänger fehlt');
  if (!E.datum) p.push('Datum fehlt'); if (!(E.positionen || []).length) p.push('keine Positionen'); if (!E.von) p.push('Leistungszeitraum fehlt');
  if (E.von && E.bis && E.bis < E.von) p.push('Leistungszeitraum: „bis“ liegt vor „von“');
  if (streng) {
    if ((E.empfaenger || []).length && !(E.empfaenger || []).some(s => /^\d{5}\s/.test(s))) p.push('PLZ/Ort in der Anschrift fehlt');
    let summe = 0;
    (E.positionen || []).forEach((x, i) => {
      if (x.typ === 'kommentar') return;   // Kommentarzeilen haben keinen Preis
      if (!String(x.text || '').trim()) p.push('Position ' + (i + 1) + ' ohne Text');
      const ep = Number(x.ep) || 0; summe += ep * (Number(x.menge) || 0);
      /* Rabatte sind Minusbeträge und gehören so. Im Storno kommen die Zeilen der ursprünglichen Rechnung unverändert zurück. */
      if (ep === 0) p.push('Position ' + (i + 1) + (x.prozent ? ' ergibt 0,00 € (Zuschlag/Rabatt ohne Grundlage)' : ' ohne Preis'));
      else if (ep < 0 && !(x.prozent && Number(x.prozent.wert) < 0) && E.art !== 'storno') p.push('Position ' + (i + 1) + ' hat einen Minuspreis (für Nachlässe bitte einen Rabatt einfügen)');
      if (!(Number(x.menge) > 0)) p.push('Position ' + (i + 1) + ' ohne Menge');
    });
    if (E.art !== 'storno' && summe < -0.004) p.push('Der Rechnungsbetrag ist negativ');
  }
  return p;
}
export const nummerGueltig = nr => /^[A-Za-z0-9_\-.]+$/.test(String(nr || '').trim());

/* Entwurf für die Datenbank: Hilfsfelder weg, Jahr aus Datum, Status Entwurf, Kategorien */
export function alsEntwurf(E) {
  const d = JSON.parse(JSON.stringify(E));
  Object.keys(d).forEach(k => { if (k.startsWith('_')) delete d[k]; });
  d.nr = String(d.nr).trim(); d.jahr = Number(String(d.datum).slice(0, 4)) || d.jahr; d.status = 'entwurf';
  (d.positionen || []).forEach(p => { if (p.typ !== 'kommentar') p.kategorie = p.kategorie || kat(p.text); });
  return d;
}

/* Stornorechnung zu einer festgeschriebenen Rechnung (Felder wie 2.2.4) */
export function stornoAus(orig, { nr, grund, iso = heute() }) {
  const j = Number(iso.slice(0, 4));
  return { nr, jahr: j, datum: iso, art: 'storno', status: 'entwurf', kdnr: orig.kdnr || '', empfaenger: [...(orig.empfaenger || [])], email: orig.email || '',
    objekt: orig.objekt || '', objektadresse: orig.objektadresse || '', betreff: 'Stornorechnung zu Rechnung ' + orig.nr,
    von: orig.von || orig.datum, bis: orig.bis || orig.von || orig.datum,
    positionen: (orig.positionen || []).map(p => ({ text: p.text, menge: p.menge, einheit: p.einheit, ep: p.ep, kategorie: p.kategorie || kat(p.text),
      ...(p.typ ? { typ: p.typ } : {}), ...(Array.isArray(p.fmt) && p.fmt.length ? { fmt: p.fmt } : {}), ...(p.material != null ? { material: p.material } : {}), ...(p.art ? { art: p.art } : {}) })),
    abschlag: false, ustSatz: orig.ustSatz == null ? 19 : orig.ustSatz, einleitung: '', bezug: { nr: orig.nr, datum: orig.datum }, ...(orig.altRundung || (orig.festgeschrieben && !orig.rundung) ? { altRundung: true } : {}), grund: grund || '', leitwegId: orig.leitwegId || '' };
}

/* Kopie einer Rechnung als neuer Entwurf (ohne Festschreibungs-, Versand- und Zahlungsdaten) */
export function kopieAlsEntwurf(orig, { nr, iso = heute(), firma }) {
  const c = JSON.parse(JSON.stringify(orig));
  ['_id', '_orig', '_db', '_festAm', 'quelle', 'geraet', 'festgeschrieben', 'storniertDurch', 'storniertAm', 'versendetAm', 'versendetAn', 'versandArt', 'bezahltAm', 'mailId', 'importStatus', 'mahnungen', 'gedruckt', 'scans', 'faellig', 'altRundung', 'rundung', 'steuerfrei', 'bezug', 'grund', 'importBrutto'].forEach(k => delete c[k]);
  if (orig.art === 'storno' && /^Stornorechnung zu/.test(c.betreff || '')) c.betreff = '';   // die Kopie ist eine neue Rechnung und hebt nichts auf
  return { ...c, _neu: true, nr, jahr: Number(iso.slice(0, 4)), datum: iso, status: 'entwurf', art: c.art === 'storno' ? 'einzelrechnung' : (c.art || 'einzelrechnung'), ustSatz: ustFuer(firma, c.bis || c.von || iso) };
}
