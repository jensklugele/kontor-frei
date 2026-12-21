// Kontor Demo – leuchtende lila Kugel: führt durch das Programm, beantwortet Fragen, hebt Stellen hervor. Ohne Ton, alles als Schrift.
// Inhalte und Ablauf wie Kontor 2.2.4. F1 ruft die Demo, Esc schließt sie.
import { esc } from '../../kern/oberflaeche.js';
import { themen, finde } from './wissen.js';
import './jensi.css';

const warte = ms => new Promise(r => setTimeout(r, ms));
const lies = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const merk = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };

let kugel, blase, ring, startKnopf, T, tour = null, idx = 0, aktiv = false;

const geh = async hash => { if (location.hash !== hash) { location.hash = hash; await warte(450); } };
const neu = async () => { const m = await import('../rechnungen/index.js'); m.neueRechnungOeffnen('', { ohneFrage: true }); for (let i = 0; i < 30 && !document.querySelector('#e-kunde'); i++) await warte(100); };

/* ---------- Ohne Ton ---------- */
/* Die Demo spricht nicht. Alles steht als Schrift in der Blase; die beiden Hüllen bleiben,
   damit die Abläufe (Rundgänge, Themen) unverändert weiterlaufen. */
function sprich(t) { void t; }
function schweig() { if (kugel) kugel.classList.remove('spricht'); }

/* ---------- Position und Hervorhebung ---------- */
function ruhe() { kugel.style.removeProperty('--x'); kugel.style.removeProperty('--y'); kugel.classList.remove('unterwegs', 'oben', 'rechts'); }
function hinZu(t) {
  const r = t.getBoundingClientRect(); const w = innerWidth, h = innerHeight;
  let x = r.right + 18, y = r.top + r.height / 2 - 28; if (x > w - 80) x = Math.max(12, r.left - 74);
  y = Math.max(12, Math.min(h - 70, y));
  kugel.classList.add('unterwegs'); kugel.classList.toggle('oben', y > h / 2); kugel.classList.toggle('rechts', x > w / 2);
  kugel.style.setProperty('--x', x + 'px'); kugel.style.setProperty('--y', y + 'px');
  const pad = 6; ring.style.left = (r.left - pad) + 'px'; ring.style.top = (r.top - pad) + 'px'; ring.style.width = (r.width + 2 * pad) + 'px'; ring.style.height = (r.height + 2 * pad) + 'px'; ring.classList.add('an');
}
function ringAus() { ring.classList.remove('an'); }

