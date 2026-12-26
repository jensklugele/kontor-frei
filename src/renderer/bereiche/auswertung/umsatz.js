// Auswertung – Rechenteil (ohne Oberfläche), wie vAuswertung in Kontor 2.2.4.
import { kat } from '../rechnungen/schreiben.js';

/* w: 'netto' oder 'brutto' für die Ranglisten */
export function auswerten(liste, kunden, jahr, calc, w = 'netto') {
  const L = liste.filter(i => String(i.jahr) === jahr && i.status !== 'storniert' && i.art !== 'storno');
  const C = L.map(i => ({ i, c: calc(i) }));
  const summe = f => C.filter(f).reduce((s, x) => s + x.c.brutto, 0);
  const grp = f => { const m = new Map(); C.forEach(x => f(x).forEach(([k, v]) => m.set(k, (m.get(k) || 0) + v))); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const anz = new Map(); C.forEach(x => x.c.pos.forEach(p => { const k = p.kategorie || kat(p.text); anz.set(k, (anz.get(k) || 0) + 1); }));
  return {
    anzahl: L.length, kunden: new Set(L.map(i => i.kdnr)).size,
    netto: C.reduce((s, x) => s + x.c.netto, 0), brutto: C.reduce((s, x) => s + x.c.brutto, 0),
    offen: summe(x => x.i.status === 'versendet' || x.i.status === 'offen'),
    /* Übernommene Altrechnungen liegen als „archiv“ in der Datenbank; war die Rechnung beim Import bezahlt, zählt sie hier als bezahlt. */
    bezahlt: summe(x => x.i.status === 'bezahlt' || (x.i.status === 'archiv' && x.i.importStatus === 'bezahlt')),
    nachKunde: grp(x => [[(x.i.empfaenger || [])[0] || (kunden.get(String(x.i.kdnr)) || {}).name || '?', x.c[w]]]),
    nachVerwaltung: grp(x => [[(kunden.get(String(x.i.kdnr)) || {}).verwaltung || '–', x.c[w]]]),
    nachTaetigkeit: grp(x => x.c.pos.map(p => [p.kategorie || kat(p.text), w === 'brutto' ? p.gp * (1 + (Number(x.c.satz) || 0) / 100) : p.gp])),
    haeufigste: [...anz.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  };
}

