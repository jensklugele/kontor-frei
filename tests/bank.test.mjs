// Bank: CSV-CAMT (Sparkasse) und CAMT.053 lesen, Konto/Zeitraum, Zuordnung zu offenen Rechnungen (erfundene Beispiele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { bankParse, bankMeta, bankZuordnen, bankZahl, bankDatum, dekodieren } from '../src/renderer/bereiche/bank/kern.js';
const require = createRequire(import.meta.url); const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));

const CSV = '"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"\n'
  + '"DE02120300000000202051";"03.12.26";"03.12.26";"GUTSCHR. UEBERW.";"RE 2026-90003 Lindenallee";"WEG Lindenallee 12";"DE11";"X";"250,49";"EUR";"Umsatz gebucht"\n'
  + '"DE02120300000000202051";"05.12.26";"05.12.26";"GUTSCHR. UEBERW.";"Abschlag Dezember";"Frau Mustermann";"DE22";"X";"100,00";"EUR";"Umsatz gebucht"\n'
  + '"DE02120300000000202051";"07.12.26";"07.12.26";"LASTSCHRIFT";"Strom";"Stadtwerke";"DE33";"X";"-1.234,56";"EUR";"Umsatz gebucht"\n';
const XML = `<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt><Stmt><Acct><Id><IBAN>DE02120300000000202051</IBAN></Id></Acct>
<Ntry><Amt Ccy="EUR">178.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><BookgDt><Dt>2026-12-10</Dt></BookgDt><NtryDtls><TxDtls><RltdPties><Dbtr><Pty><Nm>Beispiel Immobilien &amp; Co KG</Nm></Pty></Dbtr></RltdPties><RmtInf><Ustrd>Rechnung 90001</Ustrd><Ustrd>Danke</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>
<Ntry><Amt Ccy="EUR">20.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><BookgDt><Dt>2026-12-11</Dt></BookgDt></Ntry></Stmt></BkToCstmrStmt></Document>`;

const R = (nr, ep, x = {}) => ({ nr, status: 'versendet', ustSatz: 19, positionen: [{ text: 'Leistung', menge: 1, ep }], ...x });
const OFFEN = [R('2026-90003', 210.5), R('2026-90001', 150), R('2027-1059', 1008.4, { abschlag: true }), R('ST-1', 10, { art: 'storno', status: 'offen' })];

test('Zahlen und Datum', () => {
  assert.equal(bankZahl('-1.234,56'), -1234.56); assert.equal(bankZahl('250,49 EUR'), 250.49); assert.equal(bankZahl('12.5'), 12.5);
  assert.equal(bankDatum('03.12.26'), '2026-12-03'); assert.equal(bankDatum('2026-12-10T00:00'), '2026-12-10');
});

test('CSV-CAMT der Sparkasse', () => {
  const U = bankParse(CSV); assert.equal(U.length, 3);
  assert.deepEqual(U[0], { datum: '2026-12-03', betrag: 250.49, zweck: 'RE 2026-90003 Lindenallee', name: 'WEG Lindenallee 12' });
  assert.equal(U[2].betrag, -1234.56);
  assert.deepEqual(bankMeta(CSV, U), { konto: 'DE02120300000000202051', von: '2026-12-03', bis: '2026-12-07' });
  assert.throws(() => bankParse('a;b\n1;2'), /Betrag/);
});

test('CAMT.053-XML', () => {
  const U = bankParse(XML); assert.equal(U.length, 2);
  assert.deepEqual(U[0], { datum: '2026-12-10', betrag: 178.5, zweck: 'Rechnung 90001 Danke', name: 'Beispiel Immobilien & Co KG' });
  assert.equal(U[1].betrag, -20);
  assert.equal(bankMeta(XML, U).konto, 'DE02120300000000202051');
});

test('Zuordnung: Nummer, Kurznummer+Betrag, Abschlag, nichts bei Ausgaben', () => {
  const [a, b] = bankParse(CSV); const [x] = bankParse(XML);
  const m1 = bankZuordnen(a, OFFEN, HMS.calc); assert.equal(m1.inv.nr, '2026-90003'); assert.equal(m1.art, 'voll'); assert.equal(m1.grund, 'Rechnungsnummer im Verwendungszweck');
  const m2 = bankZuordnen(x, OFFEN, HMS.calc); assert.equal(m2.inv.nr, '2026-90001'); assert.equal(m2.grund, 'Nummer und Betrag');
  const abschlag = HMS.calc(OFFEN[2]).abschlag;
  const m3 = bankZuordnen({ ...b, betrag: abschlag }, OFFEN, HMS.calc); assert.equal(m3.inv.nr, '2027-1059'); assert.equal(m3.art, 'abschlag');
  assert.equal(bankZuordnen({ datum: '', betrag: -5, zweck: '2026-90003', name: '' }, OFFEN, HMS.calc), null);
  assert.equal(bankZuordnen({ datum: '', betrag: 99, zweck: 'irgendwas', name: '' }, OFFEN, HMS.calc), null);
});

test('Windows-1252-Dateien werden erkannt', () => {
  const bytes = Uint8Array.from([0x42, 0x65, 0x67, 0xFC, 0x6E, 0x73, 0x74]); // „Begünst“ in cp1252
  assert.equal(dekodieren(bytes.buffer), 'Begünst');
});
