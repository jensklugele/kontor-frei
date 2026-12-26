// Karte im Kundenkonto: MapLibre GL mit Kacheln aus dem Programm. Kein Netzzugriff. Ohne WebGL gibt es eine flache Karte.
// karteZeigen(el, { objekte: [{id, lat, lon, titel, unter}], gewaehlt, klein, beiKlick }) → { waehlen(id), alle(), weg() }
import { esc } from '../../../kern/oberflaeche.js';
import { GEBIET, inKarte, kachel, hausNummer } from './kacheln.js';
import { stil } from './stil.js';
import { kompass } from './kompass.js';

export const QUELLE = '© OpenStreetMap-Mitwirkende';
export const appleLink = (o) => 'https://maps.apple.com/?q=' + encodeURIComponent(o.adresse || o.titel || '') + (o.lat ? '&ll=' + o.lat + ',' + o.lon : '');
const istDunkel = () => getComputedStyle(document.documentElement).colorScheme.includes('dark');
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('d-ruhig');
const MERK = 'kontor-karte-bild';
const bildWahl = () => { try { return localStorage.getItem(MERK) || 'auto'; } catch (e) { return 'auto'; } };

let ML = null;
async function maplibre() {
  if (ML) return ML;
  const [m, w] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'), import('maplibre-gl/dist/maplibre-gl.css')]);
  m.setWorkerUrl(new URL(w.default, import.meta.url).href);
  m.addProtocol('kontorkarte', async p => { const [, art, z, x, y] = p.url.match(/^kontorkarte:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/); return { data: await kachel(art, +z, +x, +y) }; });
  return (ML = m);
}
export function hatWebGL() { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (e) { return false; } }

