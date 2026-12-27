// Bank: Kontoauszug (CSV im CAMT-Format oder CAMT.053-XML) lesen und Zahlungseingänge offenen Rechnungen zuordnen – Regeln 1:1 wie Kontor 2.2.4.
// Ohne Oberfläche, damit es getestet werden kann. Was davon ohne Nachfrage verbucht werden darf, entscheidet zahlbuch.js.
import { tabelle } from '../../kern/csv.js';

/* Leer oder unverständlich ergibt NaN, nie still 0. „1.500“ sind eintausendfünfhundert, „12,50-“ ist ein Abgang */
export function bankZahl(v) { v = String(v ?? '').trim().replace(/\s|€|EUR/g, ''); if (!v) return NaN; if (/^[\d.,]+-$/.test(v)) v = '-' + v.slice(0, -1); if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, ''); if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); return Number(v); }
export function bankDatum(v) {
  v = String(v || '').trim(); let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(v);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = /^(\d{4}-\d{2}-\d{2})/.exec(v); return m ? m[1] : '';
}
export function csvZeilen(t) {
  const k = t.split('\n')[0]; const d = (k.match(/;/g) || []).length >= (k.match(/,/g) || []).length ? ';' : ',';
  const R = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === d) { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); R.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); R.push(row); }
  return R.filter(r => r.some(x => String(x).trim()));
}

