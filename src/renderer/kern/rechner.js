// Taschenrechner unter der Medien-Kachel: deutsche Schreibweise (Komma), Punkt vor Strich, Prozent, MwSt-Knöpfe, Tastatur.
// Eigener kleiner Rechenweg ohne eval (strenge Sicherheitsregeln).
import { hinFliegen, zurueckFliegen, istOffen, offenMerken } from './fliegen.js';

export function rechne(ausdruck) {
  const s = String(ausdruck).replace(/\s/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\.(?=\d{3}(\D|$))/g, '').replace(/,/g, '.');
  let i = 0;
  const zahl = () => { const m = s.slice(i).match(/^\d*\.?\d+(e[+-]?\d+)?|^\d+\./i); if (!m) throw new Error('Zahl erwartet'); i += m[0].length; let v = parseFloat(m[0]); if (s[i] === '%') { i++; v /= 100; } return v; };
  const faktor = () => { if (s[i] === '-') { i++; return -faktor(); } if (s[i] === '+') { i++; return faktor(); } if (s[i] === '(') { i++; const v = summe(); if (s[i] !== ')') throw new Error('Klammer fehlt'); i++; return v; } return zahl(); };
  const produkt = () => { let v = faktor(); while (s[i] === '*' || s[i] === '/') { const o = s[i++]; const w = faktor(); if (o === '/' && w === 0) throw new Error('Teilen durch 0'); v = o === '*' ? v * w : v / w; } return v; };
  /* „100+19%“ sind 119, wie auf jedem Taschenrechner: Prozent hinter Plus oder Minus gelten für alles davor */
  const summe = () => { let v = produkt(); while (s[i] === '+' || s[i] === '-') { const o = s[i++]; const anteil = /^(\d*\.?\d+)%(?![*/])/.test(s.slice(i)); let w = produkt(); if (anteil) w *= v; v = o === '+' ? v + w : v - w; } return v; };
  if (!s) return 0;
  const v = summe(); if (i !== s.length) throw new Error('Unerwartetes Zeichen'); if (!Number.isFinite(v)) throw new Error('Ungültig');
  return Math.round(v * 1e10) / 1e10;
}
export const zeige = v => (Math.abs(v) >= 1e15 ? v.toExponential(6) : v.toLocaleString('de-DE', { maximumFractionDigits: 10 }));

