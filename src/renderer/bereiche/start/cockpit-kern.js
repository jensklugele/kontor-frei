// Startseite (Cockpit) – reine Rechenfunktionen, ohne Oberfläche (getestet in tests/cockpit.test.mjs).
// Inhalte wie in Kontor 2.2.4: Begrüßung, Uhr/KW, Zu erledigen, Zuletzt bearbeitet, Meilensteine, Zeitkonto.

export const MED = [
  { id: 'r1', art: 'anzahl', ziel: 1, name: 'Erster Taler', txt: 'Die erste Rechnung festgeschrieben.', stufe: 'bronze', sym: '1' },
  { id: 'r10', art: 'anzahl', ziel: 10, name: 'Kupferkassierer', txt: '10 Rechnungen festgeschrieben.', stufe: 'bronze', sym: '10' },
  { id: 'r25', art: 'anzahl', ziel: 25, name: 'Silberling', txt: '25 Rechnungen festgeschrieben.', stufe: 'silber', sym: '25' },
  { id: 'r50', art: 'anzahl', ziel: 50, name: 'Goldene Quittung', txt: '50 Rechnungen festgeschrieben.', stufe: 'gold', sym: '50' },
  { id: 'r100', art: 'anzahl', ziel: 100, name: 'Hunderter-Held', txt: '100 Rechnungen festgeschrieben.', stufe: 'gold', sym: '100' },
  { id: 'r200', art: 'anzahl', ziel: 200, name: 'Belegbaron', txt: '200 Rechnungen festgeschrieben.', stufe: 'platin', sym: '200' },
  { id: 'r300', art: 'anzahl', ziel: 300, name: 'Rechnungsritter', txt: '300 Rechnungen festgeschrieben.', stufe: 'platin', sym: '300' },
  { id: 'r500', art: 'anzahl', ziel: 500, name: 'Meister der Mahnfreiheit', txt: '500 Rechnungen festgeschrieben.', stufe: 'diamant', sym: '500' },
  { id: 'r1000', art: 'anzahl', ziel: 1000, name: 'Tausendsassa', txt: '1.000 Rechnungen festgeschrieben.', stufe: 'diamant', sym: '1T' },
  { id: 'u10', art: 'umsatz', ziel: 10000, name: 'Zehntausender', txt: '10.000 € Umsatz (netto) festgeschrieben.', stufe: 'bronze', sym: '10k' },
  { id: 'u50', art: 'umsatz', ziel: 50000, name: 'Goldgrube', txt: '50.000 € Umsatz (netto).', stufe: 'silber', sym: '50k' },
  { id: 'u100', art: 'umsatz', ziel: 100000, name: 'Sechsstellig', txt: '100.000 € Umsatz (netto).', stufe: 'gold', sym: '100k' },
  { id: 'u250', art: 'umsatz', ziel: 250000, name: 'Viertelmillionär', txt: '250.000 € Umsatz (netto).', stufe: 'platin', sym: '¼M' },
  { id: 'u500', art: 'umsatz', ziel: 500000, name: 'Halbe Million', txt: '500.000 € Umsatz (netto).', stufe: 'platin', sym: '½M' },
  { id: 'u1000', art: 'umsatz', ziel: 1000000, name: 'Umsatz-Millionär', txt: '1.000.000 € Umsatz (netto).', stufe: 'diamant', sym: '1M' },
  { id: 'j100', art: 'jahr', ziel: 100000, name: 'Jahres-Ass', txt: '100.000 € Umsatz (netto) in einem Kalenderjahr.', stufe: 'gold', sym: 'J' }
];

/* Für Meilensteine zählen festgeschriebene Rechnungen (auch Archiv), keine Entwürfe, Stornos oder stornierten */
export const festgeschrieben = L => L.filter(i => i.status && i.status !== 'entwurf' && i.status !== 'storniert' && i.art !== 'storno');

export function medStand(L, alt = {}, calc) {
  const F = festgeschrieben(L); const pj = {};
  F.forEach(i => { const j = String(i.jahr || String(i.datum || '').slice(0, 4)); pj[j] = (pj[j] || 0) + calc(i).netto; });
  const jahreR = new Set(Object.keys(pj));
  Object.entries(alt || {}).forEach(([j, v]) => { if (Number(v) > 0 && !pj[j]) pj[j] = Number(v); });
  const umsatz = Object.values(pj).reduce((s, v) => s + v, 0);
  return { anzahl: F.length, umsatz, jahr: Math.max(0, ...Object.values(pj)), pj, jahreR };
}
export const medWert = (m, st) => (m.art === 'anzahl' ? st.anzahl : m.art === 'umsatz' ? st.umsatz : st.jahr);
export const medErreicht = st => MED.filter(m => medWert(m, st) >= m.ziel).map(m => m.id);
/* Neu erreichte Medaillen gegenüber den schon gesehenen (beim allerersten Mal: keine Feier) */
export const medNeu = (st, gesehen) => (Array.isArray(gesehen) ? medErreicht(st).filter(id => !gesehen.includes(id)) : []);

export function zuErledigen(L, { druckOffen = 0, istPost = () => false } = {}) {
  return {
    entwuerfe: L.filter(i => i.status === 'entwurf').length,
    unversendet: L.filter(i => i.status === 'offen' && i.art !== 'storno').length,
    post: L.filter(i => istPost(i) && i.status === 'versendet').length,
    druckOffen
  };
}

const wann = i => String(i.versendetAm || i._festAm || (i.festgeschrieben && i.festgeschrieben.am) || i.geaendert || i.datum || '');
export const zuletzt = (L, n = 6) => [...L].sort((a, b) => wann(b).localeCompare(wann(a))).slice(0, n);

export const gruss = h => (h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend');
export function kw(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7);
}

/* Zeitkonto */
export const hms = x => { x = Math.max(0, Math.floor(x)); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = x % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
export const hm = x => { x = Math.max(0, Math.round(x / 60)); return Math.floor(x / 60) + ' h ' + String(x % 60).padStart(2, '0') + ' min'; };
export const dez = x => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
const tagDe = s => new Date(s).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
const uhrDe = s => (s ? new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : 'läuft');
export const monate = E => [...new Set(E.map(e => String(e.start).slice(0, 7)))].sort().reverse();
export function zeitkontoMonat(E, mon) {
  const M = E.filter(e => String(e.start).slice(0, 7) === mon); const T = {};
  M.forEach(e => { const d = tagDe(e.start); (T[d] = T[d] || []).push(e); });
  const ges = M.reduce((s, e) => s + Number(e.sek || 0), 0); const tage = Object.keys(T).length;
  return { M, T, ges, tage, schnitt: tage ? ges / tage : 0 };
}
export function zeitkontoCsv(M) {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const z = [['Datum', 'Beginn', 'Ende', 'Dauer (hh:mm:ss)', 'Stunden (dezimal)', 'Art']]
    .concat([...M].sort((a, b) => String(a.start).localeCompare(String(b.start))).map(e => [tagDe(e.start), uhrDe(e.start), uhrDe(e.ende), hms(e.sek), dez(Number(e.sek || 0) / 3600), e.quelle || '']));
  return '\ufeff' + z.map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
}
export { uhrDe, tagDe };
