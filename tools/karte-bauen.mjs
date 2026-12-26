/* Baut die Offline-Karte für das Kundenkonto aus OpenStreetMap-Daten (© OpenStreetMap-Mitwirkende, ODbL).
   Aufruf: node tools/karte-bauen.mjs <karte-roh.json.gz>
   Die Rohdaten liegen nicht im Projekt. Die Karte zeigt Leipzig und Taucha als Ganzes, nie einzelne Kundenobjekte.
   Ergebnis: src/renderer/bereiche/kundenkonto/karte/daten-grund.js und daten-haus.js (gepackte Vektorkacheln). */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import geojsonvt from 'geojson-vt'; import vtpbf from 'vt-pbf';
const roh = JSON.parse(zlib.gunzipSync(fs.readFileSync(process.argv[2])).toString('utf8'));
const ZIEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/renderer/bereiche/kundenkonto/karte');
const paare = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] / 1e6, a[i + 1] / 1e6]); return r; };
const F = (geometry, properties, id) => ({ type: 'Feature', geometry, properties, ...(id ? { id } : {}) });
const area = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += (r[i][0] - r[i + 1][0]) * (r[i][1] + r[i + 1][1]); return s / 2; };
const drin = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const dreh = (r, pos) => (area(r) > 0) === pos ? r : r.slice().reverse();
const flaeche = (aussen, innen) => { const A = aussen.map(paare).map(r => [dreh(r, true)]); for (const l of innen.map(paare)) { const a = A.find(x => drin(l[0], x[0])); if (a) a.push(dreh(l, false)); } return { type: 'MultiPolygon', coordinates: A }; };
const M2 = 111320 * 111320 * Math.cos(51.34 * Math.PI / 180);   // Quadratgrad → Quadratmeter

/* Straßen: gleiche Klasse und gleicher Name werden zusammengefasst */
const KL = { motorway: 1, trunk: 1, primary: 2, secondary: 3, tertiary: 4, unclassified: 5, residential: 5, living_street: 6, pedestrian: 6, service: 6, motorway_link: 3, trunk_link: 3, primary_link: 4, secondary_link: 4, 'r:rail': 8, 'r:tram': 9 };
const S = new Map();
for (const [art, name, tunnel, g] of roh.str) { if (tunnel && art.startsWith('r:')) continue; const k = KL[art]; if (!k) continue; const s = k + '|' + (k < 8 ? name : ''); if (!S.has(s)) S.set(s, { k, name: k < 8 ? name : '', l: [] }); S.get(s).l.push(paare(g)); }
const strassen = [...S.values()].flatMap(x => x.l.map(l => F({ type: 'LineString', coordinates: l }, x.name ? { k: x.k, n: x.name } : { k: x.k })));
const WALD = new Set(['forest', 'wood']), LEICHT = new Set(['grass', 'meadow', 'garden', 'allotments', 'recreation_ground', 'cemetery']);
const gruen = roh.gruen.map(([art, name, a, i]) => { const g = flaeche(a, i); const m2 = g.coordinates.reduce((s, p) => s + Math.abs(area(p[0])), 0) * M2; return { m2, f: F(g, { k: WALD.has(art) ? 1 : LEICHT.has(art) ? 3 : 2, ...(art === 'park' && name && m2 > 20000 ? { n: name } : {}) }) }; }).filter(x => x.m2 > 250).map(x => x.f);
const wasser = roh.wasser.map(([, , a, i]) => F(flaeche(a, i), {}));
const fluss = roh.fluss.map(([art, name, g]) => F({ type: 'LineString', coordinates: paare(g) }, { k: art === 'river' ? 1 : 2, ...(name ? { n: name } : {}) }));
const RANG = { city: 1, town: 2, suburb: 3, village: 4, quarter: 4, neighbourhood: 5, bahnhof: 6 };
const orte = roh.orte.filter(o => o[1]).map(([art, n, x, y]) => F({ type: 'Point', coordinates: [x / 1e6, y / 1e6] }, { k: RANG[art] || 5, n }));
const grundlagen = { gruen, wasser, fluss, strassen, orte };

