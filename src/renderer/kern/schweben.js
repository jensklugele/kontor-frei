// Schwebende Fenster (Medien, Rechner): am Kopf verschiebbar, Position wird gemerkt und gilt in jeder Ansicht.
const lies = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const merk = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } };

export function verschiebbar(el, griff, schluessel, standard) {
  const setzen = () => {
    if (el.classList.contains('angedockt')) return;   // sitzt fest im Monatsblick
    const p = lies(schluessel); const s = standard();
    const b = p && p.b ? p.b : s.b; el.style.width = b + 'px';
    const h = el.offsetHeight || 200;
    const x = p ? p.x * window.innerWidth : s.x; const y = p ? p.y * window.innerHeight : s.y;
    el.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - b - 8, x))) + 'px';
    el.style.top = Math.round(Math.max(44, Math.min(window.innerHeight - Math.min(h, 80), y))) + 'px';
    el.style.right = 'auto'; el.style.bottom = 'auto';
  };
  griff.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || el.classList.contains('angedockt') || ev.target.closest('button, input, select, a, form')) return;
    const r = el.getBoundingClientRect(); const dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    el.classList.add('zieht'); griff.setPointerCapture(ev.pointerId);
    const zug = e => { el.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, e.clientX - dx)) + 'px'; el.style.top = Math.max(44, Math.min(window.innerHeight - 60, e.clientY - dy)) + 'px'; };
    const los = () => { griff.removeEventListener('pointermove', zug); griff.removeEventListener('pointerup', los); el.classList.remove('zieht'); const q = el.getBoundingClientRect(); merk(schluessel, { x: q.left / window.innerWidth, y: q.top / window.innerHeight, b: Math.round(q.width) }); };
    griff.addEventListener('pointermove', zug); griff.addEventListener('pointerup', los);
  });
  griff.addEventListener('dblclick', ev => { if (ev.target.closest('button, input')) return; try { localStorage.removeItem(schluessel); } catch (e) { /* egal */ } setzen(); });
  window.addEventListener('resize', setzen);
  el._setzen = setzen;
  return setzen;
}
export const freierPlatz = () => { const a = document.getElementById('ansicht'); const r = a ? a.getBoundingClientRect() : { right: window.innerWidth - 380 }; return { links: r.right + 8, breite: window.innerWidth - r.right - 24 }; };
