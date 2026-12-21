// Testmodus: Kontor mit erfundenen Beispieldaten ausprobieren – Firma, Kunden, Produkte, Rechnungen.
// Nur für ein leeres Kontor gedacht (Weitergabe-/Demofassung). Alle Daten sind frei erfunden.
import { db, meldung, frage, fehlertext } from './oberflaeche.js';

const J = new Date().getFullYear();
const iso = (jahr, monat, tag) => `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;

export const DEMO_FIRMA = {
  name: 'Hausmeisterservice Muster', inhaber: 'Erika Muster', strasse: 'Musterweg 1', plz: '04103', ort: 'Musterstadt',
  tel: '0170 0000000', email: 'post@beispiel.de', web: 'www.beispiel.de', steuernr: '000/000/00000', ustid: '',
  bank: 'Musterbank', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', tage: 14,
  einleitung: 'für die ausgeführten Arbeiten berechne ich Ihnen wie folgt:', demo: true
};
const KUNDEN = [
  { kdnr: 'D-1001', name: 'Hausverwaltung Musterstadt GmbH', verwaltung: 'Musterstadt GmbH', strasse: 'Marktplatz 3', plz: '04103', ort: 'Musterstadt', email: 'verwaltung@beispiel.de', objekte: ['Lindenallee 12', 'Birkenweg 4'] },
  { kdnr: 'D-1002', name: 'WEG Lindenallee 12', strasse: 'Lindenallee 12', plz: '04105', ort: 'Musterstadt', email: 'weg@beispiel.de', objekte: ['Lindenallee 12'] },
  { kdnr: 'D-1003', name: 'Frau Erika Beispiel', strasse: 'Gartenstraße 8', plz: '04107', ort: 'Musterstadt', email: 'erika@beispiel.de', privat: true, objekte: ['Gartenstraße 8'] }
];
const PRODUKTE = [
  { id: 'd-arbeit', text: 'Hausmeisterarbeiten nach Aufwand', einheit: 'Std.', ep: 55, art: 'arbeit' },
  { id: 'd-fahrt', text: 'Fahrzeugkosten – An- und Abfahrt im regionalen Gebiet', einheit: 'Stk.', ep: 45.5, art: 'fahrt' },
  { id: 'd-treppe', text: 'Treppenhausreinigung', einheit: 'Std.', ep: 42, art: 'arbeit' },
  { id: 'd-winter', text: 'Winterdienst – Räumen und Streuen', einheit: 'Einsatz', ep: 38, art: 'arbeit' },
  { id: 'd-gruen', text: 'Grünpflege, Rasen mähen', einheit: 'Std.', ep: 48, art: 'arbeit' },
  { id: 'd-sieb', text: 'Strahlregler/Siebeinsatz', einheit: 'Stk.', ep: 8.4, art: 'material' },
  { id: 'd-leuchte', text: 'LED-Leuchtmittel E27', einheit: 'Stk.', ep: 6.9, art: 'material' },
  { id: 'd-klein', text: 'Kleinmaterial (Dübel, Schrauben, Dichtungen)', einheit: 'Pausch.', ep: 12.5, art: 'material' }
];
const pos = (p, menge, text) => ({ text: text || p.text, menge, einheit: p.einheit, ep: p.ep, material: p.art === 'material', ...(p.art !== 'material' ? { art: p.art } : {}), kategorie: p.art === 'material' ? 'Material' : 'Arbeit' });
const P = Object.fromEntries(PRODUKTE.map(p => [p.id, p]));

/* Eine Beispielrechnung bauen. status 'archiv' = alter Beleg zum Anschauen, 'entwurf' = zum Ausprobieren. */
function rechnung(nr, jahr, monat, tag, kunde, zeilen, status, betreff) {
  const d = iso(jahr, monat, tag);
  return {
    nr, jahr, datum: d, von: d, bis: d, kdnr: kunde.kdnr, empfaenger: [kunde.name, kunde.strasse, kunde.plz + ' ' + kunde.ort],
    email: kunde.email, objekt: (kunde.objekte || [])[0] || '', objektadresse: '', betreff: betreff || 'Hausmeisterleistungen',
    positionen: zeilen, status, art: 'einzelrechnung', abschlag: false, ustSatz: 19, tage: 14,
    einleitung: DEMO_FIRMA.einleitung, hinweis: '', privatkunde: kunde.privat === true, demo: true,
    ...(status === 'archiv' ? { bezahltAm: iso(jahr, monat, Math.min(28, tag + 9)) } : {})
  };
}

export function demoRechnungen() {
  const liste = []; let n = 1;
  const muster = [
    [[P['d-arbeit'], 2], [P['d-fahrt'], 1]], [[P['d-treppe'], 3], [P['d-fahrt'], 1], [P['d-klein'], 1]],
    [[P['d-gruen'], 4], [P['d-fahrt'], 1]], [[P['d-arbeit'], 1.5], [P['d-sieb'], 2], [P['d-fahrt'], 1]],
    [[P['d-winter'], 2], [P['d-fahrt'], 2]], [[P['d-arbeit'], 3], [P['d-leuchte'], 4], [P['d-klein'], 1], [P['d-fahrt'], 1]]
  ];
  for (let m = 1; m <= 12; m++) {
    for (let k = 0; k < 2 + (m % 2); k++) {
      const kunde = KUNDEN[(m + k) % 3]; const z = muster[(m + k) % muster.length].map(([p, menge]) => pos(p, menge));
      liste.push(rechnung(`${J}-${1000 + n}`, J, m, 3 + k * 7, kunde, z, 'archiv'));
      n++;
    }
  }
  // Drei Entwürfe zum Ausprobieren (Festschreiben, Senden, Drucken)
  liste.push(rechnung(`E-DEMO-1`, J, 12, 18, KUNDEN[0], [pos(P['d-arbeit'], 2.5), pos(P['d-klein'], 1), pos(P['d-fahrt'], 1)], 'entwurf', 'Reparatur Hofbeleuchtung'));
  liste.push(rechnung(`E-DEMO-2`, J, 12, 19, KUNDEN[2], [pos(P['d-arbeit'], 1), pos(P['d-sieb'], 1), pos(P['d-fahrt'], 1)], 'entwurf', 'Armatur Küche'));
  liste.push(rechnung(`E-DEMO-3`, J, 12, 19, KUNDEN[1], [pos(P['d-treppe'], 4), pos(P['d-fahrt'], 1)], 'entwurf', 'Treppenhausreinigung Dezember'));
  return liste;
}

export async function istLeer() {
  try { const r = await db.abfrage('select (select count(*) from rechnung.rechnungen)::int r, (select count(*) from rechnung.kunden)::int k'); return r[0].r === 0 && r[0].k === 0; }
  catch (e) { return false; }
}
export async function demoAktiv() {
  try { const r = await db.abfrage("select count(*)::int n from rechnung.kunden where doc->>'kdnr' like 'D-10%' or kdnr like 'D-10%'"); return r[0].n > 0; }
  catch (e) { return false; }
}

/* Beispieldaten einspielen. Nur wenn Kontor leer ist – echte Daten werden nie angefasst. */
export async function beispieldatenEinspielen({ firma = true } = {}) {
  if (!(await istLeer())) { meldung('Beispieldaten gibt es nur für ein leeres Kontor.', true); return false; }
  if (firma) {
    const f = await db.abfrage('select doc from rechnung.firma where id = 1').catch(() => []);
    if (!f.length) await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(DEMO_FIRMA)]);
  }
  for (const k of KUNDEN) await db.abfrage("select rechnung.speichern('kunden', $1, $2::jsonb)", [k.kdnr, JSON.stringify({ ...k, demo: true })]);
  for (const p of PRODUKTE) await db.abfrage("select rechnung.speichern('bausteine', $1, $2::jsonb)", [p.id, JSON.stringify({ ...p, demo: true })]);
  for (const r of demoRechnungen()) await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [r.nr, JSON.stringify(r)]);
  return true;
}

export async function testmodusStarten() {
  if (!(await istLeer())) { meldung('Das geht nur, solange Kontor noch leer ist.', true); return; }
  const ok = await frage('Mit Beispieldaten testen?',
    'Kontor füllt sich mit einer erfundenen Firma, drei Beispielkunden, Produkten und einem Jahr Rechnungen. So kannst du alles ausprobieren: Rechnung schreiben, festschreiben, drucken, Auswertung ansehen. Alle Daten sind frei erfunden.',
    { ja: 'Beispieldaten einspielen' });
  if (!ok) return;
  try {
    meldung('Beispieldaten werden eingespielt …');
    if (await beispieldatenEinspielen()) { meldung('Fertig – Kontor ist gefüllt. Viel Spaß beim Ausprobieren!'); setTimeout(() => location.reload(), 900); }
  } catch (e) { meldung(fehlertext(e), true); }
}
