// Bereich „Rechnungen“: Übersicht, Einzelansicht, Vorschau, E-Rechnung, Neue Rechnung, Bearbeiten, Festschreiben, Storno, bezahlt, Kopie.
// Rechnen/PDF/E-Rechnung: unveränderter Kern aus 2.2.4. Versand per E-Mail/Post in versand-ui.js. Noch offen: Jahresrechnungen-Assistent, ZIP/Sammeldruck, Drucken.
import { esc, EUR, meldung, fehlertext, db, frage, frageWert } from '../../kern/oberflaeche.js';
import { kontextLaden, editorZeigen, stornieren, kopieAlsEntwurf, neueNummerKopie } from './editor.js';
import { neueRechnung, heute, istEntwurfsId } from './schreiben.js';
import { rechnungsdatei, vorschauZeichnen, stornoStempel, pdfsVerbinden, pdfBilder } from '../../kern/pdf.js';
import { anlagen, hatNachtrag, hatPreisanpassung } from './anlagen.js';
import { bankZahl } from '../bank/kern.js';
import { STUFEN, istUeberfaellig, faelligAm, naechsteStufe } from '../mahnungen/kern.js';
import { zeilen as geraetZeilen, siegel } from '../../kern/geraet.js';
import { zahlbuch, ZAHLBUCH_SQL, gezahlt, restVon } from '../bank/zahlbuch.js';
import { teilBuchen, teilZurueck, vollZurueck } from '../bank/buchen.js';
import { STATUS, STL, betragsTafel, ausZeile, wofuer, jahre, filtern, summen, statusArt, statusSchild, dateiname, sgn, istGesperrt } from './kern.js';

const F = { jahr: '', status: '', q: '' };
let OFFEN = null;   // Nummer der geöffneten Rechnung
let SPRUNG = null;  // aus anderem Bereich angeforderte Rechnung

/* Von außen (z. B. Mahnungen) eine Rechnung öffnen */
export function neueRechnungOeffnen(kunde = '', { ohneFrage = false } = {}) { NEU_KUNDE = kunde; OHNE_FRAGE = ohneFrage; rechnungOeffnen('__neu'); }
/* Neue Rechnung mit vorbereiteten Angaben (z. B. aus dem Diktat) im Editor öffnen – noch nichts gespeichert */
export function entwurfOeffnen(teil) { NEU_TEIL = teil; rechnungOeffnen('__neu'); }
let NEU_TEIL = null;
let NEU_KUNDE = '';
let OHNE_FRAGE = false;
/* Vor jeder neuen Rechnung: Privatkunde oder Geschäftskunde? (§ 14 Abs. 4 Nr. 9 UStG – Aufbewahrungshinweis nur bei Privat)
   Liefert 'privat', 'geschaeft' oder null (abgebrochen). */
