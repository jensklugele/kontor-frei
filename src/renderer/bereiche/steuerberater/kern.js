// Steuerberater: Monats- und Jahresdaten (Rechnungsausgang nach Leistungsmonat, Zahlungseingänge, offene Posten) – 1:1 wie Kontor 2.2.4, ohne Oberfläche.
import { STL, istPost, sgn } from '../rechnungen/kern.js';
import { dmy } from '../mahnungen/kern.js';

export const MONN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const r2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
export const dez = v => r2(v).toFixed(2).replace('.', ',');
export { tabelle as csv } from '../../kern/csv.js';
export const stl = i => (i && i.art === 'storno' && i.status === 'offen' ? 'Storno, erledigt' : i && i.status === 'versendet' && istPost(i) ? '✉ Per Post' : STL[i && i.status] || (i && i.status) || '');
const zeit = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('de-DE') + ' um ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
export const vermerk = i => (i.status === 'storniert' ? 'storniert' + (i.storniertDurch ? ' durch ' + i.storniertDurch : '') + (i.storniertAm ? ' am ' + zeit(i.storniertAm) : '')
  : i.art === 'storno' && i.bezug ? 'Storno zu ' + (i.bezug.nr || '') + (i.grund ? ' – Grund: ' + i.grund : '') : '');

/* Zeitraum aus Art (monat/jahr) und Wert (JJJJ-MM bzw. JJJJ) */
export function zeitraum(art, wert) {
  if (art === 'monat') { const [y, m] = wert.split('-').map(Number); return { von: wert + '-01', bis: wert + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'), label: wert, titel: 'Monatsübersicht ' + MONN[m - 1] + ' ' + y, jahr: y }; }
  const jahr = Number(wert); return { von: jahr + '-01-01', bis: jahr + '-12-31', label: String(jahr), titel: 'Jahresübersicht ' + jahr, jahr };
}
/* Vorschlag: Vormonat bis zum 15., danach laufender Monat */
export function monatVorschlag(h = new Date()) { const vm = new Date(h.getFullYear(), h.getMonth() - (h.getDate() <= 15 ? 1 : 0), 1); return vm.getFullYear() + '-' + String(vm.getMonth() + 1).padStart(2, '0'); }

export function monate(i) {
  let v = i.von, b = i.bis; if ((!v || !b) && i.art === 'jahresrechnung') { v = i.jahr + '-01-01'; b = i.jahr + '-12-31'; } if (!v || !b) return [];
  const out = []; let y = +v.slice(0, 4), m = +v.slice(5, 7); const ey = +b.slice(0, 4), em = +b.slice(5, 7);
  while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; y++; } if (out.length > 60) break; }
  return out;
}
/* Posten: Einzelrechnungen voll am Rechnungsdatum; Jahres-/Abschlagsrechnungen als monatliche Teilleistung (§ 13 Abs. 1 Nr. 1a S. 2 UStG) */
const istTeil = i => !!i && (i.abschlag === true || i.abschlag === 'true' || i.art === 'jahresrechnung') && monate(i).length > 1;
/* Storno einer Jahresrechnung: folgt den Zwölfteln des Originals. Was bis zum Stornomonat schon als Teilleistung gelaufen ist,
   wird im Stornomonat zusammen zurückgenommen (abgegebene Monate bleiben unverändert), danach läuft es Monat für Monat mit. */
