// Produkte (Bausteine) – Rechenteil ohne Oberfläche, gleiche Regeln wie Kontor 2.2.4.
export const EINHEITEN = ['Monat', 'Woche', 'pauschal', 'Std.', 'Stk.', 'm²', 'm', 'km'];
export const ARTEN = [['', 'automatisch'], ['arbeit', 'Arbeit'], ['fahrt', 'Fahrt'], ['material', 'Material']];

/* Art für § 35a EStG: gesetzt – oder automatisch Fahrt, wenn der Text nach Fahrtkosten aussieht. */
export function artVon(b) {
  if (b.art) return b.art;
  return /^(fahrzeug|anfahrt|an- und abfahrt|fahrtkosten)/i.test(String(b.text || '')) ? 'fahrt' : '';
}
export const zaehltZu35a = b => ['arbeit', 'fahrt'].includes(artVon(b));

export function sortieren(liste) { return [...liste].sort((a, b) => String(a.text || '').localeCompare(String(b.text || ''), 'de')); }

export function filtern(liste, suche) {
  const q = String(suche || '').trim().toLowerCase();
  return q ? liste.filter(b => [b.text, b.einheit].join(' ').toLowerCase().includes(q)) : liste;
}

export function neueId(jetzt = Date.now()) { return 'b' + jetzt.toString(36); }

/* Werte aus einer Tabellenzeile → Datensatz. Preis mit Komma oder Punkt, auf Cent gerundet. */
export function ausZeile(w, alt = {}) {
  const fehler = [];
  const text = String(w.text || '').trim();
  const einheit = String(w.einheit || '').trim();
  const roh = String(w.ep ?? '').trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const ep = roh === '' ? 0 : Number(roh);
  if (!text) fehler.push('Text fehlt.');
  if (!einheit) fehler.push('Einheit fehlt.');
  if (!Number.isFinite(ep)) fehler.push('Preis ist keine Zahl.');
  else if (ep < 0) fehler.push('Preis darf nicht negativ sein.');
  const art = ARTEN.some(([v]) => v === w.art) ? w.art : '';
  const p = { ...alt, id: alt.id || w.id, text, einheit, ep: Number.isFinite(ep) ? Math.round(ep * 100) / 100 : 0, art };
  if (!p.art) delete p.art;
  return { produkt: p, fehler };
}
