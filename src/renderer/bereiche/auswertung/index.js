// Bereich „Auswertung“: Umsatz je Jahr, beste Kunden, Umsatz je Tätigkeit und je Verwaltung – wie Kontor 2.2.4.
import { esc, fehlertext, db } from '../../kern/oberflaeche.js';
import { ausZeile, jahre as jahreVon } from '../rechnungen/kern.js';
import { auswerten } from './umsatz.js';
import { eur } from '../mahnungen/kern.js';
import './auswertung.css';

let AJ = '';

const balken = (rows, lim = 12) => {
  const mx = Math.max(1, ...rows.map(r => r[1]));
  return rows.slice(0, lim).map(([k, v]) => `<div class="balken"><span class="balken-t" title="${esc(k)}">${esc(k)}</span><span class="balken-spur"><span class="balken-b" data-w="${Math.max(0.5, 100 * v / mx).toFixed(2)}"></span></span><span class="balken-n">${eur(v)}</span></div>`).join('') || '<p class="blass">Keine Daten</p>';
};

async function zeigen(el) {
  if (!window.HMS) { el.innerHTML = '<h1>Auswertung</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
  let liste, kunden;
  try {
    [liste, kunden] = await Promise.all([
      db.abfrage('select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen').then(r => r.map(ausZeile)),
      db.abfrage('select kdnr, doc from rechnung.kunden').then(r => new Map(r.map(z => [String(z.kdnr), z.doc])))]);
  } catch (e) { el.innerHTML = `<h1>Auswertung</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const J = jahreVon(liste); if (!J.includes(AJ)) AJ = J[0] || '';
  const a = auswerten(liste, kunden, AJ, window.HMS.calc);
  el.innerHTML = `<h1>Auswertung</h1>
    <div class="karte"><label class="feld schmal"><span>Jahr</span><select id="aj">${J.map(j => `<option ${j === AJ ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label>
      <p class="blass">Gezählt werden alle Rechnungen des Jahres, auch noch nicht festgeschriebene Entwürfe (z. B. vorbereitete Jahresrechnungen). Stornos und stornierte Rechnungen zählen nicht.</p></div>
    <div class="aw-kacheln">
      ${[['Umsatz netto', eur(a.netto)], ['Umsatz brutto', eur(a.brutto)], ['Rechnungen', a.anzahl], ['Kunden', a.kunden], ['Offen, noch nicht bezahlt (brutto)', eur(a.offen)], ['Bezahlt (brutto)', eur(a.bezahlt)]]
        .map(([t, w]) => `<div class="karte aw-kachel"><span>${t}</span><b>${w}</b></div>`).join('')}</div>
    <div class="karte"><h2 class="unter">Beste Kunden (netto)</h2>${balken(a.nachKunde, 15)}</div>
    <div class="karte"><h2 class="unter">Umsatz je Tätigkeit (netto)</h2>${balken(a.nachTaetigkeit)}<p class="blass">Häufigste Tätigkeiten: ${a.haeufigste.map(([k, v]) => esc(k) + ' (' + v + '×)').join(', ') || '–'}</p></div>
    <div class="karte"><h2 class="unter">Umsatz je Verwaltung (netto)</h2>${balken(a.nachVerwaltung)}</div>`;
  el.querySelectorAll('.balken-b').forEach(b => { b.style.width = b.dataset.w + '%'; });
  el.querySelector('#aj').onchange = e => { AJ = e.target.value; zeigen(el); };
}

export default {
  id: 'auswertung',
  titel: 'Auswertung',
  symbol: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  inhalt: 'Beste Kunden, Umsatz je Tätigkeit und Verwaltung',
  zeigen
};