function stornoPosten(voll, i, von, bis, orig) {
  const M = monate(orig), n = M.length, tb = r2(voll.b / n), tn = r2(voll.n / n), sm = String(i.datum).slice(0, 7);
  const teil = k => (k === n - 1 ? { b: r2(voll.b - tb * (n - 1)), n: r2(voll.n - tn * (n - 1)) } : { b: tb, n: tn });
  const G = [];
  M.forEach((m, k) => {
    const t = teil(k), ziel = m < sm ? sm : m; const da = G.find(g => g.m === ziel);
    if (da) { da.b = r2(da.b + t.b); da.n = r2(da.n + t.n); da.zu = m; da.k2 = k + 1; } else G.push({ m: ziel, b: t.b, n: t.n, ab: m, zu: m, k1: k + 1, k2: k + 1 });
  });
  const mj = m => m.slice(5, 7) + '/' + m.slice(0, 4);
  return G.map(g => ({ i, n: g.n, u: r2(g.b - g.n), b: g.b, satz: voll.satz, datum: g.m === sm ? voll.datum : g.m + '-01',
    anteil: 'Storno Teilleistung ' + (g.k1 === g.k2 ? mj(g.ab) + ' (' + g.k1 + '/' + n + ')' : mj(g.ab) + ' bis ' + mj(g.zu) + ' (' + g.k1 + '–' + g.k2 + '/' + n + ')') }))
    .filter(p => p.datum >= von && p.datum <= bis);
}
/* orig: bei einem Storno die stornierte Rechnung */
export function posten(i, von, bis, calc, modus, orig) {
  const c = calc(i), g = sgn(i); const voll = { i, n: g * c.netto, u: g * c.ust, b: g * c.brutto, satz: c.satz, datum: String(i.datum).slice(0, 10), anteil: '' };
  if (modus === 'voll') return [voll];
  if (i.art === 'storno' && istTeil(orig)) return stornoPosten(voll, i, von, bis, orig);
  const M = monate(i); const teil = i.art !== 'storno' && istTeil(i);
  if (!teil) { const d = String(i.datum).slice(0, 10); return d >= von && d <= bis ? [voll] : []; }
  const n = M.length; const tb = r2(voll.b / n), tn = r2(voll.n / n); const out = [];
  M.forEach((m, k) => {
    const d = m + '-01'; if (d < von.slice(0, 7) + '-01' || d > bis) return; const last = k === n - 1;
    const bb = last ? r2(voll.b - tb * (n - 1)) : tb, nn = last ? r2(voll.n - tn * (n - 1)) : tn;
    out.push({ i, n: nn, u: r2(bb - nn), b: bb, satz: c.satz, datum: d, anteil: 'Teilleistung ' + m.slice(5, 7) + '/' + m.slice(0, 4) + ' (' + (k + 1) + '/' + n + ')' });
  });
  return out;
}
const nrSort = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
/* Übernommene Altrechnungen (Archiv) haben kein Zahlungsdatum. Offen sind sie nur, wenn das alte Programm das ausdrücklich so vermerkt hat. */
export const altErledigt = i => i.status === 'archiv' && !/offen|f(ä|ae)llig|teil/i.test(String(i.importStatus || ''));
export function daten(liste, von, bis, calc) {
  const inZ = d => d && String(d).slice(0, 10) >= von && String(d).slice(0, 10) <= bis;
  const fest = liste.filter(i => i.status && i.status !== 'entwurf');
  const nachNr = new Map(fest.map(i => [String(i.nr), i]));
  const orig = i => (i.art === 'storno' && i.bezug ? nachNr.get(String(i.bezug.nr || i.bezug)) : undefined);
  const R = fest.flatMap(i => posten(i, von, bis, calc, undefined, orig(i))).sort((a, b) => a.datum.localeCompare(b.datum) || nrSort(a.i.nr, b.i.nr));
  const belege = fest.filter(i => inZ(i.datum)).sort((a, b) => nrSort(a.nr, b.nr));
  const Z = fest.filter(i => inZ(i.bezahltAm) && i.art !== 'storno').map(i => ({ ...posten(i, von, bis, calc, 'voll')[0], datum: String(i.bezahltAm).slice(0, 10) })).sort((a, b) => a.datum.localeCompare(b.datum));
  /* Storniert zählt ab dem Tag des Stornos: Zum 30.11. war eine Rechnung noch offen, die erst im Dezember storniert wurde */
  const storniert = new Map(fest.filter(i => i.art === 'storno' && i.bezug).map(i => [String(i.bezug.nr || i.bezug), String(i.datum).slice(0, 10)]));
  const schonStorniert = i => { const am = storniert.get(String(i.nr)) || (i.status === 'storniert' ? String(i.storniertAm || i.datum).slice(0, 10) : ''); return !!am && am <= bis; };
  const OP = fest.filter(i => i.art !== 'storno' && !schonStorniert(i) && !altErledigt(i) && String(i.datum).slice(0, 10) <= bis && (!i.bezahltAm || String(i.bezahltAm).slice(0, 10) > bis))
    .map(i => posten(i, von, bis, calc, 'voll')[0]).sort((a, b) => nrSort(a.i.nr, b.i.nr));
  const sum = L => L.reduce((s, p) => { s.n += p.n; s.u += p.u; s.b += p.b; const k = String(p.satz); s.s[k] = s.s[k] || { n: 0, u: 0 }; s.s[k].n += p.n; s.s[k].u += p.u; return s; }, { n: 0, u: 0, b: 0, s: {} });
  const altUnklar = fest.filter(i => i.status === 'archiv' && !i.importStatus && String(i.datum).slice(0, 10) <= bis).length;
  return { R, Z, OP, belege, altUnklar, sR: sum(R), sZ: sum(Z), sOP: sum(OP) };
}

