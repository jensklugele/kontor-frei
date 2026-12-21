// Bereich „Update“: eigener Menüpunkt – ein Klick sucht sofort auf dem eigenen Kontor-Server (lila Matrix-Knopf).
// Kontor ändert sich nie von selbst: eingespielt wird nur eine von JK Soft signierte Datei, nur auf Knopfdruck.
import { esc, meldung, fehlertext, frage } from '../../kern/oberflaeche.js';

const ORDNER = 'D:\\kontor\\neu\\release\\updates';

async function einspielen() {
  try {
    const r = await window.kontor.update.einspielen(); if (!r) return false;
    if (await frage('Update geprüft und abgelegt', `Version ${r.version} ist bereit.${r.hinweis ? ' ' + r.hinweis : ''} Kontor muss dafür neu starten.`, { ja: 'Jetzt neu starten', nein: 'Später' })) window.kontor.update.neustart();
    else meldung('Version ' + r.version + ' wird beim nächsten Start verwendet.');
    return true;
  } catch (e) { meldung(fehlertext(e), true); return false; }
}

let ZULETZT = 0;
async function zeigen(el) {
  let u = null; try { u = window.kontor.update ? await window.kontor.update.status() : null; } catch (e) { /* Anzeige ohne Status */ }
  const gesperrt = !u || u.entwicklung;
  const sperrTitel = gesperrt ? 'disabled title="Nicht in der Entwicklungsfassung"' : '';
  el.innerHTML = `<h1>Update</h1>
    <div class="karte">
      ${u ? `<dl class="werte"><dt>Läuft</dt><dd>Version ${esc(u.version)} (${esc(u.art)})</dd><dt>Installiert</dt><dd>Grundprogramm ${esc(u.grundVersion)}</dd></dl>` : ''}
      ${u && u.warnung ? `<p class="hinweiszeile">${esc(u.warnung)}</p>` : ''}
      <p class="blass">Kontor holt Updates vom eigenen Kontor-Server. Jedes Update wird vor dem Einspielen vollständig geprüft (Signatur von JK Soft und jede einzelne Datei) und nur auf Klick eingespielt.</p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="u-suchen" ${sperrTitel}>Nach Updates suchen</button>
      <button type="button" class="knopf" id="u-los" ${sperrTitel}>Update aus Datei …</button></div>
      <details class="upd-datei"><summary class="blass">Update-Datei von Hand: wo liegt sie?</summary>
        <p class="blass">Wähle die Datei „Kontor-Update-….kontorupdate“. Am Entwicklungsrechner liegen Updates normalerweise hier – zum Kopieren ins Feld „Dateiname“:</p>
        <pre class="upd-pfad" tabindex="0">${esc(ORDNER)}</pre>
        <div class="knoepfe"><button type="button" class="knopf" id="u-kopie">Ordnerpfad kopieren</button></div>
      </details>
    </div>`;
  el.querySelector('#u-los').onclick = einspielen;
  el.querySelector('#u-kopie').onclick = async () => { try { await navigator.clipboard.writeText(ORDNER); meldung('Pfad kopiert – im Auswahlfenster bei „Dateiname“ einfügen und Enter drücken.'); } catch (e) { meldung('Kopieren ging nicht – Pfad bitte markieren.', true); } };
  /* Suchen-Knopf mit lila Matrix-Regen: ruhig im Leerlauf, schnell beim Suchen */
  const knopf = el.querySelector('#u-suchen');
  let suchen = () => {};
  try {
    const regen = (await import('../../kern/matrixknopf.js')).matrixAnbringen(knopf);
    suchen = async () => {
      if (knopf.disabled) return;
      knopf.disabled = true; regen.schnell(true);
      const mindestens = new Promise(r => setTimeout(r, 1200));
      try { await (await import('../../kern/updatesuche.js')).updateSuchen({ manuell: true, gesucht: () => mindestens.then(() => { regen.schnell(false); knopf.disabled = false; }) }); }
      catch (e) { meldung(fehlertext(e), true); }
      finally { await mindestens; regen.schnell(false); knopf.disabled = gesperrt; }
    };
    knopf.onclick = suchen;
  } catch (e) { knopf.onclick = () => import('../../kern/updatesuche.js').then(m => m.updateSuchen({ manuell: true })); }
  /* Ein Klick im Menü genügt: Kontor sucht sofort auf dem Server (nicht beim Programmstart, nicht doppelt) */
  if (!gesperrt && Date.now() - ZULETZT > 1500 && document.readyState === 'complete' && performance.now() > 4000) { ZULETZT = Date.now(); setTimeout(suchen, 400); }
}

export default {
  id: 'update',
  titel: 'Update',
  symbol: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  inhalt: 'Kontor-Update einspielen',
  zeigen
};
