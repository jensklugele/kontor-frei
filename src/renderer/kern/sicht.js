// Netto- oder Bruttoansicht: ein fester Umschalter in der Kopfzeile für das ganze Programm.
// Netto (grün, kleiner Knopf) = das bleibt; Brutto (gelb, großer Knopf) = mit Steuer. Eingeben lässt sich immer nur in der aktiven Ansicht.
const MERK = 'kontor.sicht';
let wert = 'netto';
try { if (localStorage.getItem(MERK) === 'brutto') wert = 'brutto'; } catch (e) { /* ohne Merken */ }
export const sicht = () => wert;
export const sichtName = () => (wert === 'brutto' ? 'brutto' : 'netto');
/* Betrag passend zur Ansicht aus einem Ergebnis von HMS.calc */
export const inSicht = c => (wert === 'brutto' ? c.brutto : c.netto);
/* Offene Rechnung für den Steuerhinweis: { el, c } – gilt nur, solange el auf der Seite ist */
let offen = null;
export const steuerMerken = (el, c) => { offen = { el, c }; };
const geld = v => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(v);
export function witz(c) {
  const kopf = 'Achtung, hier hält das Finanzamt die Hand auf! ';
  return c && c.ust > 0 ? `${kopf}Von ${geld(c.brutto)} brutto kriegt es ${geld(c.ust)}, das sind ${String(c.satz).replace('.', ',')} % auf dein Netto. Dir bleiben ${geld(c.netto)}.`
    : `${kopf}Von 119 € brutto kriegt es 19 €, das sind 19 % auf dein Netto. Dir bleiben 100 €.`;
}

function anzeigen() {
  const h = document.documentElement; h.classList.toggle('sicht-netto', wert === 'netto'); h.classList.toggle('sicht-brutto', wert === 'brutto');
  document.querySelectorAll('.sicht-knopf[data-sicht]').forEach(b => { const an = b.dataset.sicht === wert; b.setAttribute('aria-pressed', String(an)); });
}
let zeit = 0;
export function sichtSetzen(neu) {
  if (neu !== 'netto' && neu !== 'brutto') return; const gleich = neu === wert; wert = neu;
  try { localStorage.setItem(MERK, neu); } catch (e) { /* ohne Merken */ }
  anzeigen(); if (!gleich) document.dispatchEvent(new CustomEvent('kontor:sicht', { detail: neu }));
  const w = document.getElementById('sicht-witz'); if (w) { clearTimeout(zeit); w.hidden = neu !== 'brutto'; if (neu === 'brutto') { w.textContent = witz(offen && offen.el.isConnected ? offen.c : null); zeit = setTimeout(() => { w.hidden = true; }, 9000); } }
}
/* bei jedem Wechsel: fn, solange el noch auf der Seite ist */
export function beiSicht(el, fn) { const h = () => { if (!el.isConnected) { document.removeEventListener('kontor:sicht', h); return; } fn(); }; document.addEventListener('kontor:sicht', h); }

export const schalterHtml = `<div class="sicht-schalter" role="group" aria-label="Alle Beträge netto oder brutto anzeigen und eingeben"><button type="button" class="sicht-knopf netto" data-sicht="netto" aria-pressed="false" title="Nettoansicht: ohne Steuer, der kleinere Betrag. Eingeben kannst du jetzt nur netto.">Netto</button><button type="button" class="sicht-knopf brutto" data-sicht="brutto" aria-pressed="false" title="Bruttoansicht: mit Steuer, der größere Betrag. Eingeben kannst du jetzt nur brutto.">Brutto</button><div id="sicht-witz" class="sicht-witz" role="status" hidden></div></div>`;
export function schalterAnbringen(leiste) { leiste.querySelectorAll('[data-sicht]').forEach(b => { b.onclick = () => sichtSetzen(b.dataset.sicht); }); anzeigen(); }
