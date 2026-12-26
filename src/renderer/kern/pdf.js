// PDF-Erzeugung und -Vorschau. Rechnen/Layout/E-Rechnung macht der unveränderte Kern window.HMS (Kontor 2.2.4).
import { esc, fehlertext } from './oberflaeche.js';

/* Bilder für das PDF: Logo und Stempel kommen aus den Firmendaten (logoBild/stempelBild wie in 2.2.4, nie aus dem Programmtext), Schrift aus dem Programm. */
export function pdfBilder(firma) {
  const s = window.KONTOR_SCHRIFTEN || {};
  return { logo: (firma && firma.logoBild) || '', stempel: (firma && firma.stempelBild) || '', fontR: s.fontR, fontB: s.fontB };
}

/* Wie efile() in 2.2.4: Entwurf → PDF ohne XML-Anhang; festgeschrieben → gespeicherte XML + Firmenstand beim Festschreiben, als Factur-X */
export async function rechnungsdatei(inv, { firma, firmaBeimFestschreiben, xmlGespeichert, kunde }) {
  if (!window.HMS || !window.jspdf || !window.PDFLib) throw new Error('PDF-Module nicht geladen');
  const f = firmaBeimFestschreiben ? { ...firma, ...firmaBeimFestschreiben } : firma;
  const xml = xmlGespeichert || window.HMS.xrechnung(inv, f, kunde);
  const roh = window.HMS.pdf(window.jspdf.jsPDF, inv, f, pdfBilder(firma)).output('arraybuffer');
  if (inv.status === 'entwurf') return { bytes: new Uint8Array(roh), xml };
  const bytes = await window.HMS.facturx(window.PDFLib, roh, xml, {
    title: (inv.art === 'storno' ? 'Stornorechnung ' : 'Rechnung ') + inv.nr, subject: inv.objektadresse || inv.betreff || '',
    author: f.name, icc: window.KONTOR_ICC_SRGB, id: inv.nr, date: (inv.festgeschrieben && inv.festgeschrieben.am) || undefined });
  return { bytes, xml };
}

let PDFJS = null;
async function pdfjs() {
  if (PDFJS) return PDFJS;
  const m = await import(/* @vite-ignore */ new URL('vendor/pdfjs.min.js', location.href).href);
  m.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs.worker.min.js', location.href).href;
  return (PDFJS = m);
}

/* Seiten eines PDFs als Bilder in ein Element zeichnen */
export async function vorschauZeichnen(box, bytes) {
  box.innerHTML = '<p class="blass">Vorschau wird erstellt …</p>';
  try {
    const pj = await pdfjs(); const doc = await pj.getDocument({ data: bytes.slice() }).promise;
    box.innerHTML = '';
    const breite = Math.min(box.clientWidth - 16, 880);
    for (let i = 1; i <= doc.numPages; i++) {
      const s = await doc.getPage(i); const v1 = s.getViewport({ scale: 1 });
      const scale = breite / v1.width * (window.devicePixelRatio || 1); const v = s.getViewport({ scale });
      const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.className = 'pdfseite';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Seite ${i} von ${doc.numPages}`);
      await s.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
      box.append(c);
    }
  } catch (e) { box.innerHTML = `<p class="hinweiszeile">Vorschau nicht möglich: ${esc(fehlertext(e))}</p>`; }
}

/* Stempel „STORNIERT“ auf jeder Seite einer stornierten Rechnung – nur Ansichts-/Druckkopie, die gespeicherte E-Rechnung bleibt unverändert (wie 2.2.4) */
export async function stornoStempel(bytes, inv) {
  const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib; const d = await PDFDocument.load(bytes);
  const f = await d.embedFont(StandardFonts.HelveticaBold); const f2 = await d.embedFont(StandardFonts.Helvetica);
  const st = inv.storniertDurch || ''; const am = inv.storniertAm ? new Date(inv.storniertAm).toLocaleDateString('de-DE') + ' um ' + new Date(inv.storniertAm).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
  const farbe = rgb(0, 0, 0);   // Storno-Schriftzug immer schwarz-weiß
  for (const p of d.getPages()) {
    const { width: w, height: h } = p.getSize(); const t = 'STORNIERT'; const gr = Math.min(w, h) * 0.17; const tb = f.widthOfTextAtSize(t, gr);
    const cx = w / 2, cy = h / 2, a = Math.PI / 180 * 30; const x = cx - (tb / 2) * Math.cos(a) + (gr * 0.35) * Math.sin(a), y = cy - (tb / 2) * Math.sin(a) - (gr * 0.35) * Math.cos(a);
    p.drawText(t, { x, y, size: gr, font: f, color: farbe, rotate: degrees(30), opacity: 0.28 });
    const zeile = (st ? 'Storniert durch Stornorechnung ' + st : 'Storniert') + (am ? ' am ' + am : ''); const zs = 11; const zb = f2.widthOfTextAtSize(zeile, zs);
    p.drawRectangle({ x: w - zb - 46, y: h - 58, width: zb + 24, height: 26, borderColor: farbe, borderWidth: 1.6, color: rgb(1, 1, 1), opacity: 0.92, borderOpacity: 1 });
    p.drawText(zeile, { x: w - zb - 34, y: h - 49, size: zs, font: f2, color: farbe });
  }
  return await d.save();
}
/* Mehrere PDFs zu einem zusammenfügen */
export async function pdfsVerbinden(liste) {
  const { PDFDocument } = window.PDFLib; const out = await PDFDocument.create();
  for (const b of liste) { const d = await PDFDocument.load(b); const pg = await out.copyPages(d, d.getPageIndices()); pg.forEach(p => out.addPage(p)); }
  return await out.save();
}
