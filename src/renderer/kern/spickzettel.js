// Arbeitsnotizen rechts (wie Rechner und Medien): was am Tag gemacht wurde und noch abgerechnet werden muss.
// In der Oberfläche heißt das „Arbeitsnotizen“; Tabelle, Dateiname und Kennungen bleiben spickzettel.
// Offene Einträge oben, neueste zuerst. Aus einem Eintrag wird mit einem Klick ein Rechnungsentwurf;
// beim Festschreiben der Rechnung wird er durchgestrichen. Von Hand abhaken geht auch.
// Farben: Gelb = zum Abrechnen, Rot = Entwurf ist schon geöffnet, Lila = Merkzettel zum Nachlesen, Grau = erledigt.
import { esc, EUR, meldung, fehlertext, frage } from './oberflaeche.js';
import { hinFliegen, zurueckFliegen, istOffen, offenMerken } from './fliegen.js';
import { laden, anlegen, abhaken, loeschen, materialAus, artSetzen, notizArt, notizStand, quelleMitArt, ART_TEXT } from './spickzettel-daten.js';

const KEY = 'kontor.spickzettel.offen';
let el = null, setzenS = () => {}, zeigeErledigt = false, ZAHL = 0;
let geklickt = null;   // { id, da }: aus dieser Notiz ist gerade ein Entwurf offen, aber noch nicht gespeichert
const ganz = new Set();   // lange Merkzettel, die ausgeklappt sind

const knopfEl = () => document.getElementById('st-notizen') || document.getElementById('st-spick');
const zeit = d => { const t = new Date(d); return t.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' · ' + t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };

export function spickzettelAnbringen() {
  if (document.getElementById('spickzettel')) return;
  el = document.createElement('section'); el.id = 'spickzettel'; el.className = 'rechner spick schwebend'; el.setAttribute('aria-label', 'Arbeitsnotizen');
  el.innerHTML = `<button type="button" class="fenster-zu" data-s="schliessen" aria-label="Arbeitsnotizen schließen" title="Schließen">✕</button>
    <div class="re-kopf sp-kopf"><span class="md-punkt" aria-hidden="true"></span><b>Arbeitsnotizen</b><span class="sp-zahl" aria-live="polite"></span></div>
    <form class="sp-neu" autocomplete="off"><textarea class="sp-eingabe" rows="2" placeholder="Was hast du heute gemacht? z. B. „Lindenallee 12, Frau Muster, Armatur getauscht, Material 38 Euro“" aria-label="Neue Arbeitsnotiz"></textarea>
      <div class="sp-wahl" role="radiogroup" aria-label="Art der Notiz"><label class="sp-art rechnung"><input type="radio" name="sp-art" value="rechnung" checked><span>Zum Abrechnen</span></label><label class="sp-art merk"><input type="radio" name="sp-art" value="merk"><span>Merkzettel</span></label>
        <button type="submit" class="knopf klein haupt">Notieren</button></div></form>
    <div class="sp-liste" role="list"></div>
    <button type="button" class="link sp-erl-knopf" hidden></button>`;
  document.body.appendChild(el);
  el.hidden = !istOffen(KEY);
  el.querySelector('[data-s="schliessen"]').onclick = () => spickzettelSchliessen();
  const ein = el.querySelector('.sp-eingabe');
  el.querySelector('.sp-neu').onsubmit = async ev => {
    ev.preventDefault(); const t = ein.value.trim(); if (!t) return;
    try { await notieren(t, quelleMitArt('hand', (el.querySelector('[name="sp-art"]:checked') || {}).value)); ein.value = ''; } catch (e) { meldung(fehlertext(e), true); }
  };
  ein.addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); el.querySelector('.sp-neu').requestSubmit(); } });
  el.querySelector('.sp-erl-knopf').onclick = () => { zeigeErledigt = !zeigeErledigt; neuZeichnen(); };
  window.addEventListener('kontor:spickzettel', () => neuZeichnen());
  /* Entwurf ohne Speichern verlassen: Die Notiz ist wieder gelb */
  const nachsehen = () => setTimeout(() => { if (!geklickt) return; if (document.getElementById('e-pos')) geklickt.da = true; else if (geklickt.da) { geklickt = null; neuZeichnen(); } }, 450);
  for (const w of ['kontor:krume', 'hashchange']) window.addEventListener(w, nachsehen);
  import('./schweben.js').then(({ verschiebbar }) => {
    setzenS = verschiebbar(el, el.querySelector('.sp-kopf'), 'kontor.spickzettel.platz', () => { const a = document.getElementById('ansicht'); const r = a ? a.getBoundingClientRect().right : window.innerWidth - 380; const b = Math.min(380, Math.max(300, window.innerWidth - r - 24)); return { b, x: Math.max(8, window.innerWidth - b - 22), y: 70 }; });
    const roh = setzenS; setzenS = () => { if (el.classList.contains('unten-dock')) return lage(); roh(); }; el._setzen = setzenS; setzenS(); lage();
  }).catch(() => {});
  neuZeichnen();
}

