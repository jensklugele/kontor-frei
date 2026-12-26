// Kartenkacheln aus dem Programm (kein Netz). Daten © OpenStreetMap-Mitwirkende, ODbL 1.0. Entpackt wird erst, was gezeigt wird.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

export const GEBIET = Object.freeze({ west: 12.27, sued: 51.285, ost: 12.51, nord: 51.40 });
export const inKarte = (lat, lon) => lat > GEBIET.sued && lat < GEBIET.nord && lon > GEBIET.west && lon < GEBIET.ost;
export const kachelX = (lon, z) => (lon + 180) / 360 * 2 ** z;
export const kachelY = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z;

const LADER = { grund: () => import('./daten-grund.js'), haus: () => import('./daten-haus.js') };
const PAKET = {};
function paket(art) {
  return PAKET[art] = PAKET[art] || LADER[art]().then(m => {
    const s = atob(m.daten), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return { verz: m.verzeichnis, b };
  }).catch(e => { delete PAKET[art]; throw e; });
}
/* Eine Kachel als ArrayBuffer, leer wenn es dort nichts gibt */
export async function kachel(art, z, x, y) {
  const p = await paket(art), e = p.verz[z + '/' + x + '/' + y]; if (!e) return new ArrayBuffer(0);
  return new Response(new Blob([p.b.subarray(e[0], e[0] + e[1])]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function kachelLesen(art, z, x, y) { const b = await kachel(art, z, x, y); return b.byteLength ? new VectorTile(new PbfReader(new Uint8Array(b))) : null; }

const imRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < (r[j].x - r[i].x) * (p.y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
const abstand = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
/* Welches Haus gehört zu einer Koordinate? Das, in dem sie liegt, sonst das nächste im Umkreis von höchstens „weit“ Metern. */
export function hausSuchen(ebene, px, py, meterJeEinheit, weit = 22) {
  const p = { x: px, y: py }; let best = null, d = weit / meterJeEinheit;
  for (let i = 0; i < ebene.length; i++) {
    const f = ebene.feature(i); if (f.properties.h < 4) continue;   // Garagen und Schuppen nie
    const ringe = f.loadGeometry(); if (ringe.some(r => imRing(p, r))) return f.id;
    for (const r of ringe) for (let j = 1; j < r.length; j++) { const a = abstand(p, r[j - 1], r[j]); if (a < d) { d = a; best = f.id; } }
  }
  return best;
}
export async function hausNummer(lat, lon) {
  if (!inKarte(lat, lon)) return null;
  const x = kachelX(lon, 14), y = kachelY(lat, 14), t = await kachelLesen('haus', 14, Math.floor(x), Math.floor(y));
  const e = t && t.layers.haeuser; if (!e) return null;
  return hausSuchen(e, (x % 1) * e.extent, (y % 1) * e.extent, 40075016 * Math.cos(lat * Math.PI / 180) / 2 ** 14 / e.extent);
}
