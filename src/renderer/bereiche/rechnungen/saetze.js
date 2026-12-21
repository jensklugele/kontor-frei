// Feste Sätze & Pauschalen: einmal festlegen (Stundensätze, Anfahrt, Pauschalen, Zuschläge, Rabatte), in der Rechnung per Klick einfügen.
// Gespeichert in den Firmendaten (firma.saetze). Zuschläge/Rabatte sind Prozent-Positionen, die Kontor bei jeder Änderung neu ausrechnet.
export const ARTEN = [
  ['stunde', 'Stundensätze', 'Std.'],
  ['pauschale', 'Anfahrt & Pauschalen', 'pauschal'],
  ['zuschlag', 'Zuschläge (%)', '%'],
  ['rabatt', 'Rabatte (%)', '%']
];
export const istProzent = art => art === 'zuschlag' || art === 'rabatt';
/* Cent-Rundung wie im Rechenkern (ohne Gleitkomma-Rest, symmetrisch) */
const r2 = v => { const x = Number(v) || 0; const s = x < 0 ? -1 : 1; return s * Math.round(Number((Math.abs(x) * 100).toPrecision(15))) / 100; };

/* Vorschläge ohne Preise – jeder trägt seine eigenen Werte ein */
export const VORSCHLAEGE = [
  { art: 'stunde', text: 'Arbeitsstunde', einheit: 'Std.', wert: 0 },
  { art: 'stunde', text: 'Arbeitsstunde Helfer', einheit: 'Std.', wert: 0 },
  { art: 'pauschale', text: 'Anfahrtspauschale', einheit: 'pauschal', wert: 0, fahrt: true },
  { art: 'pauschale', text: 'Fahrzeugkosten – An- und Abfahrt', einheit: 'Stk.', wert: 0, fahrt: true },
  { art: 'zuschlag', text: 'Wochenendzuschlag', wert: 25, basis: 'arbeit' },
  { art: 'zuschlag', text: 'Feiertagszuschlag', wert: 50, basis: 'arbeit' },
  { art: 'zuschlag', text: 'Nachtzuschlag', wert: 25, basis: 'arbeit' },
  { art: 'rabatt', text: 'Rabatt', wert: 5, basis: 'alle' }
];

export const saetzeVon = firma => (Array.isArray(firma && firma.saetze) ? firma.saetze : []);
export const neueId = liste => 's' + (Math.max(0, ...liste.map(s => Number(String(s.id || '').slice(1)) || 0)) + 1);

export const prozentText = (s) => `${s.text} ${String(s.wert).replace('.', ',')} %`;

/* Satz → Rechnungsposition. Stundensätze, Anfahrt und Zuschläge auf Arbeit zählen als Arbeitskosten (§ 35a), nie Material. */
export function positionAusSatz(s) {
  if (istProzent(s.art)) {
    const wert = Math.abs(Number(s.wert) || 0) * (s.art === 'rabatt' ? -1 : 1);
    return { text: prozentText(s), menge: 1, einheit: 'pauschal', ep: 0, material: false, art: 'arbeit', kategorie: s.art === 'rabatt' ? 'Rabatt' : 'Zuschlag',
      prozent: { wert, basis: s.basis === 'alle' ? 'alle' : 'arbeit', satz: s.id || '' } };
  }
  const p = { text: s.text, menge: 1, einheit: s.einheit || (s.art === 'stunde' ? 'Std.' : 'pauschal'), ep: r2(Number(s.wert) || 0), material: false };
  p.art = s.fahrt || /anfahrt|abfahrt|fahrt/i.test(s.text) ? 'fahrt' : 'arbeit';
  return p;
}

/* Prozent-Positionen neu ausrechnen. Basis: Arbeits-Positionen (ohne Material und ohne Anfahrt) bzw. alle Positionen; andere Prozent-Positionen zählen nicht mit.
   Liefert die Indizes der geänderten Positionen. */
export function nachrechnen(E, istMaterial) {
  const pos = E.positionen || []; const geaendert = [];
  const basis = art => r2(pos.filter(p => p.typ !== 'kommentar' && !p.prozent && (art === 'alle' || (!istMaterial(p) && p.art !== 'fahrt')))
    .reduce((s, p) => s + r2((Number(p.ep) || 0) * (Number(p.menge) || 0)), 0));
  pos.forEach((p, i) => {
    if (!p.prozent) return;
    const ep = r2(basis(p.prozent.basis) * Number(p.prozent.wert || 0) / 100);
    if (ep !== p.ep || p.menge !== 1) { p.ep = ep; p.menge = 1; geaendert.push(i); }
  });
  return geaendert;
}
