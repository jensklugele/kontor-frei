// Mahnschreiben als PDF – Layout 1:1 wie mahnPdf() in Kontor 2.2.4 (jsPDF, Helvetica, Akzent Lila).
// Logo kommt aus den Firmendaten (logoBild), nicht aus dem Programmtext.
import { STUFEN, eur, dmy, heute, faelligAm, mahnungen, anrede } from './kern.js';

export function mahnPdf(jsPDF, { I, st, frist, geb, T, firma = {}, kunde = {}, brutto, rate = null, iso = heute() }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const f = firma;
  const L = 24, R = 188, W = R - L, AK = [109, 40, 217]; let y;
  try { if (f.logoBild) doc.addImage(f.logoBild, f.logoBild.indexOf('image/png') > 0 ? 'PNG' : 'JPEG', R - 48, 12, 48, 0); } catch (e) { /* Logo optional */ }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110);
  doc.text([f.name || '', f.strasse || '', ((f.plz || '') + ' ' + (f.ort || '')).trim()].filter(Boolean).join(' · '), L, 48);
  doc.setDrawColor(200); doc.setLineWidth(0.2); doc.line(L, 49.5, L + 85, 49.5);
  doc.setFontSize(10.5); doc.setTextColor(0); y = 56; (I.empfaenger || []).forEach(l => { doc.text(String(l), L, y); y += 5; });
  doc.setFontSize(10); doc.text((f.ort || '') + (f.ort ? ', ' : '') + dmy(iso), R, 62, { align: 'right' });
  y = Math.max(y, 82) + 6; doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...(st === 3 ? [150, 20, 20] : [20, 18, 24])); doc.text(STUFEN[st].t, L, y); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(100);
  doc.text('Rechnung ' + I.nr + ' vom ' + dmy(I.datum) + (I.kdnr ? '  ·  Kundennummer ' + I.kdnr : '') + (I.objekt ? '  ·  Objekt: ' + I.objekt : ''), L, y); y += 10;
  doc.setTextColor(0); doc.setFontSize(10.5);
  const para = t => { const ln = doc.splitTextToSize(t, W); doc.text(ln, L, y); y += ln.length * 5 + 3; };
  para(anrede(kunde)); T.absaetze.forEach(para); y += 2;
  const row = (a, b, fett) => { doc.setFont('helvetica', fett ? 'bold' : 'normal'); doc.text(a, L + 3, y); doc.text(b, R - 3, y, { align: 'right' }); y += 6.2; };
  doc.setFillColor(244, 240, 250); doc.rect(L, y - 4.6, W, 7, 'F'); doc.setFontSize(9); doc.setTextColor(...AK); row('AUFSTELLUNG', 'BETRAG', true); doc.setTextColor(0); doc.setFontSize(10.5);
  row(rate ? 'Offene Abschläge zu Rechnung ' + I.nr + ' vom ' + dmy(I.datum) : 'Rechnung ' + I.nr + ' vom ' + dmy(I.datum) + ', fällig am ' + dmy(faelligAm(I, f)), eur(brutto));
  if (I._gezahlt > 0 && !rate) row('(Teilzahlung von ' + eur(I._gezahlt) + ' ist bereits abgezogen)', '');
  mahnungen(I).forEach(m => { if (Number(m.gebuehr) > 0) row('Mahngebühr ' + (STUFEN[m.stufe] || {}).t + ' vom ' + dmy(m.am), eur(m.gebuehr)); });
  if (geb > 0) row('Mahngebühr dieses Schreibens', eur(geb));
  doc.setDrawColor(...AK); doc.setLineWidth(0.4); doc.line(L, y - 4, R, y - 4); row('Offener Betrag, zahlbar bis ' + dmy(frist), eur(T.gesamt), true); y += 4; doc.setFont('helvetica', 'normal');
  if (f.iban) {
    doc.setFontSize(9.5); doc.setTextColor(60);
    const z = ['Bankverbindung: ' + (f.kontoinhaber || f.name || ''), 'IBAN ' + f.iban + (f.bic ? '  ·  BIC ' + f.bic : '') + (f.bank ? '  ·  ' + f.bank : ''), 'Verwendungszweck: ' + I.nr];
    doc.text(z, L, y); y += z.length * 4.6 + 4;
  }
  doc.setFontSize(10.5); doc.setTextColor(0); para('Mit freundlichen Grüßen'); y += 4; para(f.inhaber || f.name || '');
  doc.setFontSize(7.5); doc.setTextColor(120); doc.setDrawColor(210); doc.setLineWidth(0.2); doc.line(L, 279, R, 279);
  doc.text([[f.name, f.strasse, ((f.plz || '') + ' ' + (f.ort || '')).trim()].filter(Boolean).join(' · '),
    [(f.tel || f.telefon) ? 'Tel. ' + (f.tel || f.telefon) : '', f.email || f.versandVon || '', f.steuernr ? 'St.-Nr. ' + f.steuernr : '', f.ustid ? 'USt-IdNr. ' + f.ustid : ''].filter(Boolean).join(' · ')], (L + R) / 2, 283, { align: 'center' });
  return new Uint8Array(doc.output('arraybuffer'));
}
