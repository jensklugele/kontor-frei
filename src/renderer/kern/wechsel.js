// Seitenwechsel ohne Unruhe: Das alte Bild bleibt stehen, bis die neue Seite samt Daten fertig ist. Dann ein einziger, kurzer, weicher Wechsel.
// Nichts gleitet, nichts springt. Dauert das Laden länger als LAENGSTENS (langsames Netz), wird trotzdem gewechselt.
import { ruhig } from './effekte.js';
import { offeneAbfragen } from './speicher.js';

export const LAENGSTENS = 700, RUHE = 50;
let LAUF = 0;

/* Fertig heißt: zeigen() ist durch und auf der Seite hat sich RUHE Millisekunden lang nichts mehr geändert. */
export function gesetzt(el, laden, { laengstens = LAENGSTENS, ruhe = RUHE, Beobachter = globalThis.MutationObserver, offen = () => 0 } = {}) {
  return new Promise(fertig => {
    let t = null, durch = false;
    const ende = () => { clearTimeout(t); clearTimeout(deckel); mo.disconnect(); fertig(); };
    const warten = () => { if (!durch) return; clearTimeout(t); t = setTimeout(() => (offen() ? warten() : ende()), ruhe); };
    const mo = new Beobachter(warten); mo.observe(el, { childList: true, subtree: true });
    const deckel = setTimeout(ende, laengstens);
    laden.then(() => { durch = true; warten(); });
  });
}

export function wechseln(el, fuellen) {
  const nr = ++LAUF, w = document.documentElement;
  const weg = () => { if (nr === LAUF) w.classList.remove('wechselt'); };
  w.classList.add('wechselt');
  if (!document.startViewTransition || document.hidden) { gesetzt(el, fuellen(), { offen: offeneAbfragen }).then(weg); return; }
  const v = document.startViewTransition(() => (nr === LAUF ? gesetzt(el, fuellen(), { offen: offeneAbfragen }) : null));
  if (ruhig()) v.ready.then(() => v.skipTransition()).catch(() => {});
  v.ready.catch(() => {}); v.updateCallbackDone.catch(() => {}); v.finished.then(weg, weg);
}
