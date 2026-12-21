import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
const R = process.cwd() + '/src/renderer'; const require = createRequire(import.meta.url);
globalThis.window = globalThis; globalThis.qrcode = require(R + '/public/rechenkern/qrcode.js');
vm.runInThisContext(fs.readFileSync(R + '/public/rechenkern/hms-kern.js', 'utf8'));
const el = () => ({ setAttribute() {}, append() {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {} }, style: {}, set textContent(v) { console.log('   [Meldung]', v); }, addEventListener() {}, remove() {} });
globalThis.document = { querySelector: () => null, createElement: el, body: el(), activeElement: null, querySelectorAll: () => [] };
const T = new Map(); const LOG = [];
const zeile = (nr, doc, status) => T.set(nr, { nr, doc, status: status || doc.status || 'entwurf', jahr: Number(doc.jahr || String(doc.datum).slice(0, 4)) });
globalThis.kontor = { daten: { status: async () => ({}), abfrage: async (sql, w = []) => {
  LOG.push(sql.slice(0, 60) + ' ' + JSON.stringify(w[0]));
  if (/select nr, status from rechnung.rechnungen where jahr/.test(sql)) return [...T.values()].filter(z => z.jahr === Number(w[0])).map(z => ({ nr: z.nr, status: z.status }));
  if (/select doc from rechnung.rechnungen where nr/.test(sql)) { const z = T.get(w[0]); return z ? [{ doc: z.doc }] : []; }
  if (/rechnung.speichern\('rechnungen'/.test(sql)) { const d = JSON.parse(w[1]); if (T.has(w[0]) && T.get(w[0]).status !== 'entwurf') throw new Error('festgeschrieben – gesperrt'); zeile(w[0], d, 'entwurf'); return []; }
  if (/rechnung.loeschen\('rechnungen'/.test(sql)) { if (T.get(w[0])?.status !== 'entwurf') throw new Error('nur Entwürfe'); T.delete(w[0]); return []; }
  if (/rechnung.festschreiben/.test(sql)) { const d = JSON.parse(w[1]); zeile(w[0], d, 'offen'); return []; }
  if (/rechnung.speichern\('firma'/.test(sql)) { FIRMA.doc = JSON.parse(w[0]); return []; }
  return [];
} } };
const FIRMA = { doc: null };
const { festschreiben, voraussichtlicheNr } = await import(R + '/bereiche/rechnungen/editor.js');
const { neueRechnung, entwurfsId } = await import(R + '/bereiche/rechnungen/schreiben.js');
const firma = { name: 'Muster', strasse: 'Weg 1', plz: '04109', ort: 'Leipzig', ustid: 'DE000000000', steuernr: '1', iban: 'DE02120300000000202051', email: 'a@b.de', nummernFormat: '{JAHR}-{NR}', naechsteNr: { 2027: 1031 } };
const k = { firma, kunden: new Map([['1001', { kdnr: '1001', name: 'Frau Erika Muster', privat: true }]]), vorhanden: new Set() };
const basis = { kdnr: '1001', empfaenger: ['Frau Erika Muster', 'Weg 2', '04109 Leipzig'], positionen: [{ text: 'Arbeit', menge: 1, ep: 55, einheit: 'Std.' }], datum: '2027-01-08', von: '2027-01-05', bis: '2027-01-05', ustSatz: 19, art: 'einzelrechnung', status: 'entwurf', jahr: 2027 };
zeile('2027-1030', { ...basis, nr: '2027-1030', status: 'offen', festgeschrieben: { am: '2027-01-02' } }, 'offen'); k.vorhanden.add('2027-1030');
zeile('2027-1031', { ...basis, nr: '2027-1031', betreff: 'alter Entwurf mit Nummer' }, 'entwurf'); k.vorhanden.add('2027-1031');
const ok = (b, t) => { if (!b) { console.log('FEHLER:', t); process.exitCode = 1; } else console.log('ok  ', t); };

// 1) neuer, ungespeicherter Entwurf
const E1 = { ...neueRechnung(firma, k.vorhanden, '2027-01-08'), ...basis, nr: entwurfsId(), _neu: true, privatkunde: true };
ok((await voraussichtlicheNr(E1, k)).nr === '2027-1031', 'Vorschau-Nummer 2027-1031');
ok(await festschreiben(E1, k, { rueckfrage: false }) === true, 'Festschreiben 1 erfolgreich');
ok(E1.nr === '2027-1031' && T.get('2027-1031').status === 'offen', 'Rechnung 1 hat 2027-1031 und ist festgeschrieben');
const verschoben = [...T.values()].find(z => z.doc.betreff === 'alter Entwurf mit Nummer');
ok(verschoben && /^E-\d{8}-/.test(verschoben.nr) && verschoben.status === 'entwurf', 'alter Entwurf bekam vorläufigen Namen: ' + (verschoben && verschoben.nr));
ok(T.get('2027-1031').doc.rundung === 2 && T.get('2027-1031').doc.festgeschrieben, 'Rundung 2 + Festschreibe-Vermerk gespeichert');
ok(FIRMA.doc && FIRMA.doc.naechsteNr['2027'] === 1032, 'Zähler steht auf 1032');
// 2) gespeicherter Entwurf (der verschobene) festschreiben
const E2 = { ...verschoben.doc, nr: verschoben.nr, _orig: verschoben.nr };
ok(await festschreiben(E2, k, { rueckfrage: false }) === true && E2.nr === '2027-1032', 'Rechnung 2 bekommt 2027-1032');
ok(!T.has(verschoben.nr), 'vorläufiger Name ist weg (umbenannt)');
// 3) Entwurf verworfen → keine Lücke
const E3 = { ...basis, nr: entwurfsId(), _neu: true }; /* nie gespeichert, verworfen */
const E4 = { ...basis, nr: entwurfsId(), _neu: true };
ok(await festschreiben(E4, k, { rueckfrage: false }) === true && E4.nr === '2027-1033', 'nach Verwerfen keine Lücke: 2027-1033');
// 4) anderes Jahr startet beim Zähler
const E5 = { ...basis, datum: '2028-01-03', von: '2028-01-03', bis: '2028-01-03', jahr: 2028, nr: entwurfsId(), _neu: true };
firma.naechsteNr['2028'] = 1001;
ok(await festschreiben(E5, k, { rueckfrage: false }) === true && E5.nr === '2028-1001', 'neues Jahr: 2028-1001');
const fest = [...T.values()].filter(z => z.status !== 'entwurf').map(z => z.nr).sort(); console.log('festgeschrieben:', fest.join(', '));
