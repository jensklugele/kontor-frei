// Kundenkonto: reine Rechnung ohne Fenster und Datenbank. Aus Kontakten, Rechnungen und Objektakten wird je Haus ein Konto.
// Grundsatz: Es wird nichts erfunden. Was nicht im Vertrag steht oder nicht bekannt ist, bleibt leer und wird so angezeigt.

export const MAX_DATEI = 25 * 1024 * 1024;
/* Cent-Rundung wie im Rechenkern (ohne Gleitkomma-Rest, symmetrisch) */
export const rund = n => { const x = Number(n) || 0; return (x < 0 ? -1 : 1) * Math.round(Number((Math.abs(x) * 100).toPrecision(15))) / 100; };

/* Gleiches Haus, verschieden geschrieben: „Musterstr. 5 (Hof)“, „Musterstraße 5 – Reinigung“ und „Musterstrasse 5, Leipzig“ */
export function hausSchluessel(text) {
  return String(text || '').split(/\s+[–-]\s+/)[0].replace(/\([^)]*\)/g, ' ').split(',')[0].toLowerCase()
    .replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/str(asse|\.)?(?=[\s\d]|$)/g, 'str ').replace(/(\d)\s+([a-z])(?![a-z])/g, '$1$2').replace(/\s*([/+])\s*/g, '$1').replace(/[^a-z0-9/+-]+/g, ' ').trim();
}
export const hausName = text => String(text || '').split(/\s+[–-]\s+/)[0].replace(/\s*\([^)]*\)/g, '').trim();

const monateZwischen = (von, bis) => { const a = String(von || '').split('-').map(Number), b = String(bis || '').split('-').map(Number); return a.length < 3 || b.length < 3 ? 0 : (b[0] - a[0]) * 12 + b[1] - a[1] + 1; };
/* Eine Jahresrechnung in Monats- und Jahreszahlen */
export function rechnungZahlen(doc) {
  const satz = Number(doc.ustSatz ?? 19), P = (doc.positionen || []).filter(p => Number(p.ep) && Number(p.menge));
  const netto = rund(P.reduce((s, p) => s + rund(p.menge * p.ep), 0));
  const monate = Math.max(1, monateZwischen(doc.von, doc.bis) || Math.max(1, ...P.map(p => (/monat/i.test(p.einheit || '') ? Number(p.menge) : 1))));
  return { netto, brutto: rund(netto + rund(netto * satz / 100)), satz, monate, monat: rund(netto / monate), leistungen: P.map(p => ({ text: String(p.text || '').replace(/<[^>]+>/g, '').trim(), monat: rund(p.menge * p.ep / monate) })) };
}
const zaehlt = r => r.art === 'jahresrechnung' && r.status !== 'storniert';
export const jahrVon = r => Number(String(r.doc.von || r.doc.datum || '').slice(0, 4)) || Number(r.doc.jahr) || 0;
export const jahre = rechnungen => [...new Set(rechnungen.filter(zaehlt).map(jahrVon))].filter(Boolean).sort((a, b) => b - a);

/* Mehrere Jahresrechnungen für ein Haus: ein Entwurf zählt nur, wenn es vom selben Kunden für dasselbe Haus nichts Festgeschriebenes gibt */
export function geltendeRechnungen(liste) {
  const fest = new Set(liste.filter(r => r.status !== 'entwurf').map(r => String(r.doc.kdnr)));
  return { gilt: liste.filter(r => r.status !== 'entwurf' || !fest.has(String(r.doc.kdnr))), daneben: liste.filter(r => r.status === 'entwurf' && fest.has(String(r.doc.kdnr))) };
}

const ohneStrich = t => (/^\s*[–-]/.test(t || '') ? '' : String(t || ''));   // „– (direkt)“ heißt: keine Verwaltung

