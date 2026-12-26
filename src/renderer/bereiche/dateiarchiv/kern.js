// Dateiarchiv ohne Oberfläche: Stand der Monatspakete, Nummernfolge mit fehlenden Nummern, Storno-Kette.
import { MONN } from '../steuerberater/kern.js';
import { nummerMuster, nummerBauen } from '../rechnungen/schreiben.js';

const zwei = n => String(n).padStart(2, '0');
const isoTag = d => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
export const istFest = i => !!i && !!i._festAm;                 // in Kontor festgeschrieben
export const istAlt = i => !!i && !i._festAm && i.status && i.status !== 'entwurf';   // übernommen (z. B. Sevdesk)
const jahrVon = i => String(i.jahr || String(i.datum || '').slice(0, 4));
const zeitZahl = v => { const n = new Date(v || 0).getTime(); return isNaN(n) ? 0 : n; };

export function jahre(liste, h = new Date()) {
  return [...new Set([String(h.getFullYear()), ...liste.filter(i => i.status && i.status !== 'entwurf').map(jahrVon)].filter(j => /^\d{4}$/.test(j)))].sort().reverse();
}

/* Letztes Speichern je Zeitraum (JJJJ-MM oder JJJJ) */
export function letztePakete(protokoll) {
  const m = new Map();
  for (const p of protokoll) { if (p.aktion !== 'Steuerberater-Paket') continue; const v = m.get(String(p.nr)); if (!v || zeitZahl(p.zeit) > zeitZahl(v.zeit)) m.set(String(p.nr), p); }
  return m;
}
/* Ein Zeitraum: Belege nach Rechnungsdatum; „neu“ = nach dem letzten Speichern festgeschrieben */
function stand(liste, pakete, wert, name, von, bis, h) {
  const heute = isoTag(h);
  const B = liste.filter(i => i.status && i.status !== 'entwurf' && String(i.datum).slice(0, 10) >= von && String(i.datum).slice(0, 10) <= bis);
  const p = pakete.get(wert) || null;
  const lage = von > heute ? 'spaeter' : bis > heute ? 'laeuft' : bis === heute ? 'letzterTag' : 'vorbei';
  const neu = p ? B.filter(i => i._festAm && zeitZahl(i._festAm) > zeitZahl(p.zeit)).length : 0;
  /* vor dem Ende des Zeitraums gespeichert: das Paket kann nicht vollständig sein */
  const zuFrueh = !!p && isoTag(new Date(p.zeit)) < bis;
  return { wert, name, von, bis, lage, belege: B.length, gespeichert: p ? p.zeit : null, neu, zuFrueh };
}
export function monatsliste(liste, protokoll, jahr, h = new Date()) {
  const P = letztePakete(protokoll);
  return MONN.map((name, k) => { const w = jahr + '-' + zwei(k + 1); return stand(liste, P, w, name, w + '-01', w + '-' + zwei(new Date(Number(jahr), k + 1, 0).getDate()), h); });
}
export const jahresstand = (liste, protokoll, jahr, h = new Date()) => stand(liste, letztePakete(protokoll), String(jahr), 'Ganzes Jahr ' + jahr, jahr + '-01-01', jahr + '-12-31', h);

/* Nummernfolge eines Jahres. Geprüft werden nur in Kontor festgeschriebene Nummern im eingestellten Format,
   und nur zwischen der ersten und der letzten. Übernommene Altrechnungen zählen nicht als Reihe. */
