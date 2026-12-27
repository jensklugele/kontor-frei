// Bereich „Diktat“: Rechnung in Worten (gesprochen über die Diktierfunktion des Systems oder getippt) → Entwurf → Editor.
// Läuft ohne Internet und ohne KI-Dienst (Datenschutz); die Erkennung folgt festen Regeln, alles Unsichere wird angezeigt.
import { ustFuer } from '../rechnungen/schreiben.js';
import { esc, EUR, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { kontextLaden } from '../rechnungen/editor.js';
import { auswerten } from './kern.js';
import { stichwort } from '../../kern/spickzettel-daten.js';
import './diktat.css';

let TEXT = ''; let ERG = null;

function vorlesen(t) { import('../../kern/sprechen.js').then(m => m.sagen(t)).catch(() => {}); }
const sagEur = v => { const [e, c] = (Math.round(v * 100) / 100).toFixed(2).split('.'); return Number(e).toLocaleString('de-DE') + ' Euro' + (c !== '00' ? ' ' + Number(c) : ''); };

async function zeigen(el) {
  const mac = /Mac/i.test(navigator.platform || '');
  el.innerHTML = `<h1>Rechnung diktieren</h1>
    <div class="karte">
      <div class="diktat-tipp"><span class="kugel" aria-hidden="true"></span><p>Klick ins Textfeld und drück <kbd>${mac ? 'Fn' : 'Windows'}</kbd> ${mac ? '<kbd>Fn</kbd> (zweimal)' : '+ <kbd>H</kbd>'} – dann einfach sprechen. Die Diktierfunktion von ${mac ? 'macOS' : 'Windows'} schreibt mit. Du kannst auch tippen.</p></div>
      <label class="feld breit"><span>Diktat (z. B. „Rechnung an Hausverwaltung Musterstadt, Objekt Beispielweg 3, Steckdose getauscht 25 Euro, Deckenspots getauscht, An- und Abfahrt, Arbeitszeit drei Stunden“)</span>
        <textarea id="dk-text" rows="5">${esc(TEXT)}</textarea></label>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="dk-go">Los</button><button type="button" class="knopf" id="dk-clr">Leeren</button></div>
      <p class="blass">Kontor erkennt Kunde und Objekt aus deinen Kontakten, Leistungen aus deinen Produkten und Konditionen (Stundensatz, Anfahrt …). Preise in Euro kannst du mitsprechen. Fängst du mit „Notiz“ an (auch „Memo“ oder „Spickzettel“), wird nur notiert, rechts in den Arbeitsnotizen; mit „Notiz und Entwurf“ beides; mit „Entwurf“ oder ohne Stichwort entsteht der Rechnungsentwurf. Alles läuft auf diesem Rechner – kein Text verlässt das Programm.</p>
    </div>
    <div id="dk-erg" aria-live="polite"></div>`;
  const ta = el.querySelector('#dk-text'); ta.oninput = () => { TEXT = ta.value; };
  el.querySelector('#dk-clr').onclick = () => { TEXT = ''; ERG = null; zeigen(el); };
  el.querySelector('#dk-go').onclick = async () => {
    TEXT = ta.value; if (!TEXT.trim()) { meldung('Bitte zuerst etwas diktieren oder eintippen.', true); return; }
    /* Stichwort vorn: „Notiz …“ nur notieren, „Notiz und Entwurf …“ beides, „Entwurf …“ (oder nichts) nur Entwurf */
    const w = stichwort(TEXT);
    if (!w.rest) { meldung('Nach dem Stichwort fehlt noch, was du gemacht hast.', true); return; }
    try {
      const k = await kontextLaden(); const erg = auswerten(w.rest, { kunden: [...k.kunden.values()], produkte: k.produkte, firma: k.firma });
      let spickId = null;
      if (w.spick) { const sz = await import('../../kern/spickzettel.js'); spickId = await sz.notieren(w.rest, w.merk ? 'diktat · Merkzettel' : 'diktat', { kunde: erg.kunde, objekt: erg.E.objekt }); }
      if (!w.entwurf) { TEXT = ''; ERG = null; zeigen(el); return; }
      if (spickId) erg.E._spick = [Number(spickId)];
      ERG = { ...erg, firma: k.firma, text: w.rest }; ergebnis(el);
    }
    catch (e) { meldung(fehlertext(e), true); }
  };
  if (ERG) ergebnis(el);
  ta.focus();
}

function ergebnis(el) {
  const { E, kunde, hinweise } = ERG; const c = window.HMS.calc({ ustSatz: ustFuer(ERG.firma), ...E, positionen: E.positionen });
  const box = el.querySelector('#dk-erg');
  box.innerHTML = `<div class="karte"><h2 class="unter">Entwurf</h2>
    <p><strong>${esc(kunde ? kunde.name : 'Kunde nicht erkannt')}</strong>${kunde ? ' (Kd-Nr. ' + esc(kunde.kdnr) + ')' : ''}${E.objekt ? '<br>Objekt: ' + esc(E.objekt) : ''}${kunde ? '<br><span class="blass">Versand an: ' + (E.email ? esc(E.email) : 'keine E-Mail-Adresse') + '</span>' : ''}</p>
    <div class="tabellenrahmen"><table class="liste"><thead><tr><th>Position</th><th class="zahl">Menge</th><th class="zahl"><span class="preismarke netto">Netto €</span></th><th class="zahl">Gesamt</th></tr></thead><tbody>
      ${c.pos.map(p => `<tr><td>${esc(p.text)}${p.material ? ' <span class="blass">(Material)</span>' : ''}</td><td class="zahl">${esc(String(p.menge).replace('.', ','))} ${esc(p.einheit || '')}</td><td class="zahl ${p.ep > 0 ? '' : 'diktat-fehlt'}">${p.ep > 0 ? EUR.format(p.ep) : 'Preis fehlt'}</td><td class="zahl">${EUR.format(p.gp)}</td></tr>`).join('') || '<tr><td colspan="4" class="blass">Keine Leistungen erkannt.</td></tr>'}
    </tbody></table></div>
    <dl class="summen"><dt>Netto</dt><dd>${EUR.format(c.netto)}</dd><dt>USt ${c.satz} %</dt><dd>${EUR.format(c.ust)}</dd><dt class="gesamt">Brutto</dt><dd class="gesamt">${EUR.format(c.brutto)}</dd></dl>
    ${hinweise.length ? `<ul class="fehlerliste">${hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
    <div class="knoepfe"><button type="button" class="knopf haupt" id="dk-edit">Im Editor öffnen</button><button type="button" class="knopf" id="dk-lies">Vorlesen</button><button type="button" class="knopf gefahr" id="dk-weg">Verwerfen</button></div>
    <p class="blass">Im Editor prüfst du alles, ergänzt fehlende Preise und speicherst, schreibst fest oder versendest – wie bei jeder Rechnung.</p></div>`;
  box.querySelector('#dk-edit').onclick = async () => {
    try {
      const [{ entwurfMitKunde }, k, m] = await Promise.all([import('../../kern/kundenabfrage.js'), kontextLaden(), import('../rechnungen/index.js')]);
      const F = await entwurfMitKunde(ERG.text, k); if (!F) return;
      if (E._spick) F._spick = [...E._spick];
      m.entwurfOeffnen(JSON.parse(JSON.stringify(F)));
    } catch (x) { meldung(fehlertext(x), true); }
  };
  box.querySelector('#dk-weg').onclick = () => { ERG = null; box.innerHTML = ''; };
  box.querySelector('#dk-lies').onclick = () => vorlesen(`Entwurf an ${kunde ? kunde.name : 'unbekannten Kunden'}. ${E.objekt ? 'Objekt ' + E.objekt + '. ' : ''}${c.pos.map(p => p.text + ', ' + String(p.menge).replace('.', ',') + ' ' + (p.einheit === 'Std.' ? (Number(p.menge) === 1 ? 'Stunde' : 'Stunden') : p.einheit === 'Stk.' ? 'Stück' : (p.einheit || '')) + (p.ep > 0 ? ', je ' + sagEur(p.ep) : ', Preis fehlt')).join('. ')}. Summe netto ${sagEur(c.netto)}, brutto ${sagEur(c.brutto)}.${hinweise.length ? ' Achtung: ' + hinweise.join(', ') + '.' : ''}`);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  void db;
}

export default {
  id: 'diktat',
  titel: 'Diktat',
  symbol: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  inhalt: 'Rechnung per Sprache diktieren',
  zeigen
};
