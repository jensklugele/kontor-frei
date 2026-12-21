// Bereich „Produkte“ – Leistungen und Material mit Einheit, Nettopreis und Art (§ 35a EStG). Übernommen aus Kontor 2.2.4.
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { EINHEITEN, ARTEN, artVon, sortieren, filtern, neueId, ausZeile } from './kern.js';

let SUCHE = '';

export default {
  id: 'produkte',
  titel: 'Produkte',
  symbol: 'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8',
  inhalt: 'Leistungen und Material mit Einheit, Preis und Art (§ 35a EStG)',
  async zeigen(el) {
    let liste, nurLesen;
    try {
      liste = (await db.abfrage('select id, doc from rechnung.bausteine')).map(z => ({ ...z.doc, id: z.id }));
      nurLesen = !!(await db.status()).nurLesen;
    } catch (e) { el.innerHTML = `<h1>Produkte</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    ansicht(el, liste, nurLesen);
  }
};

const preis = n => (Number(n) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function zeile(b, nurLesen, neu = false) {
  const art = artVon(b);
  const auto = !b.art && art ? ` (erkannt: ${ARTEN.find(([v]) => v === art)[1]})` : '';
  return `<tr data-id="${esc(b.id)}" class="${neu ? 'neu' : ''}">
    <td><input aria-label="Text" data-k="text" value="${esc(b.text)}" ${nurLesen ? 'readonly' : ''}></td>
    <td><input aria-label="Einheit" data-k="einheit" list="einheiten" value="${esc(b.einheit)}" ${nurLesen ? 'readonly' : ''}></td>
    <td><input aria-label="Preis netto in Euro" data-k="ep" inputmode="decimal" value="${preis(b.ep)}" class="rechts" ${nurLesen ? 'readonly' : ''}></td>
    <td><select aria-label="Art nach § 35a EStG" data-k="art" ${nurLesen ? 'disabled' : ''}>${ARTEN.map(([v, l]) => `<option value="${v}" ${(b.art || '') === v ? 'selected' : ''}>${v ? l : l + auto}</option>`).join('')}</select></td>
    <td class="aktionen">${nurLesen ? '' : `<button type="button" class="knopf klein haupt" data-speichern>Speichern</button> <button type="button" class="knopf klein" data-loeschen aria-label="Produkt ${esc(b.text)} löschen">✕</button>`}</td></tr>`;
}

function ansicht(el, liste, nurLesen) {
  el.innerHTML = `<h1>Produkte</h1>
    <p class="blass">Deine Produktliste: Leistungen und Material mit Einheit und Nettopreis. „Art“ legt fest, ob eine Position automatisch zu den Arbeitskosten nach § 35a EStG zählt (Arbeit, Fahrt) oder nicht (Material). Preis 0 = wird in der Rechnung eingetragen.</p>
    <div class="karte">
      <div class="felder"><label class="feld breit"><span>Suche</span><input id="p-suche" type="search" value="${esc(SUCHE)}" placeholder="Text oder Einheit" autocomplete="off"></label></div>
      <p class="blass" id="p-zahl" aria-live="polite"></p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="p-neu" ${nurLesen ? 'disabled title="Datenbank nur zum Lesen geöffnet"' : ''}>+ Neues Produkt</button></div>
    </div>
    <div class="karte tabellenrahmen"><table class="liste produkte">
      <colgroup><col class="sp-text"><col class="sp-einheit"><col class="sp-preis"><col class="sp-art"><col class="sp-aktion"></colgroup>
      <thead><tr><th scope="col">Text</th><th scope="col">Einheit</th><th scope="col" class="zahl">Preis netto €</th><th scope="col" title="Zählt zu den Arbeitskosten nach § 35a EStG?">Art (§ 35a)</th><th scope="col"><span class="unsichtbar">Aktionen</span></th></tr></thead>
      <tbody id="p-zeilen"></tbody></table>
      <datalist id="einheiten">${EINHEITEN.map(e => `<option value="${esc(e)}">`).join('')}</datalist></div>`;

  const tbody = el.querySelector('#p-zeilen');
  const zeichnen = () => {
    const L = sortieren(filtern(liste, SUCHE));
    el.querySelector('#p-zahl').textContent = `${liste.length} Produkte` + (SUCHE ? ` · ${L.length} gefunden` : '');
    tbody.innerHTML = L.map(b => zeile(b, nurLesen)).join('') || `<tr><td colspan="5" class="blass">${liste.length ? 'Kein Produkt passt zur Suche.' : 'Noch keine Produkte angelegt.'}</td></tr>`;
  };
  zeichnen();

  el.querySelector('#p-suche').oninput = e => { SUCHE = e.target.value; zeichnen(); };
  el.querySelector('#p-neu').onclick = () => {
    const b = { id: neueId(), text: '', einheit: 'Stk.', ep: 0, _neu: true };
    tbody.insertAdjacentHTML('afterbegin', zeile(b, false, true));
    tbody.querySelector('tr').querySelector('[data-k=text]').focus();
  };
  tbody.addEventListener('input', e => { const tr = e.target.closest('tr'); if (tr) tr.classList.add('geaendert'); });
  tbody.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const k = e.target.closest('tr').querySelector('[data-speichern]'); if (k) k.click(); } });
  tbody.addEventListener('click', async e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const id = tr.dataset.id; const alt = liste.find(b => b.id === id);
    if (e.target.closest('[data-speichern]')) {
      const w = { id }; tr.querySelectorAll('[data-k]').forEach(f => { w[f.dataset.k] = f.value; });
      const { produkt, fehler } = ausZeile(w, alt ? { ...alt } : { id });
      if (fehler.length) { meldung(fehler.join(' '), true); return; }
      try {
        await db.abfrage("select rechnung.speichern('bausteine', $1, $2::jsonb)", [id, JSON.stringify(produkt)]);
        if (alt) Object.assign(alt, produkt); else liste.push(produkt);
        meldung('Gespeichert: ' + produkt.text); zeichnen();
      } catch (x) { meldung(fehlertext(x), true); }
    } else if (e.target.closest('[data-loeschen]')) {
      if (!alt) { tr.remove(); return; }   // noch nicht gespeicherte neue Zeile
      const ok = await frage('Produkt löschen?', `„${alt.text}“ wird aus der Produktliste entfernt. Bereits geschriebene Rechnungen bleiben unverändert.`, { ja: 'Löschen', gefahr: true });
      if (!ok) return;
      try { await db.abfrage("select rechnung.loeschen('bausteine', $1)", [id]); liste.splice(liste.indexOf(alt), 1); meldung('Gelöscht: ' + alt.text); zeichnen(); }
      catch (x) { meldung(fehlertext(x), true); }
    }
  });
}
