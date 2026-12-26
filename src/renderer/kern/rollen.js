// Mausrad überall: Steht der Zeiger links über dem Menü oder rechts über dem Monatsblick, rollt trotzdem die Mitte.
// Menü und Monatsblick selbst bleiben stehen. Fenster darüber (Dialoge, Notizen, Rechner) behalten ihr eigenes Rollen.
const LEISTEN = '.seitenleiste, .st-monatsblick, .jahresuhr';

/* Mausrad-Angabe in Bildpunkte: 0 = Punkte, 1 = Zeilen, 2 = Seiten */
export const punkte = (delta, art, hoehe) => (art === 1 ? delta * 40 : art === 2 ? delta * hoehe * .9 : delta);
/* Neues Ziel: vom laufenden Ziel weiter, damit schnelles Drehen sich aufaddiert, und nie über den Rand hinaus */
export const naechstesZiel = (von, delta, ende) => Math.max(0, Math.min(ende, von + delta));

const rollbar = e => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY);
function mitte() {
  const m = document.getElementById('inhalt'); if (!m) return null;
  if (rollbar(m)) return m;
  return [...m.querySelectorAll('#ansicht *')].find(e => e.clientHeight > 200 && rollbar(e)) || null;   // Seiten, auf denen nur die Liste rollt
}
export function ueberallRollen() {
  let ziel = null, wo = null, zeit = 0;
  addEventListener('wheel', ev => {
    if (ev.defaultPrevented || ev.ctrlKey || !ev.deltaY || document.querySelector('.ebene')) return;
    const t = ev.target; if (!(t instanceof Element) || !(t.closest(LEISTEN) || t.matches('html, body, .rahmen'))) return;
    const m = mitte(); if (!m) return;
    const d = punkte(ev.deltaY, ev.deltaMode, m.clientHeight), fein = Math.abs(d) < 40;   // Touchpad: direkt, Mausrad: weich
    const von = !fein && ziel !== null && wo === m ? ziel : m.scrollTop; wo = m; ziel = naechstesZiel(von, d, m.scrollHeight - m.clientHeight);
    m.scrollTo({ top: ziel, behavior: fein || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    clearTimeout(zeit); zeit = setTimeout(() => { ziel = null; }, 220);
  }, { passive: true });
}