export function rechnerAnbringen(wurzel, nachbar = null) {
  const el = document.createElement('section'); el.className = 'rechner schwebend'; el.id = 'rechner'; el.setAttribute('aria-label', 'Taschenrechner');
  const T = [['C', 'c', 'fn'], ['⌫', 'zur', 'fn'], ['%', '%', 'fn'], ['÷', '÷', 'op'], ['7'], ['8'], ['9'], ['×', '×', 'op'], ['4'], ['5'], ['6'], ['−', '−', 'op'], ['1'], ['2'], ['3'], ['+', '+', 'op'], ['±', 'vz', 'fn'], ['0'], [',', ','], ['=', '=', 'gleich']];
  el.innerHTML = `<button type="button" class="fenster-zu" data-r="schliessen" aria-label="Rechner schließen" title="Schließen">✕</button><div class="re-kopf"><span class="md-punkt" aria-hidden="true"></span><b>Rechner</b><button type="button" class="md-k" data-r="zu" aria-label="Rechner ein- oder ausklappen">⌄</button></div>
    <div class="re-innen"><form class="re-blase" autocomplete="off"><svg class="re-mik" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/></svg><input class="re-satz" placeholder="Sag oder tipp: zwölf mal 55 plus Mehrwertsteuer" aria-label="Rechenaufgabe in Worten" spellcheck="false"><button type="submit" class="re-los" aria-label="Ausrechnen">↵</button></form>
    <p class="re-tipp" hidden>Zum Sprechen: <kbd>Win</kbd> + <kbd>H</kbd> drücken, dann reden. „Übernimm das als Preis“ trägt das Ergebnis in die Rechnung ein.</p>
    <div class="re-anzeige"><div class="re-verlauf" aria-live="polite"></div><input class="re-eingabe" inputmode="decimal" aria-label="Rechnung eingeben" value="0" spellcheck="false" autocomplete="off"></div>
    <div class="re-extra"><button type="button" data-t="mwst+">+19 %</button><button type="button" data-t="mwst-">−19 %</button><button type="button" data-t="kopie">Kopieren</button></div>
    <div class="re-tasten">${T.map(([t, w = t, k = 'zahl']) => `<button type="button" class="re-t ${k}" data-t="${w}">${t}</button>`).join('')}</div></div>`;
  wurzel.appendChild(el);
  el.hidden = !istOffen('kontor.rechner.offen');
  el.querySelector('[data-r="schliessen"]').onclick = () => rechnerSchliessen();
  const ein = el.querySelector('.re-eingabe'); const verlauf = el.querySelector('.re-verlauf');
  let neuBeginnen = true;
  const zuK = () => { try { return localStorage.getItem('kontor.rechner.zu') === '1'; } catch (e) { return false; } };
  el.classList.toggle('zu', zuK());
  el.querySelector('[data-r="zu"]').onclick = () => { el.classList.toggle('zu'); try { localStorage.setItem('kontor.rechner.zu', el.classList.contains('zu') ? '1' : '0'); } catch (e) { /* egal */ } };
  const ergebnis = () => { try { const v = rechne(ein.value); verlauf.textContent = ein.value + ' ='; ein.value = zeige(v); el.classList.remove('fehler'); } catch (e) { el.classList.add('fehler'); verlauf.textContent = e.message; } neuBeginnen = true; };
  const wert = () => { try { return rechne(ein.value); } catch (e) { return NaN; } };
  const taste = t => {
    if (t === 'c') { ein.value = '0'; verlauf.textContent = ''; neuBeginnen = true; return; }
    if (t === 'zur') { ein.value = ein.value.length > 1 ? ein.value.slice(0, -1) : '0'; neuBeginnen = false; return; }
    if (t === '=') return ergebnis();
    if (t === 'vz') { const v = wert(); if (Number.isFinite(v)) { ein.value = zeige(-v); neuBeginnen = true; } return; }
    if (t === 'mwst+' || t === 'mwst-') { const v = wert(); if (!Number.isFinite(v)) return; const r = t === 'mwst+' ? v * 1.19 : v / 1.19; verlauf.textContent = `${zeige(v)} ${t === 'mwst+' ? '+ 19 % MwSt' : 'ohne 19 % MwSt'} =`; ein.value = zeige(Math.round(r * 100) / 100); neuBeginnen = true; return; }
    if (t === 'kopie') { navigator.clipboard.writeText(ein.value).then(() => { verlauf.textContent = 'Kopiert: ' + ein.value; }).catch(() => {}); return; }
    const op = ['+', '−', '×', '÷', '%'].includes(t);
    if (neuBeginnen && !op) ein.value = ''; else if (ein.value === '0' && !op && t !== ',') ein.value = '';
    ein.value += t; neuBeginnen = false;
  };
  el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { taste(b.dataset.t); b.classList.add('druck'); setTimeout(() => b.classList.remove('druck'), 120); }; });
  ein.addEventListener('focus', () => { if (neuBeginnen) ein.select(); });
  ein.addEventListener('input', () => { neuBeginnen = false; });
  ein.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === '=') { ev.preventDefault(); ergebnis(); } else if (ev.key === 'Escape') { ev.preventDefault(); taste('c'); } else if (ev.key === '*') { ev.preventDefault(); taste('×'); } else if (ev.key === '/') { ev.preventDefault(); taste('÷'); } });
  // Schwebt frei, Standardplatz unter der Medien-Kachel; Kopf zum Verschieben
  import('./schweben.js').then(({ verschiebbar }) => {
    const setzen = verschiebbar(el, el.querySelector('.re-kopf'), 'kontor.rechner.platz', () => { const r = nachbar && !nachbar.hidden ? nachbar.getBoundingClientRect() : (() => { const a = document.getElementById('ansicht'); const rr = a ? a.getBoundingClientRect().right : window.innerWidth - 380; const frei = window.innerWidth - rr - 24; return frei >= 340 ? { left: rr + 8, bottom: 46, width: Math.min(frei - 16, 520) } : { left: window.innerWidth - 382, bottom: 46, width: 360 }; })(); const b = Math.min(Math.max(r.width, 300), 360); return { b, x: r.left + (r.width - b), y: r.bottom + 14 }; });
    setzenR = setzen; setzen(); if (nachbar) new ResizeObserver(() => { try { if (!localStorage.getItem('kontor.rechner.platz')) setzen(); } catch (e) { setzen(); } }).observe(nachbar);
  }).catch(() => {});
  // Sprechblase: Aufgabe in Worten → rechnen; „übernimm das …“ trägt das Ergebnis ins zuletzt benutzte Feld der Rechnung ein
  const satz = el.querySelector('.re-satz'); const tipp = el.querySelector('.re-tipp');
  satz.addEventListener('focus', () => { tipp.hidden = false; });
  satz.addEventListener('blur', () => { setTimeout(() => { tipp.hidden = true; }, 200); });
  el.querySelector('.re-blase').onsubmit = async ev => {
    ev.preventDefault(); const t = satz.value.trim(); if (!t) return;
    const { satzZuAusdruck, uebernahmeZiel } = await import('./sprechrechnen.js');
    const ziel = uebernahmeZiel(t); const ausdruck = satzZuAusdruck(t);
    if (ausdruck) { ein.value = ausdruck; ergebnis(); if (el.classList.contains('fehler')) return; }
    if (ziel) {
      const f = zielFeld(ziel); const v = wert();
      if (!f || !Number.isFinite(v)) { verlauf.textContent = 'Keine Rechnung offen – Ergebnis kopiert.'; navigator.clipboard.writeText(ein.value).catch(() => {}); }
      else { f.value = zeige(Math.round(v * 100) / 100); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); f.classList.add('re-uebernommen'); setTimeout(() => f.classList.remove('re-uebernommen'), 1400); verlauf.textContent = 'Übernommen: ' + f.value; }
    }
    satz.value = '';
  };
  return el;
}

