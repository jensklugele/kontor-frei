// Medien-Kachel: YouTube und Podcasts direkt in Kontor. Der Spieler lebt außerhalb der Seiten und läuft beim Wechseln weiter.
// Startseite: groß im freien Platz rechts (oder als Karte, wenn der Platz fehlt). Andere Bereiche: kleines schwebendes Fenster.
import { esc } from './oberflaeche.js';
import { hinFliegen, zurueckFliegen, istOffen, offenMerken } from './fliegen.js';
import { andocken, vorneSetzen, platz } from './andocken.js';
// Darunter sitzt der Taschenrechner (rechner.js) – er gehört zur selben Leiste und bleibt beim Scrollen stehen.

const LS = 'kontor.medien'; const lesen = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } };
const merken = w => { try { localStorage.setItem(LS, JSON.stringify({ ...lesen(), ...w })); } catch (e) { /* ohne Speicher */ } };
const Z = { reiter: lesen().reiter || 'video', ergebnisse: [], laeuft: null, folgenVon: null, zu: !!lesen().zu };
let box, aufStart = false, setzen = () => {};

export function medienAnbringen() {
  if (document.getElementById('medien')) return;
  box = document.createElement('aside'); box.id = 'medien'; box.className = 'medien'; box.setAttribute('aria-label', 'Medien');
  box.innerHTML = `<button type="button" class="fenster-zu" data-a="schliessen" aria-label="Medien schließen" title="Schließen">✕</button><div class="md-rahmen"><div class="md-ambi" aria-hidden="true"><img alt=""></div>
      <div class="md-kopf"><span class="md-punkt" aria-hidden="true"></span><b>Medien</b><span class="md-titel" aria-live="polite"></span>
        <label class="md-laut" hidden><span class="unsichtbar">Lautstärke</span><input type="range" min="0" max="100" step="1" class="md-vol" aria-label="Lautstärke"></label><button type="button" class="md-k md-merk" data-a="merk" aria-label="Video merken" aria-pressed="false" hidden>☆</button><button type="button" class="md-k" data-a="klein" aria-label="Medien ein- oder ausklappen">⌄</button><button type="button" class="md-k" data-a="stopp" aria-label="Wiedergabe beenden" hidden>✕</button></div>
      <div class="md-buehne" hidden></div>
      <div class="md-suche"><div class="wahlschalter md-reiter" role="radiogroup" aria-label="Art"><button type="button" role="radio" data-r="video">Videos</button><button type="button" role="radio" data-r="podcast">Podcasts</button></div>
        <form class="md-form"><input type="search" class="md-q" placeholder="Suchen oder Link einfügen" aria-label="Medien suchen"><button type="submit" class="knopf klein">Suchen</button></form>
        <div class="md-liste" role="list"></div></div></div>`;
  document.body.appendChild(box);
  import('./rechner.js').then(m => m.rechnerAnbringen(document.body, box)).catch(() => {});
  const $ = s => box.querySelector(s);
  const reiter = () => box.querySelectorAll('[data-r]').forEach(b => { const an = b.dataset.r === Z.reiter; b.classList.toggle('an', an); b.setAttribute('aria-checked', an); });
  reiter(); favoritenZeigen();
  box.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { Z.reiter = b.dataset.r; merken({ reiter: Z.reiter }); reiter(); Z.ergebnisse = []; Z.folgenVon = null; $('.md-q').value = ''; favoritenZeigen(); }; });
  $('.md-form').onsubmit = async ev => { ev.preventDefault(); suchen($('.md-q').value); };
  $('[data-a="klein"]').onclick = () => { Z.zu = !Z.zu; merken({ zu: Z.zu }); lage(); };
  $('[data-a="stopp"]').onclick = stoppen;
  $('[data-a="schliessen"]').onclick = () => medienSchliessen();
  box.hidden = !istOffen('kontor.medien.offen');
  const vol = $('.md-vol'); vol.value = String(lesen().laut ?? 80);
  vol.oninput = () => { merken({ laut: Number(vol.value) }); lautSetzen(); };
  $('[data-a="merk"]').onclick = () => { if (Z.laeuft && Z.laeuft.art === 'video') { merkUmschalten(Z.laeuft); merkKnopf(); } };
  if (Z.zu) box.classList.add('zu');
  // Am Kopf verschiebbar – die Stelle bleibt in jeder Ansicht. Doppelklick auf den Kopf: zurück an den Standardplatz.
  import('./schweben.js').then(({ verschiebbar, freierPlatz }) => {
    setzen = verschiebbar(box, $('.md-kopf'), 'kontor.medien.platz', () => { const f = freierPlatz(); const b = f.breite >= 340 ? Math.min(f.breite - 16, 520) : 360; return { b, x: f.breite >= 340 ? f.links : window.innerWidth - b - 22, y: 60 }; });
    setzen();
  }).catch(() => {});
  window.addEventListener('hashchange', lage); window.addEventListener('resize', lage);
  new ResizeObserver(lage).observe(document.body);
  lage();
}

