// Flache Karte ohne WebGL: dieselben Kartendaten, einmal auf eine Leinwand gezeichnet. Kein Schwenken, dafür immer lesbar.
import { esc } from '../../../kern/oberflaeche.js';
import { kachelLesen, kachelX, kachelY } from './kacheln.js';
import { kartenfarben } from './stil.js';
import { kompass } from './kompass.js';

export async function flacheKarte(el, { objekte: O, gewaehlt, klein, beiKlick, quelle }) {
  const dunkel = getComputedStyle(document.documentElement).colorScheme.includes('dark'), f = kartenfarben(dunkel); el.classList.toggle('dunkel', dunkel);
  const zeichnen = async wahl => {
    const eins = O.find(o => o.id === wahl) || (O.length === 1 ? O[0] : null);
    el.innerHTML = `<canvas class="kk-kflach" role="img" aria-label="Flache Karte der Objekte"></canvas><p class="kk-kquelle">${quelle}</p>`;
    const c = el.firstElementChild, w = el.clientWidth || 600, h = el.clientHeight || 300, dpr = devicePixelRatio || 1; c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = f.land; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    const L = eins ? [eins] : O.length ? O : [{ lat: 51.34, lon: 12.38 }];
    let z = 14, k = 1024;   // Bildpunkte je Kachel
    const xs = () => L.map(o => kachelX(o.lon, z)), ys = () => L.map(o => kachelY(o.lat, z));
    if (!eins) { z = 14; for (k = 256; z > 10; z--) if ((Math.max(...xs()) - Math.min(...xs())) * k < w - 80 && (Math.max(...ys()) - Math.min(...ys())) * k < h - 80) break; }
    const mx = (Math.max(...xs()) + Math.min(...xs())) / 2, my = (Math.max(...ys()) + Math.min(...ys())) / 2;
    const px = (tx, ty) => [(tx - mx) * k + w / 2, (ty - my) * k + h / 2];
    const T = []; for (let x = Math.floor(mx - w / 2 / k); x <= Math.floor(mx + w / 2 / k); x++) for (let y = Math.floor(my - h / 2 / k); y <= Math.floor(my + h / 2 / k); y++) T.push([x, y]);
    const K = await Promise.all(T.map(async ([x, y]) => [x, y, await kachelLesen('grund', z, x, y).catch(() => null), eins ? await kachelLesen('haus', z, x, y).catch(() => null) : null]));
    const ebene = (i, name, fn) => { for (const t of K) { const e = t[i] && t[i].layers[name]; if (!e) continue; for (let n = 0; n < e.length; n++) { const m = e.feature(n); g.beginPath(); for (const r of m.loadGeometry()) r.forEach((p, j) => { const [a, b] = px(t[0] + p.x / e.extent, t[1] + p.y / e.extent); if (j) g.lineTo(a, b); else g.moveTo(a, b); }); fn(m.properties); } } };
    ebene(2, 'gruen', p => { g.fillStyle = p.k === 1 ? f.wald : f.gruen; g.fill('evenodd'); });
    ebene(2, 'wasser', () => { g.fillStyle = f.wasser; g.fill('evenodd'); });
    ebene(2, 'fluss', p => { g.strokeStyle = f.wasser; g.lineWidth = p.k === 1 ? 3 : 1; g.stroke(); });
    ebene(2, 'strassen', p => { if (p.k > 7) return; g.strokeStyle = p.k <= 2 ? f.gross : f.strasse; g.lineWidth = (eins ? 2.4 : 1) * Math.max(.6, 4 - p.k * .55); g.stroke(); });
    ebene(3, 'haeuser', () => { g.fillStyle = f.haus; g.fill('evenodd'); });
    for (const o of O) { const [a, b] = px(kachelX(o.lon, z), kachelY(o.lat, z)); if (a < 0 || b < 0 || a > w || b > h) continue;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); p.setAttribute('class', 'kk-kpunkt' + (o.id === wahl ? ' an' : '')); p.setAttribute('viewBox', '0 0 16 16'); p.style.left = a + 'px'; p.style.top = b + 'px';
      p.innerHTML = `<title>${esc(o.titel)}</title><circle cx="8" cy="8" r="6"/>`; if (beiKlick) p.onclick = () => beiKlick(o.id); el.append(p); }
    kompass(el);
  };
  await zeichnen(gewaehlt);
  return { waehlen: id => zeichnen(id), alle: () => zeichnen(null), weg() {} };
}