/* Text auf den Spickzettel: Kunde/Objekt wie beim Diktat erkennen, Material herausziehen */
export async function notieren(text, quelle = 'diktat', erkannt = null) {
  let kunde = erkannt && erkannt.kunde, objekt = (erkannt && erkannt.objekt) || '';
  if (!erkannt) {
    try {
      const [{ kontextLaden }, { kundeFinden }] = await Promise.all([import('../bereiche/rechnungen/editor.js'), import('../bereiche/diktat/kern.js')]);
      const k = await kontextLaden(); const f = kundeFinden(text, [...k.kunden.values()]); kunde = f.kunde; objekt = f.objekt;
    } catch (e) { /* ohne Erkennung */ }
  }
  const id = await anlegen({ text, kdnr: kunde ? kunde.kdnr : null, kunde: kunde ? kunde.name : '', objekt, material: materialAus(text), quelle });
  meldung('Notiert.');
  return id;
}

async function neuZeichnen() {
  if (!el) return;
  const liste = el.querySelector('.sp-liste'); const erlK = el.querySelector('.sp-erl-knopf');
  let z;
  try { z = await laden(); } catch (e) { liste.innerHTML = `<p class="hinweiszeile md-hinweis">${esc(fehlertext(e))}</p>`; return; }
  const stand = e => notizStand(e, geklickt && geklickt.id), REIHE = { rechnung: 0, entwurf: 1, merk: 2 };
  const offen = z.filter(e => !e.erledigt_am).sort((a, b) => REIHE[stand(a)] - REIHE[stand(b)]), erl = z.filter(e => e.erledigt_am);
  const merk = offen.filter(e => stand(e) === 'merk').length; ZAHL = offen.length - merk;   // die Zahl am Knopf zählt nur, was noch Geld bringt
  el.querySelector('.sp-zahl').textContent = [ZAHL ? `${ZAHL} zum Abrechnen` : '', merk ? `${merk} Merkzettel` : ''].filter(Boolean).map(t => '· ' + t).join(' ');
  spickzettelKnopf();
  const k = knopfEl(); if (k) k.dataset.zahl = ZAHL ? String(ZAHL) : '';
  const tagRing = d => { const t = new Date(d); return `<span class="sp-tag" aria-hidden="true"><b>${t.getDate()}</b><i>${t.toLocaleDateString('de-DE', { month: 'short' })}</i></span>`; };
  const SCHILD = { rechnung: 'Zum Abrechnen', entwurf: 'Entwurf geöffnet', merk: 'Merkzettel', erledigt: 'Erledigt' };
  const quelle = e => String(e.quelle || '').split(' · ').slice(1).filter(x => !Object.values(ART_TEXT).includes(x)).join(' · ');
  const knoepfe = (e, s) => (s === 'erledigt' ? '<button type="button" class="link" data-a="auf">Wieder öffnen</button>'
    : s === 'merk' ? '<button type="button" class="knopf klein" data-a="art">Doch abrechnen</button><button type="button" class="knopf klein" data-a="ab" title="Als erledigt abhaken">✓ Erledigt</button>'
    : `<button type="button" class="knopf klein" data-a="rechnung">${s === 'entwurf' && e.rechnung_nr ? 'Entwurf öffnen' : 'Rechnung schreiben'}</button>${s === 'rechnung' ? '<button type="button" class="knopf klein" data-a="art" title="Kommt nicht auf eine Rechnung, nur zum Nachlesen">Nur Merkzettel</button>' : ''}<button type="button" class="knopf klein" data-a="ab" title="Als erledigt abhaken">✓ Erledigt</button>`)
    + '<button type="button" class="link sp-weg" data-a="weg" aria-label="Eintrag löschen" title="Löschen">Löschen</button>';
  const zeile = e => { const s = stand(e), lang = e.text.length > 320; return `<div class="sp-eintrag ist-${s}${s === 'erledigt' ? ' erledigt' : ''}" role="listitem" data-id="${e.id}">
      ${tagRing(e.erstellt)}
      <div class="sp-zeit"><span class="sp-schild">${SCHILD[s]}</span> ${esc(zeit(e.erstellt))}${quelle(e) ? ' · ' + esc(quelle(e)) : /sprach/i.test(e.quelle || '') ? ' · unterwegs per Sprache' : ''}${e.rechnung_nr && (e.erledigt_am || e.re_status) ? ` · <span class="sp-nr">${e.erledigt_am ? 'Rechnung' : 'Entwurf'} ${esc(e.rechnung_nr)}</span>` : ''}</div>
      ${e.kunde || e.objekt ? `<div class="sp-wer">${esc([e.kunde, e.objekt].filter(Boolean).join(' · '))}</div>` : ''}
      <div class="sp-text${lang && !ganz.has(Number(e.id)) ? ' kurz' : ''}">${esc(e.text)}</div>${lang ? `<button type="button" class="link sp-mehr" data-a="mehr">${ganz.has(Number(e.id)) ? 'Weniger zeigen' : 'Ganz lesen'}</button>` : ''}
      ${e.material != null ? `<div class="sp-mat">Material ${esc(EUR.format(e.material))}</div>` : ''}
      <div class="sp-knoepfe">${knoepfe(e, s)}</div>
    </div>`; };
  liste.innerHTML = (offen.length ? offen.map(zeile).join('') : '<p class="blass md-hinweis">Nichts offen. Neues per Diktat mit „Notiz …“ oder oben eintippen.</p>')
    + (zeigeErledigt ? erl.map(zeile).join('') : '');
  erlK.hidden = !erl.length; erlK.textContent = zeigeErledigt ? 'Erledigte ausblenden' : `Erledigte zeigen (${erl.length})`;
  liste.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => aktion(b.dataset.a, Number(b.closest('[data-id]').dataset.id), z); });
  lage();
}

