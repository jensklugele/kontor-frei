// Diktat → Rechnungsentwurf, ohne Internet und ohne KI-Dienst: feste Regeln, die Kunde, Objekt und Positionen aus dem Text erkennen.
// Kunde/Objekt über die Kontakte, Leistungen über Produkte und feste Sätze (Stundensätze, Anfahrt …). Was nicht sicher erkannt wird, landet als Hinweis.
import { positionAusProdukt, kat } from '../rechnungen/schreiben.js';
import { positionAusSatz, saetzeVon } from '../rechnungen/saetze.js';
import { zahlwort } from '../../kern/sprechrechnen.js';

const ZAHLEN = { ein: 1, eine: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, halb: 0.5, halbe: 0.5, anderthalb: 1.5, eineinhalb: 1.5 };
export const norm = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9,. ]/g, ' ').replace(/\s+/g, ' ').trim();

/* „zweieinhalb“, „2,5“, „drei“ → Zahl */
export function zahlWort(w) {
  const s = norm(w).replace(/\s/g, '');
  if (/^\d+([.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  const m = /^(\w+?)einhalb$/.exec(s); if (m && ZAHLEN[m[1]] != null) return ZAHLEN[m[1]] + 0.5;
  const z = ZAHLEN[s] ?? ZAHLEN[w]; if (z != null) return z;
  return /^[a-z]{3,}$/.test(s) ? zahlwort(s) : null;   // „fünfzehn“, „fünfundzwanzig“
}

/* Stunden im Satzteil: „drei Stunden“, „2,5 Std“, „zwei und eine halbe Stunde“, „eine Stunde und 30 Minuten“, „45 Minuten Arbeit“. Sonst null. */
const ZAHL = '([a-z0-9]+(?:[.,][0-9]+)?)';
function stunden(teil) {
  const t = norm(teil); let h = null;
  const halb = new RegExp('(?:' + ZAHL + ' und )?(?:eine )?halbe stunde\\b').exec(t);
  if (halb) h = 0.5 + (halb[1] ? zahlWort(halb[1]) || 0 : 0);
  else if (/\bdreiviertel ?stunde\b/.test(t)) h = 0.75;
  else if (/\bviertel ?stunde\b/.test(t)) h = 0.25;
  else { const m = new RegExp('\\b' + ZAHL + '(?: ?einhalb)?\\s*(?:stunden|stunde|std)\\b').exec(t); if (m) h = zahlWort(/ einhalb/.test(m[0]) ? m[1] + 'einhalb' : m[1]); }
  const mi = new RegExp('\\b' + ZAHL + '\\s*(?:minuten|minute|min)\\b').exec(t), min = mi ? zahlWort(mi[1]) : null;
  if (min != null) {
    if (h != null) h += min / 60;
    /* nur Minuten: als Arbeitszeit nur, wenn sonst nichts dabeisteht („Zeitschaltuhr auf 30 Minuten gestellt“ ist keine) */
    else if (!t.replace(mi[0], ' ').replace(/\b(arbeit|arbeitszeit|gearbeitet|dauer|zeit|ca|etwa|noch|rund)\b/g, ' ').replace(/[^a-z0-9]/g, '')) h = min / 60;
  }
  return h == null ? null : Math.round(h * 100) / 100;
}
const tausender = t => String(t || '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2');   // „1.500 Euro“ sind eintausendfünfhundert
const euro = teil => { const m = /(\d+(?:[.,]\d{1,2})?)\s*(?:euro|eur|€)/i.exec(tausender(teil)); return m ? Number(m[1].replace(',', '.')) : null; };
/* Gleiches Wort: kurze Wörter nur ganz („Berg“ ist nicht „Bergstraße“), ab sechs Buchstaben reicht der gleiche Anfang */
const gleichesWort = (x, y) => x === y || (x.length >= 6 && y.length >= 6 && x.slice(0, 6) === y.slice(0, 6));
const woerter = t => norm(t).split(' ').filter(w => w.length > 3);
function aehnlich(a, b) { const A = woerter(a), B = woerter(b); if (!A.length || !B.length) return 0; let n = 0; for (const x of A) if (B.some(y => gleichesWort(x, y))) n++; return n / Math.min(A.length, B.length); }

/* Welches Produkt ist gemeint? Es muss die Sache passen (Armatur, Siphon), nicht nur die Tätigkeit („getauscht“).
   Steht beides da und die Tätigkeit ist eine andere (gereinigt statt getauscht), passt das Produkt nicht. */
const TAETIG = [/^(aus|um)?(ge)?tausch(en|t)?$|^ausgetauscht$|^(aus)?(ge)?wechsel(n|t)?$|^ausgewechselt$|^(erneuer|ersetz)(n|en|t|ung)?$/, /^(ge)?reinig(en|t|ung)$|^(ge)?putz(en|t)$|^(ge)?saeuber(n|t|ung)$|^(ge)?wisch(en|t)$/,
  /^reparier(en|t)$|^reparatur$|^instandsetz(en|ung)$|^instandgesetzt$|^entstoer(en|t|ung)$/, /^(de)?montier(en|t)$|^(de)?montage$|^(ein|ab|aus)(ge)?bau(en|t)?$|^installier(en|t)$|^installation$/,
  /^(ge)?pruef(en|t|ung)$|^kontrollier(en|t)$|^kontrolle$|^(ge)?wart(en|et|ung)$/, /^(ge)?streich(en)?$|^gestrichen$|^lackier(en|t)$/];
const taetigkeit = w => TAETIG.findIndex(r => r.test(w));
function produktPasst(name, text) {
  const P = woerter(name), T = woerter(text), sP = P.filter(w => taetigkeit(w) < 0), sT = T.filter(w => taetigkeit(w) < 0);
  if (!sP.length) return P.length && P.every(x => T.some(y => gleichesWort(x, y))) ? 1 : 0;
  const tP = P.map(taetigkeit).find(i => i >= 0), tT = T.map(taetigkeit).find(i => i >= 0);
  if (tP != null && tT != null && tP !== tT) return 0;
  const n = sP.filter(x => sT.some(y => gleichesWort(x, y))).length; return n ? n / Math.min(sP.length, sT.length) : 0;
}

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

/* Alle Namensteile als ganze Wörter im Text? Anrede und Rechtsform zählen nicht, „Bergstraße“ ist kein „Berg“ */
const ganzGenannt = (name, t) => { const N = woerter(name).filter(w => !/^(herr|frau|familie|firma|gmbh|verwaltung)$/.test(w)); return !!N.length && N.every(w => enthaelt(t, w)); };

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
    else { const h = hausnummer(k.name, t); if (h !== 'fremd') { const ae = aehnlich(k.name, text); p += ae * 1.5; if (ae >= 0.99 && h !== 'fehlt' && ganzGenannt(k.name, t)) genau = true; if (h === 'gleich') voll = true; } }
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
const LEISTUNG = /stunde|\bstd|minute|fahrt|euro|€|\bst(ü|ue)?c?k\b|\w+iert\b|\bge\w+t\b/i;
const HAT_STUNDEN = /(?:stunden?|std\.?)(?=\s|$|,)/i;
/* „Rasen gemäht 2 Stunden und Hecke geschnitten 3 Stunden“ sind zwei Arbeiten. „Eine Stunde und 30 Minuten“ ist eine. */
function arbeitenTrennen(s) {
  const T = s.split(/\s+(?:und|sowie|plus)\s+/i), aus = [T[0]]; if (T.length < 2 || /\bhalbe\s+stunde/i.test(s) && !/stunden?\s+(?:und|sowie|plus)\s/i.test(s)) return [s];
  for (const t of T.slice(1)) { if (HAT_STUNDEN.test(aus[aus.length - 1]) && HAT_STUNDEN.test(t)) aus.push(t); else aus[aus.length - 1] += ' und ' + t; }
  return aus.length > 1 ? aus : [s];
}
/* Uhrzeit-Schreibweise und Kürzel: „1:30 Stunden“ sind eineinhalb, nie dreißig. „2,5h“ sind zweieinhalb Stunden. */
const zeitGlatt = t => t.replace(/(\d{1,2}):([0-5]\d)\s*(?:stunden?|std\.?|h)(?=\s|$|[.,;])/gi, (m, h, min) => String(Math.round((Number(h) + Number(min) / 60) * 100) / 100).replace('.', ',') + ' Stunden').replace(/(\d)\s*h(?=\s|$|[.,;])/g, '$1 Stunden');
export function teile(text) {
  return zeitGlatt(String(text || '')).replace(/str\.(?=\s|$)/gi, m => (m[0] === 'S' ? 'Straße' : 'straße')).replace(/(^|\s)à(?=\s)/gi, '$1je').replace(/(\d)\s*(?:1\/2|½)/g, '$1,5').replace(/(^|\s)(?:1\/2|½)(?=\s)/g, '$10,5')
    /* „Siphon getauscht und Anfahrt und 2 Stunden“: die Anfahrt steht immer für sich */
    .replace(/\s+(?:und|sowie|plus)\s+(?=(?:\d+\s*x\s*)?(?:an-?\s*(?:und|\/)\s*abfahrt|anfahrt|fahrtkosten))/gi, ', ')
    .replace(/((?:an-?\s*(?:und|\/)\s*)?abfahrt|anfahrt|fahrtkosten)\s+(?:und|sowie|plus)(?:\s+(?:dann|noch))*\s+/gi, '$1, ')
    .split(/\n|;|,(?!\d)|(?<!\d\.\d{1,2})\.(?!\d)|\bund dann\b|\bdanach\b/i).map(s => s.trim()).filter(Boolean).flatMap(arbeitenTrennen)
    /* Kunden- und Objektangaben sind keine Leistung, außer es steht eine dabei („Rechnung an Müller drei Stunden Arbeit“) */
    .filter(s => (!/^(rechnung|neue rechnung)\b.*\b(an|fuer|für)\b/i.test(s) && !/^(objekt|kunde|fuer|für|an(?!-?\s*(?:und|\/)\s*abfahrt))\s/i.test(s)) || (/^(neue )?rechnung\b/i.test(s) && LEISTUNG.test(s)));
}

/* Was außer Zeit, Preis, Anfahrt und Kundenname noch im Satzteil steht. Nur Füllwörter → '' */
function beschreibung(teil, kunde, objekt) {
  let t = ' ' + teil + ' '; for (const w of [kunde && kunde.name, objekt]) if (w) t = t.split(w).join(' ');
  t = t.replace(/\b(?:ohne|keine?)\s+(?:an-?\s*(?:und|\/)\s*)?(?:abfahrt|anfahrt)\b/gi, ' ').replace(/(?:\d+\s*x\s*)?(?:\ban-?\s*(?:und|\/)\s*)?\b(?:abfahrt|anfahrt|fahrtkosten)\b/gi, ' ')
    .replace(/(?:\S+\s+und\s+)?(?:eine\s+)?halbe\s+stunde\b/gi, ' ').replace(/\S+\s*(?:einhalb\s+)?(?:stunden?|std\.?|minuten?|min\.?)(?=\s|$)/gi, ' ').replace(/(?:\b(?:je|zu|pro|für)\s+)?\d[\d.,]*\s*(?:euro|eur|€)/gi, ' ');
  const kern = t.split(/\s+/).filter(w => w && !/^(und|plus|sowie|mit|dann|noch|etwa|ca\.?|rund|je|zu|pro|a|stunde|in|von|für|heute|gestern|insgesamt|arbeit|arbeitszeit|gearbeitet|dauer|zeit|eine?|der|die|das|bei|an|am|objekt)$/i.test(w));
  return kern.some(w => /[a-zäöüß]{4,}/i.test(w)) ? t.replace(/\s+/g, ' ').trim().replace(/^(und|plus|sowie|dann|noch|heute|gestern)\s+/i, '').replace(/\s+(und|plus|sowie|mit|je|zu|in|noch|dann|etwa|für)$/i, '').replace(/^./, c => c.toUpperCase()) : '';
}

/* Eine Notiz kann eine Liste sein („1. …“, „- …“). Zeilen wie „Heizung entstört, Parkstraße 7: 1x Anfahrt, 1 Stunde“
   behalten den Teil vor dem Doppelpunkt als Beschreibung. liefert [{ kopf, rest }] */
export function zeilen(text) {
  return String(text || '').split(/\n+/).map(z => z.replace(/^\s*(?:\d{1,2}[.)]|[-•*])(?:\s+|$)/, '').replace(/^rechnung:?\s*$/i, '').trim()).filter(Boolean).map(z => {
    const m = /^(.{4,}?):\s+(.+)$/.exec(z);
    return m && !/^(rechnung|kunde|objekt)\b/i.test(m[1]) && /stunde|\bstd|fahrt|euro|€|\d+\s*x\s/i.test(m[2]) ? { kopf: m[1].trim(), rest: m[2] } : { kopf: '', rest: z };
  });
}

/* „2 Anfahrten“, „zweimal Anfahrt“, „Anfahrt 2x“ → 2 */
const FAHRT = '(?:an ?(?:und )?)?(?:ab|an)?fahrt(?:en|skosten)?';
function anzahlFahrten(n) {
  const m = new RegExp('\\b([a-z0-9]+?) ?(?:x|mal)? ' + FAHRT + '\\b').exec(n) || new RegExp('\\b' + FAHRT + ' ([a-z0-9]+?) ?(?:x|mal)(?: |$)').exec(n);
  const z = m ? zahlWort(m[1].replace(/mal$/, '')) : null; return z && Number.isInteger(z) && z <= 12 ? z : null;
}
/* „2 x 3 Stunden“ und „zwei Mann je 3 Stunden“: Stunden mal Anzahl. Ohne „je“ ist es nicht eindeutig, dann wird nachgefragt statt geraten. */
const LEUTE = '(?:mann|leute|personen|mitarbeiter|kollegen|hausmeister|monteure|helfer)';
function malStunden(n) {
  let m = /\b([a-z0-9]+) ?(?:x|mal) ([a-z0-9]+(?:[.,][0-9]+)?) (?:stunden?|std)\b/.exec(n); if (m && zahlWort(m[1].replace(/mal$/, '')) > 1) return { zahl: zahlWort(m[1]), sicher: true };
  m = new RegExp('\\b([a-z0-9]+) ' + LEUTE + '\\b(.*)').exec(n); const z = m ? zahlWort(m[1]) : null;
  return z > 1 ? { zahl: z, sicher: /\b(je|jeweils|pro)\b/.test(m[2]) } : null;
}
/* „2 Lampen zu 12 Euro“, „5 Meter Kabel je 3 Euro“: Anzahl, Sache und Einzelpreis */
function stueckpreis(teil) {
  const m = /^(\S+)\s+(?:(meter|m|m²|quadratmeter|km|st(?:ü|ue)ck|stk\.?)\s+)?(.+?)\s+(?:zu\s+je|zu|je)\s+\d[\d.,]*\s*(?:euro|eur|€)\s*$/i.exec(teil); if (!m) return null;
  const z = zahlWort(m[1]); if (!(z > 0) || /\b(stunden?|std)\b/i.test(teil)) return null;
  return { menge: z, einheit: /^(m|meter)$/i.test(m[2] || '') ? 'm' : /^(m²|quadratmeter)$/i.test(m[2] || '') ? 'm²' : /^km$/i.test(m[2] || '') ? 'km' : 'Stk.', text: m[3].replace(/^./, c => c.toUpperCase()) };
}
const NACHLASS = /\b(minus|abzueglich|abzgl|rabatt|nachlass|skonto|gutschrift)\b/;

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
  for (let teil of teile(rest)) {
    /* „Rechnung an Müller drei Stunden Arbeit“: der Vorspann mit dem Kundennamen gehört nicht in die Position */
    const ohneVorspann = teil.replace(/^(neue\s+)?rechnung\s+(an|für|fuer)\s+/i, ''), vorspann = ohneVorspann !== teil; teil = ohneVorspann; if (kunde && vorspann) for (const w of [kunde.name, ...String(kunde.name || '').split(/\s+/)]) if (w && teil.toLowerCase().startsWith(w.toLowerCase() + ' ')) teil = teil.slice(w.length + 1);
    const n = norm(teil), ohneFahrt = /\b(keine?|ohne)\s+(an ?)?(und ?)?(ab|an)?fahrt/.test(n);
    /* Reine Nennung von Kunde/Objekt ist keine Leistung; steht mehr dabei („Parkstraße 12 Licht getauscht“), bleibt die Zeile */
    if (kunde) { let u = ' ' + flach(teil) + ' '; const vor = u;
      for (const w of [kunde.name, objekt]) if (flach(w)) u = u.replace(' ' + flach(w) + ' ', ' ');
      if (u !== vor && !u.replace(/ (?=\S)/g, '  ').replace(/ (rechnung|entwurf|an|fuer|bei|in|im|der|die|das|objekt|kunde|weg|heute|gestern) /g, ' ').trim()) continue; }
    if (ohneFahrt && /^(keine?|ohne)\b/.test(n)) continue;   // „keine Anfahrt“ heißt: nicht berechnen
    /* Ein Nachlass darf nie als Plusbetrag auf der Rechnung landen */
    if (NACHLASS.test(n) && stunden(teil) == null) { hinweise.push('Nachlass „' + teil + '“ nicht übernommen: Bitte im Editor unter „Konditionen“ als Rabatt einfügen.'); continue; }
    if (!ohneFahrt && /\b(an|ab)\s*(und|\/)?\s*abfahrt|anfahrt|fahrtkosten/.test(n)) {
      const p = fahrtSatz ? positionAusSatz(fahrtSatz) : fahrtProdukt ? positionAusProdukt(fahrtProdukt) : { text: 'An- und Abfahrt', menge: 1, einheit: 'pauschal', ep: 0, material: false, art: 'fahrt' };
      const mal = anzahlFahrten(n); if (mal) p.menge = mal;
      const fp = euro(teil); if (fp != null && stunden(teil) == null) p.ep = fp;   // genannter Preis geht vor
      positionen.push(p);
      const ohne = n.replace(/\ban (und )?abfahrt\w*|\b(ab|an)fahrt\w*|\bfahrtkosten\b/g, ' | ');
      if (!/\b(und|plus|sowie|mit|dann|noch|arbeit\w*)\b.*\b(stunden?|std)\b|\b(stunden?|std)\b.*\b(und|plus|sowie|(ge)?arbeit\w*)\b/.test(ohne)) continue;   // „Anfahrt und 2 Stunden“: die Stunden kommen auch noch
    }
    const h = stunden(teil);
    if (h != null) {
      const p = stundePos(kopf + ' ' + teil);
      p.menge = h;
      const mal = malStunden(n);
      if (mal && mal.sicher) { p.menge = Math.round(h * mal.zahl * 100) / 100; hinweise.push(mal.zahl + ' × ' + String(h).replace('.', ',') + ' Stunden als ' + String(p.menge).replace('.', ',') + ' Stunden gerechnet.'); }
      else if (mal) hinweise.push('„' + teil + '“: Sind die ' + String(h).replace('.', ',') + ' Stunden zusammen oder je Person gemeint? Kontor hat sie einmal gerechnet, bitte die Menge prüfen.');
      /* „Heizung repariert 2 Stunden“: die Beschreibung bleibt als Text der Position stehen */
      const was = beschreibung(teil, kunde, objekt); if (was && !produktPasst(p.text, teil)) p.text = was;
      /* genannter Satz („3 Stunden je 55 Euro“) geht vor; ein Betrag ohne „je“ ist unklar und wird gemeldet */
      const genannt = euro(teil);
      if (genannt != null) { if (/\b(je|zu|pro|a|stundensatz|stundenlohn)\b/.test(n)) p.ep = genannt; else hinweise.push('Betrag ' + String(genannt).replace('.', ',') + ' € bei „' + teil + '“ nicht übernommen: Stundensatz oder Gesamtpreis? Bitte im Editor prüfen.'); }
      positionen.push(p); continue;
    }
    const e = euro(teil);
    let bestP = null, bp = 0; for (const pr of produkte) { const a = produktPasst(pr.text, teil); if (a > bp) { bp = a; bestP = pr; } }
    let p;
    if (bestP && bp >= 0.5) p = positionAusProdukt(bestP);
    else p = { text: tausender(teil).replace(/\s*\d+(?:[.,]\d{1,2})?\s*(?:euro|eur|€)\s*$/i, '').replace(/\s*\(?(?:bitte )?abrechnen\)?\s*$/i, '').replace(/^./, c => c.toUpperCase()), menge: 1, einheit: 'pauschal', ep: 0, kategorie: kat(teil) };
    if (/material|kleinteile|duebel|dübel|schrauben/i.test(teil)) { p.material = true; p.kategorie = 'Material'; }
    const mz = new RegExp('(?:^|\\s)' + ZAHL + '\\s+(?:stueck|stk)\\b').exec(n);
    if (mz && zahlWort(mz[1]) != null) { p.menge = zahlWort(mz[1]); p.einheit = 'Stk.'; p.text = p.text.replace(/\s*\S+\s+(?:stück|stueck|stk)\b\.?(?:\s+(?:je|zu))?\s*/i, ' ').replace(/\s+(je|zu)\s*$/i, '').trim().replace(/^./, c => c.toUpperCase()) || 'Position'; }
    if (e != null) p.ep = e;
    const sp = e != null && !mz ? stueckpreis(tausender(teil)) : null;
    if (sp) { p.menge = sp.menge; p.einheit = sp.einheit; if (!(bestP && bp >= 0.5)) p.text = sp.text; }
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