export function privatFrage() {
  return new Promise(fertig => {
    const vorher = document.activeElement;
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<div class="dialog klein" role="dialog" aria-modal="true" aria-labelledby="pw-t" aria-describedby="pw-x">
      <h2 class="unter" id="pw-t">Neue Rechnung</h2><p id="pw-x">Für wen ist die Rechnung?</p>
      <div class="pw-wahl"><button type="button" class="pw-knopf" data-w="geschaeft"><b>Geschäftskunde</b><span>Firma, Hausverwaltung, WEG</span></button>
      <button type="button" class="pw-knopf" data-w="privat"><b>Privatkunde</b><span>Privatperson, mit Aufbewahrungshinweis</span></button></div>
      <div class="knoepfe"><button type="button" class="knopf" data-nein>Abbrechen</button></div></div>`;
    const zu = w => { e.remove(); if (vorher && vorher.focus) vorher.focus(); fertig(w); };
    e.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => zu(b.dataset.w); });
    e.querySelector('[data-nein]').onclick = () => zu(null);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(null); });
    document.body.append(e); e.querySelector('[data-w="geschaeft"]').focus();
  });
}
export function listeZeigen(f = {}) { Object.assign(F, { jahr: '', status: '', q: '', leistung: '' }, f); SPRUNG = null; if (location.hash === '#rechnungen') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#rechnungen'; }
export function rechnungOeffnen(nr) { SPRUNG = nr; if (location.hash === '#rechnungen') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#rechnungen'; }
const dmy = d => (d ? String(d).slice(0, 10).split('-').reverse().join('.') : '');
const zeit = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) + ' Uhr'; };
const FARBEN = [['bezahlt', 'Bezahlt'], ['offen', 'Offen'], ['ueberfaellig', 'Überfällig'], ['entwurf', 'Entwurf'], ['storniert', 'Storniert']];

const krume = t => window.dispatchEvent(new CustomEvent('kontor:krume', { detail: t }));
async function laden() {
  const [zeilen, firma, kunden] = await Promise.all([
    db.liste('rechnungen'),
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}),
    db.liste('kunden').then(r => new Map(r.map(z => [String(z.kdnr), z.doc])))
  ]);
  return { liste: zeilen.map(ausZeile), firma, kunden };
}

export default {
  id: 'rechnungen',
  titel: 'Rechnungen',
  symbol: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  inhalt: 'Übersicht, Einzelansicht, Vorschau, E-Rechnung',
  async zeigen(el) {
    OFFEN = null;
    if (!window.HMS) { el.innerHTML = '<h1>Rechnungen</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
    let d; try { d = await laden(); } catch (e) { el.innerHTML = `<h1>Rechnungen</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    if (SPRUNG && d.liste.some(i => i.nr === SPRUNG)) { const nr = SPRUNG; SPRUNG = null; einzeln(el, d, nr); return; }
    const neu = SPRUNG === '__neu'; SPRUNG = null;
    liste(el, d);
    if (neu && NEU_TEIL) { const t = NEU_TEIL; NEU_TEIL = null; const k = await kontextLaden(); bearbeiten(el, { ...neueRechnung(k.firma, k.vorhanden), ...t }, k); return; }
    if (neu) {
      OHNE_FRAGE = OHNE_FRAGE || !!NEU_KUNDE;   // Kunde schon bekannt → sein Häkchen „Privatkunde“ entscheidet
      const b = el.querySelector('#r-neu'); if (b) b.click();
      const kd = NEU_KUNDE; NEU_KUNDE = '';
      if (kd) { for (let i = 0; i < 40 && !el.querySelector('#e-kunde'); i++) await new Promise(r => setTimeout(r, 50)); const k = el.querySelector('#e-kunde'); if (k) { k.value = kd; k.dispatchEvent(new Event('change')); } }
    }
  }
};

/* Sammeldruck (wie 2.2.4): per E-Mail versendete, noch nicht gedruckte Rechnungen ab 13.12.2026 */
const SAMMEL_AB = '2026-12-13';
export function sammelOffen(d) {
  const g = (d.firma && d.firma.gedruckt) || {};
  return d.liste.filter(i => i.mailId && i.versendetAm && String(i.versendetAm).slice(0, 10) >= SAMMEL_AB && i.status !== 'storniert' && !g[i.nr])
    .sort((a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }));
}
export async function sammelDruckStart() { try { const d = await laden(); await sammelDruck(document.createElement('div'), d); } catch (e) { meldung(fehlertext(e), true); } }
async function sammelDruck(el, d) {
  const L = sammelOffen(d); if (!L.length) { meldung('Keine neuen versendeten Rechnungen zum Drucken.'); return; }
  meldung('Sammel-PDF mit ' + L.length + ' Rechnungen wird erstellt …');
  try {
    const teile = L.map(i => new Uint8Array(window.HMS.pdf(window.jspdf.jsPDF, i, d.firma, pdfBilder(d.firma)).output('arraybuffer')));
    const bytes = await pdfsVerbinden(teile); const nrs = L.map(i => i.nr);
    await window.kontor.datei.pdfOeffnen('Rechnungen Sammeldruck ' + new Date().toISOString().slice(0, 10) + '.pdf', bytes);
    if (await frage('Als gedruckt vermerken?', nrs.length + ' Rechnungen (' + nrs[0] + (nrs.length > 1 ? ' bis ' + nrs[nrs.length - 1] : '') + ') als gedruckt vermerken? Dann erscheinen sie beim nächsten Sammeldruck nicht mehr.', { ja: 'Ja, gedruckt' })) {
      const g = { ...((d.firma && d.firma.gedruckt) || {}) }; const t = new Date().toISOString(); nrs.forEach(n => { g[n] = t; });
      const neu = { ...d.firma, gedruckt: g }; await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]); d.firma = neu;
      meldung(nrs.length + ' Rechnungen als gedruckt vermerkt.'); liste(el, d);
    }
  } catch (e) { meldung('Sammel-PDF nicht möglich: ' + fehlertext(e), true); }
}
async function zipAngezeigte(el, d) {
  const L = filtern(d.liste, F).filter(i => i.status !== 'entwurf'); if (!L.length) { meldung('Keine festgeschriebenen Rechnungen in der Anzeige.', true); return; }
  meldung('ZIP mit ' + L.length + ' Rechnungen wird erstellt …');
  try {
    const z = new window.JSZip();
    for (const i of L) {
      const r = (await db.abfrage('select xml, firma_snapshot from rechnung.rechnungen where nr = $1', [i.nr]))[0] || {};
      const { bytes } = await rechnungsdatei(i, { firma: d.firma, firmaBeimFestschreiben: r.firma_snapshot, xmlGespeichert: r.xml, kunde: d.kunden.get(String(i.kdnr)) || {} });
      z.file(dateiname(i) + '.pdf', bytes); await new Promise(x => setTimeout(x));
    }
    const ort = await window.kontor.datei.speichern('Rechnungen_' + (F.jahr || 'alle') + '_' + new Date().toISOString().slice(0, 10) + '.zip', await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }));
    if (ort) meldung(L.length + ' Rechnungen gespeichert: ' + ort);
  } catch (e) { meldung('ZIP nicht möglich: ' + fehlertext(e), true); }
}

