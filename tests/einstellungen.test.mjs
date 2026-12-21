import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firmaAusFormular, layoutJahre, musterRechnung } from '../src/renderer/bereiche/einstellungen/kern.js';

const ALT = { name: 'Alt', logoBild: 'data:image/jpeg;base64,AAA', mailSignaturHtml: '<p>Sig</p>', naechsteNr: { 2026: 11417 }, layouts: { 2026: { theme: 'modern', farbe: '#112233' } } };

test('Unbekannte Felder (Logo, Signatur) bleiben erhalten, Zähler und Layouts werden ergänzt', () => {
  const { firma, fehler } = firmaAusFormular(ALT, { name: ' Muster GmbH ', iban: 'DE02 1203 0000 0000 2020 51', naechsteNr: { 2027: '1059' }, layouts: { 2027: { theme: 'elegant', farbe: '#5b21b6' } }, ustSatz: '19', textFuss: 'Zeile 1\n\nZeile 2' });
  assert.deepEqual(fehler, []);
  assert.equal(firma.name, 'Muster GmbH'); assert.equal(firma.logoBild, ALT.logoBild); assert.equal(firma.mailSignaturHtml, '<p>Sig</p>');
  assert.deepEqual(firma.naechsteNr, { 2026: 11417, 2027: 1059 });
  assert.equal(firma.layouts['2026'].theme, 'modern'); assert.equal(firma.layouts['2027'].theme, 'elegant'); assert.equal(firma.farben['2027'], '#5b21b6');
  assert.deepEqual(firma.textFuss, ['Zeile 1', 'Zeile 2']); assert.equal(firma.ust.satz, 19); assert.equal(firma.qr, true);
});

test('Prüfungen: Name, Nummernformate, IBAN, USt, E-Mail', () => {
  const f = w => firmaAusFormular(ALT, { name: 'X', ...w }).fehler;
  assert.deepEqual(f({ name: '' }), ['Firmenname fehlt.']);
  assert.match(f({ nummernFormat: '{JAHR}' }).join(), /\{NR\}/);
  assert.match(f({ nummernFormat: 'R{NR}', stornoFormat: 'R{NR}' }).join(), /unterscheiden/);
  assert.match(f({ iban: 'kaputt' }).join(), /IBAN/);
  assert.match(f({ ustNeu: '16' }).join(), /gilt ab/);
  assert.match(f({ versandVon: 'x' }).join(), /E-Mail-Adresse/);
});

test('Layout-Jahre und Musterrechnung', () => {
  assert.deepEqual(layoutJahre(ALT, [2025], 2026), ['2025', '2026', '2027', '2028']);
  assert.equal(musterRechnung('2027').nr, '2027-1001');
});

import { signaturHtml } from '../src/renderer/bereiche/rechnungen/versand.js';
test('HTML-Signatur aus Text', () => {
  const h = signaturHtml('Max Muster\nMuster Hausdienst\n\ninfo@muster.example\nhttps://muster.example\n<script>');
  assert.match(h, /font-weight:bold;color:#6d28d9;font-size:14px">Max Muster</);
  assert.match(h, /href="mailto:info@muster\.example"/); assert.match(h, />muster\.example</);
  assert.ok(!h.includes('<script>')); assert.equal(signaturHtml('  \n '), '');
});
