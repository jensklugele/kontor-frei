// Bereich „Kundenkonto“: je Haus ein Konto mit Kunde, Verwaltung, Leistungen, Vertrag, Einnahmen und Lage auf der Karte.
import { esc, EUR, meldung, fehlertext, frage } from '../../kern/oberflaeche.js';
import { summen, verwaltungen, filtern, istAuffaellig, kuendigenBis, REGELTEXT } from './kern.js';
import { laden, akteSpeichern } from './daten.js';
import { karteZeigen, appleLink } from './karte/index.js';
import { dateienAnsicht, dateiZeigen } from './dateien.js';
import { akteBearbeiten } from './akte.js';
import './kundenkonto.css';

const F = { q: '', nur: 'fest', ordnung: 'rang' };
let JAHR = null, REITER = 'objekte', SPRUNG = null, KARTE = null;
const EHRLICH = '<span class="blass">steht nicht im Vertrag</span>', LEER = '<span class="blass">nicht bekannt</span>';
const datum = iso => (/^\d{4}-\d\d-\d\d/.test(iso || '') ? iso.slice(0, 10).split('-').reverse().join('.') : iso || '');
const geld = n => (n == null ? '–' : EUR.format(n));
const STUFE = { stark: 'Guter Vertrag', solide: 'Ordentlich', schwach: 'Nachbessern', offen: 'Zu wenig bekannt', ohne: 'Kein Vertrag' };
const marke = b => `<span class="kk-stufe ${b.stufe}">${STUFE[b.stufe]}</span>`;
const STL = { entwurf: 'Entwurf', offen: 'Offen', versendet: 'Versendet', bezahlt: 'Bezahlt', storniert: 'Storniert', archiv: 'Archiv' };