export function kontenBauen({ kunden = [], rechnungen = [], akten = [], jahr }) {
  const K = new Map(kunden.map(k => [String(k.kdnr), k])), H = new Map();
  const haus = (schluessel, titel) => { if (!H.has(schluessel)) H.set(schluessel, { id: schluessel, titel, kdnrn: new Set(), rechnungen: [], akte: null }); return H.get(schluessel); };
  const ALIAS = new Map();
  for (const a of akten) {
    const h = haus('akte:' + a.id, a.doc.titel || a.id); h.akte = a; h.id = String(a.id); [a.kdnr, ...(a.doc.kdnrn || [])].filter(Boolean).forEach(n => h.kdnrn.add(String(n)));
    for (const n of [a.doc.titel, a.id, ...(a.doc.namen || [])]) if (n) ALIAS.set(hausSchluessel(n), 'akte:' + a.id);
  }
  const finden = name => { const s = hausSchluessel(name); return s ? haus(ALIAS.get(s) || s, hausName(name)) : null; };
  for (const r of rechnungen) {
    const h = finden(r.doc.objekt || r.doc.objektadresse); if (!h) continue;
    h.rechnungen.push(r); if (zaehlt(r) && jahrVon(r) === jahr && r.doc.kdnr) h.kdnrn.add(String(r.doc.kdnr));
    if (!h.adresse && r.doc.objektadresse) h.adresse = r.doc.objektadresse;
  }
  for (const k of kunden) for (const o of k.objekte || []) { const h = finden(o); if (h && !h.kdnrn.size) h.kdnrn.add(String(k.kdnr)); }

  const O = [];
  for (const h of H.values()) {
    const d = (h.akte && h.akte.doc) || {}, { gilt, daneben } = geltendeRechnungen(h.rechnungen.filter(r => zaehlt(r) && jahrVon(r) === jahr));
    if (!h.akte && !h.kdnrn.size) continue;   // nur Einzelrechnungen ohne festen Kunden: kein festes Objekt
    const Z = gilt.map(r => ({ nr: r.nr, status: r.status, kdnr: String(r.doc.kdnr || ''), ...rechnungZahlen(r.doc) }));
    const erste = [...h.kdnrn], k = K.get(Z.length ? Z[0].kdnr : erste[0]) || K.get(erste[0]) || {};
    const v = d.vertrag || null, ausRechnung = Z.length > 0, vm = v && Number(v.monatNetto) > 0 ? Number(v.monatNetto) : null;
    const monat = ausRechnung ? rund(Z.reduce((s, z) => s + z.monat, 0)) : vm, satz = ausRechnung ? Z[0].satz : 19;
    const o = {
      id: h.id, titel: d.titel || h.titel, adresse: d.adresse || h.adresse || '', lat: d.lat || null, lon: d.lon || null, lageGenau: d.lageGenau !== false,
      akte: h.akte, kdnr: String(k.kdnr || erste[0] || ''), kdnrn: erste, kunde: k.name || '', verwaltung: ohneStrich(d.verwaltung || k.verwaltung),
      ansprechpartner: d.ansprechpartner || '', telefon: d.telefon || k.telefon || '', email: d.email || k.email || '', web: d.web || k.web || '', hinweis: k.hinweis || '',
      vertrag: v, vertragMonat: vm, punkte: d.punkte || [], dateien: d.dateien || [], stunden: Number(d.stundenMonat) > 0 ? Number(d.stundenMonat) : null,
      quelle: ausRechnung ? 'rechnung' : vm ? 'vertrag' : null, zahlen: Z, daneben: daneben.map(r => r.nr),
      leistungen: ausRechnung ? Z.flatMap(z => z.leistungen) : ((v && v.leistungen) || []).map(l => ({ text: l.text, monat: Number(l.monat) || null })),
      monatNetto: monat, monatBrutto: monat == null ? null : rund(monat * (1 + satz / 100)),
      jahrNetto: ausRechnung ? rund(Z.reduce((s, z) => s + z.netto, 0)) : null, jahrBrutto: ausRechnung ? rund(Z.reduce((s, z) => s + z.brutto, 0)) : null,
      rechnungen: h.rechnungen
    };
    o.jeStunde = o.stunden && monat ? rund(monat / o.stunden) : null;
    o.abweichung = ausRechnung && vm && Math.abs(monat - vm) >= .01 ? rund(monat - vm) : null;
    o.abweichungProzent = o.abweichung == null ? null : rund(o.abweichung / vm * 100);
    o.erklaert = o.abweichung > 0 && o.abweichungProzent <= 5.05 && v.preisanpassung === 'ja';   // Erhöhung bis 5 %, die der Vertrag erlaubt
    o.bewertung = bewerten(v);
    O.push(o);
  }
  [...O].filter(o => o.monatNetto).sort((a, b) => b.monatNetto - a.monatNetto).forEach((o, i) => { o.rang = i + 1; });
  return O.sort((a, b) => (a.rang || 1e6) - (b.rang || 1e6) || a.titel.localeCompare(b.titel, 'de', { numeric: true }));
}

