// Zahlbuch: Was ist auf welche Rechnung schon eingegangen, und welche Buchung vom Kontoauszug darf Kontor ohne Nachfrage verbuchen?
// Ohne Oberfläche und ohne Datenbank, damit es getestet werden kann (tests/zahlbuch.test.mjs).
//
// Regeln:
// - Volle Zahlungen ändern den Status der Rechnung (rechnung.zahlung_eingang). Teilzahlungen und Abschläge stehen als eigener Eintrag im
//   unveränderbaren Protokoll. Die Rechnung selbst bleibt unberührt (GoBD). Zurücknehmen ist ein weiterer Eintrag, gelöscht wird nie.
// - Von selbst verbucht wird nur, was eindeutig ist. Im Zweifel fragt Kontor, geraten wird nicht.
// - Jede Buchung hat einen Fingerabdruck. Derselbe Eingang zählt nur einmal, egal wie oft oder an welchem Rechner der Auszug eingelesen wird.
import { bankZuordnen, nummerImText } from './kern.js';

export const TEIL = 'Teilzahlung gebucht', TEIL_ZURUECK = 'Teilzahlung zurückgenommen';
export const ZAHLBUCH_SQL = `select nr, aktion, details, zeit from rechnung.protokoll where aktion in ('${TEIL}', '${TEIL_ZURUECK}', 'Zahlung zurückgenommen')
  or (aktion = 'als bezahlt markiert' and details ? 'abdruck') order by seq`;
const cent = x => Math.round(Number(x || 0) * 100);
const euro = c => c / 100;

/* Protokollzeilen → { rechnungen: Map nr → { summe, buchungen }, abdruecke: schon verwendete Eingänge, zurueck: Rechnungen, bei denen schon einmal etwas zurückgenommen wurde } */
export function zahlbuch(zeilen = []) {
  const rechnungen = new Map(), abdruecke = new Set(), zurueck = new Set(), weg = new Set();
  for (const z of zeilen) if (z.aktion === TEIL_ZURUECK && z.details) weg.add(String(z.details.id));
  for (const z of zeilen) {
    const d = z.details || {};
    if (z.aktion === TEIL_ZURUECK || z.aktion === 'Zahlung zurückgenommen') { zurueck.add(z.nr); continue; }
    if (d.abdruck) abdruecke.add(d.abdruck);
    if (z.aktion !== TEIL || weg.has(String(d.id))) continue;
    if (!rechnungen.has(z.nr)) rechnungen.set(z.nr, { summe: 0, buchungen: [] });
    const r = rechnungen.get(z.nr);
    if (r.buchungen.some(b => b.id === d.id)) continue;   // zwei Rechner haben denselben Eingang gleichzeitig gebucht: zählt einmal
    r.buchungen.push({ id: d.id, datum: d.datum, betrag: Number(d.betrag), art: d.art || 'teil', zahler: d.zahler || '', quelle: d.quelle || '' }); r.summe = euro(cent(r.summe) + cent(d.betrag));
  }
  return { rechnungen, abdruecke, zurueck };
}
export const leeresBuch = () => zahlbuch([]);
export const gezahlt = (buch, nr) => (buch && buch.rechnungen.get(nr) || { summe: 0 }).summe;
export const restVon = (brutto, schon) => euro(Math.max(0, cent(brutto) - cent(schon)));

