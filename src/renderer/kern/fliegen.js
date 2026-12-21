// Fenster fliegen zwischen ihrem Knopf auf der Startseite und ihrem Platz hin und her (Apple-artige Bewegung).
const ruhig = () => document.documentElement.classList.contains('d-ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches;
function bahn(el, knopf, rein) {
  const a = knopf.getBoundingClientRect(); const b = el.getBoundingClientRect();
  const dx = a.left + a.width / 2 - (b.left + b.width / 2); const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  const s = Math.max(0.08, Math.min(a.width / b.width, 0.4));
  const weg = { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0, filter: 'blur(3px)' };
  const mitte = { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 30}px) scale(${(1 + s) / 2})`, opacity: 1, filter: 'blur(0)', offset: 0.45 };
  const da = { transform: 'none', opacity: 1, filter: 'none' };
  return rein ? [weg, mitte, da] : [da, mitte, weg];
}
export function hinFliegen(el, knopf) {
  el.hidden = false; if (!knopf || ruhig() || !knopf.isConnected) return;
  el.animate(bahn(el, knopf, true), { duration: 620, easing: 'cubic-bezier(.2,.9,.25,1)' });
  knopf.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 260 });
}
export function zurueckFliegen(el, knopf) {
  return new Promise(fertig => {
    if (!knopf || ruhig() || !knopf.isConnected || el.hidden) { el.hidden = true; return fertig(); }
    const a = el.animate(bahn(el, knopf, false), { duration: 520, easing: 'cubic-bezier(.5,0,.75,0)' });
    a.onfinish = () => { el.hidden = true; knopf.classList.add('angekommen'); setTimeout(() => knopf.classList.remove('angekommen'), 900); fertig(); };
  });
}
export const istOffen = k => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
export const offenMerken = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* egal */ } };