async function suchen(q) {
  const liste = box.querySelector('.md-liste'); q = String(q || '').trim(); if (!q) return;
  liste.innerHTML = '<p class="blass md-hinweis">Suche läuft …</p>'; Z.folgenVon = null;
  try {
    Z.ergebnisse = Z.reiter === 'video' ? await window.kontor.medien.videos(q) : await window.kontor.medien.podcasts(q);
    if (!Z.ergebnisse.length) { liste.innerHTML = '<p class="blass md-hinweis">Nichts gefunden.</p>'; return; }
    Z.reiter === 'video' ? videosZeigen(Z.ergebnisse) : podcastsZeigen(Z.ergebnisse, false);
  } catch (e) { liste.innerHTML = `<p class="hinweiszeile md-hinweis">${esc(String(e.message || e).replace(/^Error invoking remote method[^:]*: (Error: )?/, ''))}</p>`; }
}

function bilderSetzen(wurzel) { wurzel.querySelectorAll('img[data-src]').forEach(i => { i.src = i.dataset.src; i.loading = 'lazy'; i.decoding = 'async'; }); }

/* Öffnen/Schließen über den Knopf „Medien“ auf der Startseite – das Fenster fliegt hin und zurück */
export function medienOeffnen() { if (!box) return; offenMerken('kontor.medien.offen', true); box.hidden = false; setzen(); vorneSetzen('medien'); if (!platz()) hinFliegen(box, document.getElementById('st-medien')); knopfStand(); }
export async function medienSchliessen() { if (!box) return; offenMerken('kontor.medien.offen', false); if (platz()) { box.classList.add('dock-weg'); await new Promise(f => setTimeout(f, 280)); box.classList.remove('dock-weg'); } else await zurueckFliegen(box, document.getElementById('st-medien')); stoppen(); box.hidden = true; andocken(); knopfStand(); }
export const medienOffen = () => !!box && !box.hidden;
function knopfStand() { const k = document.getElementById('st-medien'); if (k) { k.classList.toggle('an', medienOffen()); k.setAttribute('aria-pressed', medienOffen()); } }

const gemerkt = () => lesen().videos || [];
const istGemerkt = v => gemerkt().some(x => x.id === v.id);
function merkUmschalten(v) { const g = gemerkt(); merken({ videos: istGemerkt(v) ? g.filter(x => x.id !== v.id) : [{ id: v.id, titel: v.titel, kanal: v.kanal, dauer: v.dauer, bild: v.bild }, ...g].slice(0, 60) }); }
function merkKnopf() { const b = box.querySelector('[data-a="merk"]'); const v = Z.laeuft; b.hidden = !v || v.art !== 'video'; if (v && v.art === 'video') { const an = istGemerkt(v); b.textContent = an ? '★' : '☆'; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); b.setAttribute('aria-label', an ? 'Nicht mehr merken' : 'Video merken'); } }

function videosZeigen(liste_ = Z.ergebnisse, ueberschrift = '') {
  const liste = box.querySelector('.md-liste');
  liste.innerHTML = (ueberschrift ? `<p class="blass md-hinweis md-ueber">${esc(ueberschrift)}</p>` : '') + liste_.map((v, n) => `<div class="md-vkarte" role="listitem"><button type="button" class="md-karte" data-n="${n}"><span class="md-bild"><img data-src="${esc(v.bild)}" alt=""><i>${esc(v.dauer || '')}</i></span><span class="md-txt"><b>${esc(v.titel)}</b><small>${esc(v.kanal || '')}</small></span></button><button type="button" class="md-stern klein${istGemerkt(v) ? ' an' : ''}" data-m="${n}" aria-label="${esc(v.titel)} merken" aria-pressed="${istGemerkt(v)}">★</button></div>`).join('');
  bilderSetzen(liste);
  liste.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => spielen({ art: 'video', ...liste_[+b.dataset.n] }); });
  liste.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { merkUmschalten(liste_[+b.dataset.m]); b.classList.toggle('an'); b.setAttribute('aria-pressed', b.classList.contains('an')); merkKnopf(); }; });
}

function podcastsZeigen(liste_, istFav) {
  const liste = box.querySelector('.md-liste'); const fav = lesen().favoriten || [];
  liste.innerHTML = liste_.map((p, n) => `<div class="md-zeile" role="listitem"><button type="button" class="md-karte quer" data-n="${n}"><span class="md-bild klein"><img data-src="${esc(p.bild)}" alt=""></span><span class="md-txt"><b>${esc(p.name)}</b><small>${esc(p.autor || '')}</small></span></button>
      <button type="button" class="md-stern${fav.some(f => f.feed === p.feed) ? ' an' : ''}" data-f="${n}" aria-label="${esc(p.name)} merken" aria-pressed="${fav.some(f => f.feed === p.feed)}">★</button></div>`).join('');
  bilderSetzen(liste);
  liste.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => folgenZeigen(liste_[+b.dataset.n]); });
  liste.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { const p = liste_[+b.dataset.f]; let f = lesen().favoriten || []; f = f.some(x => x.feed === p.feed) ? f.filter(x => x.feed !== p.feed) : [...f, p]; merken({ favoriten: f }); b.classList.toggle('an'); b.setAttribute('aria-pressed', b.classList.contains('an')); }; });
}

