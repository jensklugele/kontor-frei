// Anlagen zu Jahresrechnungen: Vertragsnachtrag und Preisanpassung (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { hatNachtrag, hatPreisanpassung, nachtragName, preisBriefName, nachtragPdf, preisBrief, basisNr } from '../src/renderer/bereiche/rechnungen/anlagen.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const { jsPDF } = require(path.join(P, 'vendor/jspdf.umd.min.js'));
const firma = { name: 'Muster Hausdienst', inhaber: 'Max Muster', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', tel: '0341 1', web: 'muster.example', ustid: 'DE000000000' };
const I = { nr: '2027-2001', datum: '2027-01-02', objekt: 'Lindenallee 12 / Hof', empfaenger: ['WEG Lindenallee 12', 'Weg 2'], ustSatz: 19, fussnote: 'Die Preise wurden um 5 % angepasst.', quelle: 'Basis 2026-11500',
  positionen: [{ text: 'Hausmeister', menge: 12, ep: 105 }, { text: 'Winterdienst neu', menge: 12, ep: 20, einheit: 'Monat', neu: true }],
  vertragsNachtrag: { ab: '01.01.2027', titel: 'Nachtrag Nr. 1', text: ['§ 1 Leistungen', 'Text', '|Hausmeister|105,00 €', '|= Summe|105,00 €'] } };
const roh = b => Buffer.from(b).toString('latin1');

test('Erkennung und Namen', () => {
  assert.ok(hatNachtrag(I)); assert.ok(hatPreisanpassung(I)); assert.ok(!hatPreisanpassung({ fussnote: 'um 3 %' }));
  assert.equal(nachtragName(I), 'Vertragsnachtrag 01.01.2027 Lindenallee 12 - Hof.pdf'); assert.equal(preisBriefName(I), 'Preisanpassung 2027 zu Rechnung 2027-2001.pdf');
  assert.equal(basisNr(I), '2026-11500');
});
test('PDFs mit Firmendaten statt fester Angaben', () => {
  const n = roh(nachtragPdf(jsPDF, I, firma)); assert.match(n, /^%PDF/); assert.match(n, /Nachtrag Nr\. 1/); assert.match(n, /Tel\. 0341 1/); assert.doesNotMatch(n, /0179|Kutzscher/);
  const alt = { nr: '2026-11500', ustSatz: 19, positionen: [{ text: 'Hausmeister', menge: 12, ep: 100 }] };
  const p = roh(preisBrief(jsPDF, I, firma, { alt, calc: HMS.calc })); assert.match(p, /1\.200,00/); assert.match(p, /1\.260,00/); assert.match(p, /Winterdienst neu/); assert.doesNotMatch(p, /0179|Kutzscher/);
});
