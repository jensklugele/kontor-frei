// Andocken: Auf der Startseite (breites Fenster) nehmen Medien und Rechner fest den Platz des Finanzamt-Felds im Monatsblick ein.
// Es ist immer nur eins zu sehen – das zuletzt geöffnete. Das andere wartet unsichtbar (ein Video läuft weiter) und kommt zurück,
// sobald das vordere geschlossen wird. Auf anderen Seiten oder bei schmalem Fenster schweben beide wie gewohnt frei.
const $ = id => document.getElementById(id);
let vorne = null; let beobachtet = false; let ro = null; const gesehen = new WeakSet();

export function platz() {
  const s = $('mb-slot');
  if (!s || !s.isConnected || (location.hash || '#start') !== '#start' || !window.matchMedia('(min-width: 1480px)').matches) return null;
  return s;
}
export const istAngedockt = el => !!el && el.classList.contains('angedockt');
export function vorneSetzen(id) { vorne = id; andocken(); }

function loesen(el) {
  if (!el || !el.classList.contains('angedockt')) return;
  el.classList.remove('angedockt', 'im-hintergrund', 'dock-kreis');
  el.style.width = ''; el.style.left = ''; el.style.top = '';
  if (typeof el._setzen === 'function') el._setzen();
}

export function andocken() {
  const m = $('medien'), r = $('rechner'); const s = platz(); const alle = [m, r];
  if (!beobachtet && (m || r)) {
    beobachtet = true; ro = new ResizeObserver(() => andocken());
    window.addEventListener('resize', () => andocken()); document.addEventListener('scroll', () => { if (document.querySelector('.angedockt')) andocken(); }, true); window.addEventListener('hashchange', () => setTimeout(andocken, 0));
  }
  if (ro) alle.forEach(e => { if (e && !gesehen.has(e)) { gesehen.add(e); ro.observe(e); } });
  const slotAlt = document.querySelector('.mb-slot.belegt');
  if (!s) { alle.forEach(loesen); if (slotAlt) { slotAlt.classList.remove('belegt'); slotAlt.style.minHeight = ''; } return; }
  const offen = alle.filter(e => e && !e.hidden);
  const vorn = offen.find(e => e.id === vorne) || offen[offen.length - 1] || null;
  const panel = s.closest('.st-monatsblick');
  if (!vorn) { alle.forEach(loesen); s.classList.remove('belegt'); s.style.minHeight = ''; if (panel) panel.classList.remove('mit-fenster'); return; }
  const neu = s.dataset.wer !== vorn.id || !s.classList.contains('belegt');
  s.classList.add('belegt'); s.dataset.wer = vorn.id; if (panel) panel.classList.add('mit-fenster');
  const rc = s.getBoundingClientRect();
  for (const e of offen) {
    e.classList.add('angedockt'); e.classList.toggle('im-hintergrund', e !== vorn);
    e.style.width = Math.round(rc.width) + 'px'; e.style.left = Math.round(rc.left) + 'px'; e.style.top = Math.round(rc.top) + 'px';
  }
  alle.forEach(e => { if (e && e.hidden) loesen(e); });
  const h = Math.ceil(vorn.offsetHeight); if (s.style.minHeight !== h + 'px') s.style.minHeight = h + 'px';
  if (neu) { vorn.classList.remove('dock-kreis'); void vorn.offsetWidth; vorn.classList.add('dock-kreis'); setTimeout(() => vorn.classList.remove('dock-kreis'), 1500); }
}
