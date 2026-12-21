// Übersicht für den Steuerberater als PDF – Aufbau wie stbPdf() in Kontor 2.2.4, Farben an das Kontor-Design (Lila) angepasst.
import { eur, dmy } from '../mahnungen/kern.js';
import { dez } from './kern.js';

export function uebersichtPdf(jsPDF, { titel, von, bis, D, firma = {} }) {
  const d = new jsPDF({ unit: 'mm', format: 'a4' }); const f = firma; const M = 14, W = 210; let y = 18;
  const AK = [109, 40, 217], LINIE = [220, 212, 196], LEISE = [95, 90, 104];
  const kopf = () => { d.setFont('helvetica', 'bold'); d.setFontSize(9); d.setTextColor(...AK); d.text((f.name || 'Kontor') + ' · ' + titel, M, 10); d.setDrawColor(...AK); d.line(M, 12, W - M, 12); d.setTextColor(0); };
  const neu = h => { if (y + h > 282) { d.addPage(); kopf(); y = 20; } };
  kopf(); d.setFont('helvetica', 'bold'); d.setFontSize(16); d.text(titel, M, y + 6); y += 12; d.setFont('helvetica', 'normal'); d.setFontSize(9.5);
  d.text('Zeitraum: ' + dmy(von) + ' bis ' + dmy(bis) + '   ·   erstellt am ' + new Date().toLocaleString('de-DE') + '   ·   ' + (f.ustid ? 'USt-IdNr. ' + f.ustid : '') + (f.steuernr ? '   Steuer-Nr. ' + f.steuernr : ''), M, y); y += 8;
  const box = (l, v, x) => { d.setDrawColor(...LINIE); d.roundedRect(x, y, 58, 16, 2, 2); d.setFontSize(7.5); d.setTextColor(...LEISE); d.text(l.toUpperCase(), x + 3, y + 5); d.setTextColor(0); d.setFont('helvetica', 'bold'); d.setFontSize(11.5); d.text(v, x + 3, y + 12); d.setFont('helvetica', 'normal'); };
  box('Umsatz im Zeitraum brutto', eur(D.sR.b), M); box('Zahlungseingänge', eur(D.sZ.b), M + 62); box('Offene Posten zum ' + dmy(bis), eur(D.sOP.b), M + 124); y += 22;
  d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('Umsatzsteuer nach Steuersatz (Leistungen im Zeitraum)', M, y); y += 6; d.setFontSize(9);
  const rr = (cols, xs, b) => { d.setFont('helvetica', b ? 'bold' : 'normal'); cols.forEach((c, i) => { const al = xs[i] < 0; d.text(String(c), Math.abs(xs[i]), y, al ? { align: 'right' } : {}); }); y += 5; };
  rr(['Steuersatz', 'Netto', 'Umsatzsteuer'], [M, -120, -170], true); Object.entries(D.sR.s).forEach(([k, v]) => rr([k + ' %', eur(v.n), eur(v.u)], [M, -120, -170])); rr(['Summe', eur(D.sR.n), eur(D.sR.u)], [M, -120, -170], true); y += 4;
  const tab = (t, L, datf) => {
    neu(20); d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(t + ' (' + L.length + ')', M, y); y += 6; d.setFontSize(8.2);
    const xs = [M, M + 22, M + 42, M + 112, -160, -176, -196]; rr(['Beleg-Nr.', datf === 'bezahltAm' ? 'Bezahlt am' : 'Datum', 'Kunde / Objekt', '', 'Netto', 'USt', 'Brutto'], xs, true); d.setDrawColor(...LINIE); d.line(M, y - 3.5, W - M, y - 3.5);
    L.forEach(p => { neu(6); const i = p.i; let k = String((i.status === 'storniert' ? 'STORNIERT · ' : '') + (p.anteil ? p.anteil + ' · ' : '') + ((i.empfaenger || [])[0] || '') + (i.objekt ? ' – ' + i.objekt : '')); const kk = d.splitTextToSize(k, 88); k = kk[0] + (kk.length > 1 ? ' …' : ''); rr([i.nr, dmy(p.datum), k, '', dez(p.n), dez(p.u), dez(p.b)], xs); }); y += 4;
  };
  tab('Rechnungsausgang nach Leistungsmonat', D.R, 'datum'); tab('Zahlungseingänge', D.Z, 'bezahltAm'); tab('Offene Posten zum ' + dmy(bis), D.OP, 'datum');
  neu(20); d.setFontSize(7.5); d.setTextColor(...LEISE);
  d.text(d.splitTextToSize('Hinweise: Rechnungsausgang nach Leistungsmonat. Einzelrechnungen zum Rechnungsdatum; Jahresrechnungen mit monatlichen Abschlägen als Teilleistung je Monat (1/12 je Monat, § 13 Abs. 1 Nr. 1a Satz 2 UStG). Zahlungseingänge nach dem im Programm erfassten Zahlungsdatum (vollständig bezahlte Rechnungen; Abschlagszahlungen auf Jahresrechnungen sind bis zur vollständigen Zahlung als offener Posten geführt). Stornorechnungen mit negativen Beträgen. Erstellt mit Kontor; Belege als PDF/A-3 mit eingebetteter E-Rechnung (ZUGFeRD/Factur-X, EN 16931).', W - 2 * M), M, y);
  const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(7.5); d.setTextColor(120); d.text('Seite ' + i + ' von ' + n, W - M, 292, { align: 'right' }); }
  return new Uint8Array(d.output('arraybuffer'));
}