/* ---------- Woran erkennt man eine Zahlung ohne Rechnungsnummer? ---------- */
export const glatt = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/strasse|str\b\.?/g, 'str').replace(/[^a-z0-9]+/g, ' ').trim();
const ALLERWELT = new Set('rechnung rechnungen wohnung leipzig hausmeister hausmeisterservice hausbetreuung immobilien verwaltung hausverwaltung betreuung austausch erneuerung lieferung montage arbeiten leistung monat abschlag objekt gesellschaft mieter mieterin kunde kundennummer familie firma'.split(' '));
const woerter = t => new Set(glatt(t).split(' ').filter(w => w.length >= 5 && !ALLERWELT.has(w) && !/^\d+$/.test(w)));
/* Wie viele kennzeichnende Wörter der Rechnung (Betreff, Objekt, Kunde) stehen in der Überweisung? */
export function belege(u, inv) {
  const W = woerter([inv.betreff, inv.objekt, (inv.empfaenger || [])[0], inv.objektadresse].join(' ')), T = woerter(u.zweck + ' ' + u.name);
  return [...W].filter(w => T.has(w));
}
/* Andere Rechnungsnummern im Verwendungszweck, z. B. die vom Vorjahr im Dauerauftrag */
export const fremdeNummern = (u, eigene = []) => (String(u.zweck || '').match(/(?<![0-9])(?:19|20)\d{2}\s?-\s?\d{3,6}(?![0-9])/g) || []).map(n => n.replace(/\s/g, '')).filter(n => !eigene.includes(n));
export const zahlerSchluessel = u => glatt(u.name);

/* Ein Zahlungseingang → Vorschlag. sicher = Kontor darf ohne Nachfrage verbuchen.
   art: voll | teil | abschlag | sammel | ueber; betrag = was davon auf die Rechnung geht */
export function einstufen(u, offen, calc, buch = leeresBuch()) {
  if (!(u.betrag > 0) || u.vorgemerkt || u.unlesbar) return null;
  const O = offen.filter(i => i.art !== 'storno' && ['offen', 'versendet'].includes(i.status));
  const rest = i => restVon(calc(i).brutto, gezahlt(buch, i.nr)), gleich = (a, b) => cent(a) === cent(b);
  const zuFrueh = i => u.datum && i.datum && !i.abschlag && u.datum < String(i.datum).slice(0, 10);
  const mitNr = O.filter(i => nummerImText(i.nr, u.zweck + ' ' + u.name)), fremd = fremdeNummern(u, mitNr.map(i => i.nr));
  const schon = (u.abdruck && buch.abdruecke.has(u.abdruck)), fertig = (e, nrn) => {
    if (schon) return null;                                                                    // dieser Eingang ist schon verbucht
    if (nrn.some(n => buch.zurueck.has(n))) return { ...e, sicher: false, grund: e.grund + ', wurde schon einmal zurückgenommen' };
    return e;
  };
  if (mitNr.length > 1) {
    const summe = euro(mitNr.reduce((s, i) => s + cent(rest(i)), 0)), passt = gleich(summe, u.betrag) && !fremd.length && !mitNr.some(i => i.abschlag);
    return fertig({ art: 'sammel', inv: mitNr[0], alle: mitNr, betrag: u.betrag, sicher: passt, grund: passt ? mitNr.length + ' Rechnungsnummern, Summe stimmt' : mitNr.length + ' Rechnungsnummern, Summe weicht ab' }, mitNr.map(i => i.nr));
  }
  let inv = mitNr[0], grund = 'Rechnungsnummer', sicher = !!inv && !fremd.length;
  if (inv) { if (fremd.length) grund = 'Rechnungsnummer, daneben steht noch ' + fremd[0]; }
  else {
    const m = bankZuordnen(u, O.map(i => (gezahlt(buch, i.nr) && !i.abschlag ? { ...i, _rest: rest(i) } : i)), i => (i._rest != null ? { ...calc(i), brutto: i._rest } : calc(i)));
    if (!m || m.art === 'teil') return null;
    inv = O.find(i => i.nr === m.inv.nr);
    const kennt = i => (buch.rechnungen.get(i.nr) || { buchungen: [] }).buchungen.some(b => b.zahler && b.zahler === zahlerSchluessel(u) && gleich(b.betrag, u.betrag));
    if (m.grund === 'Nummer und Betrag' && !inv.abschlag) { grund = 'Kurznummer und Betrag'; sicher = !fremd.length; }
    else if (inv.abschlag) { sicher = kennt(inv); grund = sicher ? 'gleicher Zahler und Betrag wie beim letzten Abschlag' : fremd.length ? 'Betrag passt, im Text steht aber ' + fremd[0] : 'Betrag passt zum Abschlag'; }
    else { const B = belege(u, inv); sicher = B.length >= 2 && !fremd.length; grund = sicher ? 'Betrag und Text passen (' + B.slice(0, 3).join(', ') + ')' : fremd.length ? 'nur der Betrag passt, im Text steht ' + fremd[0] : 'nur der Betrag passt'; }
  }
  if (zuFrueh(inv)) { sicher = false; grund += ', Zahlung vor Rechnungsdatum'; }
  const r = rest(inv), c = calc(inv);
  if (gleich(u.betrag, r)) return fertig({ art: 'voll', inv, betrag: u.betrag, sicher, grund }, [inv.nr]);
  if (cent(u.betrag) > cent(r)) return fertig({ art: 'ueber', inv, betrag: r, zuviel: euro(cent(u.betrag) - cent(r)), sicher: false, grund: grund + ', aber zu viel gezahlt' }, [inv.nr]);
  if (inv.abschlag) {
    const rate = Number(c.abschlag) || 0, n = rate ? Math.round(u.betrag / rate) : 0, ganz = n >= 1 && Math.abs(cent(u.betrag) - n * cent(rate)) <= n;
    return fertig({ art: 'abschlag', inv, betrag: u.betrag, raten: ganz ? n : 0, sicher: sicher && ganz, grund: ganz ? grund : grund + ', Betrag passt nicht zum Abschlag von ' + rate.toFixed(2).replace('.', ',') + ' €' }, [inv.nr]);
  }
  return fertig({ art: 'teil', inv, betrag: u.betrag, rest: euro(cent(r) - cent(u.betrag)), sicher, grund: grund + ', Teilbetrag' }, [inv.nr]);
}