async function folgenZeigen(p) {
  const liste = box.querySelector('.md-liste'); liste.innerHTML = '<p class="blass md-hinweis">Folgen werden geladen …</p>';
  try {
    const r = await window.kontor.medien.folgen(p.feed); Z.folgenVon = { ...p, ...r };
    liste.innerHTML = `<button type="button" class="link md-zurueck">‹ Zurück</button><p class="md-pname">${esc(r.name || p.name)}</p>` + r.folgen.map((f, n) => `<button type="button" role="listitem" class="md-folge" data-n="${n}"><b>${esc(f.titel)}</b><small>${esc([f.datum && new Date(f.datum).toLocaleDateString('de-DE'), f.dauer].filter(Boolean).join(' · '))}</small></button>`).join('');
    liste.querySelector('.md-zurueck').onclick = () => (Z.ergebnisse.length && Z.reiter === 'podcast' ? podcastsZeigen(Z.ergebnisse, false) : favoritenZeigen());
    liste.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { const f = r.folgen[+b.dataset.n]; spielen({ art: 'audio', titel: f.titel, kanal: r.name || p.name, url: f.url, bild: f.bild || p.bild }); }; });
  } catch (e) { liste.innerHTML = `<p class="hinweiszeile md-hinweis">${esc(String(e.message || e).replace(/^Error invoking remote method[^:]*: (Error: )?/, ''))}</p>`; }
}

function favoritenZeigen() {
  const liste = box.querySelector('.md-liste');
  if (Z.reiter === 'podcast' && (lesen().favoriten || []).length) return podcastsZeigen(lesen().favoriten, true);
  if (Z.reiter === 'video' && gemerkt().length) return videosZeigen(gemerkt());
  if (Z.reiter === 'video' && (lesen().zuletzt || []).length) return videosZeigen(lesen().zuletzt);
  liste.innerHTML = `<p class="blass md-hinweis md-start">${Z.reiter === 'video' ? 'Suche ein Video oder füge einen YouTube-Link ein. Es läuft weiter, während du arbeitest.' : 'Suche einen Podcast und merke ihn dir mit dem Stern.'}</p>`;
}

function spielen(m) {
  Z.laeuft = m; const b = box.querySelector('.md-buehne'); b.hidden = false; b.innerHTML = '';
  if (m.art === 'video') {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`;
    f.addEventListener('load', () => { setTimeout(lautSetzen, 800); setTimeout(lautSetzen, 2500); });
    f.title = m.titel || 'Video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    b.appendChild(f);
  } else {
    b.innerHTML = `<div class="md-audio"><img alt=""><div><b></b><small></small><audio controls autoplay preload="metadata"></audio></div></div>`;
    b.querySelector('img').src = m.bild || ''; b.querySelector('b').textContent = m.titel; b.querySelector('small').textContent = m.kanal; b.querySelector('audio').src = m.url; lautSetzen();
  }
  if (m.art === 'video') merken({ zuletzt: [{ id: m.id, titel: m.titel, kanal: m.kanal, dauer: m.dauer, bild: m.bild }, ...(lesen().zuletzt || []).filter(x => x.id !== m.id)].slice(0, 12) });
  merkKnopf(); box.querySelector('.md-laut').hidden = false;
  const am = box.querySelector('.md-ambi img'); am.src = m.bild || ''; box.classList.add('spielt');
  box.querySelector('.md-titel').textContent = m.titel ? '· ' + m.titel : '';
  box.querySelector('[data-a="stopp"]').hidden = false; lage();
}

/* Lautstärke: eigener Regler, weil YouTube ihn im kleinen Fenster versteckt (über die Einbett-Schnittstelle) */
function lautSetzen() {
  const v = Number(lesen().laut ?? 80); const b = box.querySelector('.md-buehne');
  const f = b.querySelector('iframe'); if (f && f.contentWindow) { const sende = (func, args = []) => f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); if (v === 0) sende('mute'); else { sende('unMute'); sende('setVolume', [v]); } }
  const a = b.querySelector('audio'); if (a) a.volume = v / 100;
}

function stoppen() {
  Z.laeuft = null; const b = box.querySelector('.md-buehne'); b.innerHTML = ''; b.hidden = true; box.classList.remove('spielt');
  box.querySelector('.md-titel').textContent = ''; box.querySelector('[data-a="stopp"]').hidden = true; box.querySelector('.md-laut').hidden = true; merkKnopf(); favoritenZeigen(); lage();
}

/* Die Kachel schwebt in jeder Ansicht an ihrem Platz; nur Ein-/Ausklappen und die Lage nach Größenänderung werden hier nachgezogen. */
function lage() {
  if (!box) return;
  aufStart = (location.hash || '#start') === '#start';
  box.classList.toggle('zu', Z.zu); box.classList.toggle('auf-start', aufStart); box.classList.add('schwebt');
  if (!box.hidden) setzen(); andocken(); knopfStand();
}
