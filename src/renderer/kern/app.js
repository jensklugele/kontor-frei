// Kontor – Oberfläche: Menü, Wechsel zwischen den Bereichen, Versionsanzeige.
import { VERHEXT } from './bruecke.js';   // muss als Erstes kommen: legt fest, mit welcher Brücke alles spricht
import { macAnbringen } from './mac.js';
import BEREICHE from '../bereiche/liste.js';
import { jensiAnbringen } from '../bereiche/jensi/index.js';
import { erststartWennNoetig } from './erststart.js';
import { zugangPruefen } from './zugang.js';
import '../styles/elemente.css';
import { startbildschirm, datenbankEffekte } from './effekte.js';
import { kopfzeileAnbringen } from './kopfzeile.js';
import { navigationAnbringen } from './navigation.js';
import { wechseln } from './wechsel.js';
import { konsoleZeigen } from './konsole.js';
import { ueberallRollen } from './rollen.js';

const $ = s => document.querySelector(s);
const SVG = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
let INFO = { version: '?', plattform: '?', electron: '?' };

function menueAufbauen() {
  $('#menue').innerHTML = BEREICHE.map(b =>
    `<li><a href="#${b.id}" data-id="${b.id}">${SVG(b.symbol)}<span>${b.titel}</span></a></li>`).join('');
  gleiterAnbringen();
}

/* Menü: ein weicher Lichtstreifen gleitet mit der Maus von Eintrag zu Eintrag (wie macOS) */
function gleiterAnbringen() {
  const ul = $('#menue'); if (!ul || ul.querySelector('.menue-gleiter')) return;
  const g = document.createElement('li'); g.className = 'menue-gleiter'; g.setAttribute('aria-hidden', 'true'); ul.prepend(g);
  const hin = a => { if (!a) return; g.style.transform = `translateY(${a.offsetTop}px)`; g.style.height = a.offsetHeight + 'px'; g.classList.add('an'); };
  ul.addEventListener('mouseover', ev => hin(ev.target.closest('a')));
  ul.addEventListener('focusin', ev => hin(ev.target.closest('a')));
  ul.addEventListener('mouseleave', () => g.classList.remove('an'));
  ul.addEventListener('focusout', () => { if (!ul.matches(':hover')) g.classList.remove('an'); });
}

/* Oben links steht auf jeder Seite an derselben Stelle das eine Haus, dahinter wo man gerade ist.
   Brotkrumen: Startseite › Bereich › Rechnungsnummer (nur in der Tiefe; auf den Hauptseiten zeigt das Menü links, wo man ist). Alt+Pos1 führt immer zur Startseite. */
const HAUS = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-6h4v6"/></svg>';
function krumen(b, extra) {
  const n = $('#brotkrumen'); if (!n) return;
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  n.hidden = false;
  n.innerHTML = `<a href="#start" class="heim" title="Zur Startseite (Alt + Pos1)">${HAUS}<span>Start</span></a>`
    + (!extra ? `<span class="unsichtbar" aria-current="page">${e(b.titel)}</span>` : `<span class="trenner" aria-hidden="true">›</span><a href="#${b.id}" data-krume-bereich>${e(b.titel)}</a><span class="trenner" aria-hidden="true">›</span><span aria-current="page">${e(extra)}</span>`);
  if (b.id === 'start') n.querySelector('.heim').onclick = ev => { ev.preventDefault(); $('#inhalt').scrollTo({ top: 0 }); };   // schon zu Hause: nur nach oben
  const a = n.querySelector('[data-krume-bereich]'); if (a) a.onclick = ev => { if (location.hash === '#' + b.id) { ev.preventDefault(); window.dispatchEvent(new HashChangeEvent('hashchange')); } };
}
window.addEventListener('kontor:krume', ev => { const id = (location.hash || '#start').slice(1); const b = BEREICHE.find(x => x.id === id) || BEREICHE[0]; krumen(b, ev.detail || ''); });