/* ---------- Blase ---------- */
function blaseZeigen(h) {
  blase.innerHTML = '<button type="button" class="jensi-x" aria-label="Kontor Demo schließen">✕</button>' + h; blase.hidden = false;
  blase.querySelector('.jensi-x').onclick = () => weg();
}
function menue(antwort) {
  ringAus(); if (!tour) ruhe();
  blaseZeigen(`<h3>Kontor Demo</h3><p>${antwort ? esc(antwort) : 'Such dir ein Thema – oder lass dir Kontor Schritt für Schritt zeigen.'}</p>
    <form class="jensi-frage"><input id="jensi-q" placeholder="z. B. Wie verschicke ich per Post?" aria-label="Frage an die Kontor-Demo" autocomplete="off"><button type="submit" class="knopf haupt">Suchen</button></form>
    <div class="knoepfe"><button type="button" class="knopf haupt" data-t="demo">▶ Demo starten</button><button type="button" class="knopf" id="jensi-weg">Schließen</button></div>
    <div class="jensi-themen" role="list">${T.filter(t => t.id !== 'demo').map(t => `<button type="button" role="listitem" class="knopf" data-t="${t.id}">${esc(t.titel)}</button>`).join('')}</div>
    <p class="jensi-fuss blass klein">Kontor Demo</p>`);
  blase.querySelector('form').onsubmit = e => { e.preventDefault(); frag(blase.querySelector('#jensi-q').value); };
  blase.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => starte(b.dataset.t); });
  blase.querySelector('#jensi-weg').onclick = () => weg();
  setTimeout(() => { const q = blase.querySelector('#jensi-q'); if (q) q.focus(); }, 50);
}
function frag(f) {
  const L = finde(T, f); if (!L.length) { menue('Dazu weiß ich leider noch nichts Genaues. Schau, ob eines dieser Themen passt:'); return; }
  const t = L[0];
  blaseZeigen(`<h3>${esc(t.titel)}</h3><p>${esc(t.antwort)}</p>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="jensi-zeig">Zeig's mir</button><button type="button" class="knopf" id="jensi-mehr">Andere Frage</button></div>
    ${L.length > 1 ? '<p class="blass klein">Passt vielleicht auch: ' + L.slice(1, 3).map(x => `<a href="#" data-t="${x.id}">${esc(x.titel)}</a>`).join(' · ') + '</p>' : ''}`);
  blase.querySelector('#jensi-zeig').onclick = () => starte(t.id); blase.querySelector('#jensi-mehr').onclick = () => menue(); sprich(t.antwort);
  blase.querySelectorAll('a[data-t]').forEach(a => { a.onclick = e => { e.preventDefault(); frag(T.find(x => x.id === a.dataset.t).keys[0]); }; });
  blase.querySelector('#jensi-zeig').focus();
}
async function starte(id) { if (!aktiv) rufen(true); tour = T.find(t => t.id === id); idx = 0; if (tour) await schritt(); }
async function schritt() {
  if (!tour) return; const s = tour.schritte[idx];
  blaseZeigen(`<h3>${esc(tour.titel)}</h3><p aria-live="polite">Einen Moment …</p>`);
  if (s.vor) { try { await s.vor(); } catch (e) { /* Schritt ohne Vorbereitung */ } }
  let t = null; for (let i = 0; i < 10 && !t; i++) { t = document.querySelector(s.sel); if (!t) await warte(150); }
  if (t && t.id !== 'jensi' && t.id !== 'jensi-schwebe') { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); await warte(350); hinZu(t); } else { ringAus(); ruhe(); }
  const letzter = idx === tour.schritte.length - 1;
  blaseZeigen(`<h3>${esc(tour.titel)}</h3><p aria-live="polite">${esc(s.text)}${t ? '' : ' <em>(Gerade nicht sichtbar.)</em>'}</p>
    <div class="knoepfe">${idx > 0 ? '<button type="button" class="knopf" id="jensi-zur">← Zurück</button>' : ''}<button type="button" class="knopf haupt" id="jensi-weiter">${letzter ? 'Fertig ✓' : 'Weiter →'}</button><button type="button" class="knopf" id="jensi-ende">Beenden</button></div>
    <p class="blass klein">Schritt ${idx + 1} von ${tour.schritte.length}</p>`);
  const w = blase.querySelector('#jensi-weiter'); w.focus(); sprich(s.text);
  w.onclick = () => { if (letzter) { tour = null; menue('Super! Noch eine Frage?'); } else { idx++; schritt(); } };
  const z = blase.querySelector('#jensi-zur'); if (z) z.onclick = () => { idx--; schritt(); };
  blase.querySelector('#jensi-ende').onclick = () => { schweig(); tour = null; menue('Rundgang beendet. Noch eine Frage?'); };
}
function rufen(still) {
  aktiv = true; kugel.hidden = false; requestAnimationFrame(() => kugel.classList.add('da'));
  if (startKnopf) startKnopf.setAttribute('aria-expanded', 'true'); if (!still) menue();
}
function weg() {
  tour = null; aktiv = false; schweig(); ringAus(); blase.hidden = true; ruhe(); kugel.classList.remove('da');
  setTimeout(() => { if (!aktiv) kugel.hidden = true; }, 400);
  if (startKnopf) { startKnopf.setAttribute('aria-expanded', 'false'); startKnopf.focus(); }
}

/* Wird von app.js aufgerufen: knopf = „Kontor Demo“ in der Seitenleiste */
export function jensiAnbringen(knopf, ansage) {
  startKnopf = knopf; T = themen({ geh, neu });
  ring = document.createElement('div'); ring.className = 'jensi-ring'; ring.setAttribute('aria-hidden', 'true'); document.body.append(ring);
  kugel = document.createElement('div'); kugel.id = 'jensi-schwebe'; kugel.className = 'jensi-schwebe'; kugel.hidden = true;
  kugel.innerHTML = '<div class="jensi-blase" role="dialog" aria-label="Kontor Demo" hidden></div><button type="button" class="jensi-orb" aria-label="Kontor Demo – Menü öffnen oder schließen"><span class="kugel" aria-hidden="true"></span></button>';
  document.body.append(kugel); blase = kugel.querySelector('.jensi-blase');
  kugel.querySelector('.jensi-orb').onclick = () => { if (blase.hidden || tour) menue(); else { blase.hidden = true; ringAus(); } };
  knopf.setAttribute('aria-expanded', 'false');
  knopf.addEventListener('click', () => (aktiv ? weg() : rufen()));
  document.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); if (aktiv) menue(); else rufen(); } if (e.key === 'Escape' && aktiv && !document.querySelector('.ebene')) weg(); });
  addEventListener('resize', () => { if (tour) ringAus(); });
  try { if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => {}; } catch (e) { /* ohne Stimme */ }
  window.jensi = { starte, frag, menue, rufen, weg };
  void ansage;
}