/* ---- Vertragsmerkmale. Offen gelegte Regel, kein Urteil über den Gewinn: Kosten und Stunden kennt Kontor nicht. ---- */
export const REGELN = [
  { k: 'unterschrift', name: 'Unterschriften', gut: 'von beiden Seiten unterschrieben', schwach: 'es fehlt eine Unterschrift' },
  { k: 'winter', name: 'Winterdienst', gut: 'wird je Einsatz oder mit Bereitschaft bezahlt', schwach: 'pauschal enthalten, viel Schnee geht auf deine Kosten' },
  { k: 'preisanpassung', name: 'Preisanpassung', gut: 'im Vertrag geregelt', schwach: 'nicht geregelt oder Festpreis, Erhöhung nur mit Zustimmung' },
  { k: 'kuendigung', name: 'Kündigungsfrist', gut: '3 Monate oder länger, das gibt Planung', schwach: 'kürzer als 3 Monate' },
  { k: 'extras', name: 'Material und Zusatzarbeiten', gut: 'werden extra bezahlt', schwach: 'sind im Preis enthalten' }
];
export function merkmale(v) {
  const M = {};
  if (!v || !v.vorhanden) return M;
  if (v.unterschrift) M.unterschrift = v.unterschrift === 'beide' ? 'gut' : 'schwach';
  if (v.winter && v.winter !== 'keiner') M.winter = v.winter === 'pauschal' ? 'schwach' : 'gut';
  if (v.winter === 'keiner') M.winter = 'entfaellt';
  if (v.preisanpassung) M.preisanpassung = v.preisanpassung === 'ja' ? 'gut' : 'schwach';
  if (Number(v.kuendigungMonate) > 0) M.kuendigung = Number(v.kuendigungMonate) >= 3 ? 'gut' : 'schwach';
  if (v.extras) M.extras = v.extras === 'extra' ? 'gut' : 'schwach';
  return M;
}
export function bewerten(v) {
  if (!v || !v.vorhanden) return { stufe: 'ohne', text: 'Kein Vertrag hinterlegt', liste: [] };
  const M = merkmale(v), liste = REGELN.map(r => ({ ...r, stand: M[r.k] || 'offen' }));
  const gut = liste.filter(x => x.stand === 'gut').length, schwach = liste.filter(x => x.stand === 'schwach').length, offen = liste.filter(x => x.stand === 'offen').length;
  if (offen >= 3) return { stufe: 'offen', text: 'Zu wenig bekannt', liste, gut, schwach, offen };
  if (schwach === 0) return { stufe: 'stark', text: 'Guter Vertrag', liste, gut, schwach, offen };
  if (schwach === 1) return { stufe: 'solide', text: 'Ordentlicher Vertrag', liste, gut, schwach, offen };
  return { stufe: 'schwach', text: 'Vertrag nachbessern', liste, gut, schwach, offen };
}
export const REGELTEXT = 'Gezählt werden fünf Merkmale im Vertrag. Kein schwacher Punkt: guter Vertrag. Ein schwacher Punkt: ordentlich. Ab zwei: nachbessern. Sind drei oder mehr nicht bekannt, gibt es kein Urteil. Die Einnahmen stehen extra als Rang daneben. Ob ein Objekt Gewinn bringt, weiß Kontor erst, wenn du die Stunden im Monat einträgst.';

/* Letzter Tag, an dem man zum Vertragsende noch kündigen kann (nur bei festem Ende) */
export function kuendigenBis(v) {
  if (!v || !/^\d{4}-\d\d-\d\d$/.test(v.ende || '') || !(Number(v.kuendigungMonate) > 0)) return null;
  const [j, m, t] = v.ende.split('-').map(Number), n = Number(v.kuendigungMonate), letzter = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const amEnde = t === letzter(j, m); let y = j, mo = m - n; while (mo < 1) { mo += 12; y--; }
  return `${y}-${String(mo).padStart(2, '0')}-${String(amEnde ? letzter(y, mo) : Math.min(t, letzter(y, mo))).padStart(2, '0')}`;
}

