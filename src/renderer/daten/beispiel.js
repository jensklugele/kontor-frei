/* Kontor – Beispiel-Datenquelle für die Entwicklungsfassung.
   JK Soft · Jens Kutzscher, Leipzig · Apache 2.0

   Nur erfundene Kunden und Beträge – keine echten Daten in diesem Ordner.
   Wird mit Etappe 3 durch die echte Datenschicht (lokal oder Server) ersetzt; die Schnittstelle bleibt gleich:
     heute(), standardZiel, rechnungen(), alsBezahlt(nr, datum), zahlungZuruecknehmen(nr), protokoll(), abonnieren(fn) */
import { alsBezahlt, zahlungZuruecknehmen, heuteIso, plusTage } from '../bereiche/auswertung/zahlungseingaenge/rechnen.js';

const KUNDEN = [
  'Hausverwaltung Muster GmbH', 'WEG Lindenallee 12', 'Beispiel Immobilien KG', 'Frau Erika Mustermann',
  'Verwaltung am Auensee', 'WEG Parkstraße 7', 'Herr Max Beispiel', 'Wohnbau Probstheida eG'
];

function erzeugen(heute) {
  const H = n => plusTage(heute, n);
  const r = (nr, tageZurueck, kunde, brutto, extra = {}) => ({
    nr, datum: H(-tageZurueck), kunde: KUNDEN[kunde], brutto, status: 'versendet', art: 'einzelrechnung', abschlag: false,
    festgeschriebenAm: H(-tageZurueck) + 'T09:' + String(10 + kunde).padStart(2, '0') + ':00Z',
    versendetAm: extra.status === 'offen' ? null : H(-tageZurueck) + 'T09:30:00Z', ...extra
  });
  const j = String(heute).slice(0, 4);
  return [
    r(`${j}-90012`, 0, 0, 323.20, { status: 'offen' }),
    r(`${j}-90011`, 1, 1, 186.45),
    r(`${j}-90010`, 2, 2, 1240.00),
    r(`${j}-90009`, 4, 3, 98.60),
    r(`${j}-90008`, 5, 4, 455.30),
    r(`${j}-90007`, 6, 5, 712.15),
    r(`${j}-90006`, 9, 6, 64.26),
    r(`${j}-90005`, 11, 7, 2380.00, { status: 'bezahlt', bezahltAm: H(-3) }),
    r(`${j}-90004`, 13, 0, 389.05),
    r(`${j}-90003`, 17, 1, 145.00),
    r(`${j}-90002`, 22, 2, 530.40),
    r(`${j}-90001`, 26, 3, 92.82, { status: 'bezahlt', bezahltAm: H(-10) }),
    r(`${j}-90013`, 1, 4, 410.00, { tage: 30 }),
    { nr: `${j}-90014`, datum: heute, kunde: KUNDEN[5], brutto: 75.00, status: 'entwurf', art: 'einzelrechnung', abschlag: false },
    r(`ST-${j}-9001`, 8, 6, -64.26, { art: 'storno', status: 'offen' }),
    ...Array.from({ length: 6 }, (_, i) => ({
      nr: `${Number(j) + 1}-9${String(i + 1).padStart(3, '0')}`, datum: `${Number(j) + 1}-01-02`, kunde: KUNDEN[i],
      brutto: [4284.00, 6120.00, 3570.00, 5355.00, 2856.00, 7140.00][i], status: 'versendet', art: 'jahresrechnung', abschlag: true,
      festgeschriebenAm: H(-3) + 'T15:2' + i + ':00Z'
    }))
  ];
}

export function beispielQuelle(jetzt = new Date()) {
  const heute = heuteIso(jetzt);
  let bestand = erzeugen(heute);
  const protokoll = [];
  const zuhoerer = new Set();
  const melden = () => zuhoerer.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  const finden = nr => {
    const r = bestand.find(x => x.nr === nr);
    if (!r) throw new Error('Rechnung ' + nr + ' nicht gefunden');
    return r;
  };
  const anwenden = (nr, ergebnis) => {
    bestand = bestand.map(x => (x.nr === nr ? { ...x, ...ergebnis.aenderung } : x));
    protokoll.push(ergebnis.protokoll);
    melden();
    return ergebnis.protokoll;
  };
  return {
    art: 'beispiel',
    standardZiel: 14,
    heute: () => heute,
    async rechnungen() { return bestand.map(x => ({ ...x })); },
    async alsBezahlt(nr, bezahltAm) { return anwenden(nr, alsBezahlt(finden(nr), { bezahltAm, heute })); },
    async zahlungZuruecknehmen(nr) { return anwenden(nr, zahlungZuruecknehmen(finden(nr))); },
    async protokoll() { return protokoll.map(x => ({ ...x })); },
    nurLesen: false,
    abonnieren(fn) { zuhoerer.add(fn); return () => zuhoerer.delete(fn); }
  };
}