async function aktion(a, id, z) {
  const e = z.find(x => Number(x.id) === id); if (!e) return;
  try {
    if (a === 'ab') { await abhaken(id, true); meldung('Abgehakt.'); }
    else if (a === 'auf') await abhaken(id, false);
    else if (a === 'weg') { if (await frage('Eintrag löschen?', `„${e.text.slice(0, 80)}“ wird gelöscht.`, { ja: 'Löschen', gefahr: true })) await loeschen(id); }
    else if (a === 'mehr') { const n = Number(id); if (ganz.has(n)) ganz.delete(n); else ganz.add(n); neuZeichnen(); }
    else if (a === 'art') await artSetzen(id, e.quelle, notizArt(e) === 'merk' ? 'rechnung' : 'merk');
    else if (a === 'rechnung') { if (e.rechnung_nr && e.re_status) { if (el && el.classList.contains('sp-gross')) await spickzettelSchliessen(); (await import('../bereiche/rechnungen/index.js')).rechnungOeffnen(e.rechnung_nr); } else await rechnungAus(e); }
  } catch (x) { meldung(fehlertext(x), true); }
}

/* Aus dem Eintrag einen Entwurf machen. Der Kunde an der Notiz gilt immer; vorher fragt Kontor, ob er stimmt. */
async function rechnungAus(e) {
  const [{ kontextLaden }, { entwurfMitKunde }, r] = await Promise.all([import('../bereiche/rechnungen/editor.js'), import('./kundenabfrage.js'), import('../bereiche/rechnungen/index.js')]);
  const E = await entwurfMitKunde(e.text, await kontextLaden(), { festKdnr: e.kdnr || null, festName: e.kunde || '', festObjekt: e.objekt || '' });
  if (!E) return;
  E._spick = [Number(e.id)];
  geklickt = { id: Number(e.id), da: false }; neuZeichnen();   // sofort rot: hier ist der Entwurf schon offen
  if (el && el.classList.contains('sp-gross')) await spickzettelSchliessen();
  r.entwurfOeffnen(E);
}

/* Platz unter „Beste Kunden“: auf der Startseite bei breitem Fenster sitzt der Spickzettel fest in der rechten Spalte (Monatsblick),
   unter dem Block der besten Kunden. Sonst schwebt er frei wie Rechner und Medien. */
