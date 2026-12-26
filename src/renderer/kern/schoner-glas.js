// Wasser- und Glasoptik: gläserne Tropfen, die über das Bild gleiten und es wie eine Linse brechen, dazu Flächen, in denen es wie unter Wasser wogt oder über Feuer flimmert.
// Eigene Elemente mit Hintergrundfilter, nichts am Inhalt wird angefasst. Verwischte Beträge bleiben verwischt, denn gebrochen wird nur, was ohnehin zu sehen ist.
const z = (a, b) => a + Math.random() * (b - a), weich = w => { w = Math.max(0, Math.min(1, w)); return w * w * (3 - 2 * w); };
let H = null;
/* Linsenkarte: Rot verschiebt waagerecht, Grün senkrecht, in der Mitte ruhig, am Rand stark */
function karte() { const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (x + .5) / n * 2 - 1, b = (y + .5) / n * 2 - 1, r = Math.hypot(a, b), k = r < 1 ? r ** 3 : 0, i = (y * n + x) * 4; d.data[i] = 128 - a * k * 127; d.data[i + 1] = 128 - b * k * 127; d.data[i + 2] = 128; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c.toDataURL(); }
export function glasAn() {
  if (H) return; const e = document.createElement('div'); e.id = 'hz-glas'; e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<svg width="0" height="0"><filter id="gl-linse" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage href="${karte()}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="k"/><feDisplacementMap in="SourceGraphic" in2="k" scale=".42" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="gl-wasser" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="1" seed="3" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  document.body.append(e); H = { e, T: [], welle: e.querySelector('feTurbulence') };
}
export function glasAus() { if (H) { H.e.remove(); H = null; } }
export const glasZahl = () => (H ? H.T.length : 0);
export function glasWerden(art, x, y, zeit) {
  if (!H) return; const e = document.createElement('i'), g = art === 'tropfen' ? z(70, 128) : art === 'hitze' ? 190 : z(230, 340); e.className = 'gl-' + art; e.style.width = g + 'px'; e.style.height = (art === 'tropfen' ? g : g * .55) + 'px'; H.e.append(e);
  H.T.push({ e, art, x, y, g, ab: zeit, dauer: art === 'tropfen' ? z(8, 12) : art === 'hitze' ? 5 : z(6, 9), vx: z(-24, 24), vy: art === 'tropfen' ? z(-20, 12) : 0, p: z(0, 6) });
}
/* Gibt die Tropfen zurück, die gerade zerplatzt sind */
export function glasTakt(zeit) {
  if (!H) return []; const weg = []; H.welle.setAttribute('baseFrequency', `${(.012 + Math.sin(zeit * .7) * .003).toFixed(4)} ${(.03 + Math.cos(zeit * .9) * .007).toFixed(4)}`);
  H.T = H.T.filter(o => { const s = zeit - o.ab, w = s / o.dauer; if (w >= 1) { o.e.remove(); if (o.art === 'tropfen') weg.push(o); return false; } const h = Math.min(weich(w / .14), weich((1 - w) / .1)), wob = o.art === 'tropfen' ? Math.sin(zeit * 2.3 + o.p) * .035 : 0; o.nx = o.x + o.vx * s + Math.sin(s * .8 + o.p) * 12; o.ny = o.y + o.vy * s + Math.cos(s * .7 + o.p) * 8;
    const b = o.art === 'tropfen' ? o.g : o.g * .55; o.e.style.opacity = h.toFixed(3); o.e.style.transform = `translate(${(o.nx - o.g / 2).toFixed(1)}px, ${(o.ny - b / 2).toFixed(1)}px) scale(${((.55 + .45 * h) * (1 + wob)).toFixed(3)}, ${((.55 + .45 * h) * (1 - wob)).toFixed(3)})`; return true; });
  return weg;
}
