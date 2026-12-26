// Scannen und gescannte Seiten als ein PDF – gemeinsam für Rechnungseditor (Knopf „Scannen“) und Versanddialog.
const b64zuBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytesZuB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

/* Bild (Blob/File) auf höchstens „groesse“ Pixel, JPEG – liefert eine Seite { b64, b, h } */
export async function seiteAusBild(blob, groesse = 1700) {
  const bmp = await createImageBitmap(blob); const k = Math.min(1, groesse / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.78));
  return { b64: bytesZuB64(new Uint8Array(await b.arrayBuffer())), b: c.width, h: c.height };
}

/* Eine Seite vom Scanner holen (null = abgebrochen) */
export async function seiteScannen() {
  const r = await window.kontor.datei.scannen(); if (!r) return null;
  return seiteAusBild(new Blob([b64zuBytes(r.b64)], { type: r.mime || 'image/jpeg' }));
}

/* Alle Seiten als ein A4-PDF */
export function seitenAlsPdf(seiten) {
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  seiten.forEach((s, i) => { if (i) doc.addPage(); const k = Math.min(200 / s.b, 287 / s.h); const w = s.b * k, h = s.h * k; doc.addImage(b64zuBytes(s.b64), 'JPEG', (210 - w) / 2, (297 - h) / 2, w, h); });
  return new Uint8Array(doc.output('arraybuffer'));
}
export const seitenGroesse = seiten => seiten.reduce((s, x) => s + Math.round(x.b64.length * 0.75), 0);
