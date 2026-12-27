// Kontor – „Anmeldung von überall“: auf jedem Rechner mit Kontor-Kennung + Kontor-Kennwort anmelden.
// Einmal auf einem verbundenen Rechner einrichten – danach verbindet sich jeder neue Rechner selbst mit Datenbank, Kontor-Server und Mail.
import { esc, fehlertext } from './oberflaeche.js';
import { eigenerName, standardName } from './geraet.js';
import '../styles/tresor.css';

const T = () => window.kontor && window.kontor.tresor;
export const tresorVerfuegbar = () => !!T();

/* Formular „Mit meinem Kontor anmelden“ in eine Box zeichnen. fertig(ergebnis) wird nach erfolgreicher Anmeldung gerufen. */
export function anmeldeFormular(box, { fertig, zurueck } = {}) {
  box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span><h1 id="tz-titel">Mit meinem Kontor anmelden</h1>
    <p>Gib deine <b>Kontor-Kennung</b> und dein <b>Kontor-Kennwort</b> ein. Kontor verbindet sich dann selbst mit deinen Daten, dem Kontor-Server und der Mail.</p>
    <form class="felder" id="tz-form" novalidate>
      <label class="feld breit"><span>Kontor-Kennung (20 Zeichen)</span><input id="tz-kennung" autocomplete="username" spellcheck="false" placeholder="z. B. abcdefghijklmnopqrst"></label>
      <label class="feld breit"><span>Kontor-Kennwort</span><input id="tz-kw" type="password" autocomplete="current-password"></label>
      <div id="tz-f" class="breit" role="alert"></div>
      <div class="knoepfe breit">${zurueck ? '<button type="button" class="knopf" id="tz-zur">Zurück</button>' : ''}<button type="submit" class="knopf haupt" id="tz-los">Anmelden</button></div>
    </form>
    <p class="blass">Die Kennung und das Kennwort hast du beim Einrichten unter „Einstellungen → Anmeldung von überall“ erhalten.</p>`;
  const f = (t, fehler = true) => { box.querySelector('#tz-f').innerHTML = t ? `<p class="${fehler ? 'hinweiszeile' : 'blass'}">${esc(t)}</p>` : ''; };
  if (zurueck) box.querySelector('#tz-zur').onclick = zurueck;
  box.querySelector('#tz-form').onsubmit = async ev => {
    ev.preventDefault(); const los = box.querySelector('#tz-los'); los.disabled = true;
    const kennung = box.querySelector('#tz-kennung').value, kw = box.querySelector('#tz-kw').value;
    f('Kontor sucht deinen Tresor und verbindet sich … (kann bis zu einer halben Minute dauern)', false);
    try {
      let r = await T().anmelden(kennung, kw, eigenerName() || standardName());
      if (r.wartet) { r = await aufFreigabeWarten(box, r.code); if (!r) { if (box.isConnected) anmeldeFormular(box, { fertig, zurueck }); return; } }
      if (!r.ok) throw new Error((r.status && r.status.meldung) || 'Die Datenbank ist nicht erreichbar.');
      /* Zugang auf diesem Rechner gleich mit anlegen, damit nicht noch ein zweites Passwort nötig ist */
      try { const z = await window.kontor.zugang.status(); if (!z.registriert) await window.kontor.zugang.registrieren(r.kennung, kw); } catch (x) { /* schon eingerichtet */ }
      f('Angemeldet – alles verbunden.', false);
      if (fertig) await fertig(r);
    } catch (x) { f(fehlertext(x)); los.disabled = false; }
  };
  setTimeout(() => box.querySelector('#tz-kennung').focus(), 60);
}

/* Der neue Rechner klopft an: Code zeigen und warten, bis er an einem bekannten Rechner freigegeben ist. Liefert das Ergebnis oder null (abgebrochen, abgelehnt). */
async function aufFreigabeWarten(box, code) {
  const vorher = [...box.childNodes]; let ab = false;
  box.replaceChildren(); box.innerHTML = `<h1 id="tz-titel">Gleich geschafft</h1>
    <p>Geh jetzt an einen Rechner, auf dem dein Kontor schon läuft. Dort erscheint eine Anfrage mit diesem Code:</p>
    <p class="geraet-code" aria-label="Code ${esc(code.split('').join(' '))}">${esc(code.slice(0, 3))} ${esc(code.slice(3))}</p>
    <p>Stimmen beide Codes überein, klick dort auf „Freigeben“. Hier geht es dann von selbst weiter.</p><p id="tz-warte" class="blass" role="status">Warte auf die Freigabe …</p>
    <div class="knoepfe"><button type="button" class="knopf" id="tz-ab">Abbrechen</button></div>`;
  box.querySelector('#tz-ab').onclick = () => { ab = true; };
  try {
    for (let i = 0; i < 3600 && !ab && box.isConnected; i++) {   // höchstens eine Stunde
      await new Promise(r => setTimeout(r, 1000)); if (i % 3) continue;
      const s = await T().warten();
      if (s.status === 'frei') return s;
      if (s.status !== 'wartet') { await import('./oberflaeche.js').then(m => m.meldung(s.status === 'abgelehnt' ? 'Die Anfrage wurde abgelehnt.' : 'Die Anmeldung ist nicht vollständig eingerichtet. Bitte am bekannten Rechner unter „Anmeldung von überall“ das Kennwort neu setzen.', true)); return null; }
    }
    return null;
  } catch (x) { box.replaceChildren(...vorher); throw x; }
  finally { if (T().abbrechen) T().abbrechen().catch(() => {}); }
}

/* Eigenständiger Dialog (z. B. aus dem Erststart oder dem Zugang heraus) */
export function anmeldenDialog({ zurueck } = {}) {
  return new Promise(ok => {
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="tz-titel"><div id="tz-inhalt"></div></div>';
    document.body.append(e);
    anmeldeFormular(e.querySelector('#tz-inhalt'), {
      fertig: async r => { const { pinFestlegen } = await import('./sperre-ui.js'); try { const st = await window.kontor.sperre.status(); if (!st.pin) await pinFestlegen({ titel: 'Noch eine PIN für diesen Rechner' }); } catch (x) { /* ohne PIN weiter */ } e.remove(); ok(r); },
      zurueck: zurueck ? () => { e.remove(); ok(null); } : null
    });
  });
}

/* Karte „Anmeldung von überall“ für die Einstellungen */
export async function tresorKarte(box, meldung) {
  if (!T()) { box.hidden = true; return; }
  let s; try { s = await T().status(); } catch (x) { box.innerHTML = '<p class="hinweiszeile">' + esc(fehlertext(x)) + '</p>'; return; }
  const kopf = `<h2 class="unter">Anmeldung von überall</h2>
    <p class="blass">Damit meldest du dich auf jedem Rechner – auch unterwegs oder auf einem neuen Mac – nur mit Kontor-Kennung und Kontor-Kennwort an. Datenbank, Kontor-Server und Mail verbinden sich dann von selbst; eine Umzugsdatei brauchst du nicht mehr. Die Zugänge liegen verschlüsselt in deiner eigenen Datenbank – ohne dein Kennwort kann sie niemand lesen, auch Supabase nicht.</p>`;
  const neu = () => tresorKarte(box, meldung);
  if (!s.verbunden) {
    const dateien = window.kontor.umzug ? await window.kontor.umzug.suchen().catch(() => []) : [];
    box.innerHTML = kopf + `<p>Dieser Rechner arbeitet gerade <b>lokal</b>. Du hast schon ein Kontor auf dem Server? Dann hier anmelden:</p><div class="knoepfe"><button type="button" class="knopf haupt" id="tk-an">Mit meinem Kontor anmelden</button></div>
      ${window.kontor.umzug ? `<h3 class="unter">Oder: Umzugsdatei einspielen</h3>
      <p class="blass">${dateien.length ? 'Gefunden: <b>' + esc(dateien[0].split(/[\\/]/).pop()) + '</b> – nur noch das Kennwort der Umzugsdatei eingeben.' : 'Eine Umzugsdatei (.kontorumzug) vom anderen Rechner einspielen.'}</p>
      <div class="felder"><label class="feld"><span>Kennwort der Umzugsdatei</span><input type="password" id="tk-uzk" autocomplete="off"></label></div>
      <div class="knoepfe"><button type="button" class="knopf" id="tk-uz">${dateien.length ? 'Umzugsdatei einspielen' : 'Datei wählen und einspielen'}</button></div>` : ''}`;
    box.querySelector('#tk-an').onclick = async () => { const r = await anmeldenDialog({ zurueck: true }); if (r) setTimeout(() => location.reload(), 400); };
    const uz = box.querySelector('#tk-uz');
    if (uz) uz.onclick = async () => {
      uz.disabled = true; uz.textContent = 'Verbinde …';
      try {
        const r = await window.kontor.umzug.importieren(dateien[0] || null, box.querySelector('#tk-uzk').value);
        if (!r.ok) { uz.disabled = false; uz.textContent = 'Umzugsdatei einspielen'; return; }
        if (r.status && r.status.bereit === false) throw new Error(r.status.meldung || 'Verbindung nicht möglich');
        meldung('Übernommen – Kontor ist jetzt mit dem Server verbunden. Bitte die Umzugsdatei danach löschen.');
        setTimeout(() => location.reload(), 900);
      } catch (x) { meldung(fehlertext(x), true); uz.disabled = false; uz.textContent = 'Erneut versuchen'; }
    };
    return;
  }
  const kennungZeile = `<dl class="werte"><dt>Kontor-Kennung</dt><dd><b class="tresor-kennung">${esc(s.projekt)}</b> <button type="button" class="knopf klein" id="tk-kopie">Kopieren</button></dd></dl>`;
  if (s.eingerichtet) {
    box.innerHTML = kopf + `<p><b>Eingerichtet.</b> Neue Rechner melden sich mit dieser Kennung und deinem Kontor-Kennwort an. Ändern sich Mail-Passwort oder Server-Zugang, zieht Kontor den Tresor selbst nach.</p>${kennungZeile}
      <div class="felder"><label class="feld"><span>Neues Kontor-Kennwort (mind. 12 Zeichen)</span><input type="password" id="tk-k1" autocomplete="new-password"></label><label class="feld"><span>Wiederholen</span><input type="password" id="tk-k2" autocomplete="new-password"></label></div>
      <div class="knoepfe"><button type="button" class="knopf" id="tk-setzen">Kennwort ändern</button><button type="button" class="knopf gefahr" id="tk-aus">Anmeldung von überall ausschalten</button></div>`;
  } else {
    box.innerHTML = kopf + `<p>Einmal einrichten: ein <b>Kontor-Kennwort</b> festlegen (mindestens 12 Zeichen, am besten ein kurzer Satz). Gut aufschreiben – es ist dein Schlüssel für jeden neuen Rechner.</p>${kennungZeile}
      <div class="felder"><label class="feld"><span>Kontor-Kennwort (mind. 12 Zeichen)</span><input type="password" id="tk-k1" autocomplete="new-password"></label><label class="feld"><span>Wiederholen</span><input type="password" id="tk-k2" autocomplete="new-password"></label></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="tk-setzen">Anmeldung von überall einrichten</button></div>`;
  }
  box.querySelector('#tk-kopie').onclick = () => { try { navigator.clipboard.writeText(s.projekt); meldung('Kennung kopiert.'); } catch (x) { /* optional */ } };
  box.querySelector('#tk-setzen').onclick = async () => {
    const a = box.querySelector('#tk-k1').value, b = box.querySelector('#tk-k2').value;
    if (a.length < 12) return meldung('Das Kontor-Kennwort braucht mindestens 12 Zeichen.', true);
    if (a !== b) return meldung('Die beiden Eingaben stimmen nicht überein.', true);
    const k = box.querySelector('#tk-setzen'); k.disabled = true; k.textContent = 'Wird eingerichtet …';
    try { const r = await T().einrichten(a); meldung('Fertig. Kennung: ' + r.kennung + ' – auf jedem Rechner mit Kennung und Kennwort anmelden.'); neu(); }
    catch (x) { meldung(fehlertext(x), true); k.disabled = false; k.textContent = 'Erneut versuchen'; }
  };
  const aus = box.querySelector('#tk-aus');
  if (aus) aus.onclick = async () => {
    const { frage } = await import('./oberflaeche.js');
    if (!await frage('Anmeldung von überall ausschalten?', 'Neue Rechner können sich dann nicht mehr mit Kennung und Kennwort anmelden. Bereits verbundene Rechner arbeiten weiter.', { ja: 'Ausschalten', gefahr: true })) return;
    try { await T().entfernen(); meldung('Ausgeschaltet.'); neu(); } catch (x) { meldung(fehlertext(x), true); }
  };
}