function liste(el, d) {
  krume('');
  const J = jahre(d.liste); if (F.jahr && !J.includes(F.jahr)) F.jahr = '';
  el.innerHTML = `<h1>Rechnungen</h1>
    <div class="karte">
      <div class="filterzeile">
        <label class="feld"><span>Jahr</span><select id="r-jahr"><option value="">Alle</option>${J.map(j => `<option ${j === F.jahr ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label>
        <label class="feld"><span>Status</span><select id="r-status"><option value="">Alle</option><option value="unbezahlt" ${F.status === 'unbezahlt' ? 'selected' : ''}>Offen (noch nicht bezahlt)</option>${STATUS.map(s => `<option value="${s}" ${s === F.status ? 'selected' : ''}>${STL[s]}</option>`).join('')}</select></label>
        <label class="feld breit"><span>Suche (Nr., Kunde, Objekt)</span><input id="r-suche" type="search" value="${esc(F.q)}" autocomplete="off"></label>
      </div>
      ${F.leistung ? `<p class="hinweiszeile">Nur Rechnungen für ${F.leistung[0] === '-' ? 'das Jahr ' + esc(F.leistung.slice(1)) + ' und früher' : 'das Jahr ' + esc(F.leistung)} (nach Leistungszeitraum). <button type="button" class="link" id="r-leistung">Alle Jahre zeigen</button></p>` : ''}
      <p class="blass" id="r-zahl" aria-live="polite"></p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="r-neu">+ Neue Rechnung</button><button type="button" class="knopf" id="r-zip">Angezeigte als ZIP</button><button type="button" class="knopf" id="r-sdruck" title="Alle per E-Mail versendeten Rechnungen, die noch nicht gedruckt sind, als ein PDF – ohne Anschreiben">Versendete drucken (${sammelOffen(d).length})</button><button type="button" class="knopf" id="r-alle" hidden>Alle Rechnungen anzeigen</button></div>
    </div>
    <ul class="farbhilfe" aria-label="Bedeutung der Farben">${FARBEN.map(([a, t]) => `<li class="pille ${a}">${t}</li>`).join('')}</ul>
    <div class="karte tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Nr.</th><th scope="col">Datum</th><th scope="col">Kunde / Objekt</th><th scope="col" class="zahl sp-netto"><span class="preismarke netto">Netto</span></th><th scope="col" class="zahl sp-brutto"><span class="preismarke brutto">Brutto</span></th><th scope="col">Status</th></tr></thead><tbody id="r-zeilen"></tbody></table></div>`;
  const zeichnen = () => {
    const L = filtern(d.liste, F); const s = summen(L, window.HMS.calc);
    el.querySelector('#r-zahl').textContent = `${L.length} Belege · netto ${EUR.format(s.netto)} · brutto ${EUR.format(s.brutto)}` + (s.entwuerfe ? ` · ${s.entwuerfe} Entwürfe noch nicht festgeschrieben` : '') + ((F.jahr || F.status || F.q || F.leistung) ? ` · gefiltert (${L.length} von ${d.liste.length})` : '');
    el.querySelector('#r-alle').hidden = !(F.jahr || F.status || F.q || F.leistung);
    el.querySelector('#r-zeilen').innerHTML = L.map(i => `<tr class="klickbar st-${statusArt(i, d.firma)}" tabindex="0" data-nr="${esc(i.nr)}" aria-label="Rechnung ${esc(i.nr)} öffnen">
      <td>${istGesperrt(i) ? '<span title="festgeschrieben" aria-label="festgeschrieben">🔒</span> ' : ''}${istEntwurfsId(i.nr) ? '<span class="blass" title="Nummer wird beim Festschreiben vergeben">Entwurf</span>' : esc(i.nr)}${i.art === 'storno' ? `<br><span class="blass">Storno zu ${esc(i.bezug && i.bezug.nr)}</span>` : ''}${i.status === 'storniert' ? `<br><span class="hinweiszeile">STORNIERT${i.storniertDurch ? ' durch ' + esc(i.storniertDurch) : ''}</span>` : ''}</td>
      <td>${dmy(i.datum)}</td><td>${esc(wofuer(i))}<br><span class="blass">${esc(i.objekt ? (i.empfaenger || [])[0] || '' : i.betreff || 'ohne einzelnes Objekt')}</span></td>
      <td class="zahl b-netto">${EUR.format(sgn(i) * window.HMS.calc(i).netto)}</td><td class="zahl b-brutto">${EUR.format(sgn(i) * window.HMS.calc(i).brutto)}</td><td>${statusSchild(i, d.firma)}${siegel(i.geraet && (i.geraet.erstellt || i.geraet.zuletzt))}</td></tr>`).join('') || '<tr><td colspan="6" class="blass">Keine Rechnungen gefunden.</td></tr>';
    el.querySelectorAll('tr.klickbar').forEach(tr => { const o = () => einzeln(el, d, tr.dataset.nr); tr.onclick = o; tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o(); } }; });
  };
  zeichnen();
  el.querySelector('#r-jahr').onchange = e => { F.jahr = e.target.value; zeichnen(); };
  el.querySelector('#r-status').onchange = e => { F.status = e.target.value; zeichnen(); };
  el.querySelector('#r-suche').oninput = e => { F.q = e.target.value; zeichnen(); };
  el.querySelector('#r-alle').onclick = () => { F.jahr = ''; F.status = ''; F.q = ''; F.leistung = ''; liste(el, d); };
  const lj = el.querySelector('#r-leistung'); if (lj) lj.onclick = () => { F.leistung = ''; liste(el, d); };
  el.querySelector('#r-zip').onclick = () => zipAngezeigte(el, d);
  el.querySelector('#r-sdruck').onclick = () => sammelDruck(el, d);
  el.querySelector('#r-sdruck').disabled = !sammelOffen(d).length;
  el.querySelector('#r-neu').onclick = async () => {
    let wahl = null;
    if (OHNE_FRAGE) OHNE_FRAGE = false; else { wahl = await privatFrage(); if (!wahl) return; }
    const k = await kontextLaden(); bearbeiten(el, { ...neueRechnung(k.firma, k.vorhanden), ...(wahl ? { privatWahl: wahl } : {}) }, k);
  };
}