export function nummernfolge(liste, protokoll, jahr, firma = {}) {
  const J = String(jahr); const f = firma || {};
  const formate = [{ id: 'rechnung', titel: 'Rechnungen', fmt: f.nummernFormat || '{JAHR}-{NR}', storno: false }, { id: 'storno', titel: 'Stornorechnungen', fmt: f.stornoFormat || 'ST-{JAHR}-{NR}', storno: true }];
  const imJahr = liste.filter(i => jahrVon(i) === J); const fest = imJahr.filter(istFest); const zugeordnet = new Set();
  const geloescht = new Map(); const umbenannt = new Map(); let wechselGrund = '';
  for (const p of protokoll) {
    if (p.aktion === 'Entwurf gelöscht') geloescht.set(String(p.nr), p.zeit);
    const d = p.details || {};
    if (p.aktion === 'Entwurf umnummeriert' && d.alt) umbenannt.set(String(d.alt), String(p.nr));
    if (/^Nummernkreis/.test(p.aktion) && String(p.nr) === J) wechselGrund = String(d.grund || '');
  }
  const reihen = formate.map(F => {
    const re = nummerMuster(F.fmt, J); const mitMonat = /\{MONAT\}/.test(F.fmt);
    const text = i => (re.exec(String(i.nr)) || [])[1];
    const eintraege = fest.filter(i => (i.art === 'storno') === F.storno && text(i) != null)
      .map(i => ({ typ: 'beleg', i, n: Number(text(i)), stellen: text(i).length })).sort((a, b) => a.n - b.n || String(a.i.nr).localeCompare(String(b.i.nr), 'de', { numeric: true }));
    eintraege.forEach(e => zugeordnet.add(e.i.nr));
    const nachZahl = new Map(); for (const i of liste) { if (istFest(i)) continue; const t = text(i); if (t != null && !nachZahl.has(Number(t))) nachZahl.set(Number(t), i); }
    const name = n => (mitMonat ? 'laufende Nummer ' + n : nummerBauen(F.fmt, J, n));
    const erklaeren = n => {
      const i = nachZahl.get(n), nr = name(n);
      if (i && i.status === 'entwurf') return { art: 'entwurf', text: 'liegt noch als Entwurf', oeffnen: i.nr };
      if (i) return { art: 'alt', text: 'gehört zu einer übernommenen Altrechnung', oeffnen: i.nr };
      if (umbenannt.has(nr)) return { art: 'erklaert', text: 'Entwurf, umnummeriert in ' + umbenannt.get(nr) };
      if (geloescht.has(nr)) return { art: 'erklaert', text: 'nur ein Entwurf, vor dem Festschreiben gelöscht am ' + new Date(geloescht.get(nr)).toLocaleDateString('de-DE') };
      return { art: 'fehlt', text: 'fehlt, dazu steht nichts in Kontor' };
    };
    const zeilen = []; let vor = null;
    for (const e of eintraege) {
      if (vor && e.n > vor.n + 1) {
        if (e.stellen !== vor.stellen) zeilen.push({ typ: 'wechsel', text: 'Neuer Nummernkreis ab ' + e.i.nr + (wechselGrund ? '. Grund laut Protokoll: ' + wechselGrund : '') + '. Der Sprung davor wird nicht als Lücke gewertet.' });
        else if (e.n - vor.n - 1 > 200) zeilen.push({ typ: 'luecke', art: 'fehlt', nr: name(vor.n + 1) + ' bis ' + name(e.n - 1), anzahl: e.n - vor.n - 1, text: 'fehlen, dazu steht nichts in Kontor' });
        else for (let n = vor.n + 1; n < e.n; n++) zeilen.push({ typ: 'luecke', nr: name(n), anzahl: 1, ...erklaeren(n) });
      }
      zeilen.push(e); vor = e;
    }
    const z = art => zeilen.filter(x => x.typ === 'luecke' && x.art === art).reduce((s, x) => s + x.anzahl, 0);
    return { id: F.id, titel: F.titel, zeilen, belege: eintraege.length, fehlt: z('fehlt'), entwuerfe: z('entwurf'), erklaert: z('erklaert') + z('alt'), erste: eintraege.length ? eintraege[0].i.nr : '', letzte: vor ? vor.i.nr : '' };
  });
  const sort = (a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true });
  return { reihen, andere: fest.filter(i => !zugeordnet.has(i.nr)).sort(sort), alt: imJahr.filter(istAlt).sort(sort) };
}

/* Storno-Kette aus belegten Angaben: Bezug am Storno, Vermerk am Original, Protokoll, ausdrücklicher Satz auf der neuen Rechnung */
export function ketten(liste, protokoll) {
  const nach = new Map(liste.map(i => [String(i.nr), i])); const ersatz = new Map();
  const dazu = (alt, i) => { if (!i || i.art === 'storno' || String(i.nr) === alt) return; const L = ersatz.get(alt) || []; if (!L.some(x => x.nr === i.nr)) L.push(i); ersatz.set(alt, L); };
  for (const p of protokoll) { const a = (p.details || {}).ersetzt; if (a) dazu(String(a), nach.get(String(p.nr))); }
  const stornos = liste.filter(i => i.art === 'storno' && i.bezug);
  const originale = new Set([...stornos.map(s => String(s.bezug.nr || s.bezug)), ...liste.filter(i => i.status === 'storniert').map(i => String(i.nr))]);
  for (const i of liste) {
    const t = [i.quelle, i.hinweis, i.einleitung, i.betreff].filter(Boolean).join(' \n ');
    for (const m of t.matchAll(/(?:Ersatz für|ersetzt)(?:\s+(?:die|unsere|Ihre|Rechnung|Rechnungsnummer|Nummer|Nr\.?))*\s+([A-Za-z0-9][A-Za-z0-9._-]*[A-Za-z0-9])/gi)) if (originale.has(m[1])) dazu(m[1], i);
  }
  const K = new Map();
  for (const nr of originale) {
    const o = nach.get(nr) || null; const S = stornos.filter(s => String(s.bezug.nr || s.bezug) === nr);
    const s = S.find(istFest) || (o && nach.get(String(o.storniertDurch || ''))) || S[0] || null;
    const hinweise = [];
    if (!o) hinweise.push('Die stornierte Rechnung ' + nr + ' ist nicht in Kontor');
    if (!s) hinweise.push('Zur stornierten Rechnung liegt keine Stornorechnung vor');
    else if (s.status === 'entwurf') hinweise.push('Die Stornorechnung ist noch ein Entwurf');
    else if (o && o.status !== 'storniert') hinweise.push('Die alte Rechnung ist noch nicht als storniert gekennzeichnet');
    const kette = { original: o, originalNr: nr, storno: s, ersatz: ersatz.get(nr) || [], hinweise };
    K.set(nr, kette); S.forEach(x => K.set(String(x.nr), kette)); if (s) K.set(String(s.nr), kette); kette.ersatz.forEach(e => { if (!K.has(String(e.nr))) K.set(String(e.nr), kette); });
  }
  return K;
}
