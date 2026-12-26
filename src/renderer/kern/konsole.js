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
    box.innerHTML = '<h2 class="unter">Monatsblick</h2>'; document.querySelector('.rahmen').append(box); beobachten(box);
  }
  box.hidden = !(IMMER.matches || (location.hash || '#start') === '#start');
  auffrischen();
}
async function auffrischen() {
  const b = box, q = await quelle().catch(() => null); if (!q || !b || b !== box) return;
  if (!weg || art !== q.art) { if (weg) weg(); art = q.art; weg = monatsblickAnbringen(b, q); }
  else if (b._zeichnen) b._zeichnen().catch(() => {});
}
/* Die Leiste steht fest und rollt nicht. Ist das Fenster niedrig, wird ihr Inhalt kleiner (bis 74 Prozent). Reicht das nicht,
   wandern die Erklärtexte in den Hinweis unter der Maus, zuletzt fällt der Kundenring weg (die Liste mit den Zahlen bleibt). */
export function passendMachen(b) {
  if (!b || b.hidden || !b.isConnected) return;
  const passt = () => b.scrollHeight <= b.clientHeight + 1, stufe = (z, n) => { b.style.setProperty('--mb-z', z); b.classList.toggle('mb-eng', n > 0); b.classList.toggle('mb-eng2', n > 1); };
  for (const n of [0, 1, 2]) for (let z = 1; z > .73; z -= .02) { stufe(z.toFixed(2), n); if (passt()) { hinweise(b, n > 0); return; } }
  hinweise(b, true);
}
const hinweise = (b, an) => b.querySelectorAll('.klein.blass').forEach(p => { const e = p.parentElement; if (e === b) return; if (an) e.title = p.textContent.trim(); else e.removeAttribute('title'); });
let gleich = 0; const passen = () => { cancelAnimationFrame(gleich); gleich = requestAnimationFrame(() => passendMachen(box)); };
function beobachten(b) {
  new ResizeObserver(passen).observe(b); b.addEventListener('transitionend', ev => { if (ev.target !== b) passen(); });
  new MutationObserver(m => { if (m.some(x => x.target !== b || x.type === 'childList')) passen(); }).observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
}
let t = null; const bald = () => { clearTimeout(t); t = setTimeout(() => { if (box) auffrischen(); }, 400); };
window.addEventListener('kontor:geaendert', bald); window.addEventListener('kontor:frisch', bald);
for (const m of [BREIT, IMMER]) m.addEventListener('change', () => { konsoleZeigen(); if (m === BREIT && (location.hash || '#start') === '#start') window.dispatchEvent(new HashChangeEvent('hashchange')); });
