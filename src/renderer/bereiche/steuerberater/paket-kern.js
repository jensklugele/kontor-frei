// Steuerberater-Pakete finden und benennen, ohne Oberfläche: für den Kalender, das kleine Fenster und die Suche oben.
import { MONN } from './kern.js';

const zwei = n => String(n).padStart(2, '0');
export const monatWert = (h = new Date()) => h.getFullYear() + '-' + zwei(h.getMonth() + 1);
export const paketName = (art, wert) => (art === 'jahr' ? 'Ganzes Jahr ' + wert : MONN[Number(wert.slice(5)) - 1] + ' ' + wert.slice(0, 4));
/* Fester Platz im Ablageordner */
export const paketOrdner = (art, wert) => 'Steuerberater/' + String(wert).slice(0, 4) + '/' + (art === 'jahr' ? 'Jahr' : wert);
/* Ein Zeitraum, der noch nicht begonnen hat, hat kein Paket */
export const paketMoeglich = (art, wert, h = new Date()) => (art === 'jahr' ? Number(wert) <= h.getFullYear() : wert <= monatWert(h));
export function monatPlus(wert, n) { const [j, m] = wert.split('-').map(Number); return monatWert(new Date(j, m - 1 + n, 1)); }

const WORT = /^(csv|datev|steuerberater(in)?|steuerpakete?|steuer|finanzamt|pakete?|monatspakete?|jahrespakete?)$/;
const glatt = t => t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
const monatVon = t => { const g = glatt(t).replace(/\.$/, ''); return g.length < 3 ? 0 : MONN.findIndex(m => glatt(m.toLowerCase()).startsWith(g)) + 1; };

/* „CSV 2026“, „CSV Dezember“, „CSV 12/2026“, „CSV aktuell“, „DATEV 2026“. Ohne eines der Stichwörter gibt es keine Treffer. */
export function paketSuche(q, h = new Date()) {
  const teile = String(q || '').trim().toLowerCase().split(/[\s,;:]+/).filter(Boolean); if (!teile.some(t => WORT.test(t))) return [];
  const J = h.getFullYear(), M = h.getMonth() + 1; let jahr = 0, monat = 0, nurJahr = false;
  for (const t of teile) {
    let m;
    if (WORT.test(t)) { if (/^(datev|jahrespaket)/.test(t)) nurJahr = true; continue; }   // die DATEV-Datei liegt nur im Jahrespaket
    if (/^(monat|jahr|fuer|für|vom|der|die|das|ganzes|datei)$/.test(t)) { if (t === 'jahr' || t === 'ganzes') nurJahr = true; continue; }
    if (t === 'aktuell') { jahr = J; monat = M; }
    else if ((m = /^(\d{1,2})[./-](20\d{2})$/.exec(t))) { monat = +m[1]; jahr = +m[2]; } else if ((m = /^(20\d{2})[./-](\d{1,2})$/.exec(t))) { jahr = +m[1]; monat = +m[2]; }
    else if (/^20\d{2}$/.test(t)) jahr = +t; else if (/^(0?[1-9]|1[0-2])\.?$/.test(t)) monat = parseInt(t, 10); else if (monatVon(t)) monat = monatVon(t); else return [];
  }
  if (monat > 12) return [];
  const T = []; const dazu = (art, wert) => { if (paketMoeglich(art, wert, h) && !T.some(x => x.wert === wert)) T.push({ art, wert }); };
  if (monat) {
    const j = jahr || (monat <= M ? J : J - 1); dazu('monat', j + '-' + zwei(monat)); if (!jahr) dazu('monat', j - 1 + '-' + zwei(monat));
    if (nurJahr || jahr) dazu('jahr', String(j));
    if (nurJahr) T.reverse();
  } else {
    const j = jahr || J; dazu('jahr', String(j)); if (!nurJahr) for (let k = 12; k > 0; k--) dazu('monat', j + '-' + zwei(k)); else if (!jahr) dazu('jahr', String(J - 1));
  }
  return T.map(x => ({ ...x, name: paketName(x.art, x.wert) }));
}
