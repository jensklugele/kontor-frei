// Diktat → Rechnungsentwurf, ohne Internet und ohne KI-Dienst: feste Regeln, die Kunde, Objekt und Positionen aus dem Text erkennen.
// Kunde/Objekt über die Kontakte, Leistungen über Produkte und feste Sätze (Stundensätze, Anfahrt …). Was nicht sicher erkannt wird, landet als Hinweis.
import { positionAusProdukt, kat } from '../rechnungen/schreiben.js';
import { positionAusSatz, saetzeVon } from '../rechnungen/saetze.js';

const ZAHLEN = { ein: 1, eine: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, halb: 0.5, halbe: 0.5, anderthalb: 1.5, eineinhalb: 1.5 };
export const norm = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9,. ]/g, ' ').replace(/\s+/g, ' ').trim();

/* „zweieinhalb“, „2,5“, „drei“ → Zahl */
export function zahlWort(w) {
  const s = norm(w).replace(/\s/g, '');
  if (/^\d+([.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  const m = /^(\w+?)einhalb$/.exec(s); if (m && ZAHLEN[m[1]] != null) return ZAHLEN[m[1]] + 0.5;
  const z = ZAHLEN[s] ?? ZAHLEN[w]; return z != null ? z : null;
}

/* Menge + Einheit am Anfang/irgendwo im Teil: „drei Stunden“, „2,5 Std“, „eine halbe Stunde“ */
function stunden(teil) {
  const t = norm(teil);
  if (/\b(eine )?halbe stunde\b/.test(t)) return 0.5;
  const m = /\b([\w,.]+(?: ?einhalb)?)\s*(?:stunden|stunde|std)\b/.exec(t); if (!m) return null;
  return zahlWort(m[1]);
}
const tausender = t => String(t || '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2');   // „1.500 Euro“ sind eintausendfünfhundert
const euro = teil => { const m = /(\d+(?:[.,]\d{1,2})?)\s*(?:euro|eur|€)/i.exec(tausender(teil)); return m ? Number(m[1].replace(',', '.')) : null; };
const woerter = t => norm(t).split(' ').filter(w => w.length > 3);
function aehnlich(a, b) { const A = woerter(a), B = woerter(b); if (!A.length || !B.length) return 0; let n = 0; for (const x of A) if (B.some(y => y.startsWith(x.slice(0, 6)) || x.startsWith(y.slice(0, 6)))) n++; return n / Math.min(A.length, B.length); }

/* Steht der Name genau so im Text? Ganze Wörter und ganze Hausnummern: „Parkstraße 1“ steckt nicht in „Parkstraße 12“. */
const flach = x => norm(String(x || '').replace(/str\.?(?=\s|$)/gi, 'straße')).replace(/[.,]/g, ' ').replace(/\b(\d+) ([a-z])\b/g, '$1$2').replace(/\s+/g, ' ').trim();
const enthaelt = (t, n) => !!n && (' ' + t + ' ').includes(' ' + n + ' ');
/* Hausnummer in Name/Objekt gegen den Text: 'gleich', 'fremd' (dieselbe Straße, andere Nummer), 'fehlt' (Straße ohne Nummer genannt), '' (Name hat keine Nummer) */
function hausnummer(name, t) {
  const m = /([a-z]{4,}(?: (?:strasse|str|weg|platz|allee))?) (\d{1,4}[a-z]?)\b/.exec(flach(name)); if (!m) return '';
  if (enthaelt(t, m[2])) { if (enthaelt(t, m[1] + ' ' + m[2])) return 'gleich'; }
  const i = (' ' + t + ' ').indexOf(' ' + m[1] + ' '); if (i < 0) return 'fehlt';
  return /^\d{1,4}[a-z]?\b/.test((t + ' ').slice(i + m[1].length + 1).trim()) ? 'fremd' : 'fehlt';
}

/* Alle passenden Kunden, bester zuerst: { kunde, objekt, p, genau }. genau = Name oder Objekt steht vollständig im Text. */
export function kundenRang(text, kunden) {
  const t = flach(text); const aus = [];
  for (const k of kunden) {
    let p = 0; let obj = '', genau = false, voll = false, name = false;
    for (const o of k.objekte || []) {
      const n = flach(o); if (!n) continue;
      if (enthaelt(t, n)) { p += 3 + n.length / 20; obj = o; genau = voll = true; }
      else if (hausnummer(o, t) !== 'fremd' && aehnlich(o, text) >= 0.99 && woerter(o).length) { p += 1; obj = obj || o; }
    }
    const n = flach(k.name);
    if (enthaelt(t, n)) { p += 3; genau = voll = name = true; }
    else { const h = hausnummer(k.name, t); if (h !== 'fremd') { const ae = aehnlich(k.name, text); p += ae * 1.5; if (ae >= 0.99 && h !== 'fehlt') genau = true; if (h === 'gleich') voll = true; } }
    if (k.verwaltung && enthaelt(t, flach(k.verwaltung))) p += 1.5;
    if (p > 0) aus.push({ kunde: k, objekt: obj, p, genau, voll, name });
  }
  return aus.sort((a, b) => (b.name - a.name) || b.p - a.p);   // wer mit vollem Namen genannt ist, steht vor dem, der das Haus nur als Objekt führt
}

/* Kunde nur, wenn er sicher ist: genau genannt und kein zweiter, der fast genauso gut passt (auch keine doppelten Kontakte mit demselben Namen).
   Sonst kunde = null und vorschlaege = wer in Frage kommt. Lieber nachfragen als den falschen Kunden nehmen. */
export function kundeFinden(text, kunden) {
  const rang = kundenRang(text, kunden).filter(r => r.p >= 1.5); const b = rang[0];
  if (!b) return { kunde: null, objekt: '', vorschlaege: [] };
  const nb = flach(b.kunde.name);
  const zweite = rang.slice(1).filter(r => { const n = flach(r.kunde.name); return (b.name ? r.name : b.voll ? r.voll : r.p >= b.p * 0.6) || (nb && n && (n.startsWith(nb) || nb.startsWith(n))); });
  const sicher = b.genau && !zweite.length;
  return { kunde: sicher ? b.kunde : null, objekt: sicher ? b.objekt : '', vorschlaege: sicher ? [] : [b, ...zweite.filter(r => r !== b)].slice(0, 8).map(r => r.kunde) };
}

/* Text in Leistungsteile zerlegen: Kommas, Punkte, „und dann“; Kunden-/Objektangaben werden übersprungen */
export function teile(text) {
  return String(text || '').replace(/str\.(?=\s|$)/gi, m => (m[0] === 'S' ? 'Straße' : 'straße')).split(/\n|;|,(?!\d)|(?<!\d\.\d{1,2})\.(?!\d)|\bund dann\b|\bdanach\b/i).map(s => s.trim()).filter(Boolean)
    .filter(s => !/^(rechnung|neue rechnung)\b.*\b(an|fuer|für)\b/i.test(s) && !/^(objekt|kunde|fuer|für|an)\s/i.test(s));
}

/* Eine Notiz kann eine Liste sein („1. …“, „- …“). Zeilen wie „Heizung entstört, Parkstraße 7: 1x Anfahrt, 1 Stunde“
   behalten den Teil vor dem Doppelpunkt als Beschreibung. liefert [{ kopf, rest }] */
export function zeilen(text) {
  return String(text || '').split(/\n+/).map(z => z.replace(/^\s*(?:\d{1,2}[.)]|[-•*])(?:\s+|$)/, '').replace(/^rechnung:?\s*$/i, '').trim()).filter(Boolean).map(z => {
    const m = /^(.{4,}?):\s+(.+)$/.exec(z);
    return m && !/^(rechnung|kunde|objekt)\b/i.test(m[1]) && /stunde|\bstd|fahrt|euro|€|\d+\s*x\s/i.test(m[2]) ? { kopf: m[1].trim(), rest: m[2] } : { kopf: '', rest: z };
  });
}

/* Hauptfunktion. vorgabe = Kunde steht schon fest (Notiz, Auswahl): dann wird im Text kein anderer mehr gesucht.
   liefert { E: Teilrechnung (kdnr, empfaenger, email, objekt, positionen), hinweise } */
export function auswerten(text, { kunden = [], produkte = [], firma = {}, vorgabe = null }) {
  const hinweise = []; const S = saetzeVon(firma);
  const f = kundeFinden(text, vorgabe ? [vorgabe] : kunden);
  const kunde = vorgabe || f.kunde, vorschlaege = vorgabe ? [] : f.vorschlaege, objekt = f.objekt;
  if (!kunde) hinweise.push(vorschlaege.length > 1 ? `Kunde nicht eindeutig: ${vorschlaege.length} Kontakte passen. Kontor fragt vor dem Entwurf nach.` : 'Kunde nicht eindeutig erkannt. Kontor fragt vor dem Entwurf nach.');
  /* Stundensatz: der zum Text passt, sonst der allgemeine, sonst der einzige. Bei mehreren ohne Treffer bleibt der Preis offen statt falsch. */
  const saetzeStd = [...S.filter(s => s.art === 'stunde').map(s => ({ t: s.text, neu: () => positionAusSatz(s) })), ...produkte.filter(p => /std/i.test(p.einheit || '') || /stunde/i.test(p.text || '')).map(p => ({ t: p.text, neu: () => positionAusProdukt(p) }))];
  const stundePos = t => {
    let best = null, bp = 0.5; for (const x of saetzeStd) { const a = aehnlich(x.t, t); if (a > bp) { bp = a; best = x; } }
    const x = best || saetzeStd.find(y => /^(arbeitsstunde|stunde|stundensatz|arbeitszeit|hausmeisterstunde)$/i.test(String(y.t || '').trim())) || saetzeStd.find(y => /arbeitsstunde|stundensatz|arbeitszeit|hausmeister/i.test(y.t || '')) || (saetzeStd.length === 1 ? saetzeStd[0] : null);
    return x ? x.neu() : { text: 'Arbeitsstunde', menge: 1, einheit: 'Std.', ep: 0, material: false, art: 'arbeit' };
  };
  const fahrtSatz = S.find(s => s.art === 'pauschale' && /fahrt/i.test(s.text)); const fahrtProdukt = produkte.find(p => /fahrt/i.test(p.text || ''));
  const positionen = [];
  for (const { kopf, rest } of zeilen(text)) { const ab = positionen.length;
  for (const teil of teile(rest)) {
    const n = norm(teil);
    /* Reine Nennung von Kunde/Objekt ist keine Leistung; steht mehr dabei („Parkstraße 12 Licht getauscht“), bleibt die Zeile */
    if (kunde) { let u = ' ' + flach(teil) + ' '; const vor = u;
      for (const w of [kunde.name, objekt]) if (flach(w)) u = u.replace(' ' + flach(w) + ' ', ' ');
      if (u !== vor && !u.replace(/ (?=\S)/g, '  ').replace(/ (rechnung|entwurf|an|fuer|bei|in|im|der|die|das|objekt|kunde|weg|heute|gestern) /g, ' ').trim()) continue; }
    if (/\b(an|ab)\s*(und|\/)?\s*abfahrt|anfahrt|fahrtkosten/.test(n)) {
      const p = fahrtSatz ? positionAusSatz(fahrtSatz) : fahrtProdukt ? positionAusProdukt(fahrtProdukt) : { text: 'An- und Abfahrt', menge: 1, einheit: 'pauschal', ep: 0, material: false, art: 'fahrt' };
      const mal = /\b(\d{1,2})\s*x\s*(?:an|fahrt)/.exec(n); if (mal) p.menge = Number(mal[1]);
      const fp = euro(teil); if (fp != null && stunden(teil) == null) p.ep = fp;   // genannter Preis geht vor
      positionen.push(p);
      const ohne = n.replace(/\ban (und )?abfahrt\w*|\b(ab|an)fahrt\w*|\bfahrtkosten\b/g, ' | ');
      if (!/\b(und|plus|sowie|mit|dann|noch|arbeit\w*)\b.*\b(stunden?|std)\b|\b(stunden?|std)\b.*\b(und|plus|sowie|arbeit\w*)\b/.test(ohne)) continue;   // „Anfahrt und 2 Stunden“: die Stunden kommen auch noch
    }
    const h = stunden(teil);
    if (h != null && /arbeit|stunde|std/.test(n)) {
      const p = stundePos(kopf + ' ' + teil);
      p.menge = h; positionen.push(p); continue;
    }
    const e = euro(teil);
    let bestP = null, bp = 0; for (const pr of produkte) { const a = aehnlich(pr.text, teil); if (a > bp) { bp = a; bestP = pr; } }
    let p;
    if (bestP && bp >= 0.5) p = positionAusProdukt(bestP);
    else p = { text: tausender(teil).replace(/\s*\d+(?:[.,]\d{1,2})?\s*(?:euro|eur|€)\s*$/i, '').replace(/\s*\(?(?:bitte )?abrechnen\)?\s*$/i, '').replace(/^./, c => c.toUpperCase()), menge: 1, einheit: 'pauschal', ep: 0, kategorie: kat(teil) };
    if (/material|kleinteile|duebel|dübel|schrauben/i.test(teil)) { p.material = true; p.kategorie = 'Material'; }
    const mz = /^(\d+(?:[.,]\d+)?|\w+)\s+(?:stueck|stück|stk)\b/i.exec(teil); if (mz && zahlWort(mz[1]) != null) { p.menge = zahlWort(mz[1]); p.einheit = 'Stk.'; }
    if (e != null) p.ep = e;
    if (p.text) positionen.push(p);
  }
    if (kopf) { const neu = positionen.slice(ab), std = neu.find(p => p.einheit === 'Std.'); const K = kopf.replace(/^./, c => c.toUpperCase());
      if (std) std.text = K; else positionen.splice(ab, 0, { text: K, menge: 1, einheit: 'pauschal', ep: 0, kategorie: kat(kopf) }); }
  }
  positionen.forEach((p, i) => { if (!(Number(p.ep) > 0)) hinweise.push('Preis fehlt bei Position ' + (i + 1) + ' (' + p.text + ')'); });
  if (!positionen.length) hinweise.push('Keine Leistungen erkannt.');
  const E = { positionen, objekt: objekt || '' };
  if (kunde) Object.assign(E, { kdnr: String(kunde.kdnr), empfaenger: [...(kunde.adresse && kunde.adresse.length ? kunde.adresse : [kunde.name])], email: kunde.email || '' });
  return { E, kunde, vorschlaege, hinweise };
}
