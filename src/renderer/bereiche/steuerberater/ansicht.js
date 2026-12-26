// „CSV aktuell“: zeigt die Tabellen eines Steuerberater-Pakets, ohne etwas zu speichern. Blättern nach Monat und Jahr.
import { esc, fehlertext } from '../../kern/oberflaeche.js';
import { laden } from './index.js';
import { zeitraum, daten, tabellen, MONN } from './kern.js';
import { jahre } from '../dateiarchiv/kern.js';
import { eur } from '../mahnungen/kern.js';
import { paketName, paketMoeglich, monatWert, monatPlus } from './paket-kern.js';
import { knoepfeBinden, stbName } from './paket.js';

const KURZ = [0, 2, 6, 7, 10, 12, 13, 14];   // Beleg-Nr., Datum, Kunde, Objekt, Netto, USt, Brutto, Status
const ZAHL = new Set([10, 11, 12, 13]);
const TITEL = { 2: 'Datum', 12: 'Steuer' };
export const tabellenVon = (liste, art, wert, calc) => { const Z = zeitraum(art, wert); const D = daten(liste, Z.von, Z.bis, calc); return { Z, D, T: tabellen(Z, D) }; };
/* Eine Tabelle als HTML, Zeile für Zeile aus denselben Werten wie die Datei */
export function tabelleHtml(zeilen, alle = false) {
  const [K, ...Z] = zeilen; const S = alle ? K.map((_, i) => i) : KURZ;
  return `<table class="liste csv-tab"><thead><tr>${S.map(i => `<th scope="col" class="${ZAHL.has(i) ? 'rechts' : ''}">${esc((!alle && TITEL[i]) || K[i])}</th>`).join('')}</tr></thead><tbody>${Z.map(z => { const st = z[1] === 'Storno', weg = !st && !!z[17];
    return `<tr class="${st ? 'csv-storno' : weg ? 'csv-weg' : ''}">${S.map(i => `<td class="${ZAHL.has(i) ? 'rechts' : ''}">${i === 0 && !alle ? `<b>${esc(z[0])}</b>${st ? '<span class="csv-marke">Storno</span>' : z[4] !== 'voll' ? `<small>${esc(z[4])}</small>` : ''}` : esc(z[i])}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
}

/* Kleine Vorschau für den Knopf: laufender Monat, höchstens eine Minute alt */
let VOR = null, VORZEIT = 0;
export async function vorschau() {
  if (!VOR || Date.now() - VORZEIT > 60000) { VORZEIT = Date.now(); const p = VOR = laden(); p.catch(() => { if (VOR === p) VOR = null; }); }
  const w = monatWert(), { D, T } = tabellenVon((await VOR).liste, 'monat', w, window.HMS.calc);
  return { name: paketName('monat', w), zeilen: T[0].zeilen.length - 1, neu: D.belege.length, summe: D.sR };
}
/* Beim Draufzeigen oder Anwählen mit der Tastatur erscheint die Vorschau, der Klick öffnet alles */
export function csvKnopf(b) {
  const id = b.id + '-vs'; let auf = false;
  const zu = () => { auf = false; document.getElementById(id)?.remove(); b.removeAttribute('aria-describedby'); };
  const zeigen = async () => {
    if (auf) return; auf = true;
    try {
      const v = await vorschau(); if (!auf || !b.isConnected) return;
      const t = document.createElement('div'); t.id = id; t.className = 'csv-vorschau'; t.setAttribute('role', 'tooltip');
      t.innerHTML = `<b>${esc(v.name)}</b><span>${v.zeilen} Posten, ${v.neu} ${v.neu === 1 ? 'neuer Beleg' : 'neue Belege'}</span><dl><dt>Netto</dt><dd>${eur(v.summe.n)}</dd><dt>Steuer</dt><dd>${eur(v.summe.u)}</dd><dt>Brutto</dt><dd>${eur(v.summe.b)}</dd></dl><small>Klicken zum Ansehen</small>`;
      document.body.append(t); const r = b.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(r.left, innerWidth - t.offsetWidth - 8)) + 'px'; t.style.top = (r.bottom + 8 + t.offsetHeight > innerHeight ? r.top - t.offsetHeight - 8 : r.bottom + 8) + 'px';
      b.setAttribute('aria-describedby', id);
      const weg = setInterval(() => { if (!b.isConnected || !auf) { clearInterval(weg); zu(); } }, 400);
    } catch (e) { zu(); }
  };
  b.addEventListener('mouseenter', zeigen); b.addEventListener('focus', zeigen); b.addEventListener('mouseleave', zu); b.addEventListener('blur', zu);
  b.addEventListener('click', () => { zu(); csvAnsicht('monat', monatWert()); });
}

export async function csvAnsicht(art, wert) {
  if (document.querySelector('.csv-ebene')) return;
  const vorher = document.activeElement; const e = document.createElement('div'); e.className = 'ebene csv-ebene';
  e.innerHTML = `<div class="dialog csv-fenster" role="dialog" aria-modal="true" aria-labelledby="cv-h">
    <div class="csv-kopf"><h2 class="unter" id="cv-h" aria-live="polite"></h2><div class="csv-blaettern"><button type="button" class="knopf klein" id="cv-v" aria-label="Zurück blättern">‹</button><button type="button" class="knopf klein" id="cv-heute">Aktuell</button><button type="button" class="knopf klein" id="cv-n" aria-label="Weiter blättern">›</button><label class="csv-jahr"><span>Jahr</span> <select id="cv-j"></select></label></div></div>
    <div class="csv-monate" id="cv-m" role="group" aria-label="Monat wählen"></div>
    <div class="stb-summen" id="cv-s"></div>
    <div class="csv-wahl"><div class="stb-reiter" role="group" aria-label="Datei wählen" id="cv-t"></div><label class="csv-alle"><input type="checkbox" id="cv-a"> Alle Spalten der Datei</label></div>
    <div class="tabellenrahmen csv-rahmen" id="cv-tab" tabindex="0" role="region" aria-label="Inhalt der Datei"><p class="blass">Wird geladen …</p></div>
    <p id="cv-st" class="pk-ziel" role="status" aria-live="polite"></p>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="cv-ab" disabled>Herunterladen</button><button type="button" class="knopf" id="cv-se" disabled>Senden</button><button type="button" class="knopf" data-nein>Schließen</button></div></div>`;
  const $ = s => e.querySelector(s); $('[data-nein]').onclick = () => { e.remove(); if (vorher && vorher.isConnected && vorher.focus) vorher.focus(); };
  document.body.append(e); $('[data-nein]').focus();
  let d; try { d = await laden(); } catch (x) { $('#cv-tab').innerHTML = `<p class="hinweiszeile">${esc(fehlertext(x))}</p>`; return; }
  if (!e.isConnected) return;
  const calc = window.HMS.calc, J = [...new Set([...jahre(d.liste), wert.slice(0, 4)])].filter(j => paketMoeglich('jahr', j)).sort().reverse(); let datei = 'ausgang', alle = false; const ZAHLEN = new Map();
  const anzahl = w => { if (!ZAHLEN.has(w)) ZAHLEN.set(w, tabellenVon(d.liste, 'monat', w, calc).D.R.length); return ZAHLEN.get(w); };
  const neben = n => (art === 'jahr' ? String(Number(wert) + n) : monatPlus(wert, n));
  const geht = w => paketMoeglich(art, w) && J.includes(w.slice(0, 4));
  const zeichnen = () => {
    const j = wert.slice(0, 4), { Z, D, T } = tabellenVon(d.liste, art, wert, calc), t = T.find(x => x.id === datei);
    $('#cv-h').textContent = paketName(art, wert); $('#cv-v').disabled = !geht(neben(-1)); $('#cv-n').disabled = !geht(neben(1)); $('#cv-j').innerHTML = J.map(x => `<option ${x === j ? 'selected' : ''}>${x}</option>`).join('');
    $('#cv-m').innerHTML = MONN.map((n, k) => { const w = j + '-' + String(k + 1).padStart(2, '0'), da = paketMoeglich('monat', w), z = da ? anzahl(w) : 0, an = art === 'monat' && w === wert;
      return `<button type="button" data-w="${w}" class="${an ? 'an' : ''} ${z ? '' : 'leer'}" aria-pressed="${an}" ${da ? '' : 'disabled'} aria-label="${n} ${j}, ${z} Posten"><b>${n.slice(0, 3)}</b><small>${da ? z : ''}</small></button>`; }).join('') + `<button type="button" data-w="${j}" class="csv-ganz ${art === 'jahr' ? 'an' : ''}" aria-pressed="${art === 'jahr'}"><b>Ganzes Jahr</b><small>${j}</small></button>`;
    const s = t.summe; $('#cv-s').innerHTML = [['Posten', t.zeilen.length - 1], ['Netto', eur(s.n)], ['Steuer', eur(s.u)], ['Brutto', eur(s.b)], ['Neue Belege', D.belege.length]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    $('#cv-t').innerHTML = T.map(x => `<button type="button" data-d="${x.id}" class="${x.id === datei ? 'an' : ''}" aria-pressed="${x.id === datei}">${esc(x.titel)} (${x.zeilen.length - 1})</button>`).join('');
    $('#cv-tab').innerHTML = t.zeilen.length > 1 ? tabelleHtml(t.zeilen, alle) : `<p class="blass">In ${esc(t.titel)} steht für diesen Zeitraum nichts.</p>`; $('#cv-tab').scrollTop = 0;
    e.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => hin(b.dataset.w.length === 4 ? 'jahr' : 'monat', b.dataset.w, `[data-w="${b.dataset.w}"]`); });
    e.querySelectorAll('[data-d]').forEach(b => { b.onclick = () => { datei = b.dataset.d; zeichnen(); $(`[data-d="${datei}"]`).focus(); }; });
  };
  const hin = (a, w, fokus) => { art = a; wert = w; $('#cv-st').textContent = ''; zeichnen(); const f = fokus && $(fokus); if (f && !f.disabled) f.focus(); };
  $('#cv-v').onclick = () => hin(art, neben(-1), '#cv-v'); $('#cv-n').onclick = () => hin(art, neben(1), '#cv-n'); $('#cv-heute').onclick = () => hin('monat', monatWert());
  $('#cv-j').onchange = ev => { const j = ev.target.value; if (art === 'jahr') hin('jahr', j, '#cv-j'); else { const w = j + wert.slice(4); hin('monat', paketMoeglich('monat', w) ? w : monatWert(), '#cv-j'); } };
  $('#cv-a').onchange = ev => { alle = ev.target.checked; zeichnen(); };
  $('#cv-se').textContent = 'An ' + stbName(d.firma) + ' senden'; knoepfeBinden({ ab: $('#cv-ab'), se: $('#cv-se'), st: $('#cv-st'), d: () => d, zeitraum: () => [art, wert] });
  zeichnen(); $('#cv-v').disabled ? $('#cv-heute').focus() : $('#cv-v').focus();
}
