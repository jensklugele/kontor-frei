// Rechnungen – Liste, Filter, Summen, Status (Regeln wie Kontor 2.2.4). Rechnen selbst: window.HMS (unveränderter Kern).
import { leistungsjahr, zahlStatus } from '../auswertung/zahlungseingaenge/rechnen.js';
export const STATUS = ['entwurf', 'offen', 'versendet', 'bezahlt', 'storniert', 'archiv'];
export const STL = { entwurf: 'Entwurf', offen: 'Offen', versendet: 'Versendet', bezahlt: 'Bezahlt', storniert: 'Storniert', archiv: 'Archiv (Sevdesk)' };
export const sgn = i => (i && i.art === 'storno' ? -1 : 1);
export const istGesperrt = i => !!i && i.status !== 'entwurf';
export const istPost = i => !!i && (i.versandArt === 'post' || /post/i.test(String(i.versendetAn || '')));
/* Ein Stornobeleg ist nie offen: Er hebt die alte Rechnung auf und ist damit erledigt */
export const statusText = i => (i && i.art === 'storno' && ['offen', 'versendet', 'bezahlt'].includes(i.status)) ? (i.status === 'versendet' ? 'Storno, verschickt' : 'Storno, erledigt')
  : (i && i.status === 'versendet' && istPost(i)) ? '✉ Per Post' : STL[i && i.status] || (i && i.status) || '';

/* Zahlungsstand für die Farbe: bezahlt (grün) · offen (gelb) · ueberfaellig (rot) · entwurf (lila) · storniert/archiv (grau).
   Überfällig rechnet wie die Karte „Erwartete Zahlungseingänge“; Jahresrechnungen in Abschlägen werden nie als Ganzes rot. */
const isoHeute = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export function statusArt(i, firma = {}, heute = isoHeute()) {
  if (!i) return 'offen';
  if (i.status === 'entwurf') return 'entwurf';
  if (i.status === 'storniert' || i.art === 'storno') return 'storniert';
  if (i.status === 'archiv') return /offen|f(ä|ae)llig|teil/i.test(String(i.importStatus || '')) ? 'offen' : /bezahlt/i.test(String(i.importStatus || '')) ? 'bezahlt' : 'archiv';
  return zahlStatus(i, heute, Number((firma || {}).zahlungszielTage) || 14);
}
export const statusSchild = (i, firma, heute) => { const a = statusArt(i, firma, heute); return `<span class="pille ${a}">${statusText(i)}${a === 'ueberfaellig' ? ' · überfällig' : ''}</span>`; };

/* Datenbankzeile → Rechnung wie in 2.2.4 (doc + Nummer + Status aus der Zeile) */
export const ausZeile = z => ({ ...z.doc, nr: z.nr, status: z.status, art: z.art ?? z.doc.art, _festAm: z.festgeschrieben_am || null });

/* Wofür ist die Rechnung? Das Objekt. Ist keins eingetragen (z. B. mehrere Häuser auf einer Rechnung): der Kundenname, sonst E-Mail, sonst Kundennummer. So bleibt die Stelle nie leer. */
export const wofuer = i => { const t = x => String(x || '').trim(); return t(i.objekt) || (Array.isArray(i.empfaenger) ? i.empfaenger : String(i.empfaenger || '').split('\n')).map(t).find(Boolean) || t(i.email) || (i.kdnr ? 'Kunde ' + i.kdnr : ''); };
export function jahre(liste) { return [...new Set(liste.map(i => String(i.jahr)).filter(j => j && j !== 'undefined'))].sort().reverse(); }

/* leistung: „2027“ = Leistungszeitraum 2027, „-2025“ = 2025 und älter (kommt von der Kachel „Offene Forderungen“, Stornobelege zählen dort nicht) */
export const leistungPasst = (i, l) => !l || (i.art !== 'storno' && (j => (l[0] === '-' ? j <= l.slice(1) : j === l))(leistungsjahr(i)));
export function filtern(liste, { jahr = '', status = '', q = '', leistung = '' } = {}) {
  if (leistung) liste = liste.filter(i => leistungPasst(i, leistung));
  let L = liste.filter(i => (!jahr || String(i.jahr) === jahr) && (!status || (['unbezahlt', 'offen', 'versendet'].includes(status) && i.art === 'storno' ? false : status === 'storniert' && i.art === 'storno' ? i.status !== 'entwurf' : status === 'unbezahlt' ? (i.status === 'offen' || i.status === 'versendet') : i.status === status)));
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

/* Netto und Brutto immer gleich zeigen: links der kleinere, rechts der größere Betrag, jeder mit Klartext darunter. c aus HMS.calc, g = -1 bei Storno */
export function betragsTafel(c, geld, { g = 1, monat = false } = {}) {
  const kachel = (art, name, satz, v, m) => `<div class="bt-kachel ${art}"><span class="bt-name">${name}</span><b>${geld(g * v)}</b><small>${satz}</small>${m != null ? `<small class="bt-monat">je Monat ${geld(g * m)}</small>` : ''}</div>`;
  const mon = monat && c.abschlag != null;
  return `<div class="betragstafel" role="group" aria-label="Netto und Brutto">${kachel('netto', 'Netto', 'der kleinere Betrag, ohne Steuer', c.netto, mon ? c.netto / 12 : null)}<span class="bt-plus" aria-label="zuzüglich Umsatzsteuer">+ ${geld(g * c.ust)}<small>${c.satz} % fürs Finanzamt</small></span>${kachel('brutto', 'Brutto', g < 0 ? 'der größere Betrag, mit Steuer' : 'der größere Betrag, das zahlt der Kunde', c.brutto, mon ? c.abschlag : null)}</div>`;
}
