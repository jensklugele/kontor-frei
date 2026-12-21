// Update-Suche beim Start (Absprache: docs/UPDATE-VERTEILUNG.md, Abschnitt „Was die Mac-Seite baut“).
// Fragt einmal nebenbei den eigenen Kontor-Server. Still, wenn nichts da ist, kein Server eingerichtet ist
// oder der Rechner offline ist. Eingespielt wird nur auf Klick, geprüft wird im Hauptprozess (Signatur von JK Soft).
import { esc, meldung, fehlertext, frage } from './oberflaeche.js';

const abgelehnt = new Set();   // in dieser Sitzung abgelehnte Pakete nicht erneut anbieten
let laeuft = false;

/* Während das Update geholt und geprüft wird: der ganze Bildschirm wird zum lila Matrix-Regen. */
async function matrixEbeneZeigen(version) {
  const e = document.createElement('div');
  e.className = 'matrix-ebene'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
  e.innerHTML = `<div class="matrix-karte"><p class="matrix-titel">Version ${esc(version)}</p><p class="matrix-zeile">Update wird geholt und geprüft …</p></div>`;
  document.body.append(e);
  let regen = { schnell() {} };
  try { regen = (await import('./matrixknopf.js')).matrixAnbringen(e, { abstand: 14, groesse: 1.8 }); } catch (x) { /* ohne Regen */ }
  regen.schnell(true);
  requestAnimationFrame(() => e.classList.add('sichtbar'));
  const start = Date.now();
  return {
    async fertig(ok) {
      await new Promise(r => setTimeout(r, Math.max(0, 1800 - (Date.now() - start))));
      if (ok) {
        e.classList.add('sammelt');                       // Schrift weicht, die Punkte ziehen sich zusammen
        await (regen.sammeln ? regen.sammeln(1500) : Promise.resolve());
        const t = e.querySelector('.matrix-titel'), z = e.querySelector('.matrix-zeile');
        if (t) t.textContent = 'Update abgeschlossen'; if (z) z.textContent = `Version ${version} ist geprüft und bereit.`;
        e.classList.remove('sammelt'); e.classList.add('erfolg');
        await new Promise(r => setTimeout(r, 1700));
      } else {
        const z = e.querySelector('.matrix-zeile'); if (z) z.textContent = 'Nicht eingespielt.';
        await new Promise(r => setTimeout(r, 400));
      }
      e.classList.remove('sichtbar'); setTimeout(() => e.remove(), 400);
    }
  };
}

function hinweisZeigen(neu) {
  return new Promise(fertig => {
    document.querySelector('.upd-hinweis')?.remove();
    const e = document.createElement('div');
    e.className = 'upd-hinweis'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
    e.innerHTML = `<p class="upd-titel">Version ${esc(neu.version)} ist da</p>
      ${neu.hinweis ? `<p class="upd-text">${esc(neu.hinweis)}</p>` : ''}
      <div class="knoepfe"><button type="button" class="knopf haupt" data-ja>Einspielen</button><button type="button" class="knopf" data-nein>Später</button></div>`;
    const zu = w => { e.classList.remove('sichtbar'); setTimeout(() => e.remove(), 250); fertig(w); };
    e.querySelector('[data-ja]').onclick = () => zu(true);
    e.querySelector('[data-nein]').onclick = () => zu(false);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(false); });
    document.body.append(e);
    requestAnimationFrame(() => e.classList.add('sichtbar'));
  });
}

/* Einmal suchen. Beim Start (still): wirft nie, jeder Fehler (offline, Server antwortet nicht) bleibt stumm.
   Auf Knopfdruck (manuell): sagt in einer Meldung, was los ist, und bietet auch ein zuvor abgelehntes Paket wieder an. */
export async function updateSuchen({ manuell = false, gesucht = () => {} } = {}) {
  const u = window.kontor && window.kontor.update;
  const sag = (t, f) => { if (manuell) meldung(t, f); };
  if (laeuft) return;
  if (!u || !u.serverSuchen || !u.serverEinspielen) { sag('Dieses Grundprogramm kann noch nicht vom Server holen. Bitte einmal das aktuelle Installationsprogramm verwenden.', true); return; }
  laeuft = true;
  try {
    let st = null; try { st = await u.status(); } catch (e) { sag(fehlertext(e), true); return; }
    if (!st || st.entwicklung) { sag('Die Entwicklungsfassung spielt keine Updates ein.'); return; }
    if (manuell) meldung('Suche auf dem Kontor-Server …');
    let r; try { r = await u.serverSuchen(); } catch (e) { const t = fehlertext(e); sag(/antwortet mit/.test(t) ? t + ' Vermutlich ist die Update-Ablage (/updates/) auf dem Server noch nicht eingerichtet.' : 'Der Kontor-Server ist gerade nicht erreichbar (' + t + '). Bitte später noch einmal versuchen.', true); return; }
    if (r && r.eingerichtet === false) { sag('Es ist noch kein Kontor-Server eingerichtet.', true); return; }
    if (r && r.vorhanden === false) { sag('Auf dem Kontor-Server liegen noch keine Updates.'); return; }
    gesucht();
    const neu = r && r.neu;
    if (!neu || !neu.datei) { sag('Kontor ist auf dem neuesten Stand (Version ' + ((r && r.jetzt) || st.version) + ').'); return; }
    if (!manuell && abgelehnt.has(neu.datei)) return;
    if (!(await hinweisZeigen(neu))) { abgelehnt.add(neu.datei); return; }
    const ebene = await matrixEbeneZeigen(neu.version);
    try {
      const e = await u.serverEinspielen(neu.datei);
      await ebene.fertig(true);
      if (await frage('Update geprüft und abgelegt', `Version ${e.version} ist bereit.${e.hinweis ? ' ' + e.hinweis : ''} Kontor muss dafür neu starten.`, { ja: 'Jetzt neu starten', nein: 'Später' })) u.neustart();
      else meldung('Version ' + e.version + ' wird beim nächsten Start verwendet.');
    } catch (e) {
      await ebene.fertig(false);
      abgelehnt.add(neu.datei);
      meldung('Das Update wurde nicht eingespielt: ' + fehlertext(e), true);
    }
  } finally { laeuft = false; }
}
