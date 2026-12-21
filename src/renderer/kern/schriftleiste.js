// Schriftleiste: erscheint über dem Textfeld, in dem gerade geschrieben wird (Positionen, Kommentarzeilen).
// Fett, Kursiv, Unterstrichen, Farbe, Größe, Schriftart, Formatierung entfernen – wirkt auf den markierten Text.
import { FARBEN, GROESSEN, SCHRIFTEN } from './format.js';

const FARBNAMEN = { '#1d1b20': 'Schwarz', '#7c3aed': 'Lila', '#c0392b': 'Rot', '#1e8449': 'Grün', '#1f5fa8': 'Blau', '#d35400': 'Orange', '#6b6475': 'Grau', '#b7950b': 'Gold', '#0e7c86': 'Petrol', '#c2185b': 'Pink', '#5d4037': 'Braun', '#1a237e': 'Marine' };
const GNAMEN = { k: 'Klein', '': 'Normal', g: 'Groß', xg: 'Sehr groß' };

/* bereich: Element mit den Textfeldern; passt(ta): ob ein Feld formatierbar ist; formatieren(ta, art, wert) */
export function schriftleisteAnbringen(bereich, passt, formatieren) {
  const l = document.createElement('div'); l.className = 'schriftleiste'; l.setAttribute('role', 'toolbar'); l.setAttribute('aria-label', 'Schrift'); l.hidden = true;
  l.innerHTML = `<button type="button" data-a="b" title="Fett (Strg+B)" aria-label="Fett"><b>F</b></button><button type="button" data-a="i" title="Kursiv (Strg+I)" aria-label="Kursiv"><i>K</i></button><button type="button" data-a="u" title="Unterstrichen (Strg+U)" aria-label="Unterstrichen"><u>U</u></button>
    <span class="sl-trenner"></span>
    <div class="sl-farben" role="group" aria-label="Schriftfarbe">${Object.keys(FARBEN).map(c => `<button type="button" class="sl-farbe f-bg-${FARBEN[c]}" data-a="c" data-w="${c}" title="${FARBNAMEN[c]}" aria-label="Farbe ${FARBNAMEN[c]}"></button>`).join('')}</div>
    <span class="sl-trenner"></span>
    <select data-a="g" aria-label="Schriftgröße" title="Schriftgröße">${['k', '', 'g', 'xg'].map(g => `<option value="${g}" ${g === '' ? 'selected' : ''}>${GNAMEN[g]}</option>`).join('')}</select>
    <select data-a="f" aria-label="Schriftart" title="Schriftart"><option value="">Standard</option>${Object.entries(SCHRIFTEN).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
    <span class="sl-trenner"></span>
    <button type="button" data-a="x" title="Formatierung entfernen" aria-label="Formatierung entfernen">⌫</button>`;
  document.body.append(l);
  let feld = null;
  const setzen = () => { if (!feld || !document.body.contains(feld)) { l.hidden = true; return; } const r = feld.getBoundingClientRect(); l.hidden = false; const h = l.offsetHeight || 36;
    l.style.left = Math.max(8, Math.min(r.left, innerWidth - l.offsetWidth - 8)) + 'px'; l.style.top = Math.max(48, r.top - h - 6) + 'px'; };
  bereich.addEventListener('focusin', ev => { if (passt(ev.target)) { feld = ev.target; setzen(); } });
  bereich.addEventListener('focusout', ev => { setTimeout(() => { if (!l.contains(document.activeElement) && document.activeElement !== feld) { l.hidden = true; feld = null; } }, 120); });
  const scroller = bereich.closest('main') || window; scroller.addEventListener('scroll', setzen, { passive: true }); addEventListener('resize', setzen);
  /* Knöpfe nehmen den Fokus nicht weg – die Markierung im Textfeld bleibt */
  l.addEventListener('mousedown', ev => { if (ev.target.closest('button')) ev.preventDefault(); });
  l.addEventListener('click', ev => { const b = ev.target.closest('button[data-a]'); if (!b || !feld) return; formatieren(feld, b.dataset.a, b.dataset.w || null); feld.focus(); });
  let merk = null; l.querySelectorAll('select').forEach(s => {
    s.addEventListener('mousedown', () => { if (feld) merk = [feld.selectionStart, feld.selectionEnd]; });
    s.addEventListener('focus', () => { if (feld && !merk) merk = [feld.selectionStart, feld.selectionEnd]; });
    s.addEventListener('change', () => { if (!feld) return; if (merk) feld.setSelectionRange(merk[0], merk[1]); formatieren(feld, s.dataset.a, s.value || null); merk = null; s.value = ''; if (s.dataset.a === 'g') s.value = ''; feld.focus(); });
  });
  return { entfernen: () => l.remove() };
}