export function kontoOeffnen(id) { SPRUNG = id ? String(id) : ''; if (location.hash === '#kundenkonto') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#kundenkonto'; }
const krume = t => window.dispatchEvent(new CustomEvent('kontor:krume', { detail: t }));
const oben = () => { const m = document.getElementById('inhalt'); if (m) m.scrollTop = 0; };
const kartenpunkt = o => ({ id: o.id, lat: o.lat, lon: o.lon, titel: o.titel, adresse: o.adresse || o.titel, unter: o.verwaltung || o.kunde });
const karteOder = (el, opt) => karteZeigen(el, opt).catch(e => { el.innerHTML = `<p class="hinweiszeile">Karte nicht möglich: ${esc(fehlertext(e))}</p>`; return { waehlen() {}, alle() {}, weg() {} }; });

export default {
  id: 'kundenkonto',
  titel: 'Kundenkonto',
  symbol: 'M4 21V8l7-4v17M11 21h9V11l-9-3M7 11h1M7 15h1M14.5 14h2M14.5 17.5h2',
  inhalt: 'Objekte, Verträge, Einnahmen, Verwaltungen und Karte',
  async zeigen(el) {
    let d; try { d = await laden(JAHR); } catch (e) { el.innerHTML = `<h1>Kundenkonto</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    JAHR = d.jahr; const s = SPRUNG; SPRUNG = null;
    const o = s && d.konten.find(x => x.id === s || x.kdnrn.includes(s));
    if (o) return konto(el, d, o.id);
    uebersicht(el, d);
  }
};

function uebersicht(el, d) {
  krume(''); const S = summen(d.konten);
  el.innerHTML = `<div class="kk"><div class="kk-kopf"><h1>Kundenkonto</h1>
      <div class="kk-reiter" role="tablist">${[['objekte', 'Objekte'], ['verwaltungen', 'Verwaltungen'], ['vertraege', 'Verträge']].map(([k, t]) => `<button type="button" role="tab" data-r="${k}" aria-selected="${REITER === k}">${t}</button>`).join('')}</div>
      ${d.jahre.length ? `<label class="kk-jahr">Jahr <select id="kk-jahr">${d.jahre.map(j => `<option ${j === d.jahr ? 'selected' : ''}>${j}</option>`).join('')}</select></label>` : ''}</div>
    ${d.warum ? `<p class="kk-info">${esc(d.warum)}${d.eingerichtet ? '' : ' Objekte und Einnahmen kommen solange aus deinen Kontakten und Jahresrechnungen. Verträge, Lage und Ansprechpartner folgen danach.'}</p>` : ''}
    <div id="kk-inhalt"></div></div>`;
  el.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { REITER = b.dataset.r; uebersicht(el, d); }; });
  const j = el.querySelector('#kk-jahr'); if (j) j.onchange = async () => { JAHR = Number(j.value); uebersicht(el, await laden(JAHR)); };
  const box = el.querySelector('#kk-inhalt'), neu = async () => uebersicht(el, await laden(JAHR));
  if (REITER === 'vertraege') return dateienAnsicht(box, d, { neu, oeffnen: id => konto(el, d, id) });
  if (REITER === 'verwaltungen') return verwaltungsAnsicht(el, box, d);

  box.innerHTML = `<div class="kk-zahlen">
      <div><small>Objekte mit Jahresrechnung ${d.jahr}</small><b>${S.objekte}</b></div>
      <div><small>Einnahmen im Monat, netto</small><b>${geld(S.monatNetto)}</b><i>${geld(S.monatBrutto)} brutto</i></div>
      <div><small>Einnahmen im Jahr, netto</small><b>${geld(S.jahrNetto)}</b><i>${geld(S.jahrBrutto)} brutto</i></div>
      <button type="button" data-nur="vertrag"><small>Vertrag ausgewertet</small><b>${S.mitVertrag}</b><i>von ${d.konten.filter(o => o.quelle).length} Objekten</i></button>
      <button type="button" data-nur="punkte"><small>Bitte ansehen</small><b>${S.auffaellig}</b><i>Objekte mit offenen Punkten</i></button></div>
    <div class="kk-gross" id="kk-karte"><p class="blass">Karte wird geladen …</p></div>
    <p class="blass kk-lage" id="kk-lage"></p>
    <div class="karte kk-liste"><div class="filterzeile">
        <label class="feld breit"><span>Suche</span><input type="search" id="kk-q" value="${esc(F.q)}" placeholder="Objekt, Kunde, Kd-Nr., Verwaltung" autocomplete="off"></label>
        <label class="feld"><span>Zeigen</span><select id="kk-nur">${[['fest', 'Feste Objekte'], ['punkte', 'Bitte ansehen'], ['vertrag', 'Mit Vertrag'], ['ohne', 'Ohne Vertrag'], ['', 'Alle aus den Kontakten']].map(([k, t]) => `<option value="${k}" ${F.nur === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="feld"><span>Ordnen nach</span><select id="kk-ord">${[['rang', 'Einnahmen'], ['name', 'Straße'], ['verwaltung', 'Verwaltung'], ['stunde', 'Erlös je Stunde']].map(([k, t]) => `<option value="${k}" ${F.ordnung === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <p class="blass" id="kk-zahl" aria-live="polite"></p><div id="kk-zeilen"></div></div>`;
  const max = Math.max(1, ...d.konten.map(o => o.monatNetto || 0));
  const zeichnen = () => {
    const L = filtern(d.konten, F); box.querySelector('#kk-zahl').textContent = L.length + (L.length === 1 ? ' Objekt' : ' Objekte');
    box.querySelector('#kk-zeilen').innerHTML = L.map(o => `<button type="button" class="kk-zeile" data-o="${esc(o.id)}">
      <span class="kk-rang">${o.rang || '–'}</span><span class="kk-wer"><b>${esc(o.titel)}</b><small>${esc([o.kunde, o.verwaltung !== o.kunde && o.verwaltung].filter(Boolean).join(' · '))}</small></span>
      <span class="kk-marken">${marke(o.bewertung)}${istAuffaellig(o) ? '<span class="kk-achtung">Bitte ansehen</span>' : ''}</span>
      <span class="kk-balken" aria-hidden="true"><meter min="0" max="${max}" value="${o.monatNetto || 0}"></meter></span>
      <span class="kk-geld"><b>${geld(o.monatNetto)}</b><small>${o.quelle === 'vertrag' ? 'laut Vertrag, keine Rechnung ' + d.jahr : F.ordnung === 'stunde' && o.jeStunde ? geld(o.jeStunde) + ' je Stunde' : o.quelle ? 'netto im Monat' : 'keine Jahresrechnung'}</small></span></button>`).join('') || '<p class="blass">Kein Objekt passt dazu.</p>';
    box.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => konto(el, d, b.dataset.o); });
  };
  zeichnen();
  box.querySelector('#kk-q').oninput = e => { F.q = e.target.value; zeichnen(); };
  box.querySelector('#kk-nur').onchange = e => { F.nur = e.target.value; zeichnen(); };
  box.querySelector('#kk-ord').onchange = e => { F.ordnung = e.target.value; zeichnen(); };
  box.querySelectorAll('.kk-zahlen [data-nur]').forEach(b => { b.onclick = () => { F.nur = b.dataset.nur; box.querySelector('#kk-nur').value = F.nur; zeichnen(); box.querySelector('.kk-liste').scrollIntoView({ block: 'start' }); }; });
  const P = d.konten.filter(o => o.lat && o.quelle), ohne = d.konten.filter(o => o.quelle && !o.lat).length;
  box.querySelector('#kk-lage').textContent = ohne ? `${ohne} ${ohne === 1 ? 'Objekt hat' : 'Objekte haben'} noch keine Lage auf der Karte. Du kannst sie im Konto des Objekts setzen.` : '';
  /* Klick auf ein Haus: hinfliegen und kurz zeigen, was es ist. Der Knopf öffnet das Konto. */
  const feld = box.querySelector('#kk-karte');
  const tafel = id => { feld.querySelectorAll('.kk-ktafel').forEach(x => x.remove()); const o = d.konten.find(x => x.id === id); if (!o) return;
    feld.insertAdjacentHTML('beforeend', `<div class="kk-ktafel"><b>${esc(o.titel)}</b><small>${esc(o.verwaltung || o.kunde)}</small><span>${geld(o.monatNetto)} netto im Monat${o.rang ? ' · Platz ' + o.rang : ''}</span>${marke(o.bewertung)}<div><button type="button" class="knopf haupt klein" data-auf>Konto öffnen</button><button type="button" class="knopf klein" data-weg>Schließen</button></div></div>`);
    feld.querySelector('[data-auf]').onclick = () => konto(el, d, id); feld.querySelector('[data-weg]').onclick = () => { tafel(null); if (KARTE) KARTE.alle(); }; };
  karteOder(feld, { objekte: P.map(kartenpunkt), beiKlick: id => { tafel(id); if (id && KARTE) KARTE.waehlen(id); } }).then(k => { KARTE = k; });
}

function verwaltungsAnsicht(el, box, d) {
  const V = verwaltungen(d.konten.filter(o => o.quelle));
  box.innerHTML = `<div class="kk-vw">${V.map(v => `<section class="karte"><h2 class="unter">${esc(v.name)}</h2><p class="kk-vwgeld"><b>${geld(v.monatNetto)}</b> netto im Monat · ${v.objekte.length} ${v.objekte.length === 1 ? 'Objekt' : 'Objekte'}</p>
    <dl class="werte"><dt>Ansprechpartner</dt><dd>${esc(v.personen.join(', ')) || LEER}</dd><dt>Telefon</dt><dd>${esc(v.telefone.join(', ')) || LEER}</dd><dt>E-Mail</dt><dd>${esc(v.mails.join(', ')) || LEER}</dd></dl>
    <div class="kk-chips">${v.objekte.map(o => `<button type="button" data-o="${esc(o.id)}">${esc(o.titel)}</button>`).join('')}</div></section>`).join('') || '<p class="blass">Noch keine Objekte.</p>'}</div>`;
  box.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => konto(el, d, b.dataset.o); });
}

function konto(el, d, id) {
  const o = d.konten.find(x => x.id === id); if (!o) return uebersicht(el, d);
  krume(o.titel); oben(); const v = o.vertrag && o.vertrag.vorhanden ? o.vertrag : null, frist = v && kuendigenBis(v);
  const dateien = d.dateien.filter(x => x.objekt === o.id || o.dateien.some(y => y.sha256 === x.sha256)), fehlend = o.dateien.filter(x => !d.dateien.some(y => y.sha256 === x.sha256));
  const satz = (t, w) => `<dt>${t}</dt><dd>${w ? esc(w) : v ? EHRLICH : LEER}</dd>`;
  const proz = o.abweichungProzent == null ? '' : (o.abweichungProzent > 0 ? '+' : '−') + Math.abs(o.abweichungProzent).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
  const punkte = [...(o.abweichung != null && !o.erklaert ? [`Jahresrechnung ${d.jahr} und Vertrag haben verschiedene Preise: laut Vertrag ${geld(o.vertragMonat)}, berechnet ${geld(o.monatNetto)} netto im Monat (${proz}).`] : []),
    ...(o.quelle === 'vertrag' ? [`Im Vertrag stehen ${geld(o.vertragMonat)} netto im Monat, in Kontor gibt es aber keine Jahresrechnung ${d.jahr}.`] : []), ...o.punkte];
  el.innerHTML = `<div class="kk"><div class="kk-kopf"><button type="button" class="knopf klein" id="kk-zur">← Alle Objekte</button><h1>${esc(o.titel)}</h1>${marke(o.bewertung)}
      <span class="kk-abstand"></span><button type="button" class="knopf klein" id="kk-bearb" ${d.schreiben ? '' : `disabled title="${esc(d.warum)}"`}>Angaben bearbeiten</button></div>
    <div class="kk-zahlen">
      <div><small>${o.quelle === 'vertrag' ? 'Laut Vertrag im Monat' : 'Im Monat, netto'}</small><b>${geld(o.monatNetto)}</b><i>${o.monatBrutto == null ? '' : geld(o.monatBrutto) + ' brutto'}</i></div>
      <div><small>Im Jahr ${d.jahr}, netto</small><b>${geld(o.jahrNetto)}</b><i>${o.jahrBrutto == null ? 'keine Jahresrechnung' : geld(o.jahrBrutto) + ' brutto'}</i></div>
      <div><small>Rang nach Einnahmen</small><b>${o.rang ? o.rang + '. Platz' : '–'}</b><i>von ${d.konten.filter(x => x.rang).length} Objekten</i></div>
      <div><small>Stunden im Monat</small><label class="kk-std"><input id="kk-std" inputmode="decimal" value="${o.stunden ? String(o.stunden).replace('.', ',') : ''}" placeholder="eintragen" aria-label="Stunden im Monat" ${d.schreiben ? '' : 'disabled'}></label><i>${o.jeStunde ? geld(o.jeStunde) + ' Erlös je Stunde' : 'dann zeigt Kontor den Erlös je Stunde'}</i></div></div>
    <div class="kk-spalten"><div>
      ${punkte.length ? `<section class="karte kk-punkte"><h2 class="unter">Bitte ansehen</h2><ul>${punkte.map(p => `<li>${esc(p)}</li>`).join('')}</ul></section>` : ''}
      <section class="karte"><h2 class="unter">Leistungen</h2>${o.leistungen.length ? `<table class="liste kk-leist"><tbody>${o.leistungen.map(l => `<tr><td>${esc(l.text)}</td><td class="zahl">${l.monat ? geld(l.monat) : ''}</td></tr>`).join('')}</tbody><tfoot><tr><td>Zusammen im Monat, netto</td><td class="zahl">${geld(o.monatNetto)}</td></tr></tfoot></table>
        <p class="blass">${o.quelle === 'rechnung' ? 'Aus ' + o.zahlen.map(z => 'Rechnung ' + esc(z.nr) + ' (' + (STL[z.status] || z.status) + ')').join(' und ') + '.' : 'Aus dem Vertrag.'}${o.daneben.length ? ' Dazu gibt es noch einen Entwurf (' + esc(o.daneben.join(', ')) + '), er zählt hier nicht mit.' : ''}</p>` : '<p class="blass">Keine Leistungen hinterlegt.</p>'}</section>
      <section class="karte"><h2 class="unter">Vertrag</h2>${v ? `<dl class="werte kk-werte">${satz('Vertragspartner', v.mit)}${satz('Vertrag vom', datum(v.vom))}${satz('Beginn', datum(v.beginn))}${satz('Laufzeit', v.laufzeit)}${v.ende ? satz('Festes Ende', datum(v.ende)) : ''}${satz('Kündigung', v.kuendigungText || (v.kuendigungMonate ? v.kuendigungMonate + ' Monate' : ''))}${frist ? `<dt>Spätestens kündigen</dt><dd>${datum(frist)} <span class="blass">(gerechnet vom festen Ende)</span></dd>` : ''}${satz('Preis im Monat', v.monatNetto ? geld(v.monatNetto) + ' netto' + (o.erklaert ? `, berechnet ${geld(o.monatNetto)} (${proz}, laut Vertrag erlaubt)` : '') : '')}${satz('Preisanpassung', v.preisanpassungText)}${satz('Winterdienst', v.winterText)}${satz('Bereitschaft, Notdienst', v.notdienst)}${satz('Material, Zusatzarbeiten', v.extrasText)}${satz('Abrechnung', v.abrechnung)}${satz('Unterschriften', v.unterschriftText)}</dl>${v.quelle ? `<p class="blass">Gelesen aus: ${esc(v.quelle)}</p>` : ''}`
        : '<p class="blass">Zu diesem Objekt ist noch kein Vertrag hinterlegt. Unter „Angaben bearbeiten“ trägst du ihn ein, die Datei legst du rechts dazu.</p>'}</section>
      ${v ? `<section class="karte"><h2 class="unter">Wie gut ist der Vertrag?</h2><ul class="kk-regeln">${o.bewertung.liste.map(r => `<li class="kk-${r.stand}"><b>${r.name}</b><span>${r.stand === 'gut' ? r.gut : r.stand === 'schwach' ? r.schwach : r.stand === 'entfaellt' ? 'laut Vertrag nicht dabei, zählt nicht' : 'steht nicht im Vertrag oder ist nicht bekannt'}</span></li>`).join('')}</ul><p class="blass">${REGELTEXT}</p></section>` : ''}
    </div><div>
      <section class="kk-klein" id="kk-karte"><p class="blass">Karte wird geladen …</p></section>
      <p class="kk-unterkarte">${esc(o.adresse || '')}${o.lat || o.adresse ? ` <a href="${esc(appleLink({ ...o, adresse: o.adresse || o.titel }))}" target="_blank" rel="noopener" title="Öffnet maps.apple.com im Browser. Erst dieser Klick geht ins Internet und gibt die Adresse an Apple.">In Apple Karten öffnen</a>` : ''}${d.schreiben ? ` <button type="button" class="kk-link" id="kk-setzen">${o.lat ? 'Lage ändern' : 'Lage setzen'}</button>` : ''}</p>
      ${o.lat && !o.lageGenau ? '<p class="blass">Die Lage ist nur ungefähr.</p>' : ''}
      <section class="karte"><h2 class="unter">Kunde</h2><dl class="werte"><dt>Kunde</dt><dd>${esc(o.kunde) || LEER}</dd><dt>Kd-Nr.</dt><dd>${o.kdnrn.map(n => `<button type="button" class="kk-link" data-kd="${esc(n)}">${esc(n)}</button>`).join(', ') || LEER}</dd><dt>Verwaltung</dt><dd>${esc(o.verwaltung) || LEER}</dd><dt>Ansprechpartner</dt><dd>${esc(o.ansprechpartner) || LEER}</dd><dt>Telefon</dt><dd>${esc(o.telefon) || LEER}</dd><dt>E-Mail</dt><dd>${esc(o.email) || LEER}</dd>${o.web ? `<dt>Internet</dt><dd>${esc(o.web)}</dd>` : ''}</dl>${o.hinweis ? `<p class="blass">${esc(o.hinweis)}</p>` : ''}</section>
      <section class="karte"><h2 class="unter">Verträge und Leistungsverzeichnisse</h2><ul class="kk-dateien">${dateien.map(x => `<li><button type="button" data-datei="${x.sha256}"><b>${esc(x.name)}</b><small>${esc(x.art || 'Datei')}</small></button></li>`).join('')}${fehlend.map(x => `<li class="fehlt"><b>${esc(x.name)}</b><small>${esc(x.art || 'Datei')} · ausgewertet, Datei noch nicht eingelesen</small></li>`).join('') || (dateien.length ? '' : '<li class="blass">Noch keine Dateien.</li>')}</ul>
        <div class="knoepfe"><label class="knopf klein ${d.schreiben ? '' : 'aus'}">Datei dazulegen<input type="file" id="kk-dazu" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png,.txt" multiple hidden ${d.schreiben ? '' : 'disabled'}></label></div></section>
      <section class="karte"><h2 class="unter">Rechnungen zu diesem Haus (${o.rechnungen.length})</h2><div class="kk-re">${[...o.rechnungen].sort((a, b) => String(b.doc.datum || '').localeCompare(String(a.doc.datum || ''))).slice(0, 40).map(r => `<button type="button" data-nr="${esc(r.nr)}"><b>${esc(r.nr)}</b><small>${datum(r.doc.datum)} · ${STL[r.status] || esc(r.status)}</small><span>${geld((r.doc.positionen || []).reduce((s, p) => s + (Number(p.menge) * Number(p.ep) || 0), 0))} netto</span></button>`).join('') || '<p class="blass">Noch keine.</p>'}</div></section>
    </div></div></div>`;
  const neu = async () => konto(el, await laden(JAHR), id), sicher = fn => async (...a) => { try { await fn(...a); } catch (e) { meldung(fehlertext(e), true); } };
  const akteDoc = () => ({ titel: o.titel, adresse: o.adresse, ...((o.akte && o.akte.doc) || {}) });
  const speichern = async (teil, vonHand = true) => { await akteSpeichern(o.id, o.kdnr, { ...akteDoc(), ...teil, ...(vonHand ? { vonHand: true } : {}) }); meldung('Gespeichert'); await neu(); };
  el.querySelector('#kk-zur').onclick = () => { uebersicht(el, d); oben(); };
  el.querySelector('#kk-bearb').onclick = () => akteBearbeiten(o, akteDoc(), speichern);
  el.querySelector('#kk-std').onchange = sicher(async e => { const t = e.target.value.trim().replace(',', '.'), n = Number(t); if (t && !(n > 0 && n < 745)) { meldung('Bitte Stunden als Zahl eintragen, zum Beispiel 6,5.', true); return; } await speichern({ stundenMonat: t ? n : null }, false); });
  el.querySelectorAll('[data-kd]').forEach(b => { b.onclick = () => import('../kunden/index.js').then(m => m.kundeOeffnen(b.dataset.kd)); });
  el.querySelectorAll('[data-nr]').forEach(b => { b.onclick = () => import('../rechnungen/index.js').then(m => m.rechnungOeffnen(b.dataset.nr)); });
  el.querySelectorAll('[data-datei]').forEach(b => { b.onclick = () => dateiZeigen(d.dateien.find(x => x.sha256 === b.dataset.datei)); });
  el.querySelector('#kk-dazu').onchange = sicher(async e => { const m = await import('./dateien.js'); const n = await m.dateienDazu([...e.target.files], o); if (n) { meldung(n === 1 ? 'Gespeichert' : n + ' Dateien gespeichert'); await neu(); } });
  const box = el.querySelector('#kk-karte');
  if (o.lat) karteOder(box, { objekte: [kartenpunkt(o)], gewaehlt: o.id, klein: true }).then(k => { KARTE = k; });
  else box.innerHTML = '<p class="kk-ohnelage">Für dieses Objekt ist noch keine Lage bekannt.</p>';
  const s = el.querySelector('#kk-setzen'); if (s) s.onclick = sicher(async () => {
    if (KARTE) KARTE.weg(); box.className = 'kk-klein'; box.innerHTML = '<p class="blass">Karte wird geladen …</p>';
    const k = await karteOder(box, { objekte: o.lat ? [kartenpunkt(o)] : [], gewaehlt: o.id, klein: true }); KARTE = k; if (!k.karte) { meldung('Das geht nur mit der 3D-Karte.', true); return; }
    k.karte.scrollZoom.enable(); box.insertAdjacentHTML('beforeend', '<p class="kk-setzhinweis">Auf das Haus klicken <button type="button" class="knopf klein">Abbrechen</button></p>'); box.querySelector('.kk-setzhinweis button').onclick = () => konto(el, d, id);
    k.karte.on('click', sicher(async ev => { if (await frage('Lage übernehmen?', `${o.titel} wird an dieser Stelle auf der Karte eingetragen.`, { ja: 'Übernehmen' })) await speichern({ lat: Math.round(ev.lngLat.lat * 1e6) / 1e6, lon: Math.round(ev.lngLat.lng * 1e6) / 1e6, lageGenau: true }); }));
  });
}
