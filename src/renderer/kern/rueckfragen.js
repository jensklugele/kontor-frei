// Rückfragen nach dem Abgleich: Haben zwei Rechner dasselbe geändert, entscheidet der Mensch. Nichts wird still verworfen.
import { esc, meldung, fehlertext } from './oberflaeche.js';
const NAMEN = { name: 'Name', email: 'E-Mail', adresse: 'Anschrift', hinweis: 'Notiz', telefon: 'Telefon', objekte: 'Objekte', verwaltung: 'Verwaltung', leitwegId: 'Leitweg-ID', privat: 'Privatkunde', xrechnung: 'XRechnung', debitor: 'Debitoren-Nr.', text: 'Text', ep: 'Einzelpreis', einheit: 'Einheit', menge: 'Menge' };
const wert = v => (v == null || v === '' ? '(leer)' : v === true ? 'ja' : v === false ? 'nein' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
const rechner = (g, ersatz) => { const x = g && (g.zuletzt || g.erstellt); return (x && x.name) || ersatz; };
let LAEUFT = false;
export async function rueckfragenZeigen() {
  const d = window.kontor && window.kontor.daten; if (!d || !d.rueckfragen || (LAEUFT && document.querySelector('.ebene.rueckfrage'))) return;
  LAEUFT = true;
  try { for (const k of await d.rueckfragen()) if (!await eine(k, d)) break; } catch (e) { meldung(fehlertext(e), true); } finally { LAEUFT = false; }
}
function eine(k, d) {
  return new Promise(fertig => {
    const e = document.createElement('div'); e.className = 'ebene rueckfrage';
    const g = k.geraet || {}, dort = rechner(g.dort, 'anderer Rechner'), hier = rechner(g.hier, 'dieser Rechner');
    const kopf = k.felder ? ['Zwei Rechner, zwei Angaben', `„${k.name}“ wurde an beiden Rechnern geändert. Welche Angabe gilt?`]
      : k.art === 'entwurf' ? ['Entwurf zusätzlich aufgehoben', `Dein Entwurf „${k.name}“ von unterwegs wurde ${k.grund}. Deine Fassung liegt als eigener Entwurf in den Rechnungen. Bitte ansehen und den Entwurf löschen, den du nicht brauchst.`]
      : k.art === 'kunde-doppelt' ? ['Kundennummer war schon vergeben', `Die Kundennummer ${k.original} hat inzwischen ein anderer Rechner vergeben. „${k.name}“ hat deshalb die Nummer ${k.id} bekommen.`]
      : ['Eine Änderung passte nicht', `Die Änderung an „${k.name}“ hat die Datenbank abgelehnt: ${k.grund || ''} Der Inhalt steht unten, damit du ihn übernehmen kannst.`];
    e.innerHTML = `<form class="dialog" role="dialog" aria-modal="true" aria-labelledby="rf-t"><h2 class="unter" id="rf-t">${esc(kopf[0])}</h2><p>${esc(kopf[1])}</p>
      ${(k.felder || []).map((f, i) => `<fieldset class="rf-feld"><legend>${esc(NAMEN[f.feld] || f.feld)}</legend>
        <label><input type="radio" name="f${i}" value="dort" checked> <span><small>${esc(dort)}</small>${esc(wert(f.dort))}</span></label>
        <label><input type="radio" name="f${i}" value="hier"> <span><small>${esc(hier)}</small>${esc(wert(f.hier))}</span></label></fieldset>`).join('')}
      ${k.inhalt ? `<textarea readonly rows="6" aria-label="Inhalt der Änderung">${esc(k.inhalt.werte.map(x => String(x)).join('\n'))}</textarea>` : ''}
      <div class="knoepfe"><button type="submit" class="knopf haupt">${k.felder ? 'So übernehmen' : 'Verstanden'}</button><button type="button" class="knopf" data-spaeter>Später entscheiden</button></div></form>`;
    const zu = w => { e.remove(); fertig(w); };
    e.querySelector('form').onsubmit = async ev => { ev.preventDefault(); const wahl = {}; (k.felder || []).forEach((f, i) => { wahl[f.feld] = e.querySelector(`[name=f${i}]:checked`).value; });
      try { await d.rueckfrageLoesen(k.op, wahl); if (k.felder) { window.dispatchEvent(new Event('kontor:geaendert')); (await import('./speicher.js')).leeren(); } zu(true); } catch (x) { meldung(fehlertext(x), true); } };
    e.querySelector('[data-spaeter]').onclick = () => zu(false);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(false); });
    document.body.append(e); e.querySelector('.knopf.haupt').focus();
  });
}
