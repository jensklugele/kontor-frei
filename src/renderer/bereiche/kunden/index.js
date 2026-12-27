// Bereich „Kontakte“ – übernommen aus Kontor 2.2.1/2.2.4 (Liste, Suche, Anlegen/Bearbeiten, Rechnungen des Kunden, Sevdesk-CSV).
import { zeilen as geraetZeilen } from '../../kern/geraet.js';
import { esc, EUR, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { KFELDER, sortieren, filtern, neuerKunde, ausFormular, kundenCsv, csvAbgleich, kundenPdf } from './kern.js';
import { parseCSV } from '../import/kern.js';
import { dekodieren } from '../bank/kern.js';
import { wofuer } from '../rechnungen/kern.js';
import { bruttoVon } from '../auswertung/zahlungseingaenge/rechnen.js';

const STL = { entwurf: 'Entwurf', offen: 'Offen', versendet: 'Versendet', bezahlt: 'Bezahlt', storniert: 'Storniert', archiv: 'Archiv (Sevdesk)' };
let SUCHE = '';
let BEARBEITEN = null;   // Kunde im Formular (oder null = Liste)

async function laden() {
  const [kunden, firma, status] = await Promise.all([
    db.abfrage('select kdnr, doc from rechnung.kunden'),
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || null).catch(() => null),
    db.status()
  ]);
  return { liste: kunden.map(z => ({ ...z.doc, kdnr: z.kdnr })), firma, nurLesen: !!status.nurLesen };
}

