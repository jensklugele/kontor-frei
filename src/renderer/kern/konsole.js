// Rechte Leiste (Monatsblick) im breiten Fenster: ein festes Stück des Rahmens. Sie bleibt beim Seitenwechsel stehen und wird nicht neu gebaut.
// Ab 1700 Punkten Breite ist sie auf jeder Seite da. Zwischen 1480 und 1700 nur auf der Startseite, sonst bliebe für Rechnungen zu wenig Platz.
// Schmaler: Die Startseite zeigt den Monatsblick wie bisher im Inhalt.
import '../bereiche/start/start.css';
import { monatsblickAnbringen } from '../bereiche/start/monatsblick.js';
import { quelle } from '../daten/quelle.js';

const BREIT = matchMedia('(min-width: 1480px)'), IMMER = matchMedia('(min-width: 1700px)');
let box = null, weg = null, art = '';
export const konsoleDa = () => BREIT.matches;

export function konsoleZeigen() {
  if (!BREIT.matches) { if (box) { if (weg) weg(); box.remove(); box = weg = null; art = ''; } return; }
  if (!box) {
    box = document.createElement('aside'); box.className = 'karte st-monatsblick'; box.id = 'st-monatsblick'; box.setAttribute('aria-label', 'Monatsblick');
    box.innerHTML = '<h2 class="unter">Monatsblick</h2>'; document.querySelector('.rahmen').append(box);
  }
  box.hidden = !(IMMER.matches || (location.hash || '#start') === '#start');
  auffrischen();
}
async function auffrischen() {
  const b = box, q = await quelle().catch(() => null); if (!q || !b || b !== box) return;
  if (!weg || art !== q.art) { if (weg) weg(); art = q.art; weg = monatsblickAnbringen(b, q); }
  else if (b._zeichnen) b._zeichnen().catch(() => {});
}
let t = null; const bald = () => { clearTimeout(t); t = setTimeout(() => { if (box) auffrischen(); }, 400); };
window.addEventListener('kontor:geaendert', bald); window.addEventListener('kontor:frisch', bald);
for (const m of [BREIT, IMMER]) m.addEventListener('change', () => { konsoleZeigen(); if (m === BREIT && (location.hash || '#start') === '#start') window.dispatchEvent(new HashChangeEvent('hashchange')); });
