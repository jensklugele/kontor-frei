// Nie festhängen: Escape schließt immer das oberste Fenster, das Haus in der Fensterleiste (über Fenstern unten rechts) führt zur Startseite,
// und die wichtigsten Wege gehen auch über die Tastatur. Übersicht mit Strg + # (oder Strg + /).
import { tasten } from './mac.js';
const HAUS = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>';
const SCHLIESSEN = '[data-nein], #st-los, .film-zu, [data-a="schliessen"], [data-r="schliessen"], .fenster-zu, [data-zu], .dialog-zu';
const TEXTE = /^(abbrechen|schließen|zurück|fertig|ok|los geht's|später|überspringen)$/i;
let HAUS_KNOPF = null;

export const offeneEbenen = () => [...document.querySelectorAll('.ebene')].filter(e => e.isConnected && !e.classList.contains('weg'));
export function ebeneSchliessen(e) {
  let k = e.querySelector(SCHLIESSEN);
  if (!k) k = [...e.querySelectorAll('button')].find(b => TEXTE.test(b.textContent.trim()));
  if (!k) { e.remove(); return; }
  k.click();
  setTimeout(() => { if (e.isConnected && !e.classList.contains('weg')) e.remove(); }, 450);   // falls ein Fenster nicht von selbst zugeht
}
export function nachHause() {
  offeneEbenen().reverse().forEach(ebeneSchliessen);
  setTimeout(() => {
    if ((location.hash || '#start') === '#start') window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = '#start';
    const m = document.getElementById('inhalt'); if (m) m.scrollTop = 0;
  }, 60);
}

/* Im normalen Betrieb führt das Haus links in der Fensterleiste nach Hause. Der schwebende Knopf
   erscheint nur noch, wenn ein Fenster offen ist und die Leiste verdeckt – dann unten rechts. */
function hausStand() {
  if (!HAUS_KNOPF) return;
  const auf = offeneEbenen().length > 0;
  HAUS_KNOPF.hidden = !auf;
  HAUS_KNOPF.classList.toggle('ueber-fenster', auf);
}

export const kuerzelListe = [
  ['Esc', 'Fenster oder Dialog schließen'], ['Alt + Pos1', 'Zur Startseite – von überall'], ['Alt + 1 … 9', 'Bereich im Menü links öffnen'],
  ['Strg + N', 'Neue Rechnung'], ['Strg + K', 'Suchen: Rechnung, Kunde, Objekt'], ['Alt + ← / →', 'Vorige / nächste Rechnung'],
  ['Strg + B / I / U', 'Fett, kursiv, unterstrichen im Text'], ['F1', 'Kontor Demo'], ['Strg + #', 'Diese Übersicht']];
export function kuerzelZeigen() {
  if (document.querySelector('.kuerzel-ebene')) return;
  const e = document.createElement('div'); e.className = 'ebene kuerzel-ebene';
  e.innerHTML = `<div class="dialog klein" role="dialog" aria-modal="true" aria-labelledby="kz-t"><h2 class="unter" id="kz-t">Tastenkürzel</h2>
    <dl class="kuerzel-liste">${kuerzelListe.map(([k, t]) => [tasten(k), t]).map(([k, t]) => `<dt>${k.split(' ').map(x => /^[+…/]$/.test(x) ? x : `<kbd>${x}</kbd>`).join(' ')}</dt><dd>${t}</dd>`).join('')}</dl>
    <div class="knoepfe"><button type="button" class="knopf haupt" data-nein>Schließen</button></div></div>`;
  const vorher = document.activeElement;
  e.querySelector('[data-nein]').onclick = () => { e.remove(); hausStand(); if (vorher && vorher.focus) vorher.focus(); };
  document.body.append(e); e.querySelector('[data-nein]').focus();
}

export function navigationAnbringen() {
  if (!HAUS_KNOPF) {
    HAUS_KNOPF = document.createElement('button'); HAUS_KNOPF.type = 'button'; HAUS_KNOPF.className = 'haus-knopf'; HAUS_KNOPF.hidden = true;
    HAUS_KNOPF.title = 'Zur Startseite (Alt + Pos1)'; HAUS_KNOPF.setAttribute('aria-label', 'Zur Startseite');
    HAUS_KNOPF.innerHTML = HAUS + '<span>Start</span>';
    HAUS_KNOPF.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); nachHause(); });
    document.body.appendChild(HAUS_KNOPF);
  }
  new MutationObserver(() => hausStand()).observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('hashchange', hausStand);
  setInterval(hausStand, 600);   // falls ein Fenster ohne Meldung verschwindet
  hausStand();

  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      const o = offeneEbenen(); if (o.length) { ev.preventDefault(); ebeneSchliessen(o[o.length - 1]); setTimeout(hausStand, 350); return; }
      const f = document.activeElement; if (f && f.matches && f.matches('input, textarea, select') && !f.closest('.rechner')) f.blur();
      return;
    }
    if ((ev.altKey && ev.key === 'Home') || (ev.metaKey && ev.shiftKey && ev.key.toLowerCase() === 'h')) { ev.preventDefault(); nachHause(); return; }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === '#' || ev.key === '/')) { ev.preventDefault(); kuerzelZeigen(); return; }
    if (ev.altKey && !ev.ctrlKey && !ev.metaKey && /^[1-9]$/.test(ev.key)) {
      const links = [...document.querySelectorAll('#menue a[href^="#"]')]; const a = links[Number(ev.key) - 1];
      if (a) { ev.preventDefault(); offeneEbenen().reverse().forEach(ebeneSchliessen); location.hash = a.getAttribute('href'); }
    }
  });
}
