// Das Prüfgericht (27.12.2026): Jeder Test ist ein Urteil, jeder schlug bis 3.2.59 fehl. Alle Daten sind erfunden.
// Vergleich mit einer älteren Fassung: KONTOR_QUELLE=/pfad/zu/src/renderer node --test tests/gericht.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = process.env.KONTOR_QUELLE || path.resolve(import.meta.dirname, '../src/renderer'), rq = createRequire(import.meta.url); globalThis.window = globalThis; rq(R + '/public/rechenkern/hms-kern.js');
const lade = p => import(R + '/' + p), { calc, xrechnung } = globalThis.HMS;
const [S, D, K, St, Re, Im] = await Promise.all(['bereiche/rechnungen/schreiben.js', 'bereiche/diktat/kern.js', 'bereiche/kundenkonto/kern.js', 'bereiche/steuerberater/kern.js', 'kern/rechner.js', 'bereiche/import/kern.js'].map(lade));
const firma = { saetze: [{ id: 's1', art: 'stunde', text: 'Arbeitsstunde', einheit: 'Std.', wert: 50 }, { id: 's2', art: 'pauschale', text: 'Anfahrtspauschale', wert: 45, fahrt: true }] };
const diktat = t => { const r = D.auswerten(t, { firma }); return { ...r, netto: calc({ positionen: r.E.positionen }).netto }; };

test('Fall 1: bezahlte Altrechnungen stehen nicht unter „Offene Posten“ für die Steuerberatung', () => {
  const alt = st => Im.archivRechnung({ nr: 'RE-' + st, datum: '2024-03-01', netto: 100, brutto: 119, satz: 19, status: st, kunde: 'Muster', betreff: 'x' }, null, 'a.csv');
  const op = St.daten([alt('bezahlt'), alt('storniert'), alt(''), alt('offen')], '2026-12-01', '2026-12-31', calc).OP; assert.deepEqual(op.map(p => p.i.nr), ['RE-offen']);
});
test('Fall 2: „1:30 Stunden“ sind eineinhalb Stunden, nicht dreißig', () => assert.equal(diktat('1:30 Stunden Arbeit').netto, 75));
test('Fall 3: zwei Arbeiten in einem Satz, keine geht verloren', () => { assert.equal(diktat('Rasen gemäht 2 Stunden und Hecke geschnitten 3 Stunden').netto, 250); assert.equal(diktat('2 Stunden und eine halbe Stunde Arbeit').netto, 125); });
test('Fall 4: „zwei Mann je 3 Stunden“ und „2 x 3 Stunden“ sind sechs', () => { assert.equal(diktat('zwei Mann je 3 Stunden Arbeit').netto, 300); assert.equal(diktat('2 x 3 Stunden Arbeit').netto, 300); });
test('Fall 5: „drei Lampen je 12,50 Euro“ kosten 37,50', () => { const r = diktat('drei Lampen je 12,50 Euro'); assert.equal(r.netto, 37.5); assert.equal(r.E.positionen[0].text, 'Lampen'); });
test('Fall 6: ein Nachlass wird nie zum Aufschlag', () => { const r = diktat('2 Stunden Arbeit, minus 20 Euro Rabatt'); assert.equal(r.netto, 100); assert.match(r.hinweise.join(), /Nachlass/); });
test('Fall 7: „zweimal Anfahrt“ und „2 Anfahrten“ werden zweimal berechnet', () => { for (const t of ['zweimal Anfahrt', '2 Anfahrten', 'Anfahrt 2 mal']) assert.equal(diktat(t).netto, 90, t); });
test('Fall 8: 100+19% sind 119', () => { assert.equal(Re.rechne('100+19%'), 119); assert.equal(Re.rechne('200-10%'), 180); assert.equal(Re.rechne('100+50+19%'), 178.5); assert.equal(Re.rechne('100+19%*50'), 109.5); });
test('Fall 9: die Kopie eines Stornos hebt nichts mehr auf', () => {
  const c = S.kopieAlsEntwurf({ nr: 'ST-1', art: 'storno', datum: '2026-01-05', faellig: '2026-01-19', altRundung: true, bezug: { nr: '2025-9', datum: '2025-12-01' }, grund: 'x', betreff: 'Stornorechnung zu Rechnung 2025-9', empfaenger: ['A', 'B 1', '04103 Leipzig'], positionen: [{ text: 'x', menge: 1, ep: 1 }] }, { nr: 'E', iso: '2026-12-27', firma: {} });
  for (const k of ['bezug', 'grund', 'faellig', 'altRundung']) assert.equal(c[k], undefined, k); assert.equal(c.betreff, ''); assert.doesNotMatch(xrechnung(c, {}, null), /InvoiceReferencedDocument/);
});
test('Fall 10: am 30.11. war offen, was erst im Dezember storniert wurde', () => {
  const p = [{ menge: 1, ep: 100 }], o = { nr: '2026-1', status: 'storniert', storniertAm: '2026-12-05T10:00:00Z', datum: '2026-11-10', positionen: p }, s = { nr: 'ST-1', art: 'storno', status: 'offen', datum: '2026-12-05', bezug: { nr: '2026-1' }, positionen: p };
  assert.equal(St.daten([o, s], '2026-11-01', '2026-11-30', calc).OP.length, 1); assert.equal(St.daten([o, s], '2026-12-01', '2026-12-31', calc).OP.length, 0);
});
test('Fall 11: die E-Rechnung nennt den Preis, mit dem gerechnet wurde', () => {
  const x = xrechnung({ nr: '1', datum: '2026-12-01', empfaenger: ['A'], positionen: [{ text: 'Strom', menge: 100, ep: 0.125, einheit: 'kWh' }, { text: 'y', menge: 0.1 + 0.2, ep: 10 }] }, {}, null);
  const preis = Number(/ChargeAmount>([\d.]+)</.exec(x)[1]), summe = Number(/LineTotalAmount>([\d.]+)</.exec(x)[1]); assert.equal(preis * 100, summe); assert.doesNotMatch(x, /0\.30000000000000004/);
});
test('Fall 12: Steuerzeichen aus Word machen die E-Rechnung nicht unlesbar', () => assert.doesNotMatch(xrechnung({ nr: '1', datum: '2026-12-01', empfaenger: ['A'], positionen: [{ text: 'Zeile\u000bzwei\u0000', menge: 1, ep: 1 }] }, {}, null), /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/));
test('Fall 13: der Stornozähler zählt Nummern und nicht das Jahr', () => { const f = { stornoFormat: 'ST-{NR}-{JAHR}' }; assert.equal(S.stornoNr({ ...f, naechsteStorno: S.zaehlerNach(f, 'ST-1001-2026', 2026, 'naechsteStorno') }, new Set(['ST-1001-2026']), 2026), 'ST-1002-2026'); });
test('Fall 14: das Kundenkonto rechnet auf den Cent wie die Rechnung', () => {
  for (let i = 0; i < 20000; i++) { const inv = { ustSatz: 19, von: '2026-01-01', bis: '2026-12-31', positionen: [{ menge: (i * 37 % 2000 + 1) / 100, ep: (i * 7919 % 20000 + 1) / 100 }, { menge: 12, ep: (i * 104729 % 90000 + 1) / 100 }] }, c = calc(inv), k = K.rechnungZahlen(inv); assert.deepEqual([k.netto, k.brutto], [c.netto, c.brutto], JSON.stringify(inv.positionen)); }
});
test('Fall 15: „2,5h“ versteht Kontor als Stunden', () => assert.equal(diktat('2,5h Arbeit').netto, 125));