/* Häuser: gemessene Höhe, sonst Geschosse × 3,1 m + Dach, sonst neutraler Wert nach Gebäudeart und Größe (g = 1: geschätzt) */
const FLACH = new Set(['garage', 'garages', 'shed', 'carport', 'roof', 'hut', 'kiosk', 'greenhouse', 'allotment_house', 'cabin', 'service', 'bungalow']);
const stat = { hoehe: 0, geschosse: 0, geschaetzt: 0 }; let id = 0;
const haeuser = [];
for (const [h, l, dach, art, a, i] of roh.haus) {
  const g = flaeche(a, i); const m2 = g.coordinates.reduce((s, p) => s + Math.abs(area(p[0])), 0) * M2; if (m2 < 12) continue;
  let hoch, gesch = 0;
  if (h > 1.5 && h < 200) { hoch = h; stat.hoehe++; }
  else if (l > 0 && l < 50) { hoch = l * 3.1 + (dach ? dach * 2 : 1.5); stat.geschosse++; }
  else { gesch = 1; stat.geschaetzt++; hoch = FLACH.has(art) || m2 < 45 ? 3 : ['house', 'detached', 'semidetached_house', 'terrace'].includes(art) ? 7.5 : art === 'apartments' ? 14 : art === 'church' ? 18 : ['industrial', 'warehouse', 'retail', 'supermarket'].includes(art) ? 7 : m2 < 90 ? 5 : 9; }
  haeuser.push(F(g, { h: Math.round(hoch * 2) / 2, ...(gesch ? { g: 1 } : {}) }, ++id));
}

const kacheln = (ebenen, zmin, zmax, opt) => {
  const T = {};
  const idx = Object.fromEntries(Object.entries(ebenen).map(([n, f]) => [n, new geojsonvt({ type: 'FeatureCollection', features: f }, { maxZoom: zmax, indexMaxZoom: zmax, indexMaxPoints: 0, extent: 4096, buffer: 64, ...opt })]));
  const tx = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z), ty = (lat, z) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
  for (let z = zmin; z <= zmax; z++) for (let x = tx(12.27, z); x <= tx(12.51, z); x++) for (let y = ty(51.40, z); y <= ty(51.285, z); y++) {
    const L = {}; for (const [n, i] of Object.entries(idx)) { const t = i.getTile(z, x, y); if (t && t.features.length) L[n] = z < 13 && n === 'strassen' ? { ...t, features: t.features.filter(f => f.tags.k <= (z < 12 ? 3 : 4) || f.tags.k === 8) } : t; }
    if (Object.keys(L).length) T[z + '/' + x + '/' + y] = zlib.gzipSync(Buffer.from(vtpbf.fromGeojsonVt(L, { version: 2 })), { level: 9 });
  }
  return T;
};
const schreiben = (datei, T) => {
  const verz = {}; let o = 0; const teile = []; for (const [k, b] of Object.entries(T)) { verz[k] = [o, b.length]; o += b.length; teile.push(b); }
  fs.mkdirSync(ZIEL, { recursive: true });
  fs.writeFileSync(path.join(ZIEL, datei), `// Kartendaten © OpenStreetMap-Mitwirkende, Lizenz ODbL 1.0. Erzeugt von tools/karte-bauen.mjs, nicht von Hand ändern.\nexport const verzeichnis = ${JSON.stringify(verz)};\nexport const daten = '${Buffer.concat(teile).toString('base64')}';\n`);
  console.log(datei, Object.keys(T).length, 'Kacheln', Math.round(o / 1024) + ' KB');
};
schreiben('daten-grund.js', kacheln(grundlagen, 10, 14, { tolerance: 3 }));
schreiben('daten-haus.js', kacheln({ haeuser }, 14, 14, { tolerance: 0.5 }));
console.log('Häuser', haeuser.length, stat);
