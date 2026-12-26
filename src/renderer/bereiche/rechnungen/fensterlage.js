// Kleine Fenster der Aktionsleiste (Scannen, Konditionen): öffnen über ihrem Knopf und bleiben in der mittleren Spalte, damit rechts alles sichtbar bleibt.
/* Reine Rechnung: knopf und spalte als Kästen, fenster { b, h } */
export function lageUeber(knopf, spalte, fenster, luft = 12) {
  const l = Math.max(spalte.left, 0) + luft, r = Math.min(spalte.right, fenster.b) - luft, breite = Math.min(520, r - l);
  return { left: Math.max(l, Math.min(knopf.left, r - breite)), width: breite, bottom: fenster.h - knopf.top + luft, maxHeight: Math.max(160, Math.min(640, knopf.top - 2 * luft - 48)) };
}
export function ueberKnopf(panel, knopf, spalte) {
  const legen = () => { if (!panel.isConnected || !knopf.isConnected) { removeEventListener('resize', legen); return; }
    const m = lageUeber(knopf.getBoundingClientRect(), spalte.getBoundingClientRect(), { b: innerWidth, h: innerHeight }); for (const k in m) panel.style[k] = Math.round(m[k]) + 'px'; panel.style.right = 'auto'; };
  legen(); addEventListener('resize', legen);
}
