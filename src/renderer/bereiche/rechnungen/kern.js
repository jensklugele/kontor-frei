// Rechnungen – Liste, Filter, Summen, Status (Regeln wie Kontor 2.2.4). Rechnen selbst: window.HMS (unveränderter Kern).
export const STATUS = ['entwurf', 'offen', 'versendet', 'bezahlt', 'storniert', 'archiv'];
export const STL = { entwurf: 'Entwurf', offen: 'Offen', versendet: 'Versendet', bezahlt: 'Bezahlt', storniert: 'Storniert', archiv: 'Archiv (Sevdesk)' };
export const sgn = i => (i && i.art === 'storno' ? -1 : 1);
export const istGesperrt = i => !!i && i.status !== 'entwurf';
export const istPost = i => !!i && (i.versandArt === 'post' || /post/i.test(String(i.versendetAn || '')));
export const statusText = i => (i && i.art === 'storno' && i.status === 'offen') ? 'Storno (festgeschrieben)'
  : (i && i.status === 'versendet' && istPost(i)) ? '✉ Per Post' : STL[i && i.status] || (i && i.status) || '';

/* Datenbankzeile → Rechnung wie in 2.2.4 (doc + Nummer + Status aus der Zeile) */
export const ausZeile = z => ({ ...z.doc, nr: z.nr, status: z.status, art: z.art ?? z.doc.art, _festAm: z.festgeschrieben_am || null });

export function jahre(liste) { return [...new Set(liste.map(i => String(i.jahr)).filter(j => j && j !== 'undefined'))].sort().reverse(); }

export function filtern(liste, { jahr = '', status = '', q = '' } = {}) {
  let L = liste.filter(i => (!jahr || String(i.jahr) === jahr) && (!status || (status === 'unbezahlt' ? (i.status === 'offen' || i.status === 'versendet') : i.status === status)));
  if (q) { const s = q.toLowerCase(); L = L.filter(i => [i.nr, i.objekt, i.betreff, (i.empfaenger || []).join(' '), i.kdnr].join(' ').toLowerCase().includes(s)); }
  return L.sort((a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }));
}

/* Summen der angezeigten Belege (Storno zählt negativ). calc = HMS.calc */
export function summen(liste, calc) {
  return liste.reduce((s, i) => { const c = calc(i); const g = sgn(i); s.netto += g * c.netto; s.brutto += g * c.brutto; if (i.status === 'entwurf') s.entwuerfe++; return s; }, { netto: 0, brutto: 0, entwuerfe: 0 });
}

export function dateiname(inv) {
  return ((inv.art === 'storno' ? 'Storno_' : 'Rechnung_') + inv.nr + '_' + String(inv.objekt || '').replace(/[^A-Za-z0-9äöüÄÖÜß]+/g, '_')).slice(0, 90).replace(/_+$/, '');
}
