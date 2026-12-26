// Kleine gemeinsame Helfer für alle Bereiche.
import { abfrage, liste } from './speicher.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const fehlertext = e => String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': /, '').replace(/^(Error|error): /, '');

/* Hat der Benutzer gerade etwas gespeichert? (Die stille Tagessicherung zählt nicht.) */
export const istGespeichert = text => /^(gespeichert|(?!tagessicherung)[\wäöüß-]+ gespeichert)/i.test(String(text || ''));

let zeit;
export function meldung(text, fehler = false) {
  let t = document.querySelector('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', fehler ? 'alert' : 'status'); document.body.append(t); }
  t.textContent = text; t.classList.toggle('fehler', !!fehler); t.classList.add('sichtbar');
  clearTimeout(zeit); zeit = setTimeout(() => t.classList.remove('sichtbar'), fehler ? 6000 : 3200);
  if (!fehler && istGespeichert(text)) window.dispatchEvent(new Event('kontor:gespeichert'));   // „Horizont“ zieht dann seine Lichtfäden
}

/* Datenbank aus Sicht der Oberfläche */
export const db = {
  status: () => window.kontor.daten.status(),
  abfrage: (sql, werte) => abfrage(sql, werte),   // immer frisch
  liste: name => liste(name)                      // ganze Liste zum Anzeigen, siehe kern/speicher.js
};

/* Rückfrage im Programmstil (statt Browser-Fenster). Liefert true/false. */
export function frage(titel, text, { ja = 'OK', nein = 'Abbrechen', gefahr = false } = {}) {
  return new Promise(fertig => {
    const vorher = document.activeElement;
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<div class="dialog klein" role="alertdialog" aria-modal="true" aria-labelledby="fr-t" aria-describedby="fr-x">
      <h2 class="unter" id="fr-t">${esc(titel)}</h2><p id="fr-x">${esc(text)}</p>
      <div class="knoepfe"><button type="button" class="knopf ${gefahr ? 'gefahr' : 'haupt'}" data-ja>${esc(ja)}</button><button type="button" class="knopf" data-nein>${esc(nein)}</button></div></div>`;
    const zu = w => { e.remove(); if (vorher && vorher.focus) vorher.focus(); fertig(w); };
    e.querySelector('[data-ja]').onclick = () => zu(true);
    e.querySelector('[data-nein]').onclick = () => zu(false);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(false); });
    document.body.append(e); e.querySelector('[data-nein]').focus();
  });
}

/* Eingabe im Programmstil. art: 'text' | 'date'. Liefert den Wert oder null (Abbrechen). */
export function frageWert(titel, text, { art = 'text', wert = '', ja = 'OK', pflicht = false } = {}) {
  return new Promise(fertig => {
    const vorher = document.activeElement;
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<form class="dialog klein" role="dialog" aria-modal="true" aria-labelledby="fw-t">
      <h2 class="unter" id="fw-t">${esc(titel)}</h2><label class="feld"><span>${esc(text)}</span><input type="${art}" value="${esc(wert)}" ${pflicht ? 'required' : ''}></label>
      <div class="knoepfe"><button type="submit" class="knopf haupt">${esc(ja)}</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`;
    const zu = w => { e.remove(); if (vorher && vorher.focus) vorher.focus(); fertig(w); };
    const f = e.querySelector('form'); const inp = e.querySelector('input');
    f.onsubmit = ev => { ev.preventDefault(); if (pflicht && !inp.value.trim()) { inp.focus(); return; } zu(inp.value.trim()); };
    e.querySelector('[data-nein]').onclick = () => zu(null);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(null); });
    document.body.append(e); inp.focus(); inp.select && inp.select();
  });
}
