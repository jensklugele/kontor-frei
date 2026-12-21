// Bereich „Protokoll & GoBD-Prüfung“ – Integritätsprüfung (Datenbank + Programm) und GoBD-Export (ZIP) wie Kontor 2.2.4.
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { rechnungsdatei } from '../../kern/pdf.js';
import { ausgangsbuch, protokollCsv, liesmich } from './kern.js';
import { dateiname } from '../rechnungen/kern.js';

let ERGEBNIS = '';
const zeit = v => new Date(v).toLocaleString('de-DE');

export default {
  id: 'protokoll',
  titel: 'Protokoll',
  symbol: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  inhalt: 'Änderungsprotokoll, Integritätsprüfung, GoBD-Export',
  async zeigen(el) {
    let P, jahre;
    try {
      P = await db.abfrage('select seq, zeit, aktion, nr, details from rechnung.protokoll order by seq desc limit 300');
      jahre = (await db.abfrage("select distinct jahr from rechnung.rechnungen where festgeschrieben_am is not null and jahr is not null order by jahr desc")).map(z => String(z.jahr));
    } catch (e) { el.innerHTML = `<h1>Protokoll</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    const anzahl = (await db.abfrage('select count(*)::int n from rechnung.protokoll'))[0].n;
    el.innerHTML = `<h1>Protokoll &amp; GoBD-Prüfung</h1>
      <div class="karte"><p>Die Datenbank sperrt festgeschriebene Rechnungen und das Protokoll gegen Änderungen und Löschen. Jeder Protokolleintrag ist mit dem vorherigen über eine SHA-256-Prüfsumme verkettet, jede festgeschriebene Rechnung hat eine eigene Prüfsumme, die E-Rechnungs-XML wird unverändert gespeichert. Die Prüfung zeigt jede nachträgliche Veränderung an.</p>
        <div class="filterzeile"><button type="button" class="knopf haupt" id="pr-go">Integrität jetzt prüfen</button>
          <label class="feld"><span>Jahr</span><select id="pr-j">${jahre.map(j => `<option>${esc(j)}</option>`).join('')}</select></label>
          <button type="button" class="knopf" id="pr-exp" ${jahre.length ? '' : 'disabled'}>GoBD-Export (ZIP)</button></div>
        <div id="pr-res" role="status" aria-live="polite">${ERGEBNIS}</div></div>
      <div class="karte tabellenrahmen"><h2 class="unter">Protokoll (${anzahl} Einträge${anzahl > 300 ? ', die neuesten 300' : ''})</h2>
        <table class="liste"><thead><tr><th scope="col">#</th><th scope="col">Zeitpunkt</th><th scope="col">Aktion</th><th scope="col">Beleg</th><th scope="col">Details</th></tr></thead><tbody>
        ${P.map(p => `<tr><td>${p.seq}</td><td>${zeit(p.zeit)}</td><td>${esc(p.aktion)}</td><td>${esc(p.nr)}</td><td class="blass">${esc(Object.entries(p.details || {}).filter(([k, v]) => v !== '' && k !== 'xmlHash').map(([k, v]) => k + ': ' + (k === 'hash' || k === 'dbHash' ? String(v).slice(0, 12) + '…' : (typeof v === 'object' ? JSON.stringify(v) : v))).join(' · '))}</td></tr>`).join('') || '<tr><td colspan="5" class="blass">Noch keine Einträge.</td></tr>'}
        </tbody></table></div>`;
    el.querySelector('#pr-go').onclick = () => pruefen(el);
    el.querySelector('#pr-exp').onclick = () => gobdExport(el.querySelector('#pr-j').value);
  }
};

/* Zweifache Prüfung wie 2.2.4: rechnung.pruefen() in der Datenbank + Prüfsumme jeder festgeschriebenen Rechnung im Programm */
async function pruefen(el) {
  const b = el.querySelector('#pr-go'); b.disabled = true; b.textContent = 'Prüfe …';
  const out = []; let ok = 0;
  try {
    const srv = (await db.abfrage('select rechnung.pruefen() p'))[0].p; (srv.fehler || []).forEach(f => out.push('Datenbank: ' + f));
    const L = await db.abfrage("select nr, doc from rechnung.rechnungen where festgeschrieben_am is not null and doc ? 'festgeschrieben'");
    for (const z of L) { const inv = { ...z.doc, nr: z.nr }; const h = await window.HMS.sha256(window.HMS.canon(inv)); if (h !== inv.festgeschrieben.hash) out.push(`Rechnung ${inv.nr}: Inhalt weicht von der Festschreibung ab (Programmprüfung)`); else ok++; }
    ERGEBNIS = out.length ? `<p class="warnung">▲ ${out.length} Auffälligkeit(en):</p><ul class="fehlerliste">${out.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
      : `<p class="gut">● Alles in Ordnung – ${srv.protokoll} Protokolleinträge und ${srv.belege} festgeschriebene Belege in der Datenbank geprüft, ${ok} Prüfsummen im Programm bestätigt (${zeit(srv.geprueft)}).</p>`;
  } catch (e) { ERGEBNIS = `<p class="hinweiszeile">Prüfung fehlgeschlagen: ${esc(fehlertext(e))}</p>`; }
  el.querySelector('#pr-res').innerHTML = ERGEBNIS; b.disabled = false; b.textContent = 'Integrität jetzt prüfen';
}

async function gobdExport(jahr) {
  if (!window.JSZip) { meldung('ZIP-Modul nicht geladen', true); return; }
  try {
    const firma = (await db.abfrage('select doc from rechnung.firma where id = 1'))[0]?.doc || {};
    const kunden = new Map((await db.abfrage('select kdnr, doc from rechnung.kunden')).map(z => [String(z.kdnr), z.doc]));
    const zeilen = await db.abfrage("select nr, status, doc, xml, firma_snapshot from rechnung.rechnungen where jahr = $1 and festgeschrieben_am is not null and doc ? 'festgeschrieben'", [Number(jahr)]);
    const L = zeilen.map(z => ({ ...z.doc, nr: z.nr, status: z.status, _xml: z.xml, _fs: z.firma_snapshot })).sort((a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }));
    if (!L.length) { meldung('Im Jahr ' + jahr + ' gibt es noch keine festgeschriebenen Rechnungen.', true); return; }
    meldung('Erzeuge GoBD-Export ' + jahr + ' mit ' + L.length + ' Belegen …');
    const z = new window.JSZip(); const sums = [];
    const add = async (n, data) => { z.file(n, data); const u = typeof data === 'string' ? new TextEncoder().encode(data) : data; sums.push((await window.HMS.sha256(u)) + ' ' + n); };
    for (const inv of L) {
      const { bytes, xml } = await rechnungsdatei(inv, { firma, firmaBeimFestschreiben: inv._fs, xmlGespeichert: inv._xml, kunde: kunden.get(String(inv.kdnr)) });
      await add('Belege/' + dateiname(inv) + '.pdf', bytes); await add('XML/' + dateiname(inv) + '.xml', xml); await new Promise(r => setTimeout(r));
    }
    await add('Rechnungsausgangsbuch_' + jahr + '.csv', ausgangsbuch(L, window.HMS.calc));
    const P = await db.abfrage('select seq, zeit, aktion, nr, details, prev, hash from rechnung.protokoll order by seq');
    await add('Protokoll.csv', protokollCsv(P)); await add('Protokoll.json', JSON.stringify(P, null, 1));
    z.file('PRUEFSUMMEN_SHA256.txt', sums.join('\n') + '\n'); z.file('LIESMICH.txt', liesmich(jahr, firma.name || ''));
    const datei = await z.generateAsync({ type: 'uint8array' });
    const heute = new Date().toISOString().slice(0, 10);
    const ort = await window.kontor.datei.speichern('GoBD-Export_' + jahr + '_' + heute + '.zip', datei);
    if (ort) { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['GoBD-Export', String(jahr), JSON.stringify({ belege: L.length })]).catch(() => {}); meldung('GoBD-Export gespeichert: ' + ort); }
  } catch (e) { meldung('Export fehlgeschlagen: ' + fehlertext(e), true); }
}