let SPRUNG_KD = null;
/* Aus der Schnellsuche: Kunde direkt öffnen */
export function kundeOeffnen(kdnr) { SPRUNG_KD = String(kdnr); if (location.hash === '#kunden') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#kunden'; }

export default {
  id: 'kunden',
  titel: 'Kontakte',
  symbol: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  inhalt: 'Kunden, Suche, Anlegen und Bearbeiten, Kunden-CSV',
  async zeigen(el) {
    BEARBEITEN = null;   // über das Menü immer zur Liste
    let d;
    try { d = await laden(); } catch (e) { el.innerHTML = `<h1>Kontakte</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    if (SPRUNG_KD) { const k = d.liste.find(x => String(x.kdnr) === SPRUNG_KD); SPRUNG_KD = null; if (k) { BEARBEITEN = JSON.parse(JSON.stringify(k)); return formular(el, d); } }
    if (BEARBEITEN) return formular(el, d);
    liste(el, d);
  }
};

function liste(el, d) {
  const ohne = d.liste.filter(k => !k.email).length;
  el.innerHTML = `<h1>Kontakte</h1>
    <div class="karte">
      <div class="felder"><label class="feld breit"><span>Suche</span><input id="k-suche" type="search" value="${esc(SUCHE)}" placeholder="Name, Kd-Nr., Objekt, Verwaltung, E-Mail" autocomplete="off"></label></div>
      <p class="blass" id="k-zahl" aria-live="polite"></p>
      <div class="knoepfe">
        <button type="button" class="knopf haupt" id="k-neu" ${d.nurLesen ? 'disabled title="Datenbank nur zum Lesen geöffnet"' : ''}>+ Neuer Kunde</button>
        <button type="button" class="knopf" id="k-pdf" ${d.liste.length ? '' : 'disabled'}>Kundenliste als PDF</button>
        <button type="button" class="knopf" id="k-csv" ${d.liste.length ? '' : 'disabled'}>Kunden-CSV exportieren (Sevdesk-Format)</button>
        <label class="knopf ${d.nurLesen ? 'aus' : ''}" for="k-imp">Kunden-CSV einlesen</label><input id="k-imp" type="file" accept=".csv,text/csv" hidden ${d.nurLesen ? 'disabled' : ''}>
      </div>
      <label class="ankreuz"><input type="checkbox" id="k-impneu"> Beim Einlesen auch Kontakte anlegen, die es im Programm noch nicht gibt</label>
      <div class="blass" id="k-st" aria-live="polite"></div>
    </div>
    <div class="karte tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Kd-Nr.</th><th scope="col">Debitor</th><th scope="col">Name</th><th scope="col">Objekte</th><th scope="col">E-Mail</th></tr></thead><tbody id="k-zeilen"></tbody></table></div>`;
  const zeichnen = () => {
    const L = sortieren(filtern(d.liste, SUCHE));
    el.querySelector('#k-zahl').textContent = `${d.liste.length} Kunden · ${ohne} noch ohne E-Mail-Adresse` + (SUCHE ? ` · ${L.length} gefunden` : '');
    el.querySelector('#k-zeilen').innerHTML = L.map(k => `<tr class="klickbar" tabindex="0" data-k="${esc(k.kdnr)}" aria-label="Kunde ${esc(k.name)} öffnen">
      <td>${esc(k.kdnr)}</td><td>${esc(k.debitor || '')}</td>
      <td>${esc(k.name)}${k.verwaltung ? `<br><span class="blass">${esc(k.verwaltung)}</span>` : ''}${k.hinweis ? `<br><span class="hinweiszeile">⚠ ${esc(k.hinweis)}</span>` : ''}</td>
      <td>${esc((k.objekte || []).join(', '))}</td><td>${k.email ? esc(k.email) : '<span class="blass">–</span>'}</td></tr>`).join('')
      || `<tr><td colspan="5" class="blass">${d.liste.length ? 'Kein Kunde passt zur Suche.' : 'Noch keine Kunden angelegt.'}</td></tr>`;
    el.querySelectorAll('tr.klickbar').forEach(tr => {
      const oeffnen = () => { BEARBEITEN = JSON.parse(JSON.stringify(d.liste.find(k => String(k.kdnr) === tr.dataset.k))); formular(el, d); };
      tr.onclick = oeffnen; tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oeffnen(); } };
    });
  };
  zeichnen();
  el.querySelector('#k-suche').oninput = e => { SUCHE = e.target.value; zeichnen(); };
  el.querySelector('#k-neu').onclick = () => { BEARBEITEN = neuerKunde(d.liste, d.firma); formular(el, d); };
  el.querySelector('#k-pdf').onclick = async () => {
    try { const ort = await window.kontor.datei.speichern('Kundenliste_' + new Date().toISOString().slice(0, 10) + '.pdf', kundenPdf(window.jspdf.jsPDF, d.liste, d.firma)); if (ort) meldung('Gespeichert: ' + ort); }
    catch (e) { meldung(fehlertext(e), true); }
  };
  el.querySelector('#k-imp').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return; const st = el.querySelector('#k-st'); st.textContent = 'Lese ein …';
    try {
      const r = csvAbgleich(parseCSV(dekodieren(await f.arrayBuffer()).replace(/^\uFEFF/, '')), new Map(d.liste.map(k => [String(k.kdnr), k])), d.firma, el.querySelector('#k-impneu').checked);
      for (const s of r.speichern) await db.abfrage("select rechnung.speichern('kunden', $1, $2::jsonb)", [s.kdnr, JSON.stringify(s.doc)]);
      try { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Kunden-CSV (Sevdesk-Format) eingelesen', '', JSON.stringify({ ergaenzt: r.erg, neu: r.neu, unveraendert: r.gleich, abweichungen: r.konf.length })]); } catch (x) { /* Protokoll Zusatz */ }
      const neuD = await laden(); Object.assign(d, neuD); liste(el, d);
      el.querySelector('#k-st').innerHTML = esc(r.erg + ' Kunden ergänzt, ' + r.neu + ' neu angelegt, ' + r.gleich + ' unverändert.') + (r.konf.length ? '<details><summary>' + r.konf.length + ' Abweichungen (nicht überschrieben – bitte selbst prüfen)</summary><ul>' + r.konf.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>' : '');
    } catch (x) { st.textContent = ''; meldung(fehlertext(x), true); }
    ev.target.value = '';
  };
  el.querySelector('#k-csv').onclick = async () => {
    try {
      const ort = await window.kontor.datei.speichern('Kunden_Sevdesk-Format_' + new Date().toISOString().slice(0, 10) + '.csv', kundenCsv(d.liste));
      if (ort) meldung('Gespeichert: ' + ort);
    } catch (e) { meldung(fehlertext(e), true); }
  };
}

async function formular(el, d) {
  const K = BEARBEITEN; const neu = !!K._neu;
  let rechnungen = [];
  if (!neu) {
    try { rechnungen = await db.abfrage("select nr, status, doc from rechnung.rechnungen where doc->>'kdnr' = $1 order by nr desc", [String(K.kdnr)]); }
    catch (e) { rechnungen = []; }
  }
  const f = (id, titel, wert, extra = '') => `<label class="feld"><span>${titel}</span><input id="${id}" value="${esc(wert || '')}" ${extra}></label>`;
  el.innerHTML = `<a href="#kunden" class="zurueck" id="k-zur">← zurück zu Kontakte</a>
    <h1>${neu ? 'Neuer Kunde' : esc(K.name)}</h1>
    ${!neu && K.geraet ? `<dl class="werte geraet-zeile">${geraetZeilen(K)}</dl>` : ''}
    <form class="karte" id="k-form" novalidate>
      <div class="felder">
        ${f('k-kdnr', 'Kd-Nr.', K.kdnr, neu ? 'required' : 'readonly')}
        ${f('k-email', 'E-Mail-Adresse', K.email, 'type="email" autocomplete="off"')}
        ${f('k-verwaltung', 'Verwaltung', K.verwaltung)}
        <div class="zwei">
          <label class="feld"><span>Anschrift (erste Zeile = Name)</span><textarea id="k-adresse" rows="5">${esc((K.adresse || []).join('\n'))}</textarea></label>
          <label class="feld"><span>Objekte (eine Zeile je Objekt)</span><textarea id="k-objekte" rows="5">${esc((K.objekte || []).join('\n'))}</textarea></label>
        </div>
        ${KFELDER.map(([k, t]) => f('k-f-' + k, t, K[k], k === 'debitor' ? 'inputmode="numeric"' : '')).join('')}
        <p class="blass breit">Die Debitoren-Nr. ist das Kundenkonto in der Buchhaltung (DATEV). Bestehende Nummern aus Sevdesk bitte nicht ändern.</p>
        <div class="breit">${f('k-leitweg', 'Leitweg-ID (nur für öffentliche Auftraggeber)', K.leitwegId)}</div>
        <div class="breit">${f('k-hinweis', 'Notiz', K.hinweis)}</div>
      </div>
      <label class="ankreuz"><input type="checkbox" id="k-privat" ${K.privat ? 'checked' : ''}> Privatkunde (Privatperson, kein Unternehmen) – auf Rechnungen steht dann der Pflichthinweis zur zweijährigen Aufbewahrung (§ 14 Abs. 4 Nr. 9 UStG)</label>
      <label class="ankreuz"><input type="checkbox" id="k-xr" ${K.xrechnung ? 'checked' : ''}> Kunde möchte zusätzlich die reine XRechnung (XML) per Mail</label>
      <div id="k-fehler" role="alert"></div>
      <div class="knoepfe">
        <button type="submit" class="knopf haupt" ${d.nurLesen ? 'disabled title="Datenbank nur zum Lesen geöffnet"' : ''}>Speichern</button>
        ${neu ? '' : '<button type="button" class="knopf" id="k-re">Neue Rechnung für diesen Kunden</button>'}
      </div>
    </form>
    ${neu ? '' : `<h2 class="unter">Rechnungen (${rechnungen.length})</h2>
    <div class="karte tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Nr.</th><th scope="col">Objekt</th><th scope="col" class="zahl sp-netto"><span class="preismarke netto">Netto</span></th><th scope="col" class="zahl sp-brutto"><span class="preismarke brutto">Brutto</span></th><th scope="col">Status</th></tr></thead><tbody>${rechnungen.map(r => `<tr class="klickbar" data-nr="${esc(r.nr)}" title="Rechnung öffnen"><td>${esc(r.nr)}</td><td>${esc(wofuer(r.doc))}</td><td class="zahl b-netto">${EUR.format(window.HMS ? window.HMS.calc(r.doc).netto : 0)}</td><td class="zahl b-brutto">${EUR.format(bruttoVon(r.doc))}</td><td><span class="pille ${r.status === 'bezahlt' ? 'bezahlt' : 'offen'}">${esc(STL[r.status] || r.status)}</span></td></tr>`).join('') || '<tr><td colspan="5" class="blass">Noch keine</td></tr>'}</tbody></table></div>`}`;

  el.querySelector('#k-zur').onclick = e => { e.preventDefault(); BEARBEITEN = null; liste(el, d); };
  const kre = el.querySelector('#k-re'); if (kre) kre.onclick = () => import('../rechnungen/index.js').then(m => m.neueRechnungOeffnen(K.kdnr + ' – ' + K.name));
  el.querySelectorAll('tr[data-nr]').forEach(tr => { tr.onclick = () => import('../rechnungen/index.js').then(m => m.rechnungOeffnen(tr.dataset.nr)); });
  el.querySelector(neu ? '#k-kdnr' : '#k-email').focus();
  el.querySelector('#k-form').onsubmit = async ev => {
    ev.preventDefault();
    const w = { kdnr: el.querySelector('#k-kdnr').value, email: el.querySelector('#k-email').value, adresse: el.querySelector('#k-adresse').value,
      verwaltung: el.querySelector('#k-verwaltung').value, objekte: el.querySelector('#k-objekte').value, leitwegId: el.querySelector('#k-leitweg').value,
      hinweis: el.querySelector('#k-hinweis').value, xrechnung: el.querySelector('#k-xr').checked, privat: el.querySelector('#k-privat').checked };
    for (const [k] of KFELDER) w[k] = el.querySelector('#k-f-' + k).value;
    const { kunde, fehler } = ausFormular(w, { liste: d.liste, firma: d.firma, neu });
    const fb = el.querySelector('#k-fehler');
    if (fehler.length) { fb.innerHTML = `<ul class="fehlerliste">${fehler.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; return; }
    fb.innerHTML = '';
    /* Felder, die das Formular nicht kennt, bleiben erhalten (z. B. Zahlungsziel aus dem Import) */
    const alt = neu ? {} : (d.liste.find(k => String(k.kdnr) === kunde.kdnr) || {});
    const doc = { ...alt, ...kunde }; delete doc._neu;
    try {
      await db.abfrage("select rechnung.speichern('kunden', $1, $2::jsonb)", [kunde.kdnr, JSON.stringify(doc)]);
      /* wie bisher: geänderte E-Mail in offene Entwürfe dieses Kunden übernehmen */
      const entwuerfe = await db.abfrage("select nr, doc from rechnung.rechnungen where status = 'entwurf' and doc->>'kdnr' = $1 and coalesce(doc->>'email','') <> $2", [kunde.kdnr, kunde.email]);
      for (const r of entwuerfe) await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [r.nr, JSON.stringify({ ...r.doc, email: kunde.email })]);
      meldung('Kunde gespeichert' + (entwuerfe.length ? ` · E-Mail in ${entwuerfe.length} Entwurf/Entwürfen übernommen` : ''));
      BEARBEITEN = null;
      const neuD = await laden(); Object.assign(d, neuD); liste(el, d);
    } catch (e) { fb.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; }
  };
}
