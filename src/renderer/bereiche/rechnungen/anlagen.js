// Anlagen zu Jahresrechnungen: Vertragsnachtrag (zum Abheften, mit Unterschriftsfeldern) und Preisanpassungs-Schreiben (bei 5-%-Anpassung).
// Layout 1:1 wie Kontor 2.2.4, damit es zu den bereits verschickten Schreiben passt. Logo/Stempel aus den Firmendaten,
// Ort/Telefon/Webseite aus den Firmendaten (keine fest eingebauten Angaben mehr).
import { eur, dmy, heute } from '../mahnungen/kern.js';

export const hatNachtrag = I => !!(I && I.vertragsNachtrag && (I.vertragsNachtrag.text || []).length);
export const nachtragName = I => 'Vertragsnachtrag ' + ((I.vertragsNachtrag && I.vertragsNachtrag.ab) || '') + ' ' + String(I.objekt || '').replace(/[–—/]/g, '-').replace(/[^A-Za-z0-9äöüÄÖÜß .-]/g, '').replace(/\s+/g, ' ').trim() + '.pdf';
export const hatPreisanpassung = I => /um\s*5\s*%/.test(String((I && I.fussnote) || ''));
export const preisBriefName = I => 'Preisanpassung 2027 zu Rechnung ' + I.nr + '.pdf';

const G = [47, 74, 44], K = [168, 101, 47], L = 22, R = 188, W = R - L;
const bildArt = b => (String(b).indexOf('image/png') > 0 ? 'PNG' : 'JPEG');
function kopf(doc, I, f) {
  try { if (f.logoBild) doc.addImage(f.logoBild, bildArt(f.logoBild), R - 52, 12, 52, 0); } catch (e) { /* Logo optional */ }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110); doc.text([f.name || '', f.strasse || '', (f.plz || '') + ' ' + (f.ort || '')].join(' · '), L, 48);
  doc.setDrawColor(...K); doc.setLineWidth(0.3); doc.line(L, 49.5, L + 80, 49.5);
  doc.setFontSize(10.5); doc.setTextColor(0); let y = 56; (I.empfaenger || []).forEach(l => { doc.text(String(l), L, y); y += 5; });
  doc.setFontSize(10); doc.text((f.ort ? f.ort + ', ' : '') + dmy(I.datum || heute()), R, 62, { align: 'right' });
  return y;
}
function fuss(doc, f) {
  doc.setDrawColor(...K); doc.line(L, 275, R, 275); doc.setFontSize(7.5); doc.setTextColor(110);
  doc.text([(f.name || '') + (f.inhaber ? ' · Inhaber: ' + f.inhaber : ''), (f.strasse || '') + ', ' + (f.plz || '') + ' ' + (f.ort || '')], L, 279);
  doc.text([(f.tel || f.telefon) ? 'Tel. ' + (f.tel || f.telefon) : '', f.web || ''].filter(Boolean), 118, 279);
  doc.text([f.ustid ? 'USt-IdNr. ' + f.ustid : '', f.steuernr ? 'Steuer-Nr. ' + f.steuernr : ''], R, 279, { align: 'right' });
}
const stempel = (doc, f, x, y) => { try { if (f.stempelBild) doc.addImage(f.stempelBild, bildArt(f.stempelBild), x, y, 50, 16.1); } catch (e) { /* Stempel optional */ } };

export function nachtragPdf(jsPDF, I, firma = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const f = firma; const N = I.vertragsNachtrag;
  let y = Math.max(kopf(doc, I, f), 80) + 8;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...G); doc.text(N.titel || 'Nachtrag zum Hausmeistervertrag', L, y); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90); doc.text('Objekt: ' + (I.objekt || '') + '  ·  Anlage zu Rechnung ' + I.nr, L, y); y += 10;
  doc.setTextColor(0); doc.setFontSize(10); let tab = false;
  const para = (t, b) => { if (tab) { y += 1.5; tab = false; } doc.setFont('helvetica', b ? 'bold' : 'normal'); const ln = doc.splitTextToSize(t, W); doc.text(ln, L, y); y += ln.length * 4.5 + (b ? 1.4 : 2.4); };
  (N.text || []).forEach(t => {
    if (t[0] === '|') {
      const z = t.split('|'); const sum = z[1].startsWith('='); doc.setFont('helvetica', sum ? 'bold' : 'normal');
      if (sum) { doc.setDrawColor(...K); doc.line(L + 4, y - 3.6, R - 3, y - 3.6); }
      doc.text(z[1].replace(/^=\s*/, ''), L + 4, y); doc.text(z[2] || '', R - 3, y, { align: 'right' }); y += 4.8; tab = true; return;
    }
    const b = /^§|^\*\*/.test(t); para(t.replace(/^\*\*|\*\*$/g, ''), b);
  });
  y += 4; if (y > 244) { doc.addPage(); y = 30; } const sy = Math.min(y + 17, 258); y = sy - 17; doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text((f.ort ? f.ort + ', ' : '') + dmy(I.datum || heute()), L, y); doc.text('Ort, Datum: ______________________', R, y, { align: 'right' });
  stempel(doc, f, L, y + 2);
  doc.setDrawColor(0); doc.line(L, sy + 3, L + 72, sy + 3); doc.line(R - 72, sy + 3, R, sy + 3); doc.setFontSize(9);
  doc.text(['Auftragnehmer', [f.inhaber, f.name].filter(Boolean).join(', ')], L, sy + 8);
  doc.text(['Auftraggeber', String((I.empfaenger || [])[0] || '')], R - 72, sy + 8);
  fuss(doc, f);
  return new Uint8Array(doc.output('arraybuffer'));
}