export async function karteZeigen(el, opt = {}) {
  try { return await raumkarte(el, opt); }
  catch (e) { console.warn('3D-Karte nicht möglich, nehme die flache:', e && e.message); return (await import('./flach.js')).flacheKarte(el, { ...opt, objekte: aufKarte(opt.objekte), quelle: QUELLE }); }
}
const aufKarte = (L = []) => L.filter(o => o.lat && o.lon && inKarte(o.lat, o.lon));
async function raumkarte(el, { objekte = [], gewaehlt = null, klein = false, beiKlick = null } = {}) {
  const O = aufKarte(objekte);
  el.classList.add('kk-karte'); el.classList.toggle('klein', klein);
  if (!hatWebGL()) throw new Error('kein WebGL2');
  const m = await maplibre(); if (!el.isConnected) return { waehlen() {}, alle() {}, weg() {} };
  let dunkel = bildWahl() === 'auto' ? istDunkel() : bildWahl() === 'dunkel', wahl = gewaehlt, nummern = new Map(), weg = false;
  el.innerHTML = `<div class="kk-kfeld"></div><p class="kk-kquelle">${QUELLE}</p>${klein ? '' : `<div class="kk-kknoepfe">
    <button type="button" data-k="alle" title="Alle Objekte zeigen">Alle</button><button type="button" data-k="neigung" title="Zwischen schräg und von oben wechseln" aria-pressed="true">3D</button><button type="button" data-k="bild" title="Karte hell oder dunkel">Hell/Dunkel</button></div>`}`;
  const start = O.find(o => o.id === wahl) || (O.length === 1 ? O[0] : null);
  const grenzen = () => { const g = new m.LngLatBounds(); (O.length ? O : [{ lon: GEBIET.west + .06, lat: GEBIET.sued + .03 }, { lon: GEBIET.ost - .06, lat: GEBIET.nord - .03 }]).forEach(o => g.extend([o.lon, o.lat])); return g; };
  const karte = new m.Map({
    container: el.firstElementChild, style: stil(dunkel), attributionControl: false, dragRotate: true, pitchWithRotate: true, maxPitch: 68, minZoom: 10.2, maxZoom: 18.6,
    maxBounds: [[GEBIET.west - .03, GEBIET.sued - .02], [GEBIET.ost + .03, GEBIET.nord + .02]], renderWorldCopies: false, fadeDuration: 200, canvasContextAttributes: { antialias: true }, cooperativeGestures: false,
    localIdeographFontFamily: false, locale: { 'NavigationControl.ZoomIn': 'Näher', 'NavigationControl.ZoomOut': 'Weiter weg', 'NavigationControl.ResetBearing': 'Nach Norden ausrichten', 'Map.Title': 'Karte der Objekte' },
    ...(start ? { center: [start.lon, start.lat], zoom: klein ? 16.6 : 16.9, pitch: 56, bearing: -22 } : { bounds: grenzen(), fitBoundsOptions: { padding: 70, maxZoom: 15.2 }, pitch: 42, bearing: 0 })
  });
  if (!klein) { karte.addControl(new m.NavigationControl({ showCompass: false }), 'top-right'); karte.scrollZoom.setWheelZoomRate(1 / 320); }
  else karte.scrollZoom.disable();   // kleine Karte: Mausrad rollt die Seite, Knöpfe und Doppelklick zoomen
  if (klein) karte.addControl(new m.NavigationControl({ showCompass: false }), 'top-right');
  const fahrt = o => (ruhig() ? { ...o, duration: 0 } : { duration: 1800, curve: 1.5, ...o });

  const nadel = kompass(el, () => karte.easeTo(fahrt({ bearing: 0, duration: 700 }))), drehen = () => nadel(karte.getBearing()); karte.on('rotate', drehen); drehen();

  const pins = new Map();
  for (const o of O) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'kk-pin'; b.title = o.titel + (o.unter ? '\n' + o.unter : ''); b.setAttribute('aria-label', o.titel);
    b.innerHTML = `<i aria-hidden="true"></i><span>${esc(o.titel)}</span>`;
    b.onclick = ev => { ev.stopPropagation(); if (beiKlick) beiKlick(o.id); };
    pins.set(o.id, { o, b, marke: new m.Marker({ element: b, anchor: 'bottom', offset: klein ? [0, -26] : [0, 0] }).setLngLat([o.lon, o.lat]).addTo(karte) });
  }
  const faerben = () => {
    if (weg || !karte.getLayer('objekte')) return;
    const alle = [...nummern.values()].filter(n => n != null), eins = nummern.get(wahl);
    karte.setFilter('objekte', ['in', ['id'], ['literal', alle.filter(n => n !== eins)]]);
    karte.setFilter('gewaehlt', ['==', ['id'], eins ?? -1]);
    karte.setFilter('haeuser', ['!', ['in', ['id'], ['literal', alle]]]);
    for (const [id, p] of pins) p.b.classList.toggle('an', id === wahl);
  };
  const nah = () => el.classList.toggle('nah', karte.getZoom() > 14.6); karte.on('zoom', nah); nah();
  karte.on('style.load', faerben); karte.on('error', e => { if (e && e.error) console.warn('Karte:', e.error.message); });
  Promise.all(O.map(async o => { nummern.set(o.id, await hausNummer(o.lat, o.lon).catch(() => null)); })).then(faerben);
  const groesse = new ResizeObserver(() => karte.resize()); groesse.observe(el);
  /* Wird die Seite gewechselt, gibt die Karte Grafikspeicher und Takt frei */
  const waechter = new MutationObserver(() => { if (!el.isConnected) entfernen(); }); waechter.observe(document.getElementById('ansicht') || document.body, { childList: true, subtree: true });
  function entfernen() { if (weg) return; weg = true; waechter.disconnect(); groesse.disconnect(); mq.removeEventListener('change', wechsel); karte.remove(); }
  const setzen = d => { dunkel = d; karte.setStyle(stil(d), { diff: false }); el.classList.toggle('dunkel', d); };
  const mq = matchMedia('(prefers-color-scheme: dark)'), wechsel = () => { if (bildWahl() === 'auto') setzen(istDunkel()); }; mq.addEventListener('change', wechsel);
  el.classList.toggle('dunkel', dunkel);

  const alle = () => { wahl = null; faerben(); karte.fitBounds(grenzen(), fahrt({ padding: 70, maxZoom: 15.2, pitch: 42, bearing: 0 })); };
  const waehlen = id => { const p = pins.get(id); wahl = id; faerben(); if (p) karte.flyTo(fahrt({ center: [p.o.lon, p.o.lat], zoom: Math.max(16.6, karte.getZoom()), pitch: 56, bearing: -22 })); };
  el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => {
    if (b.dataset.k === 'alle') { alle(); if (beiKlick) beiKlick(null); }
    else if (b.dataset.k === 'neigung') karte.easeTo(fahrt(karte.getPitch() > 20 ? { pitch: 0, bearing: 0, duration: 700 } : { pitch: 56, bearing: -22, duration: 700 }));
    else { try { localStorage.setItem(MERK, dunkel ? 'hell' : 'dunkel'); } catch (e) { /* nur für jetzt */ } setzen(!dunkel); }
  }; });
  return { waehlen, alle, weg: entfernen, karte };
}
