// Stempel „STORNIERT“ und PDFs verbinden (pdf-lib aus dem Programm).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = { PDFLib: require(path.resolve(import.meta.dirname, '../src/renderer/public/vendor/pdf-lib.min.js')) };
const { stornoStempel, pdfsVerbinden } = await import('../src/renderer/kern/pdf.js');

test('Stempel und Verbinden', async () => {
  const { PDFDocument } = window.PDFLib; const a = await PDFDocument.create(); a.addPage(); a.addPage(); const b1 = await a.save();
  const s = await stornoStempel(b1, { storniertDurch: 'ST-2026-1', storniertAm: '2026-12-17T08:00:00Z' });
  const d = await PDFDocument.load(s); assert.equal(d.getPageCount(), 2); assert.ok(s.length > b1.length);
  const v = await pdfsVerbinden([b1, s]); assert.equal((await PDFDocument.load(v)).getPageCount(), 4);
});
