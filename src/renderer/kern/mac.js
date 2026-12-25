// Mac-Feinheiten: Hinweise zeigen Cmd statt Strg, „Pos1“ gibt es dort nicht (dafür Cmd + Shift + H),
// und der Menüpunkt „Einstellungen …“ öffnet den Bereich.
export const istMac = (p = globalThis.navigator && navigator.platform) => /Mac/i.test(p || '');
export const tasten = (t, mac = istMac()) => mac ? String(t).replace(/Strg(\s?\+\s?)/g, 'Cmd$1').replace(/Alt(\s?\+\s?)Pos1/g, 'Cmd$1Shift$1H') : t;

export function macAnbringen() {
  if (window.kontor && window.kontor.beiZeigen) window.kontor.beiZeigen(b => { if (b === 'einstellungen' && !document.querySelector('.ebene [role="dialog"], dialog[open]')) location.hash = '#einstellungen'; });
  if (!istMac()) return;
  const F = ['title', 'placeholder', 'aria-label'];
  const einer = e => { for (const a of F) { const w = e.getAttribute && e.getAttribute(a); if (w && /Strg|Pos1/.test(w)) e.setAttribute(a, tasten(w)); } };
  const alle = w => { einer(w); if (w.querySelectorAll) w.querySelectorAll('[title*="Strg"],[title*="Pos1"],[placeholder*="Strg"]').forEach(einer); };
  alle(document.documentElement);
  new MutationObserver(l => l.forEach(m => m.type === 'attributes' ? einer(m.target) : m.addedNodes.forEach(k => k.nodeType === 1 && alle(k))))
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: F });
}
