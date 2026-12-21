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
const euro = teil => { const m = /(\d+(?:[.,]\d{1,2})?)\s*(?:euro|eur|€)/i.exec(teil); return m ? Number(m[1].replace(',', '.')) : null; };
const woerter = t => norm(t).split(' ').filter(w => w.length > 3);
function aehnlich(a, b) { const A = woerter(a), B = woerter(b); if (!A.length || !B.length) return 0; let n = 0; for (const x of A) if (B.some(y => y.startsWith(x.slice(0, 6)) || x.startsWith(y.slice(0, 6)))) n++; return n / Math.min(A.length, B.length); }

/* Kunde: bester Treffer über Name, Verwaltung und Objekte; Objekt: genannte Straße aus den Objekten */
export function kundeFinden(text, kunden) {
  const t = norm(text); let best = null, bp = 0, objekt = '';
  for (const k of kunden) {
    let p = 0; let obj = '';
    for (const o of k.objekte || []) { const n = norm(o); if (n && t.includes(n)) { p += 3 + n.length / 20; obj = o; } else if (n && aehnlich(o, text) >= 0.99 && woerter(o).length) { p += 1; obj = obj || o; } }
    const n = norm(k.name); if (n && t.includes(n)) p += 3; else p += aehnlich(k.name, text) * 1.5;
    if (k.verwaltung && t.includes(norm(k.verwaltung))) p += 1.5;
    if (p > bp) { bp = p; best = k; objekt = obj; }
  }
  return bp >= 1.5 ? { kunde: best, objekt } : { kunde: null, objekt: '' };
}

/* Text in Leistungsteile zerlegen: Kommas, Punkte, „und dann“; Kunden-/Objektangaben werden übersprungen */
export function teile(text) {
  return String(text || '').split(/[,;.]|\bund dann\b|\bdanach\b/i).map(s => s.trim()).filter(Boolean)
    .filter(s => !/^(rechnung|neue rechnung)\b.*\b(an|fuer|für)\b/i.test(s) && !/^(objekt|kunde|fuer|für|an)\s/i.test(s));
}

/* Hauptfunktion. liefert { E: Teilrechnung (kdnr, empfaenger, email, objekt, positionen), hinweise } */
export function auswerten(text, { kunden = [], produkte = [], firma = {} }) {
  const hinweise = []; const S = saetzeVon(firma);
  const { kunde, objekt } = kundeFinden(text, kunden);
  if (!kunde) hinweise.push('Kunde nicht eindeutig erkannt – bitte im Editor wählen.');
  const stdSatz = S.find(s => s.art === 'stunde'); const stdProdukt = produkte.find(p => /std/i.test(p.einheit || '') || /stunde/i.test(p.text || ''));
  const fahrtSatz = S.find(s => s.art === 'pauschale' && /fahrt/i.test(s.text)); const fahrtProdukt = produkte.find(p => /fahrt/i.test(p.text || ''));
  const positionen = [];
  for (const teil of teile(text)) {
    const n = norm(teil);
    if (kunde && (n === norm(kunde.name) || (objekt && n.includes(norm(objekt)) && n.split(' ').length <= norm(objekt).split(' ').length + 2))) continue;
    if (/\b(an|ab)\s*(und|\/)?\s*abfahrt|anfahrt|fahrtkosten/.test(n)) {
      const p = fahrtSatz ? positionAusSatz(fahrtSatz) : fahrtProdukt ? positionAusProdukt(fahrtProdukt) : { text: 'An- und Abfahrt', menge: 1, einheit: 'pauschal', ep: 0, material: false, art: 'fahrt' };
      positionen.push(p); continue;
    }
    const h = stunden(teil);
    if (h != null && /arbeit|stunde|std/.test(n)) {
      const p = stdSatz ? positionAusSatz(stdSatz) : stdProdukt ? positionAusProdukt(stdProdukt) : { text: 'Arbeitsstunde', menge: 1, einheit: 'Std.', ep: 0, material: false, art: 'arbeit' };
      p.menge = h; positionen.push(p); continue;
    }
    const e = euro(teil);
    let bestP = null, bp = 0; for (const pr of produkte) { const a = aehnlich(pr.text, teil); if (a > bp) { bp = a; bestP = pr; } }
    let p;
    if (bestP && bp >= 0.5) p = positionAusProdukt(bestP);
    else p = { text: teil.replace(/\s*\d+(?:[.,]\d{1,2})?\s*(?:euro|eur|€)\s*$/i, '').replace(/^./, c => c.toUpperCase()), menge: 1, einheit: 'pauschal', ep: 0, kategorie: kat(teil) };
    if (/material|kleinteile|duebel|dübel|schrauben/i.test(teil)) { p.material = true; p.kategorie = 'Material'; }
    const mz = /^(\d+(?:[.,]\d+)?|\w+)\s+(?:stueck|stück|stk)\b/i.exec(teil); if (mz && zahlWort(mz[1]) != null) { p.menge = zahlWort(mz[1]); p.einheit = 'Stk.'; }
    if (e != null) p.ep = e;
    positionen.push(p);
  }
  positionen.forEach((p, i) => { if (!(Number(p.ep) > 0)) hinweise.push('Preis fehlt bei Position ' + (i + 1) + ' (' + p.text + ')'); });
  if (!positionen.length) hinweise.push('Keine Leistungen erkannt.');
  const E = { positionen, objekt: objekt || '' };
  if (kunde) Object.assign(E, { kdnr: String(kunde.kdnr), empfaenger: [...(kunde.adresse && kunde.adresse.length ? kunde.adresse : [kunde.name])], email: kunde.email || '' });
  return { E, kunde, hinweise };
}