/* Der ganze Auszug, der Reihe nach: Eine gerade bezahlte Rechnung ist für den nächsten Eingang nicht mehr offen, Teilbeträge summieren sich. */
export function plan(umsaetze, offen, calc, buch = leeresBuch()) {
  const B = { rechnungen: new Map([...buch.rechnungen].map(([k, v]) => [k, { summe: v.summe, buchungen: [...v.buchungen] }])), abdruecke: new Set(buch.abdruecke), zurueck: buch.zurueck };
  let O = [...offen];
  return [...umsaetze].filter(u => u.betrag > 0).sort((a, b) => String(a.datum).localeCompare(String(b.datum))).map(u => {
    const m = einstufen(u, O, calc, B);
    if (m && m.sicher) {
      if (u.abdruck) B.abdruecke.add(u.abdruck);
      if (m.art === 'voll') O = O.filter(i => i !== m.inv);
      else if (m.art === 'sammel') O = O.filter(i => !m.alle.includes(i));
      else { const r = B.rechnungen.get(m.inv.nr) || { summe: 0, buchungen: [] }; r.summe = euro(cent(r.summe) + cent(m.betrag)); r.buchungen.push({ zahler: zahlerSchluessel(u), betrag: m.betrag }); B.rechnungen.set(m.inv.nr, r); }
    }
    return { u, m };
  });
}

/* Geld ging zurück (Rücklastschrift, Rücküberweisung): Abgang, der zu einer bezahlten Rechnung gehört. Nur zeigen, nie von selbst ändern. */
export function rueckgaenge(umsaetze, bezahlt, calc) {
  return umsaetze.filter(u => u.betrag < 0 && !u.vorgemerkt).map(u => {
    const nr = bezahlt.filter(i => nummerImText(i.nr, u.zweck + ' ' + u.name) && cent(calc(i).brutto) === -cent(u.betrag));
    return nr.length === 1 ? { u, inv: nr[0] } : null;
  }).filter(Boolean);
}