/* Kleiner XML-Leser für CAMT (wie getElementsByTagName/textContent, Namensraum-Präfixe erlaubt) */
const entity = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const text = s => entity(String(s).replace(/<[^>]*>/g, '')).trim();
const alle = (xml, tag) => { const re = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`, 'g'); const r = []; let m; while ((m = re.exec(xml))) r.push(m[1]); return r; };
const erstes = (xml, tag) => { const a = alle(xml, tag); return a.length ? a[0] : ''; };

export const istCamtXml = t => /<BkToCstmrStmt|camt\.05[234]/.test(t);

export function bankParse(t) {
  if (istCamtXml(t)) {
    return alle(t, 'Ntry').map(n => {
      const amt = Number(text(erstes(n, 'Amt'))); const cd = text(erstes(n, 'CdtDbtInd')); const dbtr = erstes(n, 'Dbtr');
      return { datum: bankDatum(text(erstes(n, 'BookgDt')) || text(erstes(n, 'ValDt'))), betrag: cd === 'DBIT' ? -amt : amt,
        zweck: alle(n, 'Ustrd').map(text).join(' '), name: dbtr ? text(erstes(dbtr, 'Nm')) : '', ...(/PDNG/.test(text(erstes(n, 'Sts'))) ? { vorgemerkt: true } : {}) };
    });
  }
  const R = csvZeilen(t);
  const hi = R.findIndex(r => r.some(c => /betrag/i.test(c)) && r.some(c => /verwendungszweck|zweck|buchungstext/i.test(c)));
  if (hi < 0) throw new Error('Spalten „Betrag“ und „Verwendungszweck“ nicht gefunden – bitte den Kontoauszug als CSV (CAMT-Format) oder CAMT.053-XML exportieren.');
  const H = R[hi].map(h => h.toLowerCase()); const col = re => H.findIndex(h => re.test(h));
  const cB = col(/^betrag|betrag \(eur\)|umsatz/), cZ = col(/verwendungszweck/) >= 0 ? col(/verwendungszweck/) : col(/zweck|buchungstext/),
    cD = col(/buchungstag|buchungsdatum|datum/), cN = col(/beg(ü|ue)nstigter|zahlungspflichtiger|auftraggeber|name/), cI = col(/^info$|status/);
  return R.slice(hi + 1).map(r => ({ datum: bankDatum(r[cD]), betrag: bankZahl(r[cB]), zweck: String(r[cZ] || '').replace(/\s+/g, ' ').trim(), name: cN >= 0 ? String(r[cN] || '').trim() : '', ...(cI >= 0 && /vorgemerkt/i.test(r[cI] || '') ? { vorgemerkt: true } : {}) }))
    .map(u => (isFinite(u.betrag) && u.datum ? u : { ...u, unlesbar: true }));
}

/* Konto (IBAN) und Zeitraum der Datei */
export function bankMeta(t, U) {
  let konto = ''; const m = /<(?:[\w-]+:)?IBAN>([A-Z]{2}\d{2}[A-Z0-9]{10,30})<\/(?:[\w-]+:)?IBAN>/.exec(t); if (m) konto = m[1];
  if (!konto && !istCamtXml(t)) {
    const R = csvZeilen(t); const hi = R.findIndex(r => r.some(c => /auftragskonto|^iban$|kontonummer.*auftrag/i.test(String(c).trim())));
    if (hi >= 0) { const ci = R[hi].findIndex(c => /auftragskonto|^iban$/i.test(String(c).trim())); const r = R[hi + 1]; if (r && ci >= 0) konto = String(r[ci] || '').replace(/\s/g, ''); }
  }
  const d = U.map(u => u.datum).filter(Boolean).sort(); return { konto, von: d[0] || '', bis: d[d.length - 1] || '' };
}

/* ---------- Doppelte Buchungen ----------
   Kontoauszüge überschneiden sich fast immer (z. B. drei Monate, danach noch einmal der Dezember). Jede gebuchte Zeile bekommt deshalb einen
   Fingerabdruck aus Tag, Betrag, Name und Zweck. Zwei wirklich gleiche Buchungen am selben Tag bleiben zwei (laufende Nummer).
   Vorgemerkte Umsätze sind noch nicht gebucht und kommen später noch einmal: Sie werden nie eingelesen. */
const glatt = t => String(t || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
const fnv = t => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export function abdruecke(U) { const n = new Map(); return U.map(u => { const k = [u.datum, Number(u.betrag).toFixed(2), glatt(u.name), glatt(u.zweck)].join('|'); const i = (n.get(k) || 0) + 1; n.set(k, i); return fnv(k + '|' + i); }); }
/* bekannt: Fingerabdrücke früherer Importe; zeitraeume: frühere Importe ohne Fingerabdrücke [{ von, bis }]. Deren letzter Tag gilt als unsicher (Export mitten am Tag) */
export function trennen(U, { bekannt = new Set(), zeitraeume = [] } = {}) {
  const gebucht = U.filter(u => !u.vorgemerkt), A = abdruecke(gebucht), neu = [], doppelt = [];
  gebucht.forEach((u, i) => { u.abdruck = A[i]; });
  gebucht.forEach((u, i) => (bekannt.has(A[i]) || zeitraeume.some(z => u.datum >= z.von && u.datum < z.bis) ? doppelt : neu).push(u));
  return { neu, doppelt, vorgemerkt: U.length - gebucht.length, abdruecke: A };
}
/* Buchungen als Tabelle, z. B. für die Steuerberatung: jede Buchung genau einmal */
export const alsCsv = U => tabelle([['Buchungstag', 'Name', 'Verwendungszweck', 'Betrag', 'Waehrung'], ...U.map(u => [String(u.datum).split('-').reverse().join('.'), u.name, u.zweck, Number(u.betrag).toFixed(2).replace('.', ','), 'EUR'])], { immer: true }) + '\r\n';

/* Steht die Rechnungsnummer im Text? Leerzeichen der Bank stören nicht, aber „2026-9001“ steckt nicht in „2026-90011“ */
export const nummerImText = (nr, t) => new RegExp('(^|[^0-9])' + String(nr).replace(/\s/g, '').split('').map(c => c.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('\\s?') + '(?![0-9])', 'i').test(t);
/* Eingang zu einer Rechnung, die schon bezahlt ist: nur zeigen, nicht noch einmal verbuchen */
export const schonBezahlt = (u, bezahlt) => (u.betrag > 0 ? bezahlt.find(i => nummerImText(i.nr, u.zweck + ' ' + u.name)) || null : null);

/* Zahlungseingang → offene Rechnung. offen: Liste offener/versendeter Rechnungen, calc: Rechenkern */
export function bankZuordnen(u, offen, calc) {
  if (!(u.betrag > 0)) return null;
  offen = offen.filter(i => i.art !== 'storno' && ['offen', 'versendet'].includes(i.status));
  let treffer = offen.filter(i => nummerImText(i.nr, u.zweck + ' ' + u.name)); let grund = 'Rechnungsnummer im Verwendungszweck';
  if (!treffer.length) {
    const kurz = offen.filter(i => { const m = /(\d+)$/.exec(i.nr); return m && new RegExp('(^|\\D)' + m[1] + '(\\D|$)').test(u.zweck) && Math.abs(calc(i).brutto - u.betrag) < 0.01; });
    if (kurz.length) { treffer = kurz; grund = 'Nummer und Betrag'; }
  }
  if (!treffer.length) {
    const b = offen.filter(i => { if (u.datum && i.datum && u.datum < String(i.datum).slice(0, 10)) return false; const c = calc(i);   // eine Zahlung vor dem Rechnungsdatum gehört nicht zu dieser Rechnung
      return Math.abs(c.brutto - u.betrag) < 0.01 || (i.abschlag && c.abschlag != null && Math.abs(c.abschlag - u.betrag) < 0.01); });
    if (b.length === 1) { treffer = b; grund = 'nur Betrag – bitte prüfen'; }
  }
  if (treffer.length !== 1) return null;
  const i = treffer[0], c = calc(i);
  const art = i.abschlag && c.abschlag != null && Math.abs(c.abschlag - u.betrag) < 0.01 ? 'abschlag' : Math.abs(c.brutto - u.betrag) < 0.01 ? 'voll' : 'teil';
  return { inv: i, grund, art };
}

/* Datei-Bytes → Text: UTF-8, bei Fehlern Windows-1252 (Sparkasse) */
export function dekodieren(buf) {
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes(String.fromCharCode(0xFFFD))) t = new TextDecoder('windows-1252').decode(buf);
  return t;
}
export async function sha256hex(t) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
