// Bereich „Import aus Sevdesk“: Kontakte oder Rechnungsliste (CSV) übernehmen – wie Kontor 2.2.4. Vorhandenes wird nie überschrieben.
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { eur, dmy } from '../mahnungen/kern.js';
import { dekodieren } from '../bank/kern.js';
import { FELDER, norm, parseCSV, typRaten, zuordnungRaten, bauen, sichereNr, archivRechnung } from './kern.js';

const IMP = { typ: 'rechnungen', rows: [], head: [], map: {}, datei: '' };

async function bestand() {
  const [kunden, nrs] = await Promise.all([
    db.abfrage('select kdnr, doc from rechnung.kunden').then(r => new Map(r.map(z => [String(z.kdnr), { ...z.doc, kdnr: String(z.kdnr) }]))),
    db.abfrage('select nr from rechnung.rechnungen').then(r => new Set(r.map(z => z.nr)))]);
  return { kunden, nrs };
}

async function zeigen(el) {
  let B0; try { B0 = await bestand(); } catch (e) { el.innerHTML = `<h1>Import aus Sevdesk</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const nurLesen = !!(await db.status()).nurLesen;
  const { kunden, nrs } = B0; const F = FELDER[IMP.typ]; const B = IMP.rows.length ? bauen(IMP.typ, IMP.rows, IMP.map) : [];
  const neu = IMP.typ === 'kunden' ? B.filter(k => !(k.kdnr && kunden.has(k.kdnr))) : B.filter(x => !nrs.has(sichereNr(x.nr)));
  el.innerHTML = `<h1>Import aus Sevdesk</h1>
  <div class="karte"><p>So holst du die Daten aus Sevdesk: <strong>Kontakte</strong> → Exportieren → CSV, und <strong>Rechnungen</strong> → Liste aller Rechnungen → Exportieren → CSV. Die Original-PDFs und den GoBD-/DATEV-Export aus Sevdesk bitte zusätzlich sichern – sie bleiben die Originalbelege (8 Jahre aufbewahren).</p>
    <div class="felder"><label class="feld"><span>Was importieren?</span><select id="im-t"><option value="rechnungen" ${IMP.typ === 'rechnungen' ? 'selected' : ''}>Rechnungen (Archiv)</option><option value="kunden" ${IMP.typ === 'kunden' ? 'selected' : ''}>Kunden / Kontakte</option></select></label>
      <div class="feld"><span>CSV-Datei</span><div class="knoepfe"><label class="knopf" for="im-f">CSV-Datei wählen</label><input id="im-f" type="file" accept=".csv,text/csv,text/plain" hidden></div></div></div>
    ${IMP.datei ? `<p class="blass">Datei: ${esc(IMP.datei)} · ${IMP.rows.length} Zeilen</p>` : ''}</div>
  ${IMP.rows.length ? `<div class="karte"><h2 class="unter">Spalten zuordnen</h2><div class="felder">${F.map(([k, l]) => `<label class="feld"><span>${l}</span><select data-m="${k}"><option value="-1">– nicht vorhanden –</option>${IMP.head.map((h, i) => `<option value="${i}" ${IMP.map[k] === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`).join('')}</div></div>
  <div class="karte"><h2 class="unter">Vorschau (${B.length} erkannt, davon ${neu.length} neu)</h2><div class="tabellenrahmen"><table class="liste"><tbody>
    ${IMP.typ === 'kunden' ? B.slice(0, 8).map(k => `<tr><td>${esc(k.kdnr || '(neu)')}</td><td>${esc(k.adresse.join(', '))}</td><td>${esc(k.email)}</td><td>${k.kdnr && kunden.has(k.kdnr) ? '<span class="blass">vorhanden – nur fehlende E-Mail wird ergänzt</span>' : 'neu'}</td></tr>`).join('')
      : B.slice(0, 8).map(x => `<tr><td>${esc(x.nr)}</td><td>${dmy(x.datum)}</td><td>${esc(x.kunde || x.kdnr)}</td><td class="zahl">${eur(x.netto)}</td><td class="zahl">${eur(x.brutto)}</td><td>${esc(x.status)}</td><td>${nrs.has(sichereNr(x.nr)) ? '<span class="blass">schon vorhanden – wird übersprungen</span>' : ''}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="blass">${IMP.typ === 'rechnungen' ? 'Importierte Rechnungen werden als „Archiv (Sevdesk)“ gesperrt abgelegt – mit Gesamtbetrag als einer Position. Sie zählen in die Auswertung, können aber nicht bearbeitet werden. Vorhandene Nummern werden nie überschrieben.' : 'Neue Kunden werden angelegt. Bestehende Kunden werden nicht überschrieben, nur eine fehlende E-Mail-Adresse wird ergänzt.'}</p>
  <div class="knoepfe"><button type="button" class="knopf haupt" id="im-go" ${(neu.length || IMP.typ === 'kunden') && !nurLesen ? '' : 'disabled'}>${IMP.typ === 'kunden' ? B.length + ' Kunden prüfen und übernehmen' : neu.length + ' Rechnungen importieren'}</button></div><p class="blass" id="im-st" aria-live="polite"></p></div>` : ''}`;

  el.querySelector('#im-t').onchange = e => { IMP.typ = e.target.value; if (IMP.head.length) IMP.map = zuordnungRaten(IMP.typ, IMP.head); zeigen(el); };
  el.querySelector('#im-f').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const t = dekodieren(await f.arrayBuffer()).replace(/^\uFEFF/, '');
    const rows = parseCSV(t); if (rows.length < 2) { meldung('Keine Daten in der Datei gefunden.', true); return; }
    IMP.head = rows[0]; IMP.rows = rows.slice(1); IMP.datei = f.name; IMP.typ = typRaten(IMP.head, IMP.typ); IMP.map = zuordnungRaten(IMP.typ, IMP.head); zeigen(el);
  };
  el.querySelectorAll('[data-m]').forEach(s => { s.onchange = () => { IMP.map[s.dataset.m] = Number(s.value); zeigen(el); }; });
  const go = el.querySelector('#im-go'); if (go) go.onclick = () => ausfuehren(el, neu, B, kunden, nrs);
}

async function ausfuehren(el, L, B, kunden, nrs) {
  const st = el.querySelector('#im-st'); const b = el.querySelector('#im-go'); b.disabled = true; let n = 0, skip = 0;
  const speichern = (tab, id, doc) => db.abfrage('select rechnung.speichern($1, $2, $3::jsonb)', [tab, id, JSON.stringify(doc)]);
  try {
    if (IMP.typ === 'kunden') {
      let max = Math.max(1000, ...[...kunden.keys(), ...B.map(k => k.kdnr).filter(Boolean)].map(Number).filter(x => !isNaN(x)));   // auch Nummern aus der Datei sind vergeben
      for (const k of B) {
        const kd = k.kdnr || String(++max); const ex = kunden.get(kd);
        if (ex) { if (!ex.email && k.email) { const mit = { ...ex, email: k.email }; await speichern('kunden', kd, mit); kunden.set(kd, mit); n++; } else skip++; }
        else { if (!/^[A-Za-z0-9_-]+$/.test(kd)) { skip++; continue; } const neu = { kdnr: kd, name: k.name, adresse: k.adresse, email: k.email, verwaltung: '', objekte: [], hinweis: 'Import Sevdesk' }; await speichern('kunden', kd, neu); kunden.set(kd, neu); n++; }
        st.textContent = n + ' übernommen …';
      }
    } else {
      for (const x of L) {
        if (nrs.has(sichereNr(x.nr))) { skip++; continue; }
        const k = x.kdnr ? kunden.get(x.kdnr) : [...kunden.values()].find(k => norm(k.name) === norm(x.kunde));
        const doc = archivRechnung(x, k, IMP.datei); await speichern('rechnungen', doc.nr, doc); nrs.add(doc.nr);
        n++; if (n % 10 === 0) st.textContent = n + ' / ' + L.length + ' übernommen …';
      }
    }
    await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Import', IMP.typ, JSON.stringify({ datei: IMP.datei, uebernommen: n, uebersprungen: skip })]);
    st.textContent = 'Fertig: ' + n + ' übernommen, ' + skip + ' übersprungen.'; meldung('Import abgeschlossen: ' + n + ' übernommen');
  } catch (e) { st.textContent = 'Abgebrochen nach ' + n + ': ' + fehlertext(e); b.disabled = false; }
}

export default {
  id: 'import',
  titel: 'Import',
  symbol: 'M12 3v12M7 10l5 5 5-5M4 19h16',
  inhalt: 'Kunden und Rechnungen aus Sevdesk (CSV)',
  zeigen
};
