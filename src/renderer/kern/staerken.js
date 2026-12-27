import { VERHEXT } from './bruecke.js';
import filmUrl from '../assets/Kontor-Film.mp4';
// „Das kann Kontor“: Slogans für den Startbildschirm und eine kurze Kennenlern-Animation beim ersten Start einer Version.
export const SLOGANS = [
  'Rechnung diktiert, bevor der Motor aus ist.',
  'Vom Auto direkt ins Kontor.',
  'Weniger Büro. Mehr Feierabend.',
  'E-Rechnung? Schon erledigt.',
  'Festgeschrieben heißt: fest.',
  'Deine Daten bleiben bei dir.'
];
export const STAERKEN = [
  { t: 'Rechnung per Sprache', x: 'Unterwegs ins Auto sprechen – der Entwurf liegt Sekunden später in Kontor.', h: 'mit Kontor-Server', s: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3' },
  { t: 'In einer Minute zur Rechnung', x: 'Konditionen per Klick, Produkte, Kunden mit Objekten, Schnellsuche per Tastenkürzel.', s: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  { t: 'E-Rechnung inklusive', x: 'ZUGFeRD und XRechnung nach EN 16931, GiroCode zum Bezahlen – ohne Aufpreis.', s: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13l2 2 4-4' },
  { t: 'GoBD-fest', x: 'Festgeschrieben heißt fest. Lückenloses Protokoll, Nummern erst beim Festschreiben, Korrektur nur per Storno.', s: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4' },
  { t: 'Deine Daten bleiben bei dir', x: 'Lokal oder auf deinem eigenen Server. Kein Abo, keine Cloud-Pflicht.', s: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4' },
  { t: 'Monatsblick', x: 'Rechts immer dabei: Umsatz als Ring, Umsatzsteuer fürs Finanzamt, stärkste Monate, beste Zahler.', ziel: '#st-monatsblick', s: 'M12 3a9 9 0 1 0 9 9h-9z M14 3.3A9 9 0 0 1 20.7 10H14z' },
  { t: 'Medien nebenbei', x: 'YouTube und Podcasts laufen weiter, während du arbeitest – rechts im Monatsblick.', ziel: '#medien|#st-medien', s: 'M3 5h18v12H3zM8 21h8M10 9v4l4-2z' },
  { t: 'Rechner mit Sprechblase', x: '„Zwölf mal 55 plus Mehrwertsteuer“ sagen – Ergebnis direkt in die Rechnung übernehmen.', ziel: '#rechner|#st-rechner', s: 'M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M9 14h1M12 14h1M9 17h1M12 17h1M15 14v3' },
  { t: 'Nie festhängen', x: 'Esc schließt jedes Fenster, das leuchtende Haus führt zur Startseite, eine Übersicht zeigt alle Tastenkürzel.', s: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { t: 'Alles im Blick', x: 'Mahnungen, Kontoauszug, Steuerberater-Paket mit DATEV, Zeitkonto – die Kontor-Demo zeigt jeden Schritt.', s: 'M3 20h18M6 16V9M11 16V5M16 16v-6M21 16v-3' }
];
const KEY = 'kontor-staerken-gesehen';
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

/* Einmal je Haupt-/Nebenversion automatisch, sonst über „Was kann Kontor?“ */
export function staerkenWennNeu(version) {
  const v = String(version || '').split('.').slice(0, 2).join('.');
  let alt = ''; try { alt = localStorage.getItem(KEY) || ''; } catch (e) { /* ohne Speicher */ }
  if (alt === v) return Promise.resolve();
  try { localStorage.setItem(KEY, v); } catch (e) { /* ohne Speicher */ }
  return staerkenZeigen();
}

export function staerkenZeigen() {
  return new Promise(fertig => {
    const e = document.createElement('div'); e.className = 'ebene staerken-ebene';
    e.innerHTML = `<div class="dialog staerken" role="dialog" aria-modal="true" aria-labelledby="st-h">
      <span class="kugel gross" aria-hidden="true"></span>
      <h1 id="st-h">Das kann Kontor</h1>
      <p class="staerken-slogan" aria-live="polite">${SLOGANS[0]}</p>
      <ul class="staerken-liste">${STAERKEN.map((s, i) => `<li data-i="${i}">${svg(s.s)}<div><b>${s.t}</b><span>${s.x}</span>${s.h ? `<em>${s.h}</em>` : ''}</div></li>`).join('')}
        <li class="vorfuehr-karte test-karte" role="button" tabindex="0" id="st-test" hidden>${svg('M4 4h16v12H4zM8 20h8M9 10l2 2 4-4')}<div><b>Mit Beispieldaten testen</b><span>Kontor füllt sich mit einer erfundenen Firma, Kunden, Produkten und einem Jahr Rechnungen – zum gefahrlosen Ausprobieren.</span></div></li>
      <li class="vorfuehr-karte" role="button" tabindex="0" id="st-vorf">${svg('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z')}<div><b>${VERHEXT ? 'Zauber aufheben' : 'Kontorhexe: Vorführmodus'}</b><span>${VERHEXT ? 'Zurück zu deinen echten Daten.' : 'Kontor zeigen, ohne etwas zu verraten: Kunden, Adressen und Beträge sind erfunden. Geht auch mit Klick auf das K oben links.'}</span></div></li></ul>
      <div class="knoepfe"><button type="button" class="knopf film-knopf" id="st-film">▶ Kurzfilm ansehen (1½ Min.)</button><button type="button" class="knopf haupt" id="st-los">Los geht's</button></div></div>`;
    document.body.append(e);
    const zu = () => { clearInterval(t); hinfliegen(e); e.classList.add('weg'); setTimeout(() => { e.remove(); fertig(); }, 280); };
    e.querySelector('#st-los').onclick = zu; e.querySelector('#st-los').focus();
    e.querySelector('#st-film').onclick = filmZeigen;
    const tk = e.querySelector('#st-test');
    import('./beispieldaten.js').then(async m => { if (await m.istLeer()) { tk.hidden = false; const los = () => { zu(); setTimeout(() => m.testmodusStarten(), 320); }; tk.onclick = los; tk.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); los(); } }; } }).catch(() => {});
    const vf = e.querySelector('#st-vorf'); const vfLos = () => { zu(); setTimeout(() => import('./hexe.js').then(m => m.hexeRufen()), 320); };
    vf.onclick = vfLos; vf.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); vfLos(); } };
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
    const sl = e.querySelector('.staerken-slogan'); let n = 0;
    const t = setInterval(() => { n = (n + 1) % SLOGANS.length; sl.classList.remove('rein'); void sl.offsetWidth; sl.textContent = SLOGANS[n]; sl.classList.add('rein'); }, 2600);
  });
}