function zeigen() {
  const id = (location.hash || '#start').slice(1);
  const b = BEREICHE.find(x => x.id === id) || BEREICHE[0];
  document.querySelectorAll('#menue a').forEach(a => {
    if (a.dataset.id === b.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = b.titel + ' – Kontor';
  const el = $('#ansicht'), neu = ZULETZT !== b.id, erster = ZULETZT === null; ZULETZT = b.id;
  const fuellen = () => { krumen(b); konsoleZeigen(); if (neu) $('#inhalt').scrollTop = 0; return Promise.resolve(b.zeigen(el, INFO)).catch(e => { el.innerHTML = '<p class="warnung">Fehler: ' + String(e.message).replace(/</g, '&lt;') + '</p>'; }); };
  el.classList.add('ein');
  if (erster || !neu) fuellen(); else wechseln(el, fuellen);
}
let ZULETZT = null, BERUEHRT = 0;
for (const t of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(t, () => { BERUEHRT = Date.now(); }, { passive: true, capture: true });
/* Beim Nachladen hat sich etwas geändert: still neu zeichnen, solange man auf der Seite noch nichts angefasst hat, sonst nur Bescheid geben. */
let GEWECHSELT = 0; window.addEventListener('hashchange', () => { GEWECHSELT = Date.now(); }, true);
window.addEventListener('kontor:frisch', () => {
  if (!['start', 'rechnungen', 'auswertung', 'mahnungen'].includes(ZULETZT)) return;
  if (BERUEHRT > GEWECHSELT || document.querySelector('.ebene')) { ansage('Es gibt neue Daten. Seite im Menü noch einmal anklicken, dann sind sie da.'); return; }
  const b = BEREICHE.find(x => x.id === ZULETZT); wechseln($('#ansicht'), () => Promise.resolve(b.zeigen($('#ansicht'), INFO)));
});

/* Klick auf eine Verbindungsanzeige zeigt genau diese Verbindung (kern/verbindungen.js), von dort geht es zur Demo. Gibt es Rückfragen vom Abgleich, kommen die zuerst */
document.addEventListener('click', async ev => {
  const a = ev.target.closest && ev.target.closest('a.netz'); if (!a || ev.ctrlKey || ev.metaKey) return; ev.preventDefault();
  let s = {}; try { s = await window.kontor.daten.status(); } catch (e) {}
  if (s.lokal && s.lokal.rueckfragen) { await (await import('./rueckfragen.js')).rueckfragenZeigen(); netz(); return; }
  const teil = a.id === 'netz-srv' ? 'ionos' : a.id === 'netz-lokal' || s.art !== 'server' ? 'lokal' : 'supabase';
  (await import('./verbindungen.js')).verbindungZeigen(teil, { danach: netz });
});
/* Verbindungsanzeige mit Lebenszeichen (alle 60 Sekunden) */
async function netz() {
  const a = $('#netz'); if (!a) return;
  let s = {}; try { s = await window.kontor.daten.status(); } catch (e) {}
  let p = { ok: false }; try { p = await window.kontor.daten.ping(); } catch (e) {}
  const st = p.offline ? 'fehler' : !p.ok ? 'fehler' : s.nurLesen ? 'lesen' : 'ok';
  lokalNetz(s);
  a.dataset.st = st;
  const srv = s.art === 'server';
  a.querySelector('b').textContent = !p.ok ? (srv ? 'Supabase nicht erreichbar' : 'Keine Verbindung') : srv ? 'Supabase verbunden' : 'Lokal';
  a.querySelector('small').textContent = p.offline ? 'Datenbank · Frankfurt · ' + (navigator.onLine ? 'antwortet nicht' : 'kein Internet') : !p.ok ? (p.meldung || s.meldung || '') : (srv ? 'Datenbank · Frankfurt' : 'Datenbank auf diesem PC') + (s.nurLesen ? ' · nur lesen' : '');
  a.title = srv ? 'Supabase (Frankfurt) – Rechnungen, Kunden, Protokoll' : 'Datenbank auf diesem PC';
  if (p.ok) { a.classList.remove('pulst'); void a.offsetWidth; a.classList.add('pulst'); }
}

/* Dritte Anzeige: Lokal (Spiegel auf der Festplatte) – offline, Abgleich, Stand */
const PC_SYMBOL = '<svg class="pc" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/><circle cx="17" cy="12.5" r="1.2"/></svg>';
let LOKAL_VORHER = '', RUECKFRAGEN = 0;
export const zuAlt = v => { const [a, b, c] = String(v || '').split('.').map(n => parseInt(n, 10) || 0); return !!v && (a < 3 || (a === 3 && (b < 2 || (b === 2 && c < 28)))); };
function lokalNetz(s) {
  const l = s && s.lokal; let a = $('#netz-lokal');
  const ohne = !l && s && s.art === 'server' && !s.nurLesen && s.bereit && zuAlt(INFO && INFO.grundVersion);   // Grundprogramm vor 3.2.28 kennt keine lokale Kopie
  if (!ohne && (!l || l.zustand === 'aus')) { if (a) a.remove(); return; }
  if (!a) {
    a = document.createElement('a'); a.href = '#sicherung'; a.id = 'netz-lokal'; a.className = 'netz lokal';
    a.innerHTML = '<span class="orb" aria-hidden="true"></span><span class="nt" aria-live="polite"><b></b><small></small></span>' + PC_SYMBOL + '<span class="sync-ring" aria-hidden="true"></span>';
    ($('#netz-srv') || $('#netz')).after(a);
  }
  if (ohne) {
    a.dataset.st = 'fehler'; a.querySelector('b').textContent = 'Lokal: fehlt'; a.querySelector('small').textContent = 'Ohne Internet geht hier nichts';
    a.title = 'Das installierte Grundprogramm ' + INFO.grundVersion + ' ist zu alt für die Arbeit ohne Internet. Bitte Kontor auf diesem Rechner einmal neu installieren (ab 3.2.54), deine Daten bleiben.'; return;
  }
  const z = l.zustand, n = l.ausstehend || 0;
  const rf = z !== 'offline' && l.rueckfragen || 0; if (rf < RUECKFRAGEN) RUECKFRAGEN = rf; if (rf > RUECKFRAGEN && !document.querySelector('.ebene, .tresor-ebene')) { RUECKFRAGEN = rf; import('./rueckfragen.js').then(m => m.rueckfragenZeigen()).then(netz); }
  const zeit = l.stand ? new Date(l.stand).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  a.dataset.st = z === 'bereit' ? 'ok' : z === 'sync' ? 'verbinde' : z === 'offline' ? 'ok' : 'fehler';   // ohne Internet ist die lokale Kopie trotzdem da
  a.classList.toggle('sync', z === 'sync');
  a.querySelector('b').textContent = z === 'offline' ? 'Lokal bereit' : z === 'sync' ? 'Synchronisiert …' : z === 'bereit' ? 'Lokal bereit' : 'Lokal: Problem';
  a.querySelector('small').textContent = z === 'offline' ? (n ? n + ' Änderung' + (n === 1 ? '' : 'en') + ' warten aufs Netz' : 'Kontor arbeitet mit der Kopie')
    : z === 'sync' ? (l.meldung || 'Daten werden zusammengeführt') : z === 'bereit' ? 'Stand ' + zeit : (l.meldung || '');
  a.title = z === 'offline' ? 'Keine Verbindung zur Datenbank: Kontor arbeitet mit der lokalen Kopie. Rechnungsnummern vergibt nur der Server – Festschreiben geht erst wieder mit Netz.'
    : 'Lokale Kopie für unterwegs ohne Internet' + (zeit ? ' · Stand ' + zeit : '');
  if (rf) { a.dataset.st = 'verbinde'; a.querySelector('b').textContent = rf === 1 ? 'Eine Rückfrage' : rf + ' Rückfragen'; a.querySelector('small').textContent = 'Bitte entscheiden'; }
  document.documentElement.classList.toggle('ist-offline', z === 'offline');
  if (LOKAL_VORHER === 'offline' && z !== 'offline') ansage('Wieder verbunden. Änderungen von unterwegs werden übertragen.');
  if (LOKAL_VORHER && LOKAL_VORHER !== 'offline' && z === 'offline') ansage('Keine Verbindung zur Datenbank. Kontor arbeitet lokal weiter.');
  LOKAL_VORHER = z;
  if (z === 'sync') setTimeout(netz, 3000);   // während des Abgleichs öfter nachsehen
}

/* Zweite Anzeige: Kontor-Server (Sicherung, Mailversand) – nur wenn eingerichtet, Prüfung alle 20 Sekunden */
let SRV_FEHL = 0;
async function serverNetz() {
  if (!window.kontor.server || !window.kontor.server.ping) return;
  let p; try { p = await window.kontor.server.ping(); } catch (e) { return; }
  let a = $('#netz-srv');
  if (!p.eingerichtet) { if (a) a.remove(); return; }
  if (!a) {
    a = document.createElement('a'); a.href = '#sicherung'; a.id = 'netz-srv'; a.className = 'netz srv';
    a.innerHTML = '<span class="orb" aria-hidden="true"></span><span class="nt" aria-live="polite"><b>Verbinde …</b><small>IONOS</small></span>';
    a.dataset.st = 'verbinde'; $('#netz').after(a);
  }
  if (p.ok) SRV_FEHL = 0; else SRV_FEHL++;
  if (!p.ok && SRV_FEHL < 2 && a.dataset.st) return;   // ein einzelner Aussetzer zählt noch nicht
  a.dataset.st = p.ok ? 'ok' : 'fehler'; a.title = 'IONOS-Server ' + (p.host || '') + ' – Sicherung, Mailversand, Updates';
  a.querySelector('b').textContent = p.ok ? 'IONOS verbunden' : 'IONOS nicht erreichbar';
  a.querySelector('small').textContent = 'Mail & Sicherung' + (p.ok ? ' · ' + p.ms + ' ms' : '');
  if (p.ok) window.dispatchEvent(new Event('kontor:server'));
  if (p.ok) { a.classList.remove('ping'); void a.offsetWidth; a.classList.add('ping'); setTimeout(() => a.classList.remove('ping'), 4200); }
}

let ansageZeit;
function ansage(text) {
  const a = $('#ansage'); a.textContent = text; a.classList.add('sichtbar');
  clearTimeout(ansageZeit); ansageZeit = setTimeout(() => a.classList.remove('sichtbar'), 4000);
}

async function start() {
  const sp = startbildschirm();
  try { if (window.kontor) INFO = await window.kontor.info(); } catch (e) { /* Anzeige bleibt bei „?“ */ }
  (await import('./geraet.js')).plattformSetzen(INFO.plattform);
  const spv = $('#sp-ver'); if (spv) spv.textContent = 'Version ' + INFO.version + ' · JK Soft · Jens Kutzscher';
  sp.schritt(1);
  let ds = {}; try { ds = await window.kontor.daten.status(); } catch (e) { ds = { bereit: false }; }
  const spz = document.querySelector('#splash .sp-ziel'); if (spz) spz.textContent = ds.art === 'server' ? 'Server' : 'Datenbank';
  if (ds.bereit) { sp.schritt(2); try { const f = (await window.kontor.daten.abfrage('select doc from rechnung.firma where id = 1'))[0]; if (f && f.doc && f.doc.name) sp.firma(f.doc.name); } catch (e) { /* ohne Firma */ } } else sp.schritt(1, true);
  sp.schritt(3);
  datenbankEffekte();
  document.documentElement.classList.add('os-' + (INFO.plattform === 'darwin' ? 'mac' : INFO.plattform === 'win32' ? 'win' : 'linux'));
  $('#version').textContent = 'Version ' + INFO.version + (INFO.entwicklung ? ' · Entwicklung' : '');
  menueAufbauen();
  kopfzeileAnbringen();
  navigationAnbringen();
  ueberallRollen();
  macAnbringen();
  import('./zeichen3d.js').then(m => m.zeichenEinsetzen(document.querySelector('.marke .logo'), 'sanft')).catch(() => {});
  import('./hexe.js').then(m => m.hexeAnbringen()).catch(() => {});
  import('./medien.js').then(m => m.medienAnbringen()).catch(() => {});
  import('./spickzettel.js').then(m => m.spickzettelAnbringen()).catch(() => {});
  import('./privat.js').then(m => m.privatsphaereStarten()).catch(() => {});
  jensiAnbringen();
  netz(); setInterval(netz, 20000);
  serverNetz(); setInterval(serverNetz, 20000); window.addEventListener('kontor:server-geaendert', serverNetz);
  if (window.kontor && window.kontor.vorSchliessen) window.kontor.vorSchliessen(() => import('../bereiche/sicherung/allessichern.js').then(m => m.allesSichern({ aus: true })).catch(() => window.kontor.beenden()));
  await sp.fertig();
  await zugangPruefen();
  await import('./sperre-ui.js').then(m => m.sperreStart({ gleich: !VERHEXT })).catch(() => {});
  await erststartWennNoetig();
  await import('./staerken.js').then(async m => { await m.introWennNeu(); await m.staerkenWennNeu(INFO.version); }).catch(() => {});
  import('./uebernahme.js').then(m => m.uebernahmeNachfragen()).catch(() => {});
  import('./updatesuche.js').then(m => setTimeout(m.updateSuchen, 5000)).catch(() => {});
  import('../bereiche/start/cockpit.js').then(m => m.arbeitszeitAutomatisch()).catch(() => {});
  if (!VERHEXT) import('../bereiche/einstellungen/geraete.js').then(m => m.geraeteWache()).catch(() => {});
  if (!VERHEXT) import('../bereiche/sicherung/index.js').then(m => setTimeout(m.autoSicherung, 4000)).catch(() => {});
  const mahnZahl = () => import('../bereiche/mahnungen/index.js').then(async m => m.abzeichen(await m.anzahlUeberfaellig())).catch(() => {});
  mahnZahl();
  if (!VERHEXT) import('../bereiche/sicherung/jahresabschluss.js').then(m => { setTimeout(m.abschlussPruefen, 6000); setInterval(m.abschlussPruefen, 6 * 3600e3); }).catch(() => {}); window.addEventListener('hashchange', () => setTimeout(mahnZahl, 800));
  window.addEventListener('hashchange', zeigen);
  import('./speicher.js').then(m => setTimeout(m.vorwaermen, 1500)).catch(() => {});
  /* Logo oben links = zurück ins Hauptmenü (auch wenn man schon dort ist: neu zeigen) */
  const marke = document.querySelector('.marke'); if (marke) marke.addEventListener('click', ev => { if ((location.hash || '#start') === '#start') { ev.preventDefault(); window.dispatchEvent(new HashChangeEvent('hashchange')); } });
  zeigen();
}
start();