let setzenR = () => {};
import { andocken, vorneSetzen, platz } from './andocken.js';
export function rechnerOeffnen() { const el = document.getElementById('rechner'); if (!el) return; offenMerken('kontor.rechner.offen', true); el.hidden = false; setzenR(); vorneSetzen('rechner'); if (!platz()) hinFliegen(el, document.getElementById('st-rechner')); rechnerKnopf(); }
export async function rechnerSchliessen() { const el = document.getElementById('rechner'); if (!el) return; offenMerken('kontor.rechner.offen', false); if (platz()) { el.classList.add('dock-weg'); await new Promise(f => setTimeout(f, 280)); el.classList.remove('dock-weg'); } else await zurueckFliegen(el, document.getElementById('st-rechner')); el.hidden = true; andocken(); rechnerKnopf(); }
export function rechnerKnopf() { const el = document.getElementById('rechner'); const k = document.getElementById('st-rechner'); if (k && el) { k.classList.toggle('an', !el.hidden); k.setAttribute('aria-pressed', !el.hidden); } }

/* zuletzt benutztes Zahlenfeld im Arbeitsbereich merken (Menge, Preis …) */
let letztesFeld = null;
if (typeof document !== 'undefined') document.addEventListener('focusin', ev => { const f = ev.target; if (f && f.matches && f.matches('#ansicht input:not([type=checkbox]):not([type=radio]):not([type=date]):not([type=file])')) letztesFeld = f; });
/* In der Brutto-Ansicht ist das Netto-Feld gesperrt: dann ins offene Brutto-Feld derselben Zeile schreiben, nie in ein gesperrtes */
function offenesFeld(f) {
  if (!f || !f.readOnly) return f;
  const tr = f.closest('tr'), b = tr && tr.querySelector('[data-epb]'); return b && !b.readOnly ? b : null;
}
function zielFeld(ziel) { return offenesFeld(zielSuchen(ziel)); }
function zielSuchen(ziel) {
  const imEditor = s => document.querySelector('#ansicht ' + s);
  if (ziel === 'ep' || ziel === 'menge') { const zeile = letztesFeld && letztesFeld.closest('tr'); const f = (zeile && zeile.querySelector(`[data-k="${ziel}"]`)) || [...document.querySelectorAll(`#ansicht [data-k="${ziel}"]`)].pop(); if (f) return f; }
  return letztesFeld && document.contains(letztesFeld) ? letztesFeld : imEditor('[data-k="ep"]');
}