export const KOPF = ['Beleg-Nr.', 'Art', 'Buchungsdatum', 'Rechnungsdatum', 'Anteil', 'Kd-Nr.', 'Kunde', 'Objekt', 'Leistung von', 'Leistung bis', 'Netto', 'USt-Satz', 'USt', 'Brutto', 'Status', 'Bezahlt am', 'Bezug', 'Storno-Vermerk'];
export const zeile = p => { const i = p.i; return [i.nr, i.art === 'storno' ? 'Storno' : (i.art === 'jahresrechnung' ? 'Jahresrechnung' : 'Rechnung'), dmy(p.datum), dmy(String(i.datum).slice(0, 10)), p.anteil || 'voll', i.kdnr || '', (i.empfaenger || [])[0] || '', i.objekt || '', i.von ? dmy(i.von) : '', i.bis ? dmy(i.bis) : '', dez(p.n), p.satz, dez(p.u), dez(p.b), stl(i), i.bezahltAm ? dmy(String(i.bezahltAm).slice(0, 10)) : '', i.bezug ? String(i.bezug.nr || i.bezug) : '', vermerk(i)]; };

export function liesmich({ firmaName, titel, von, bis, art, fehlt, altUnklar = 0 }) {
  return `Unterlagen für die Buchhaltung – ${firmaName || 'Kontor'}
${titel} (${dmy(von)} bis ${dmy(bis)}), erstellt am ${new Date().toLocaleString('de-DE')} mit Kontor.

01_…pdf                     Übersicht zum Ausdrucken: Summen, Umsatzsteuer nach Steuersatz, Ausgangsbuch, Zahlungen, offene Posten
02_Rechnungsausgangsbuch     Umsätze nach Leistungsmonat: Einzelrechnungen zum Rechnungsdatum, Jahresrechnungen als monatliche Teilleistung (1/12, Spalte „Anteil“); Stornos negativ und in derselben Aufteilung
03_Zahlungseingaenge         Rechnungen, deren vollständige Zahlung im Zeitraum erfasst wurde (Zahlungsdatum)
04_Offene_Posten             zum Stichtag ${dmy(bis)} noch nicht vollständig bezahlte Rechnungen
${art === 'jahr' ? '05_DATEV_…csv               DATEV-Buchungsstapel (EXTF 700) für das Wirtschaftsjahr – direkt in DATEV importierbar\n' : ''}Belege_PDF/                 die im Zeitraum ausgestellten Rechnungen als PDF/A-3 mit eingebetteter E-Rechnung (ZUGFeRD/Factur-X, Profil EN 16931)
E-Rechnung_XML/              die strukturierten E-Rechnungsdaten (CII-XML), wie beim Festschreiben gespeichert

CSV-Dateien: Semikolon-getrennt, UTF-8, Dezimalkomma – direkt in Excel bzw. DATEV einlesbar.
Hinweise für die Steuerberatung:
- Jahresrechnungen (Pauschalen) werden zu Jahresbeginn für das ganze Jahr ausgestellt und monatlich in Abschlägen gezahlt. Der Leistungszeitraum steht in „Leistung von/bis“.
- Zahlungseingänge enthalten nur vollständig bezahlte Rechnungen; Abschläge bitte aus dem Kontoauszug übernehmen.
${altUnklar ? '- ' + altUnklar + ' übernommene Altrechnungen haben keinen Vermerk, ob sie bezahlt sind. Sie stehen nicht unter „Offene Posten“, bitte bei Bedarf nachfragen.\n' : ''}- Enthalten sind nur Ausgangsrechnungen. Eingangsrechnungen, Kasse und Bank sind nicht Teil dieses Programms.
- Alle Belege sind festgeschrieben (GoBD) und in einer manipulationssicheren Protokollkette nachgewiesen.
${fehlt.length ? '\nNicht enthalten / Fehler:\n- ' + fehlt.join('\n- ') + '\n' : ''}`;
}

/* Die Tabellen eines Pakets. Datei und Anzeige („CSV aktuell“) nehmen beide genau diese Zeilen, damit nichts auseinanderläuft. */
export const tabellen = (Z, D) => [
  { id: 'ausgang', titel: 'Rechnungsausgangsbuch', name: '02_Rechnungsausgangsbuch_' + Z.label + '.csv', zeilen: [KOPF, ...D.R.map(zeile)], summe: D.sR },
  { id: 'zahlung', titel: 'Zahlungseingänge', name: '03_Zahlungseingaenge_' + Z.label + '.csv', zeilen: [KOPF, ...D.Z.map(zeile)], summe: D.sZ },
  { id: 'offen', titel: 'Offene Posten', name: '04_Offene_Posten_zum_' + Z.bis + '.csv', zeilen: [KOPF, ...D.OP.map(zeile)], summe: D.sOP }];
