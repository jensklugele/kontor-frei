// Bereich „Dateiarchiv“: je Monat und Jahr das Steuerberater-Paket, darunter alle festgeschriebenen Belege in Nummernfolge.
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { laden, paketSpeichern } from '../steuerberater/index.js';
import { statusText, sgn } from '../rechnungen/kern.js';
import { istEntwurfsId } from '../rechnungen/schreiben.js';
import { jahre, monatsliste, jahresstand, nummernfolge, ketten } from './kern.js';
import './dateiarchiv.css';

let JAHR = '', BELEGE = 'fest', LAEUFT = false;
const eur = v => Number(v || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const tag = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const wann = v => { const d = new Date(v); return d.toLocaleDateString('de-DE') + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
const viele = (n, ein, mehr) => n + ' ' + (n === 1 ? ein : mehr);
const nrText = i => (istEntwurfsId(i.nr) ? 'Entwurf' : i.nr);
const nrKnopf = (nr, text) => `<button type="button" class="da-nr" data-nr="${esc(nr)}" aria-label="${esc(text || nr)} öffnen">${esc(text || nr)}</button>`;

function standHtml(m) {
  if (m.lage === 'spaeter') return ['grau', 'Noch nicht begonnen'];
  if (m.gespeichert) {
    if (m.neu) return ['gelb', `Gespeichert am ${wann(m.gespeichert)}. Danach ${m.neu === 1 ? 'kam 1 Beleg' : 'kamen ' + m.neu + ' Belege'} dazu, bitte neu speichern`];
    if (m.zuFrueh) return [m.lage === 'laeuft' ? 'grau' : 'gelb', `Zwischenstand vom ${wann(m.gespeichert)}`];
    return ['gruen', `Gespeichert am ${wann(m.gespeichert)}`];
  }
  if (m.lage === 'laeuft') return ['grau', 'Läuft noch'];
  if (m.lage === 'letzterTag') return ['gelb', 'Heute ist der letzte Tag, jetzt speichern'];
  return m.belege ? ['gelb', 'Noch nicht gespeichert'] : ['grau', 'Keine Belege'];
}
function karte(m, art) {
  const [farbe, text] = standHtml(m); const jetzt = m.lage === 'laeuft' || m.lage === 'letzterTag';
  return `<li class="da-monat ${jetzt ? 'jetzt' : ''} ${art === 'jahr' ? 'da-jahrespaket' : ''}">
    <div class="da-oben"><b>${esc(m.name)}</b>${jetzt ? `<span class="da-marke">${art === 'jahr' ? 'laufendes Jahr' : 'laufender Monat'}</span>` : ''}</div>
    <span class="da-zahl">${viele(m.belege, 'Beleg', 'Belege')}</span>
    <span class="da-stand ${farbe}">${esc(text)}</span>
    <button type="button" class="knopf klein" data-paket="${esc(m.wert)}" data-art="${art}" ${m.lage === 'spaeter' ? 'disabled' : ''} aria-label="Paket ${esc(m.name)} speichern">Paket speichern</button></li>`;
}
function ketteHtml(k, i) {
  if (!k) return '';
  const glied = (x, wort) => `<span class="da-glied">${wort} ${String(x.nr) === String(i.nr) ? `<b>${esc(nrText(x))}</b>` : nrKnopf(x.nr, nrText(x))}</span>`;
  const T = [k.original ? glied(k.original, 'Rechnung') : `<span class="da-glied">Rechnung ${esc(k.originalNr)}</span>`];
  if (k.storno) T.push(glied(k.storno, 'Storno'));
  k.ersatz.forEach(e => T.push(glied(e, e.status === 'entwurf' ? 'neue Rechnung, noch' : 'neue Rechnung')));
  return `<div class="da-kette">${T.join('<span aria-hidden="true">→</span>')}</div>${k.hinweise.map(h => `<div class="hinweiszeile">${esc(h)}</div>`).join('')}`;
}
const belegZeile = (i, K) => { const c = window.HMS.calc(i);
  return `<tr class="${i.status === 'storniert' ? 'da-storniert' : ''}"><td>${nrKnopf(i.nr)}</td><td>${tag(i.datum)}</td><td>${esc((i.empfaenger || [])[0] || '')}<br><span class="blass">${esc(i.objekt || '')}</span>${ketteHtml(K.get(String(i.nr)), i)}</td><td>${esc(statusText(i))}</td><td class="rechts">${eur(sgn(i) * c.brutto)}</td></tr>`; };
const tabelle = zeilen => `<div class="tabellenrahmen"><table class="liste da-liste"><thead><tr><th scope="col">Nummer</th><th scope="col">Datum</th><th scope="col">Empfänger und Objekt</th><th scope="col">Status</th><th scope="col" class="rechts">Brutto</th></tr></thead><tbody>${zeilen}</tbody></table></div>`;

function reiheHtml(r, K) {
  if (!r.belege) return `<h3 class="da-h3">${r.titel}</h3><p class="blass">Noch keine festgeschriebenen Belege.</p>`;
  const urteil = r.fehlt ? `<p class="warnung">▲ ${r.fehlt === 1 ? 'Eine Nummer fehlt' : r.fehlt + ' Nummern fehlen'} zwischen ${esc(r.erste)} und ${esc(r.letzte)}, ohne Erklärung in Kontor.</p>`
    : r.entwuerfe ? `<p class="da-offen">${r.entwuerfe === 1 ? 'Eine Nummer ist' : r.entwuerfe + ' Nummern sind'} noch offen, dort liegt ein Entwurf. Sonst ist jede Nummer von ${esc(r.erste)} bis ${esc(r.letzte)} belegt oder erklärt.</p>`
      : r.belege === 1 ? `<p class="blass">Ein Beleg: ${esc(r.erste)}.</p>` : `<p class="gut">● Von ${esc(r.erste)} bis ${esc(r.letzte)} ist jede Nummer belegt${r.erklaert ? ' oder erklärt' : ''}.</p>`;
  const z = r.zeilen.map(x => x.typ === 'beleg' ? belegZeile(x.i, K)
    : x.typ === 'wechsel' ? `<tr class="da-wechsel"><td colspan="5">${esc(x.text)}</td></tr>`
      : `<tr class="da-luecke ${x.art}"><td>${x.oeffnen ? nrKnopf(x.oeffnen, x.nr) : esc(x.nr)}</td><td colspan="4">${esc(x.text)}</td></tr>`).join('');
  return `<h3 class="da-h3">${r.titel} <span class="blass">(${r.belege})</span></h3>${urteil}${tabelle(z)}`;
}

export default {
  id: 'dateiarchiv',
  titel: 'Dateiarchiv',
  symbol: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  inhalt: 'Monatspakete, Jahrespaket, alle Belege in Nummernfolge',
  async zeigen(el) {
    let d, P;
    try {
      d = await laden();
      P = await db.abfrage("select seq, zeit, aktion, nr, details from rechnung.protokoll where aktion in ('Steuerberater-Paket', 'Entwurf gelöscht', 'Entwurf umnummeriert') or aktion like 'Nummernkreis%' or details ? 'ersetzt' order by seq");
    } catch (e) { el.innerHTML = `<h1>Dateiarchiv</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    const L = d.liste, J = jahre(L); if (!J.includes(JAHR)) JAHR = String(new Date().getFullYear());
    const K = ketten(L, P), N = nummernfolge(L, P, JAHR, d.firma);
    const festAnzahl = N.reihen.reduce((s, r) => s + r.belege, 0) + N.andere.length;
    const altSicht = BELEGE === 'alt' && N.alt.length > 0;
    el.innerHTML = `<div class="da-kopf"><div><h1>Dateiarchiv</h1><p class="blass">Für jeden Monat eine Datei für den Steuerberater, dazu eine fürs ganze Jahr.</p></div>
        <div class="da-jahre" role="group" aria-label="Jahr wählen">${J.map(j => `<button type="button" class="knopf klein ${j === JAHR ? 'haupt' : ''}" data-jahr="${j}" aria-pressed="${j === JAHR}">${j}</button>`).join('')}</div></div>
      <section class="karte" aria-labelledby="da-p"><h2 class="unter" id="da-p">Pakete ${JAHR}</h2>
        <ul class="da-monate">${monatsliste(L, P, JAHR).map(m => karte(m, 'monat')).join('')}${karte(jahresstand(L, P, JAHR), 'jahr')}</ul>
        <p class="blass">In jedem Paket: Übersicht, Rechnungsausgangsbuch, Zahlungseingänge, offene Posten und alle Rechnungen als PDF mit E-Rechnung. Die DATEV-Datei liegt nur im Jahrespaket.</p></section>
      <section class="karte" aria-labelledby="da-b"><div class="da-kopf"><h2 class="unter" id="da-b">Belege ${JAHR} in Nummernfolge</h2>
        ${N.alt.length ? `<div class="da-jahre" role="group" aria-label="Belege wählen"><button type="button" class="knopf klein ${altSicht ? '' : 'haupt'}" data-sicht="fest" aria-pressed="${!altSicht}">Aus Kontor (${festAnzahl})</button><button type="button" class="knopf klein ${altSicht ? 'haupt' : ''}" data-sicht="alt" aria-pressed="${altSicht}">Übernommen (${N.alt.length})</button></div>` : ''}</div>
        ${altSicht ? `<p class="blass">Diese Rechnungen kommen aus einem früheren Programm. Ob ihre Nummern lückenlos sind, kann Kontor nicht prüfen.</p>${tabelle(N.alt.map(i => belegZeile(i, K)).join(''))}`
    : N.reihen.map(r => reiheHtml(r, K)).join('') + (N.andere.length ? `<h3 class="da-h3">Andere Nummern <span class="blass">(${N.andere.length})</span></h3><p class="blass">Diese Nummern passen nicht zum eingestellten Format. Eine Reihenfolge lässt sich daraus nicht prüfen.</p>${tabelle(N.andere.map(i => belegZeile(i, K)).join(''))}` : '')}
        <p class="blass">Geprüft wird von der ersten bis zur letzten Nummer, die Kontor in diesem Jahr festgeschrieben hat.</p></section>`;
    const neu = () => this.zeigen(el);
    el.querySelectorAll('[data-jahr]').forEach(b => { b.onclick = async () => { JAHR = b.dataset.jahr; await neu(); el.querySelector(`[data-jahr="${JAHR}"]`)?.focus(); }; });
    el.querySelectorAll('[data-sicht]').forEach(b => { b.onclick = async () => { BELEGE = b.dataset.sicht; await neu(); el.querySelector(`[data-sicht="${BELEGE}"]`)?.focus(); }; });
    el.querySelectorAll('[data-nr]').forEach(b => { b.onclick = () => import('../rechnungen/index.js').then(m => m.rechnungOeffnen(b.dataset.nr)); });
    el.querySelectorAll('[data-paket]').forEach(b => { b.onclick = async () => {
      if (LAEUFT) return; LAEUFT = true; const w = b.dataset.paket; el.querySelectorAll('[data-paket]').forEach(x => { x.disabled = true; }); b.textContent = 'Wird erstellt …';
      try { await paketSpeichern(b.dataset.art, w, await laden()); } catch (e) { meldung('Paket nicht möglich: ' + fehlertext(e), true); }
      LAEUFT = false; if (!b.isConnected) return; await neu(); el.querySelector(`[data-paket="${w}"]`)?.focus();
    }; });
  }
};
