// Privatsphäre: Nach 5 s ohne Maus/Tastatur verschwimmen alle Beträge (kurz durchs Lila, dann milchig weiß). Nach 1 min schläft das Bild:
// alles weich verschwommen in Schwarz-Lila, sichtbar nur Uhrzeit und Arbeitszeit. Jede Bewegung weckt sofort.
// Läuft ein Video, schläft das Bild nicht (Beträge verschwimmen trotzdem). Einstellbar unter Einstellungen → Darstellung.
import { schonerAn } from './schoner-wahl.js';
const lies = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
export const PRIV = { beitraege: () => lies('kontor-privat-betraege', '5') !== 'aus', schlaf: () => lies('kontor-privat-schlaf', '60') !== 'aus',
  sekBetraege: () => Number(lies('kontor-privat-betraege', '5')) || 5, sekSchlaf: () => Number(lies('kontor-privat-schlaf', '60')) || 60 };

const GELD = /(\d[\d.]*,\d{2}\s?€|€\s?\d|\d\s?€|^\s*[-−+]?\d[\d.]*,\d{2}\s*$)/;   // auch reine Beträge in Tabellen, bei denen das Eurozeichen im Spaltenkopf steht
let letzte = Date.now(), verwischt = false, schlaeft = false, ebene = null, takt = null;

function betraegeMarkieren(an) {
  if (!an) { document.querySelectorAll('.priv-geld').forEach(e => e.classList.remove('priv-geld')); return; }
  const wurzeln = [document.getElementById('ansicht'), document.getElementById('rechner'), ...document.querySelectorAll('.st-monatsblick, .ebene')].filter(Boolean);
  for (const w of wurzeln) {
    const gang = document.createTreeWalker(w, NodeFilter.SHOW_TEXT, { acceptNode: n => (GELD.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    let n; while ((n = gang.nextNode())) { const e = n.parentElement; if (e && !e.closest('#brotkrumen')) e.classList.add('priv-geld'); }
    w.querySelectorAll('input').forEach(i => { if (GELD.test(i.value) || i.matches('[data-k="ep"], .re-eingabe')) i.classList.add('priv-geld'); });
  }
  document.querySelectorAll('.kachel-w, [data-geld]').forEach(e => e.classList.add('priv-geld'));
}

async function arbeitszeit() {
  try { const { az } = await import('../bereiche/start/cockpit.js'); const r = await az('status'); const lauf = r.laeuft_seit ? (new Date(r.jetzt) - new Date(r.laeuft_seit)) / 1000 : 0; return { lauf, heute: Number(r.heute_s || 0), laeuft: !!r.laeuft_seit, holt: Date.now() }; } catch (e) { return null; }
}
const hm = s => { s = Math.max(0, Math.round(s / 60)); return Math.floor(s / 60) + ' h ' + String(s % 60).padStart(2, '0') + ' min'; };

async function einschlafen() {
  if (schlaeft) return; const m = document.getElementById('medien'); if (m && m.classList.contains('spielt') && !m.hidden) return;
  schlaeft = true; document.documentElement.classList.add('schlaeft');
  ebene = document.createElement('div'); ebene.className = 'ruhebild'; ebene.setAttribute('aria-hidden', 'true');
  ebene.innerHTML = '<div class="rb-licht"></div><div class="rb-mitte"><div class="rb-uhr"></div><div class="rb-tag"></div><div class="rb-az"></div><div class="rb-hinweis">Maus bewegen zum Aufwecken</div></div>';
  document.body.appendChild(ebene);
  const az = await arbeitszeit();
  const male = () => { if (!ebene) return; const d = new Date();
    ebene.querySelector('.rb-uhr').textContent = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    ebene.querySelector('.rb-tag').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    if (az) { const dazu = az.laeuft ? (Date.now() - az.holt) / 1000 : 0; ebene.querySelector('.rb-az').textContent = 'Arbeitszeit heute ' + hm(az.heute + dazu) + (az.laeuft ? ' · läuft' : ''); } };
  male(); takt = setInterval(male, 1000);
  requestAnimationFrame(() => ebene && ebene.classList.add('an'));
}
let mausX = null, mausY = null;
function aufwachen(ev) {
  if (ev && ev.type === 'mousemove') { const still = ev.screenX === mausX && ev.screenY === mausY; mausX = ev.screenX; mausY = ev.screenY; if (still || Date.now() < schonfrist) return; }   // bewegt sich nur etwas unter der Maus, ist das kein Aufwachen
  letzte = Date.now();
  if (verwischt) { verwischt = false; betraegeMarkieren(false); document.documentElement.classList.remove('privat'); }
  if (schlaeft) { schlaeft = false; clearInterval(takt); document.documentElement.classList.remove('schlaeft'); const e = ebene; ebene = null; if (e) { e.classList.remove('an'); setTimeout(() => e.remove(), 450); } }
}

/* Bildschirmschoner (schlange.js): beginnt mit dem Verschwimmen oder nach eigener Zeit ohne Maus und Tastatur */
export const SCHONER = [['mit', 'mit dem Verschwimmen'], ['10', '10 Sekunden'], ['20', '20 Sekunden'], ['30', '30 Sekunden'], ['60', '1 Minute'], ['120', '2 Minuten'], ['300', '5 Minuten'], ['600', '10 Minuten']];
export const schonerStart = () => { const w = lies('kontor-schoner-start', 'mit'); return SCHONER.some(([a]) => a === w) ? w : 'mit'; };
export const schonerZeit = () => (schonerStart() === 'mit' ? verwischt : (Date.now() - letzte) / 1000 >= Number(schonerStart()));
/* Ruhebild: läuft der Bildschirmschoner, bekommt er immer fünf Minuten, erst dann kommt das Ruhebild. „nie“ bleibt nie. */
export const SCHONER_LAEUFT = 300;
export function ruhebildAb() { const s = schonerStart(), beginn = s === 'mit' ? (PRIV.beitraege() ? PRIV.sekBetraege() : null) : Number(s); return schonerAn() && beginn !== null ? beginn + SCHONER_LAEUFT : PRIV.sekSchlaf(); }
/* „Jetzt ansehen“: so tun, als wäre die Startzeit um. Die Hand an der Maus darf dabei kurz zittern. */
let schonfrist = 0;
export function schonerProbe() { const s = schonerStart(); schonfrist = Date.now() + 2500; letzte = Date.now() - (s === 'mit' ? PRIV.sekBetraege() : Number(s)) * 1000; }
export function privatsphaereStarten() {
  ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'pointerdown'].forEach(t => window.addEventListener(t, aufwachen, { passive: true, capture: true }));
  window.addEventListener('focus', aufwachen);
  setInterval(() => {
    const still = (Date.now() - letzte) / 1000;
    if (PRIV.beitraege() && !verwischt && still >= PRIV.sekBetraege()) { verwischt = true; betraegeMarkieren(true); document.documentElement.classList.add('privat'); }
    else if (verwischt) betraegeMarkieren(true);   // was inzwischen neu gezeichnet wurde, gehört auch verwischt
    if (PRIV.schlaf() && !schlaeft && still >= ruhebildAb()) einschlafen();
  }, 1000);
}
export const _test = { GELD };
