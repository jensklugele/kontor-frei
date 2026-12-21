// Tageswetter für den Kalender auf der Startseite: Ort → Koordinaten (Open-Meteo-Geocoding), Vorhersage vom Deutschen Wetterdienst über Bright Sky.
// Läuft im Hauptprozess (feste Adressen, keine Daten außer dem Ortsnamen); Ergebnis 1 Stunde zwischengespeichert.
'use strict';
const SPEICHER = new Map();
const tag = d => d.toISOString().slice(0, 10);

async function holen(url) { const r = await fetch(url, { headers: { 'User-Agent': 'Kontor (JK Soft)' }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('Wetterdienst antwortet nicht (' + r.status + ')'); return r.json(); }

/* Stündliche Werte → je Tag: min/max, Niederschlag, häufigstes Symbol (tagsüber) */
function zusammenfassen(stunden) {
  const T = new Map();
  for (const h of stunden || []) {
    const d = String(h.timestamp).slice(0, 10); const z = T.get(d) || { tag: d, min: Infinity, max: -Infinity, regen: 0, sym: {} };
    if (h.temperature != null) { z.min = Math.min(z.min, h.temperature); z.max = Math.max(z.max, h.temperature); }
    z.regen += Number(h.precipitation || 0); const std = Number(String(h.timestamp).slice(11, 13));
    if (h.icon && std >= 8 && std <= 18) z.sym[h.icon] = (z.sym[h.icon] || 0) + 1; T.set(d, z);
  }
  return [...T.values()].map(z => ({ tag: z.tag, min: Math.round(z.min), max: Math.round(z.max), regen: Math.round(z.regen * 10) / 10, symbol: Object.entries(z.sym).sort((a, b) => b[1] - a[1])[0]?.[0] || '' })).filter(z => isFinite(z.min));
}

async function wetter(ort) {
  ort = String(ort || '').trim(); if (!ort) throw new Error('Kein Ort angegeben');
  const k = ort.toLowerCase(); const c = SPEICHER.get(k); if (c && Date.now() - c.zeit < 3600e3) return c.daten;
  const g = await holen('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&country=DE&name=' + encodeURIComponent(ort));
  const p = g && g.results && g.results[0]; if (!p) throw new Error('Ort „' + ort + '“ nicht gefunden');
  const von = new Date(); von.setHours(0, 0, 0, 0); const bis = new Date(von.getTime() + 10 * 864e5);
  const w = await holen(`https://api.brightsky.dev/weather?lat=${p.latitude.toFixed(4)}&lon=${p.longitude.toFixed(4)}&date=${tag(von)}&last_date=${tag(bis)}&tz=Europe/Berlin`);
  const daten = { ort: p.name, tage: zusammenfassen(w.weather), quelle: 'Deutscher Wetterdienst (über Bright Sky)' };
  SPEICHER.set(k, { zeit: Date.now(), daten }); return daten;
}
module.exports = { wetter, zusammenfassen };
