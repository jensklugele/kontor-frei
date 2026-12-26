// Verträge und Leistungsverzeichnisse: Ordner einlesen, zuordnen, ansehen. Vor dem Klick auf „Ablegen“ wird nichts gespeichert.
import { esc, meldung, fehlertext, frage } from '../../kern/oberflaeche.js';
import { vorschauZeichnen } from '../../kern/pdf.js';
import { dateiPruefen, pruefsumme, dateienZuordnen, auswertungLesen, istVorlage, endung, TYPEN } from './kern.js';
import { dateiAblegen, dateiHolen, dateiZuordnen, dateiEntfernen, auswertungEinspielen, abgelegt } from './daten.js';

export const ARTEN = ['Vertrag', 'Leistungsverzeichnis', 'Nachtrag', 'Preisanpassung', 'Angebot', 'Entwurf', 'Sonstiges'];
const kb = n => (n > 1048576 ? (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const artRaten = name => (/leistungsverz|(^|[^a-z])lv([^a-z]|$)/i.test(name) ? 'Leistungsverzeichnis' : /nachtrag/i.test(name) ? 'Nachtrag' : /anpassung|erh(ö|oe)hung/i.test(name) ? 'Preisanpassung' : /angebot/i.test(name) ? 'Angebot' : /vertrag/i.test(name) ? 'Vertrag' : 'Sonstiges');
const optionen = (O, w, leer) => (leer ? `<option value="">${leer}</option>` : '') + O.map(([k, t]) => `<option value="${esc(k)}" ${k === w ? 'selected' : ''}>${esc(t)}</option>`).join('');

export async function dateiZeigen(d) {
  const vorher = document.activeElement, e = document.createElement('div'); e.className = 'ebene';
  e.innerHTML = `<div class="dialog kk-datei" role="dialog" aria-modal="true" aria-labelledby="kk-dt"><div class="kk-dkopf"><h2 class="unter" id="kk-dt">${esc(d.name)}</h2><button type="button" class="knopf klein" data-ext disabled>${endung(d.name) === 'pdf' ? 'Im PDF-Programm öffnen' : 'Kopie speichern'}</button><button type="button" class="knopf klein" data-nein>Schließen</button></div><div class="pdfbox"><p class="blass">Datei wird geholt …</p></div></div>`;
  e.querySelector('[data-nein]').onclick = () => { e.remove(); if (vorher && vorher.focus) vorher.focus(); };
  document.body.append(e); e.querySelector('[data-nein]').focus(); const box = e.querySelector('.pdfbox'), ext = e.querySelector('[data-ext]');
  try {
    const b = await dateiHolen(d.sha256), art = endung(d.name); if (!e.isConnected) return;
    ext.disabled = false; ext.onclick = () => (art === 'pdf' ? window.kontor.datei.pdfOeffnen(d.name, b) : window.kontor.datei.speichern(d.name, b).then(o => o && meldung('Gespeichert: ' + o))).catch(x => meldung(fehlertext(x), true));
    if (art === 'pdf') await vorschauZeichnen(box, b);
    else if (/^(jpe?g|png)$/.test(art)) { const u = await new Promise((ok, nein) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = nein; l.readAsDataURL(new Blob([b], { type: TYPEN[art] })); }); const i = new Image(); i.className = 'pdfseite'; i.alt = d.name; i.src = u; box.replaceChildren(i); }
    else if (art === 'txt') { const p = document.createElement('pre'); p.textContent = new TextDecoder().decode(b); box.replaceChildren(p); }
    else if (art === 'docx') { box.innerHTML = '<div class="kk-word"></div>'; box.firstElementChild.textContent = await wordText(b); box.insertAdjacentHTML('afterbegin', '<p class="blass">Nur der Text. Mit „Kopie speichern“ öffnest du die Datei in Word.</p>'); }
    else box.innerHTML = '<p class="blass">Diese Dateiart zeigt Kontor nicht an. Mit „Kopie speichern“ öffnest du sie in Word.</p>';
  } catch (x) { box.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(x))}</p>`; }
}
async function wordText(b) {
  const z = await window.JSZip.loadAsync(b), x = new DOMParser().parseFromString(await z.file('word/document.xml').async('string'), 'application/xml');
  return [...x.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('w:t')].map(t => t.textContent).join('')).join('\n');
}

/* Einzelne Dateien direkt zu einem Objekt legen */
export async function dateienDazu(liste, o) {
  let n = 0;
  for (const f of liste) { const x = dateiPruefen(f); if (x) { meldung(f.name + ': ' + x, true); continue; } const bytes = new Uint8Array(await f.arrayBuffer()); await dateiAblegen({ sha256: await pruefsumme(bytes), name: f.name, art: artRaten(f.name), typ: TYPEN[endung(f.name)], bytes, objekt: o.id }); n++; }
  if (n) await abgelegt(n, o.titel); return n;
}

export function dateienAnsicht(box, d, { neu, oeffnen }) {
  const objekte = [...d.konten].sort((a, b) => a.titel.localeCompare(b.titel, 'de', { numeric: true })).map(o => [o.id, o.titel]), aus = d.schreiben ? '' : 'disabled';
  const besitz = x => d.konten.filter(o => x.objekt === o.id || o.dateien.some(y => y.sha256 === x.sha256));
  const offen = d.dateien.filter(x => !besitz(x).length), fertig = d.dateien.filter(x => besitz(x).length);
  const zeile = x => { const B = besitz(x); return `<tr><td><button type="button" class="kk-link" data-datei="${x.sha256}">${esc(x.name)}</button>${x.vorhanden ? '' : '<br><small class="blass">Datei fehlt, bitte Ordner neu einlesen</small>'}</td><td><select data-art="${x.sha256}" aria-label="Art" ${aus}>${optionen(ARTEN.map(a => [a, a]), x.art, 'Art wählen')}</select></td><td>${B.length > 1 ? B.map(o => esc(o.titel)).join(', ') : `<select data-zu="${x.sha256}" aria-label="Objekt" ${aus}>${optionen(objekte, B[0] && B[0].id, 'Objekt wählen')}</select>`}</td><td class="zahl">${kb(x.groesse)}</td><td class="aktionen"><button type="button" class="knopf klein" data-weg="${x.sha256}" ${aus}>Entfernen</button></td></tr>`; };
  const tafel = L => `<div class="tabellenrahmen"><table class="liste kk-tafel"><thead><tr><th>Datei</th><th>Art</th><th>Objekt</th><th class="zahl">Größe</th><th></th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table></div>`;
  box.innerHTML = `<section class="karte"><h2 class="unter">Verträge einlesen</h2><p>Wähle deinen Ordner mit den Verträgen. Kontor vergleicht die Dateien und zeigt dir zuerst, was gefunden wurde. Deine Originale bleiben, wo sie sind.</p>
      <div class="knoepfe"><label class="knopf haupt ${aus && 'aus'}">Vertragsordner wählen<input type="file" id="kk-ordner" webkitdirectory multiple hidden ${aus}></label><label class="knopf ${aus && 'aus'}">Einzelne Dateien<input type="file" id="kk-einzeln" multiple accept=".pdf,.docx,.doc,.jpg,.jpeg,.png,.txt" hidden ${aus}></label><label class="knopf ${aus && 'aus'}">Auswertung einspielen<input type="file" id="kk-ausw" accept=".json" hidden ${aus}></label></div>
      <div id="kk-fund" aria-live="polite"></div></section>
    ${offen.length ? `<section class="karte"><h2 class="unter">Noch nicht ausgewertet (${offen.length})</h2><p class="blass">Diese Dateien gehören noch zu keinem Objekt. Wähle rechts das Haus dazu.</p>${tafel(offen)}</section>` : ''}
    <section class="karte"><h2 class="unter">Abgelegt (${fertig.length})</h2>${fertig.length ? tafel(fertig) : '<p class="blass">Noch keine Dateien abgelegt.</p>'}</section>`;
  const sicher = fn => async (...a) => { try { await fn(...a); } catch (e) { meldung(fehlertext(e), true); } };
  const x = s => d.dateien.find(y => y.sha256 === s);
  box.querySelectorAll('[data-datei]').forEach(b => { b.onclick = () => dateiZeigen(x(b.dataset.datei)); });
  box.querySelectorAll('[data-art]').forEach(b => { b.onchange = sicher(async () => { await dateiZuordnen(b.dataset.art, x(b.dataset.art).objekt, b.value); await neu(); }); });
  box.querySelectorAll('[data-zu]').forEach(b => { b.onchange = sicher(async () => { await dateiZuordnen(b.dataset.zu, b.value, x(b.dataset.zu).art); await neu(); }); });
  box.querySelectorAll('[data-weg]').forEach(b => { b.onclick = sicher(async () => { const y = x(b.dataset.weg); if (await frage('Datei entfernen?', `${y.name} wird aus Kontor entfernt. Dein Original auf der Festplatte bleibt.`, { ja: 'Entfernen', gefahr: true })) { await dateiEntfernen(y); await neu(); } }); });
  const lesen = ev => { const L = [...ev.target.files]; ev.target.value = ''; if (L.length) return einlesen(box.querySelector('#kk-fund'), L, d, neu); };
  box.querySelector('#kk-ordner').onchange = sicher(lesen); box.querySelector('#kk-einzeln').onchange = sicher(lesen);
  box.querySelector('#kk-ausw').onchange = sicher(async ev => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; const j = auswertungLesen(await f.text());
    if (!await frage('Auswertung einspielen?', `${j.akten.length} Objekte mit Vertragsdaten, Ansprechpartnern und Lage. Was du selbst bearbeitet hast, bleibt unverändert.`, { ja: 'Einspielen' })) return;
    const r = await auswertungEinspielen(j, d.akten); meldung(`Gespeichert: ${r.neu} Objekte${r.gelassen ? ', ' + r.gelassen + ' von dir bearbeitete blieben unverändert' : ''}`); await neu();
  });
}

async function einlesen(el, liste, d, neu) {
  const F = []; let n = 0;
  for (const f of liste) {
    el.innerHTML = `<p class="blass">Prüfe Datei ${++n} von ${liste.length} …</p>`; const pfad = f.webkitRelativePath || f.name, fehler = dateiPruefen(f); if (fehler === 'Hilfsdatei') continue;
    F.push({ f, name: f.name, pfad, fehler, sha256: fehler ? '' : await pruefsumme(await f.arrayBuffer()), vorlage: istVorlage(pfad) });
  }
  F.sort((a, b) => a.pfad.localeCompare(b.pfad, 'de', { numeric: true }));
  const Z = dateienZuordnen(F, d.akten, d.dateien.filter(x => x.vorhanden).map(x => x.sha256)), neue = Z.filter(z => z.stand === 'ausgewertet' || z.stand === 'offen'), zahl = s => Z.filter(z => z.stand === s).length;
  const TEXT = { ausgewertet: 'ausgewertet', offen: 'noch nicht ausgewertet', 'schon da': 'schon in Kontor', doppelt: 'doppelt, gleicher Inhalt', 'geht nicht': '' };
  el.innerHTML = `<p><b>${zahl('ausgewertet')}</b> ausgewertet · <b>${zahl('offen')}</b> noch nicht ausgewertet · ${zahl('schon da')} schon in Kontor · ${zahl('doppelt')} doppelt · ${zahl('geht nicht')} nicht möglich</p>
    <div class="kk-fund">${Z.map((z, i) => `<label class="${z.stand.replace(' ', '-')}"><input type="checkbox" data-i="${i}" ${neue.includes(z) && !(z.vorlage && !z.zu) ? 'checked' : ''} ${neue.includes(z) ? '' : 'disabled'}><span><b>${esc(z.name)}</b><small>${esc(z.pfad.split('/').slice(1, -1).join(' › '))}</small></span><i>${z.zu ? esc(z.zu.titel) + ' · ' : ''}${z.fehler ? esc(z.fehler) : TEXT[z.stand]}${z.vorlage && !z.zu ? ' · Vorlage oder Entwurf' : ''}</i></label>`).join('')}</div>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="kk-ablegen" ${neue.length ? '' : 'disabled'}>Angehakte ablegen</button><button type="button" class="knopf" id="kk-doch">Abbrechen</button></div><p class="blass" id="kk-lauf"></p>`;
  el.querySelector('#kk-doch').onclick = () => { el.innerHTML = ''; };
  el.querySelector('#kk-ablegen').onclick = async () => {
    const W = [...el.querySelectorAll('[data-i]:checked')].map(b => Z[+b.dataset.i]); if (!W.length) return; el.querySelectorAll('button, input').forEach(b => { b.disabled = true; }); let gut = 0; const schlecht = [];
    for (const z of W) { el.querySelector('#kk-lauf').textContent = `Lege Datei ${gut + schlecht.length + 1} von ${W.length} ab …`; try { await dateiAblegen({ sha256: z.sha256, name: z.name, art: z.zu ? z.zu.art : z.vorlage ? 'Entwurf' : artRaten(z.name), typ: TYPEN[endung(z.name)], bytes: new Uint8Array(await z.f.arrayBuffer()), objekt: null }); gut++; } catch (e) { schlecht.push(z.name + ': ' + fehlertext(e)); } }
    if (gut) await abgelegt(gut, 'Ordner'); if (schlecht.length) meldung(`${gut} abgelegt, ${schlecht.length} nicht: ${schlecht[0]}`, true); else meldung(`Gespeichert: ${gut} ${gut === 1 ? 'Datei' : 'Dateien'}`); await neu();
  };
}
