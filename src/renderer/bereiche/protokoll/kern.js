// Protokoll & GoBD – CSV, Vermerke, Rechnungsausgangsbuch (Formate wie Kontor 2.2.4).
export const csv = rows => '\uFEFF' + rows.map(r => r.map(v => { const s = String(v == null ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');
const r2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
export const dez = v => r2(v).toFixed(2).replace('.', ',');
const dmy = d => (d ? String(d).slice(0, 10).split('-').reverse().join('.') : '');
const zeit = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
export const sgn = i => (i && i.art === 'storno' ? -1 : 1);
export function vermerk(i) {
  if (i.status === 'storniert') return 'storniert' + (i.storniertDurch ? ' durch ' + i.storniertDurch : '') + (i.storniertAm ? ' am ' + zeit(i.storniertAm) : '');
  if (i.art === 'storno' && i.bezug) return 'Storno zu ' + (i.bezug.nr || '') + (i.grund ? ' – Grund: ' + i.grund : '');
  return '';
}
const STL = { entwurf: 'Entwurf', offen: 'Offen', versendet: 'Versendet', bezahlt: 'Bezahlt', storniert: 'Storniert', archiv: 'Archiv (Sevdesk)' };
const statusText = i => (i.art === 'storno' && i.status === 'offen') ? 'Storno (festgeschrieben)' : (i.status === 'versendet' && (i.versandArt === 'post' || /post/i.test(String(i.versendetAn || '')))) ? '✉ Per Post' : STL[i.status] || i.status || '';

export function ausgangsbuch(liste, calc) {
  return csv([['Beleg-Nr.', 'Art', 'Datum', 'Kd-Nr.', 'Kunde', 'Objekt', 'Netto', 'USt-Satz', 'USt', 'Brutto', 'Status', 'Bezug', 'festgeschrieben am', 'Prüfsumme', 'Storno-Vermerk']]
    .concat(liste.map(i => { const c = calc(i), g = sgn(i); return [i.nr, i.art === 'storno' ? 'Storno' : i.art, dmy(i.datum), i.kdnr, (i.empfaenger || [])[0] || '', i.objekt || '', dez(g * c.netto), c.satz, dez(g * c.ust), dez(g * c.brutto), statusText(i), i.bezug ? i.bezug.nr : (i.storniertDurch || ''), new Date(i.festgeschrieben.am).toLocaleString('de-DE'), i.festgeschrieben.hash, vermerk(i)]; })));
}
export function protokollCsv(P) {
  return csv([['Nr.', 'Zeitpunkt (UTC)', 'Aktion', 'Beleg', 'Details', 'Vorgänger-Prüfsumme', 'Prüfsumme']].concat(P.map(p => [p.seq, p.zeit, p.aktion, p.nr, JSON.stringify(p.details || {}), p.prev, p.hash])));
}
export function liesmich(jahr, firmenname, jetzt = new Date()) {
  return `GoBD-Export ${jahr} – ${firmenname}\nErstellt am ${jetzt.toLocaleString('de-DE')} mit Kontor.\n\nBelege/: Rechnungen als PDF/A-3 mit eingebetteter E-Rechnung (ZUGFeRD/Factur-X, Profil EN 16931)\nXML/: die E-Rechnungs-XML, wie sie beim Festschreiben gespeichert wurde\nRechnungsausgangsbuch_${jahr}.csv: alle festgeschriebenen Belege des Jahres\nProtokoll.csv/.json: lückenlose, mit SHA-256 verkettete Änderungshistorie\nPRUEFSUMMEN_SHA256.txt: Prüfsummen aller Dateien (prüfbar z. B. mit "sha256sum -c")\n\nAufbewahrungsfrist für Rechnungen: 8 Jahre (§ 147 Abs. 3 AO, § 14b UStG).\n`;
}