export function summen(O) {
  const B = O.filter(o => o.quelle === 'rechnung'), s = k => rund(B.reduce((a, o) => a + (o[k] || 0), 0));
  return { objekte: B.length, monatNetto: s('monatNetto'), monatBrutto: s('monatBrutto'), jahrNetto: s('jahrNetto'), jahrBrutto: s('jahrBrutto'), mitVertrag: O.filter(o => o.vertrag && o.vertrag.vorhanden).length, nurVertrag: O.filter(o => o.quelle === 'vertrag').length, auffaellig: O.filter(istAuffaellig).length };
}
export const istAuffaellig = o => o.punkte.length > 0 || (o.abweichung != null && !o.erklaert) || o.quelle === 'vertrag';
export function verwaltungen(O) {
  const V = new Map();
  for (const o of O) { const n = o.verwaltung || o.kunde || 'Ohne Verwaltung', s = n.toLowerCase().replace(/[^a-zäöüß0-9]/g, ''); if (!V.has(s)) V.set(s, { name: n, objekte: [], telefone: new Set(), mails: new Set(), personen: new Set(), monatNetto: 0 });
    const v = V.get(s); v.objekte.push(o); if (o.quelle === 'rechnung') v.monatNetto = rund(v.monatNetto + o.monatNetto); if (o.telefon) v.telefone.add(o.telefon); String(o.email || '').split(/[,;\s]+/).filter(x => x.includes('@')).forEach(x => v.mails.add(x)); if (o.ansprechpartner) v.personen.add(o.ansprechpartner); }
  return [...V.values()].map(v => ({ ...v, telefone: [...v.telefone], mails: [...v.mails], personen: [...v.personen] })).sort((a, b) => b.monatNetto - a.monatNetto || a.name.localeCompare(b.name, 'de'));
}
export function filtern(O, { q = '', nur = '', ordnung = 'rang' } = {}) {
  const T = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const L = O.filter(o => { const t = [o.titel, o.adresse, o.kunde, o.kdnrn.join(' '), o.verwaltung, o.ansprechpartner, o.telefon, o.email].join(' ').toLowerCase(); return T.every(x => t.includes(x)); })
    .filter(o => (nur === 'vertrag' ? o.vertrag && o.vertrag.vorhanden : nur === 'ohne' ? !(o.vertrag && o.vertrag.vorhanden) : nur === 'punkte' ? istAuffaellig(o) : nur === 'fest' ? o.quelle : true));
  const S = { rang: (a, b) => (a.rang || 1e6) - (b.rang || 1e6), name: () => 0, verwaltung: (a, b) => (a.verwaltung || a.kunde).localeCompare(b.verwaltung || b.kunde, 'de'), stunde: (a, b) => (b.jeStunde || 0) - (a.jeStunde || 0) };
  return L.sort((a, b) => S[ordnung](a, b) || a.titel.localeCompare(b.titel, 'de', { numeric: true }));
}

/* ---- Dateien ---- */
export const TYPEN = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', txt: 'text/plain' };
export const endung = name => (String(name).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
export function dateiPruefen({ name, size }) {
  if (/^(~\$|\.|thumbs\.db$|desktop\.ini$)/i.test(name)) return 'Hilfsdatei';
  if (!TYPEN[endung(name)]) return 'Dateiart nicht vorgesehen';
  if (!size) return 'leere Datei';
  return size > MAX_DATEI ? 'größer als 25 MB' : '';
}
export const istVorlage = pfad => /(^|\/)[^/]*(entw[uü]rf|vorlage)[^/]*\//i.test(String(pfad).normalize('NFC'));
export async function pruefsumme(bytes) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join(''); }
/* Ausgesuchte Dateien sortieren: schon ausgewertet, noch nicht ausgewertet, schon da, nicht brauchbar */
export function dateienZuordnen(liste, akten, vorhanden) {
  const W = new Map(); for (const a of akten) for (const d of a.doc.dateien || []) W.set(d.sha256, { objekt: a.id, titel: a.doc.titel || a.id, art: d.art || 'Vertrag' });
  const da = new Set(vorhanden), neu = new Set();
  return liste.map(d => { const z = W.get(d.sha256); const doppelt = d.sha256 && neu.has(d.sha256); if (d.sha256) neu.add(d.sha256);
    return { ...d, zu: z || null, stand: d.fehler ? 'geht nicht' : da.has(d.sha256) ? 'schon da' : doppelt ? 'doppelt' : z ? 'ausgewertet' : 'offen' }; });
}
/* Vorbereitete Auswertung (JSON-Datei, liegt nie im Programm) */
export function auswertungLesen(text) {
  let j; try { j = JSON.parse(text); } catch (e) { throw new Error('Das ist keine Auswertungsdatei.'); }
  if (!j || j.format !== 'kontor-kundenkonto' || !Array.isArray(j.akten)) throw new Error('Das ist keine Auswertungsdatei für das Kundenkonto.');
  for (const a of j.akten) if (!a || !a.id || typeof a.doc !== 'object') throw new Error('Die Auswertungsdatei ist unvollständig.');
  return j;
}