const RO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => lage()) : null; const beobachtet = new WeakSet();
function unterKundenPlatz() {
  const mb = document.getElementById('st-monatsblick');
  if (!mb || !mb.isConnected || mb.hidden || !window.matchMedia('(min-width: 1480px)').matches) return null;
  const bloecke = [...mb.querySelectorAll('.mb-block')]; const kunden = bloecke.find(b => /Beste Kunden/.test(b.textContent || '')) || bloecke[bloecke.length - 1];
  if (!kunden) return null;
  const fuss = mb.querySelector('.mb-fuss'); const anker = fuss && kunden.compareDocumentPosition(fuss) & Node.DOCUMENT_POSITION_FOLLOWING ? fuss : kunden;
  if (RO) [mb, kunden, anker, document.getElementById('mb-slot')].forEach(x => { if (x && !beobachtet.has(x)) { beobachtet.add(x); RO.observe(x); } });
  return { mb, kunden: anker };
}
function lage() {
  if (!el || el.classList.contains('sp-gross')) return;
  const p = !el.hidden && unterKundenPlatz();
  document.querySelectorAll('.st-monatsblick.mit-spick').forEach(m => { if (!p || m !== p.mb) m.classList.remove('mit-spick'); });
  if (!p) { if (el.classList.contains('unten-dock')) { el.classList.remove('unten-dock'); el.style.maxHeight = ''; setzenS(); } return; }
  p.mb.classList.add('mit-spick');
  const rm = p.mb.getBoundingClientRect(); const rk = p.kunden.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(p.mb).paddingLeft) || 20;
  const top = Math.round(rk.bottom + 12);
  el.classList.add('unten-dock');
  el.style.left = Math.round(rm.left + pad) + 'px'; el.style.width = Math.round(rm.width - 2 * pad) + 'px'; el.style.top = top + 'px';
  el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.maxHeight = Math.max(180, window.innerHeight - top - 14) + 'px';
}
if (typeof window !== 'undefined') { window.addEventListener('resize', () => lage()); window.addEventListener('hashchange', () => setTimeout(lage, 350)); }

export function spickzettelOeffnen() { if (!el) spickzettelAnbringen(); offenMerken(KEY, true); el.hidden = false; setzenS(); lage(); if (!unterKundenPlatz()) hinFliegen(el, knopfEl()); neuZeichnen(); spickzettelKnopf(); }
export async function spickzettelSchliessen() {
  if (!el) return; offenMerken(KEY, false);
  if (el.classList.contains('sp-gross')) {
    const h = document.querySelector('.sp-hinter'); if (h) { h.classList.remove('da'); setTimeout(() => h.remove(), 260); }
    el.classList.add('schrumpft'); await new Promise(f => setTimeout(f, 260));
    el.classList.remove('sp-gross', 'schrumpft'); el.hidden = true; lage(); spickzettelKnopf(); return;
  } if (el.classList.contains('unten-dock')) { el.classList.add('dock-weg'); await new Promise(f => setTimeout(f, 280)); el.classList.remove('dock-weg'); } else await zurueckFliegen(el, knopfEl()); el.hidden = true; lage(); spickzettelKnopf(); }
export function spickzettelKnopf() {
  const offen = !!(el && !el.hidden);
  for (const id of ['st-spick', 'st-notizen']) {
    const k = document.getElementById(id); if (!k) continue;
    k.classList.toggle('an', offen); k.setAttribute('aria-pressed', String(offen));
    let z = k.querySelector('.sp-marke');
    if (ZAHL > 0) {
      if (!z) { z = document.createElement('span'); z.className = 'sp-marke'; k.appendChild(z); }
      z.textContent = ZAHL > 99 ? '99+' : String(ZAHL);
      z.setAttribute('aria-label', ZAHL === 1 ? 'eine offene Notiz' : ZAHL + ' offene Notizen');
    } else if (z) z.remove();
  }
}

/* Groß in der Mitte: wächst aus dem Knopf heraus, mit dunklem Hintergrund. Escape oder Klick daneben schließt. */
export async function spickzettelGross() {
  if (!el) spickzettelAnbringen();
  if (el.classList.contains('sp-gross')) return spickzettelSchliessen();
  const knopf = document.getElementById('st-notizen') || knopfEl();
  const r = knopf ? knopf.getBoundingClientRect() : null;
  if (r) {
    el.style.setProperty('--vx', Math.round(r.left + r.width / 2 - window.innerWidth / 2) + 'px');
    el.style.setProperty('--vy', Math.round(r.top + r.height / 2 - window.innerHeight / 2) + 'px');
  }
  let hinter = document.querySelector('.sp-hinter');
  if (!hinter) { hinter = document.createElement('div'); hinter.className = 'sp-hinter'; document.body.appendChild(hinter); }
  hinter.onclick = () => spickzettelSchliessen();
  requestAnimationFrame(() => hinter.classList.add('da'));
  el.classList.remove('unten-dock', 'angedockt');
  for (const x of ['left', 'top', 'right', 'bottom', 'width', 'height', 'maxHeight', 'transform']) el.style[x] = '';
  el.classList.add('sp-gross', 'waechst'); el.hidden = false; offenMerken(KEY, true);
  setTimeout(() => el && el.classList.remove('waechst'), 450);
  neuZeichnen(); spickzettelKnopf();
  el.querySelector('.sp-eingabe').focus();
  if (!el._escape) { el._escape = ev => { if (ev.key === 'Escape' && el && el.classList.contains('sp-gross') && !document.querySelector('.ebene')) { ev.stopPropagation(); spickzettelSchliessen(); } }; document.addEventListener('keydown', el._escape, true); }
}