/* alt: Rechnung des Vorjahres (aus I.quelle „Basis 2026-…“), calc: Rechenkern */
export function preisBrief(jsPDF, I, firma = {}, { alt = null, calc }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const f = firma;
  let y = Math.max(kopf(doc, I, f), 80) + 8;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...G); doc.text('Anpassung unserer Leistungspreise zum 1. Januar 2027', L, y); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90); doc.text('Objekt: ' + (I.objekt || '') + '  ·  Anlage zu Rechnung ' + I.nr, L, y); y += 10;
  doc.setTextColor(0); doc.setFontSize(10.5);
  const para = t => { const ln = doc.splitTextToSize(t, W); doc.text(ln, L, y); y += ln.length * 5 + 3; };
  para('Sehr geehrte Damen und Herren,');
  para('vielen Dank für die vertrauensvolle Zusammenarbeit. Zum 1. Januar 2027 passen wir unsere Leistungspreise um 5 % an. Die beiliegende Jahresrechnung 2027 enthält diese Anpassung bereits.');
  const NEU = (I.positionen || []).filter(p => p.neu); const c = calc(NEU.length ? { ...I, positionen: (I.positionen || []).filter(p => !p.neu) } : I);
  if (alt) {
    const ca = calc(alt);
    const row = (a, b, cc, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(a, L + 3, y); doc.text(b, L + 110, y, { align: 'right' }); doc.text(cc, R - 3, y, { align: 'right' }); y += 6; };
    doc.setFillColor(241, 236, 225); doc.rect(L, y - 4.5, W, 7, 'F'); doc.setFontSize(9); doc.setTextColor(...K); row('NETTO PRO JAHR', '2026', '2027', true); doc.setTextColor(0); doc.setFontSize(10.5);
    row('Leistungen laut Rechnung', eur(ca.netto), eur(c.netto)); row('monatlich (netto)', eur(ca.netto / 12), eur(c.netto / 12)); y += 2; doc.setDrawColor(...K); doc.line(L, y - 4, R, y - 4);
  }
  if (NEU.length) para('Ab dem 01.01.2027 übernehmen wir zusätzlich folgende neue Leistung' + (NEU.length > 1 ? 'en' : '') + ': ' + NEU.map(p => p.text + ' (' + eur(p.ep) + ' netto ' + (String(p.einheit).toLowerCase() === 'monat' ? 'je Monat' : 'je ' + p.einheit) + ')').join('; ') + '. Diese ist in der obigen Gegenüberstellung nicht enthalten, aber in der Jahresrechnung 2027 bereits berücksichtigt.');
  para('Hauptgründe sind die gesetzliche Erhöhung des Mindestlohns auf 14,60 € je Stunde zum 1. Januar 2027 und die damit steigenden Lohnnebenkosten sowie deutlich gestiegene Kosten für Kraftstoff, Energie, Fahrzeuge und Material. Wir haben die Anpassung bewusst moderat gehalten, damit Sie weiterhin verlässlich und zu fairen Konditionen betreut werden.');
  para((NEU.length ? 'Darüber hinaus bleibt der Leistungsumfang unverändert.' : 'Am Leistungsumfang ändert sich nichts.') + ' Für Rückfragen stehe ich Ihnen gern persönlich zur Verfügung.');
  y += 2; doc.text('Mit freundlichen Grüßen', L, y); y += 2; stempel(doc, f, L, y); y += 20; doc.text((f.inhaber || f.name || '') + (f.inhaber ? ', Inhaber' : ''), L, y);
  fuss(doc, f);
  return new Uint8Array(doc.output('arraybuffer'));
}
export const basisNr = I => { const m = /Basis (20\d\d-\d+)/.exec(String(I.quelle || '')); return m ? m[1] : null; };

/* Alle Anlagen einer Rechnung als [{ name, bytes }]. vorjahr(nr) liefert die Vorjahresrechnung oder null. */
export async function anlagen(I, firma, { vorjahr = async () => null } = {}) {
  const out = []; const J = window.jspdf.jsPDF;
  if (hatNachtrag(I)) out.push({ name: nachtragName(I), bytes: nachtragPdf(J, I, firma) });
  if (hatPreisanpassung(I)) { const b = basisNr(I); out.push({ name: preisBriefName(I), bytes: preisBrief(J, I, firma, { alt: b ? await vorjahr(b) : null, calc: window.HMS.calc }) }); }
  return out;
}
