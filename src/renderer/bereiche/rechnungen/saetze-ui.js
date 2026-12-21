// Schwebende Kugel (Jensi-Stil) im Rechnungseditor: feste Sätze ansehen, bearbeiten und per Klick einfügen – ohne die Rechnung zu verlassen.
import { esc, EUR, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { ARTEN, VORSCHLAEGE, istProzent, saetzeVon, neueId, positionAusSatz } from './saetze.js';

const komma = n => (Number(n) || 0).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const zahl = v => { const n = Number(String(v ?? '').trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/* el: Editor-Element, k: Kontext (k.firma wird aktualisiert), einfuegen(position) */
export function saetzeAnbringen(el, k, einfuegen) {
  const kugel = document.createElement('button');
  kugel.type = 'button'; kugel.className = 'satz-kugel'; kugel.id = 'e-saetze';
  kugel.setAttribute('aria-haspopup', 'dialog'); kugel.title = 'Konditionen: Stundensätze, Anfahrt, Pauschalen, Zuschläge, Rabatte';
  kugel.innerHTML = '<span class="kugel" aria-hidden="true"></span><span class="satz-kugel-t">Konditionen</span>';
  el.append(kugel);
  let panel = null;
  const zu = () => { if (panel) { panel.remove(); panel = null; kugel.setAttribute('aria-expanded', 'false'); kugel.focus(); } };
  kugel.onclick = () => (panel ? zu() : auf(false));

  async function speichern(liste) {
    const neu = { ...k.firma, saetze: liste };
    await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]);
    k.firma = neu;
  }

  async function auf(bearbeiten) {
    if (panel) panel.remove();
    const nurLesen = !!(await db.status()).nurLesen;
    const L = saetzeVon(k.firma).map(s => ({ ...s }));
    panel = document.createElement('div'); panel.className = 'satz-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Konditionen');
    kugel.setAttribute('aria-expanded', 'true');
    const wertText = s => istProzent(s.art) ? `${s.art === 'rabatt' ? '−' : '+'}${komma(s.wert)} %<small>${s.basis === 'alle' ? 'auf alles' : 'auf Arbeit'}</small>` : `${EUR.format(Number(s.wert) || 0)}<small>/ ${esc(s.einheit || '')}</small>`;
    if (!bearbeiten) {
      panel.innerHTML = `<div class="satz-kopf"><h2>Konditionen</h2><button type="button" class="knopf klein" data-zu aria-label="Schließen">✕</button></div>
        ${L.length ? ARTEN.map(([art, titel]) => { const g = L.filter(s => s.art === art); return g.length ? `<h3>${titel}</h3><ul>${g.map(s => `<li><button type="button" class="satz-zeile" data-id="${esc(s.id)}"><span>${esc(s.text)}</span><b>${wertText(s)}</b><i aria-hidden="true">+</i></button></li>`).join('')}</ul>` : ''; }).join('')
          : '<p class="blass">Noch keine Konditionen. Lege einmal deine Stundensätze, Anfahrtspauschalen, Zuschläge und Rabatte an – danach fügst du sie hier mit einem Klick ein.</p>'}
        <p class="blass klein">Klick fügt die Position ein. Zuschläge „auf Arbeit“ gelten für die Arbeitspositionen ohne Anfahrt und Material, Rabatte „auf alles“ für alle Positionen. Kontor rechnet sie bei jeder Änderung neu aus.</p>
        <div class="knoepfe"><button type="button" class="knopf" data-bea ${nurLesen ? 'disabled title="Datenbank nur zum Lesen geöffnet"' : ''}>Sätze bearbeiten</button></div>`;
      panel.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => { const s = L.find(x => x.id === b.dataset.id); einfuegen(positionAusSatz(s)); meldung('Eingefügt: ' + s.text); }; });
      panel.querySelector('[data-bea]').onclick = () => auf(true);
    } else {
      const zeile = s => `<tr data-id="${esc(s.id)}"><td><select data-f="art" aria-label="Art">${ARTEN.map(([a, t]) => `<option value="${a}" ${a === s.art ? 'selected' : ''}>${t.replace(' (%)', '')}</option>`).join('')}</select></td>
        <td><input data-f="text" value="${esc(s.text)}" aria-label="Bezeichnung"></td>
        <td><input data-f="wert" class="rechts ${istProzent(s.art) ? '' : 'preis-netto'}" inputmode="decimal" value="${komma(s.wert)}" aria-label="${istProzent(s.art) ? 'Prozent' : 'Preis netto'}"></td>
        <td>${istProzent(s.art) ? `<select data-f="basis" aria-label="Berechnet auf"><option value="arbeit" ${s.basis !== 'alle' ? 'selected' : ''}>auf Arbeit</option><option value="alle" ${s.basis === 'alle' ? 'selected' : ''}>auf alles</option></select>` : `<input data-f="einheit" value="${esc(s.einheit || '')}" list="e-einh" aria-label="Einheit">`}</td>
        <td><button type="button" class="knopf klein" data-weg aria-label="${esc(s.text)} entfernen">✕</button></td></tr>`;
      const zeichnen = () => {
        panel.innerHTML = `<div class="satz-kopf"><h2>Konditionen bearbeiten</h2><button type="button" class="knopf klein" data-zu aria-label="Schließen">✕</button></div>
          <div class="tabellenrahmen"><table class="liste satz-tab"><thead><tr><th>Art</th><th>Bezeichnung</th><th class="zahl"><span class="preismarke netto">Netto € / %</span></th><th>Einheit / Basis</th><th></th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table></div>
          <div class="knoepfe"><button type="button" class="knopf" data-neu>+ Neuer Satz</button>${L.length ? '' : '<button type="button" class="knopf" data-vor>Vorschläge übernehmen</button>'}</div>
          <p class="blass klein">Preise sind Nettopreise. Stundensätze, Anfahrt und Zuschläge auf Arbeit zählen als Arbeitskosten (§ 35a EStG), nie als Material.</p>
          <div class="knoepfe"><button type="button" class="knopf haupt" data-sp>Speichern</button><button type="button" class="knopf" data-ab>Abbrechen</button></div>`;
        panel.querySelector('[data-zu]').onclick = zu;
        panel.querySelector('[data-neu]').onclick = () => { L.push({ id: neueId(L), art: 'stunde', text: '', einheit: 'Std.', wert: 0 }); zeichnen(); const t = [...panel.querySelectorAll('[data-f=text]')].pop(); if (t) t.focus(); };
        const v = panel.querySelector('[data-vor]'); if (v) v.onclick = () => { VORSCHLAEGE.forEach(s => L.push({ ...s, id: neueId(L) })); zeichnen(); };
        panel.querySelector('[data-ab]').onclick = () => auf(false);
        panel.querySelector('[data-sp]').onclick = async () => {
          const ok = L.filter(s => String(s.text || '').trim());
          try { await speichern(ok); meldung('Konditionen gespeichert.'); auf(false); } catch (e) { meldung(fehlertext(e), true); }
        };
        panel.querySelectorAll('tr[data-id]').forEach(tr => {
          const s = L.find(x => x.id === tr.dataset.id);
          tr.querySelector('[data-weg]').onclick = () => { L.splice(L.indexOf(s), 1); zeichnen(); };
          tr.addEventListener('input', ev => { const f = ev.target.dataset.f; if (f === 'wert') s.wert = zahl(ev.target.value); else if (f && f !== 'art') s[f] = ev.target.value; });
          tr.querySelector('[data-f=art]').onchange = ev => { s.art = ev.target.value; if (istProzent(s.art)) { s.basis = s.basis || (s.art === 'rabatt' ? 'alle' : 'arbeit'); delete s.einheit; } else s.einheit = s.einheit || (s.art === 'stunde' ? 'Std.' : 'pauschal'); zeichnen(); };
        });
      };
      zeichnen();
    }
    const x = panel.querySelector('[data-zu]'); if (x) x.onclick = zu;
    panel.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
    el.append(panel);
    const erst = panel.querySelector('.satz-zeile, [data-f=text], [data-bea]'); if (erst) erst.focus();
  }
}