/* Entwurf im Editor; nach Festschreiben/Zurück in Einzelansicht bzw. Liste */
function bearbeiten(el, E, k) {
  krume(E.nr && E.status !== 'neu' && E._orig ? 'Entwurf ' + E.nr : 'Neue Rechnung');
  editorZeigen(el, E, k, {
    zurueck: async () => { const d = await laden(); liste(el, d); },
    oeffnen: async (nr, gesendet) => { const d = await laden(); await einzeln(el, d, nr); if (gesendet) gleichDrucken(el); }
  });
}

/* Nach dem Senden geht das PDF gleich zum Drucken auf, damit der Ausdruck nicht vergessen wird */
function gleichDrucken(el) { const b = el.querySelector('#r-druck.druck-erinnern'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } }
async function einzeln(el, d, nr) {
  OFFEN = nr;
  const z = (await db.abfrage('select nr, status, art, doc, festgeschrieben_am, firma_snapshot, xml from rechnung.rechnungen where nr = $1', [nr]))[0];
  if (!z) { meldung('Rechnung ' + nr + ' nicht gefunden', true); return; }
  const inv = ausZeile(z);
  krume((inv.art === 'storno' ? 'Storno ' : 'Rechnung ') + inv.nr);
  if (inv.status === 'entwurf') { const k = await kontextLaden(); bearbeiten(el, { ...JSON.parse(JSON.stringify(z.doc)), nr: z.nr, status: 'entwurf', _orig: z.nr }, k); return; }
  const c = window.HMS.calc(inv); const a = window.HMS.arbeitskosten(inv); const g = sgn(inv);
  const kunde = d.kunden.get(String(inv.kdnr));
  const prot = await db.abfrage('select seq, zeit, aktion, details from rechnung.protokoll where nr = $1 order by seq', [nr]).catch(() => []);
  const buch = await db.abfrage(ZAHLBUCH_SQL).then(zahlbuch).catch(() => null);
  const eingang = (buch && buch.rechnungen.get(nr)) || { summe: 0, buchungen: [] }, rest = restVon(c.brutto, gezahlt(buch, nr)), unbezahlt = (inv.status === 'offen' || inv.status === 'versendet') && inv.art !== 'storno';
  /* Druck-Erinnerung: versendet, aber noch nicht gedruckt → Druckknopf leuchtet mit kreisendem Rand */
  const druckFehlt = !!inv.versendetAm && inv.status !== 'storniert' && !((d.firma && d.firma.gedruckt) || {})[inv.nr];
  const FL = filtern(d.liste, F); const pos = FL.findIndex(i => i.nr === nr); const vor = pos > 0 ? FL[pos - 1].nr : null; const nach = pos >= 0 && pos < FL.length - 1 ? FL[pos + 1].nr : null;
  el.innerHTML = `<div class="blaettern"><a href="#rechnungen" class="zurueck" id="r-zur">← zurück zu Rechnungen</a>
    <span class="blaettern-knoepfe"><button type="button" class="knopf klein" id="r-vor" ${vor ? '' : 'disabled'} title="${vor ? esc('Vorherige: ' + vor) : ''}" aria-label="Vorherige Rechnung">‹</button><span class="blass">${pos >= 0 ? (pos + 1) + ' / ' + FL.length : ''}</span><button type="button" class="knopf klein" id="r-nach" ${nach ? '' : 'disabled'} title="${nach ? esc('Nächste: ' + nach) : ''}" aria-label="Nächste Rechnung">›</button></span></div>
    <h1>${inv.art === 'storno' ? 'Stornorechnung' : 'Rechnung'} ${istEntwurfsId(inv.nr) ? 'Entwurf' : esc(inv.nr)} ${statusSchild(inv, d.firma)}</h1>
    <div class="karte"><dl class="werte">
      <dt>Datum</dt><dd>${dmy(inv.datum)}</dd>
      ${inv.von || inv.bis ? `<dt>Leistungszeitraum</dt><dd>${dmy(inv.von)} – ${dmy(inv.bis)}</dd>` : ''}
      <dt>Empfänger</dt><dd>${(inv.empfaenger || []).map(esc).join('<br>')}</dd>
      ${inv.objekt ? `<dt>Objekt</dt><dd>${esc(inv.objekt)}</dd>` : wofuer(inv) ? `<dt>Kunde</dt><dd>${esc(wofuer(inv))} <span class="blass">(kein einzelnes Objekt eingetragen)</span></dd>` : ''}${inv.betreff ? `<dt>Betreff</dt><dd>${esc(inv.betreff)}</dd>` : ''}
      ${inv.kdnr ? `<dt>Kd-Nr.</dt><dd>${esc(inv.kdnr)}</dd>` : ''}
      ${z.festgeschrieben_am ? `<dt>Festgeschrieben</dt><dd>${zeit(z.festgeschrieben_am)}</dd>` : ''}
      ${geraetZeilen(inv)}
      ${inv.versendetAm ? `<dt>Versendet</dt><dd>${zeit(inv.versendetAm)}${inv.versendetAn ? ' an ' + esc(inv.versendetAn) : ''}</dd>` : ''}
      ${inv.bezahltAm ? `<dt>Bezahlt am</dt><dd>${dmy(inv.bezahltAm)}</dd>` : ''}
    </dl></div>
    ${eingang.buchungen.length ? `<div class="karte tabellenrahmen"><h2 class="unter">Eingegangene Teilbeträge</h2><table class="liste"><tbody>${eingang.buchungen.map(b => `<tr><td>${dmy(b.datum)}</td><td>${b.art === 'abschlag' ? 'Abschlag' : 'Teilzahlung'} <span class="blass">${esc(b.quelle)}</span></td><td class="zahl">${EUR.format(b.betrag)}</td><td>${unbezahlt ? `<button type="button" class="knopf klein" data-tz="${esc(b.id)}">Zurücknehmen</button>` : ''}</td></tr>`).join('')}</tbody></table><p><strong>${inv.status === 'bezahlt' ? 'Vollständig bezahlt' : 'Noch offen: ' + EUR.format(rest)}</strong></p></div>` : ''}
    <div class="karte tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Pos.</th><th scope="col">Leistung</th><th scope="col" class="zahl">Menge</th><th scope="col" class="zahl">Einzelpreis</th><th scope="col" class="zahl">Gesamt</th></tr></thead><tbody>
      ${(() => { let n = 0; return c.alle.map(p => p.typ === 'kommentar' ? `<tr><td></td><td colspan="4" class="blass">${esc(p.text)}</td></tr>`
        : `<tr><td>${++n}</td><td>${esc(p.text).replace(/\n/g, '<br>')}</td><td class="zahl">${esc(String(p.menge ?? ''))} ${esc(p.einheit || '')}</td><td class="zahl">${EUR.format(Number(p.ep) || 0)}</td><td class="zahl">${EUR.format(g * p.gp)}</td></tr>`).join(''); })()}
    </tbody></table>
    ${betragsTafel(c, v => EUR.format(v), { g, monat: true })}<dl class="summen">

      <dt>davon Arbeits- und Fahrtkosten (§ 35a EStG)</dt><dd>${EUR.format(g * a.brutto)}</dd></dl></div>
    <div class="knoepfe">
      <button type="button" class="knopf haupt" id="r-vorschau">Vorschau</button>
      <button type="button" class="knopf${druckFehlt ? ' druck-erinnern' : ''}" id="r-druck" title="Öffnet das PDF im PDF-Programm des Computers – dort drucken (mit allen Anlagen)">Drucken</button>
      ${hatPreisanpassung(inv) ? '<button type="button" class="knopf" data-anlage="Preisanpassung">Preisanpassung ansehen</button>' : ''}${hatNachtrag(inv) ? '<button type="button" class="knopf" data-anlage="Vertragsnachtrag">Vertragsnachtrag ansehen</button>' : ''}
      <button type="button" class="knopf" id="r-pdf">${inv.status === 'entwurf' ? 'PDF speichern (Entwurf)' : 'E-Rechnung speichern (PDF)'}</button>
      <button type="button" class="knopf" id="r-xml">XRechnung speichern (XML)</button>
      ${inv.status === 'offen' || inv.status === 'versendet' ? `<button type="button" class="knopf haupt" id="r-mail">${inv.status === 'versendet' ? 'Erneut senden' : 'Per E-Mail senden'}</button>` : ''}
      ${inv.status === 'offen' && inv.art !== 'storno' ? '<button type="button" class="knopf" id="r-post">Per Post verschicken</button>' : ''}
      ${(inv.status === 'offen' || inv.status === 'versendet') && inv.art !== 'storno' ? '<button type="button" class="knopf" id="r-bezahlt">Als bezahlt markieren</button><button type="button" class="knopf" id="r-teil">Teilzahlung eintragen</button>' : ''}${inv.status === 'bezahlt' ? '<button type="button" class="knopf" id="r-offen">Zahlung zurücknehmen</button>' : ''}
      ${istUeberfaellig(inv, d.firma) ? `<button type="button" class="knopf warnknopf" id="r-mahnen" title="Rechnung ist seit ${dmy(faelligAm(inv, d.firma))} fällig">⚠ ${STUFEN[naechsteStufe(inv)].t}</button>` : ''}
      ${inv.art !== 'storno' ? '<button type="button" class="knopf" id="r-kopie">Als neuen Entwurf kopieren</button>' : ''}
      ${['offen', 'versendet', 'bezahlt', 'archiv'].includes(inv.status) && inv.art !== 'storno' ? '<button type="button" class="knopf gefahr" id="r-storno">Stornieren</button>' : ''}
    </div>
    <div id="r-box" class="pdfbox" hidden></div>
    <h2 class="unter">Protokoll dieser Rechnung</h2>
    <div class="karte tabellenrahmen"><table class="liste"><tbody>${prot.map(p => `<tr><td>${zeit(p.zeit)}</td><td>${esc(p.aktion)}</td><td class="blass">${esc((p.details && p.details.geraet) || '')}</td></tr>`).join('') || '<tr><td class="blass">Keine Einträge</td></tr>'}</tbody></table></div>`;

  const datei = () => rechnungsdatei(inv, { firma: d.firma, firmaBeimFestschreiben: z.firma_snapshot, xmlGespeichert: z.xml, kunde });
  const ansicht = async () => { const { bytes } = await datei(); return inv.status === 'storniert' ? stornoStempel(bytes, inv) : bytes; };
  el.querySelector('#r-zur').onclick = e => { e.preventDefault(); OFFEN = null; liste(el, d); };
  el.querySelector('#r-vor').onclick = () => { if (vor) einzeln(el, d, vor); };
  el.querySelector('#r-nach').onclick = () => { if (nach) einzeln(el, d, nach); };
  el.onkeydown = ev => { if (OFFEN !== nr || location.hash !== '#rechnungen' || (!ev.altKey && ev.target.closest('input,textarea,select'))) return; if (ev.key === 'ArrowLeft' && vor) einzeln(el, d, vor); if (ev.key === 'ArrowRight' && nach) einzeln(el, d, nach); };
  el.querySelector('#r-vorschau').onclick = async () => {
    const box = el.querySelector('#r-box'); box.hidden = false;
    try { const bytes = await ansicht(); await vorschauZeichnen(box, bytes); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    catch (e) { box.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; }
  };
  el.querySelector('#r-pdf').onclick = async () => {
    try { const { bytes } = await datei(); const ort = await window.kontor.datei.speichern(dateiname(inv) + '.pdf', bytes); if (ort) meldung('Gespeichert: ' + ort); }
    catch (e) { meldung(fehlertext(e), true); }
  };
  const knopf = (id, fn) => { const b = el.querySelector(id); if (b) b.onclick = fn; };
  const vj = async n => (await import('./versand-ui.js')).vorjahr(n);
  knopf('#r-druck', async () => {
    try {
      const A = await anlagen(inv, d.firma, { vorjahr: vj }); const haupt = await ansicht();
      const bytes = A.length ? await pdfsVerbinden([haupt, ...A.map(a => a.bytes)]) : haupt;
      await window.kontor.datei.pdfOeffnen(dateiname(inv) + (inv.status === 'storniert' ? '_STORNIERT' : '') + (A.length ? '_mit_Anlagen' : '') + '.pdf', bytes);
      /* Geöffnet ist noch nicht gedruckt: erst das Ja setzt den Vermerk, sonst erinnert Kontor weiter */
      if (druckFehlt && await frage('Ist sie ausgedruckt?', 'Das PDF von ' + inv.nr + ' ist offen. Drucke es dort aus und bestätige es dann hier.', { ja: 'Ja, ausgedruckt', nein: 'Noch nicht' })) { await alsGedruckt(); meldung(inv.nr + ' ist als gedruckt vermerkt.'); }
    } catch (e) { meldung(fehlertext(e), true); }
  });
  /* Druck-Erinnerung: schwebender Knopf, solange der echte Druckknopf beim Scrollen nicht sichtbar ist */
  let druckBeob = null; let druckSchweber = null;
  const erinnerungAus = () => {
    const b = el.querySelector('#r-druck'); if (b) b.classList.remove('druck-erinnern');
    if (druckBeob) { druckBeob.disconnect(); druckBeob = null; }
    if (druckSchweber) { druckSchweber.remove(); druckSchweber = null; }
  };
  async function alsGedruckt() {
    try {
      const g = { ...((d.firma && d.firma.gedruckt) || {}) }; g[inv.nr] = new Date().toISOString();
      const neu = { ...d.firma, gedruckt: g }; await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]); d.firma = neu;
    } catch (e) { /* Vermerk nur Hilfe – Druck selbst ist erledigt */ }
    erinnerungAus();
  }
  document.querySelectorAll('.druck-schweber').forEach(x => x.remove());
  if (druckFehlt) {
    const echt = el.querySelector('#r-druck');
    druckSchweber = document.createElement('button'); druckSchweber.type = 'button';
    druckSchweber.className = 'knopf druck-erinnern druck-schweber'; druckSchweber.hidden = true;
    druckSchweber.textContent = 'Drucken nicht vergessen'; druckSchweber.title = 'Rechnung ' + inv.nr + ' ist versendet, aber noch nicht gedruckt';
    druckSchweber.onclick = () => echt && echt.click();
    document.body.appendChild(druckSchweber);
    druckBeob = new IntersectionObserver(([e]) => {
      if (!druckSchweber) return;
      if (OFFEN !== nr || !document.body.contains(echt)) { erinnerungAus(); return; }
      druckSchweber.hidden = e.isIntersecting;
    });
    if (echt) druckBeob.observe(echt);
    window.addEventListener('hashchange', erinnerungAus, { once: true });
  }
  el.querySelectorAll('[data-anlage]').forEach(b => { b.onclick = async () => { try { const a = (await anlagen(inv, d.firma, { vorjahr: vj })).find(x => x.name.startsWith(b.dataset.anlage)); if (a) await window.kontor.datei.pdfOeffnen(a.name, a.bytes); } catch (e) { meldung(fehlertext(e), true); } }; });
  knopf('#r-mahnen', async () => { const { mahnDialog } = await import('../mahnungen/index.js'); mahnDialog(nr, { fertig: async () => einzeln(el, await laden(), nr) }); });
  knopf('#r-mail', async () => { const { perEmail } = await import('./versand-ui.js'); const k = await kontextLaden(); if (await perEmail({ nr, k })) { await einzeln(el, await laden(), nr); gleichDrucken(el); } });
  knopf('#r-post', async () => { const { perPost } = await import('./versand-ui.js'); const k = await kontextLaden(); if (await perPost({ nr, k })) einzeln(el, await laden(), nr); });
  knopf('#r-bezahlt', async () => {
    const am = await frageWert('Als bezahlt markieren', 'Zahlungseingang am', { art: 'date', wert: heute(), ja: 'Als bezahlt markieren' }); if (!am) return;
    try { await db.abfrage('select rechnung.zahlung_eingang($1, $2::date, $3::jsonb)', [nr, am, JSON.stringify({ quelle: 'Rechnungsansicht' })]); meldung('Rechnung ' + nr + ' als bezahlt markiert'); einzeln(el, await laden(), nr); }
    catch (e) { meldung(fehlertext(e), true); }
  });
  knopf('#r-teil', async () => {
    const t = await frageWert('Teilzahlung eintragen', 'Betrag in Euro (noch offen: ' + EUR.format(rest) + ')', { ja: 'Weiter', pflicht: true }); if (t == null) return;
    const b = bankZahl(t); if (!(b > 0)) { meldung('Bitte einen Betrag eintragen, zum Beispiel 250,00.', true); return; }
    if (Math.round(b * 100) > Math.round(rest * 100)) { meldung('Es sind nur noch ' + EUR.format(rest) + ' offen.', true); return; }
    const am = await frageWert('Teilzahlung eintragen', 'Eingegangen am', { art: 'date', wert: heute(), ja: 'Eintragen' }); if (!am) return;
    if (am > heute()) { meldung('Das Zahlungsdatum darf nicht in der Zukunft liegen.', true); return; }
    try {
      if (Math.round(b * 100) === Math.round(rest * 100)) await db.abfrage('select rechnung.zahlung_eingang($1, $2::date, $3::jsonb)', [nr, am, JSON.stringify({ quelle: 'Rechnungsansicht', betrag: b, restzahlung: true })]);
      else await teilBuchen(nr, { id: crypto.randomUUID(), datum: am, betrag: b, art: inv.abschlag ? 'abschlag' : 'teil', quelle: 'von Hand' });
      meldung('Eingetragen: ' + EUR.format(b)); einzeln(el, await laden(), nr);
    } catch (e) { meldung(fehlertext(e), true); }
  });
  el.querySelectorAll('[data-tz]').forEach(b => { b.onclick = async () => { if (!await frage('Teilzahlung zurücknehmen?', 'Der Betrag gilt dann wieder als offen. Beides bleibt im Protokoll sichtbar.', { ja: 'Zurücknehmen' })) return; try { await teilZurueck(nr, b.dataset.tz); einzeln(el, await laden(), nr); } catch (e) { meldung(fehlertext(e), true); } }; });
  knopf('#r-offen', async () => { if (!await frage('Zahlung zurücknehmen?', 'Rechnung ' + nr + ' gilt dann wieder als offen. Beides bleibt im Protokoll sichtbar.', { ja: 'Zurücknehmen' })) return; try { await vollZurueck(nr, 'Rechnungsansicht'); meldung('Rechnung ' + nr + ' ist wieder offen.'); einzeln(el, await laden(), nr); } catch (e) { meldung(fehlertext(e), true); } });
  knopf('#r-kopie', async () => { const k = await kontextLaden(); bearbeiten(el, kopieAlsEntwurf(inv, { nr: neueNummerKopie(k), firma: k.firma }), k); meldung('Kopie als neuer Entwurf – noch nicht gespeichert'); });
  knopf('#r-storno', async () => {
    const grund = await frageWert('Rechnung stornieren', `Grund für das Storno von ${nr} (wird auf die Stornorechnung gedruckt)`, { ja: 'Stornorechnung erstellen' }); if (grund == null) return;
    const k = await kontextLaden(); const st = await stornieren(inv, k, grund); if (!st) return;
    if (await frage('Korrigierte Rechnung anlegen?', 'Soll ich eine korrigierte Rechnung als neuen Entwurf anlegen (Kopie der stornierten Rechnung)?', { ja: 'Ja, Entwurf anlegen', nein: 'Nein' })) {
      const k2 = await kontextLaden(); bearbeiten(el, kopieAlsEntwurf(inv, { nr: neueNummerKopie(k2), firma: k2.firma }), k2);
    } else einzeln(el, await laden(), st);
  });
  el.querySelector('#r-xml').onclick = async () => {
    try { const { xml } = await datei(); const ort = await window.kontor.datei.speichern(dateiname(inv) + '.xml', xml); if (ort) meldung('Gespeichert: ' + ort); }
    catch (e) { meldung(fehlertext(e), true); }
  };
}