/* Beim Schließen fliegen „Medien“ und „Rechner“ als Karte an ihren echten Platz und lassen ihn kurz aufleuchten */
function hinfliegen(ebene) {
  if (document.documentElement.classList.contains('d-ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  STAERKEN.forEach((s, i) => {
    if (!s.ziel) return; const ziel = s.ziel.split('|').map(q => document.querySelector(q)).find(x => x && !x.hidden && x.getBoundingClientRect().width); const li = ebene.querySelector(`li[data-i="${i}"]`); if (!ziel || !li) return;
    const a = li.getBoundingClientRect(); const b = ziel.getBoundingClientRect(); if (!b.width) return;
    const k = li.cloneNode(true); k.classList.add('staerke-flug'); document.body.appendChild(k);
    Object.assign(k.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    const dx = b.left + b.width / 2 - (a.left + a.width / 2); const dy = b.top + Math.min(b.height, 120) / 2 - (a.top + a.height / 2);
    const anim = k.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1, filter: 'blur(0)' },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) scale(.8) rotate(-2deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0, filter: 'blur(2px)' }
    ], { duration: 900 + i * 40, delay: 120 * (i % 2), easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
    anim.onfinish = () => { k.remove(); ziel.classList.add('angekommen'); setTimeout(() => ziel.classList.remove('angekommen'), 1100); };
  });
}

/* Intro: läuft beim ersten Start nach der Installation einmal von selbst */
const INTRO_KEY = 'kontor-intro-gesehen';
export function introWennNeu() {
  let gesehen = ''; try { gesehen = localStorage.getItem(INTRO_KEY) || ''; } catch (e) { /* ohne Speicher */ }
  if (gesehen) return Promise.resolve();
  try { localStorage.setItem(INTRO_KEY, new Date().toISOString()); } catch (e) { /* ohne Speicher */ }
  return filmZeigen();
}

/* Werbefilm / Intro: eigene Ebene mit Ton, Escape oder ✕ schließt, „Überspringen“ unten rechts */
export function filmZeigen() {
  return new Promise(fertig => {
    const f = document.createElement('div'); f.className = 'ebene film-ebene';
    f.innerHTML = `<div class="film-rahmen" role="dialog" aria-modal="true" aria-label="Kontor-Intro"><button type="button" class="film-zu" aria-label="Intro schließen">✕</button><video src="${filmUrl}" controls autoplay playsinline></video><button type="button" class="knopf film-weiter">Überspringen</button></div>`;
    document.body.append(f);
    let zu = false;
    const schliessen = () => { if (zu) return; zu = true; const v = f.querySelector('video'); try { v.pause(); } catch (x) { /* egal */ } f.classList.add('weg'); document.removeEventListener('keydown', esc, true); setTimeout(() => { f.remove(); fertig(); }, 250); };
    const esc = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); schliessen(); } };
    document.addEventListener('keydown', esc, true);
    f.querySelector('.film-zu').onclick = schliessen; f.querySelector('.film-weiter').onclick = schliessen; f.onclick = ev => { if (ev.target === f) schliessen(); };
    f.querySelector('video').onended = () => setTimeout(schliessen, 1200);
    f.querySelector('.film-weiter').focus();
  });
}
