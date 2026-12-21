// Vorführmodus: Kontor jemandem zeigen, ohne die echten Umsätze preiszugeben.
// Alle angezeigten Euro-Beträge werden nur in der Anzeige mit einem festen, zufälligen Faktor vergrößert.
// Gespeicherte Daten, PDFs, E-Mails, DATEV und Druck bleiben unberührt. PDF-Vorschauen werden verdeckt.
// Ein kleines Schild „Vorführung“ zeigt, dass der Modus läuft – Klick darauf beendet ihn.
const MUSTER = /(-|−)?(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})(\s| )?€/g;
const ORIG = new WeakMap();
let AN = false; let FAKTOR = 1; let BEOB = null; let SCHILD = null;

const fmt = n => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);
function umrechnen(text) {
  return text.replace(MUSTER, (m, minus, ganz, cent) => {
    const wert = Number(ganz.replace(/\./g, '') + '.' + cent) * (minus ? -1 : 1);
    if (!wert) return m;
    return fmt(Math.round(wert * FAKTOR * 100) / 100);
  });
}
function knotenAendern(k) {
  if (!k.nodeValue || !k.nodeValue.includes('€')) return;
  const p = k.parentElement; if (!p || p.closest('input,textarea,select,.vorfuehr-schild,[contenteditable]')) return;
  const neu = umrechnen(ORIG.has(k) ? ORIG.get(k) : k.nodeValue);
  if (neu === k.nodeValue) return;
  if (!ORIG.has(k)) ORIG.set(k, k.nodeValue);
  k.nodeValue = neu;
}
function durchlaufen(wurzel) {
  if (wurzel.nodeType === 3) { knotenAendern(wurzel); return; }
  const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT); let k;
  while ((k = w.nextNode())) knotenAendern(k);
}
function alleZurueck() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let k;
  while ((k = w.nextNode())) if (ORIG.has(k)) { k.nodeValue = ORIG.get(k); ORIG.delete(k); }
}

const hinweis = t => import('./oberflaeche.js').then(m => m.meldung(t)).catch(() => {});
export const vorfuehrungAn = () => AN;
export function vorfuehrungUmschalten() { if (AN) vorfuehrungAus(); else vorfuehrungStarten(); return AN; }

export function vorfuehrungStarten() {
  if (AN) return;
  AN = true; FAKTOR = 17 + Math.random() * 26; /* je Vorführung anders, nicht zurückrechenbar */
  document.documentElement.classList.add('vorfuehrung');
  durchlaufen(document.body);
  BEOB = new MutationObserver(liste => {
    BEOB.disconnect();
    for (const m of liste) {
      if (m.type === 'characterData') { if (ORIG.has(m.target)) ORIG.delete(m.target); knotenAendern(m.target); }
      else m.addedNodes.forEach(n => durchlaufen(n));
    }
    BEOB.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  BEOB.observe(document.body, { childList: true, subtree: true, characterData: true });
  SCHILD = document.createElement('button'); SCHILD.type = 'button'; SCHILD.className = 'vorfuehr-schild';
  SCHILD.innerHTML = '<span class="vf-funke" aria-hidden="true">✦</span><span><b>Echte Zahlen</b><small>Vorführung beenden</small></span>';
  SCHILD.title = 'Vorführmodus läuft: Beträge sind Fantasiezahlen, nur in der Anzeige. Klick zeigt wieder die echten Zahlen.';
  SCHILD.onclick = vorfuehrungAus;
  const nav = document.querySelector('.seitenleiste nav'); if (nav) nav.after(SCHILD); else document.body.appendChild(SCHILD);
  hinweis('✦ Zahlen werden verhext – nur in der Anzeige. Links unter „Update“ kommst du mit „Echte Zahlen“ zurück.');
}
export function vorfuehrungAus() {
  if (!AN) return;
  AN = false; if (BEOB) { BEOB.disconnect(); BEOB = null; }
  alleZurueck(); document.documentElement.classList.remove('vorfuehrung');
  if (SCHILD) { SCHILD.remove(); SCHILD = null; }
  hinweis('Echte Zahlen sind wieder da.');
}
