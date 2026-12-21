// Zugang: beim ersten Start einmal registrieren (Anmeldename, Passwort, Wiederherstellungsschlüssel).
// Danach bleibt Kontor auf diesem Rechner angemeldet. Nur nach „Abmelden“ wird das Passwort wieder abgefragt.
import { esc, fehlertext } from './oberflaeche.js';

const Z = () => window.kontor.zugang;

export async function zugangPruefen() {
  if (!window.kontor || !window.kontor.zugang) return;
  const s = await Z().status();
  if (s.angemeldet) return;
  let vorschlag = ''; try { const r = await window.kontor.daten.abfrage('select doc from rechnung.firma where id = 1'); const f = (r[0] || {}).doc || {}; vorschlag = f.email || f.versandVon || ''; } catch (e) { /* noch keine Datenbank */ }
  return new Promise(fertig => (s.registriert ? anmelden(s, fertig) : registrieren(vorschlag, fertig)));
}

function ebene() {
  const e = document.createElement('div'); e.className = 'ebene zugang-ebene';
  e.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="zg-titel"><div id="zg-inhalt"></div></div>';
  document.body.append(e); return { e, box: e.querySelector('#zg-inhalt') };
}
const fokus = box => setTimeout(() => { const f = box.querySelector('input:not([disabled])'); if (f) f.focus(); }, 60);

function registrieren(vorschlag, fertig) {
  const { e, box } = ebene();
  const schritt1 = () => {
    box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span><h1 id="zg-titel">Kontor einrichten</h1>
      <p>Einmal einen Zugang anlegen – danach startet Kontor auf diesem Rechner ohne Passwort-Abfrage, bis du dich abmeldest.</p>
      <form class="felder" id="zg-form" novalidate>
        <label class="feld breit"><span>Anmeldename (z. B. deine E-Mail-Adresse)</span><input id="zg-name" value="${esc(vorschlag)}" autocomplete="username"></label>
        <label class="feld"><span>Passwort (mindestens 8 Zeichen)</span><input id="zg-pw1" type="password" autocomplete="new-password"></label>
        <label class="feld"><span>Passwort wiederholen</span><input id="zg-pw2" type="password" autocomplete="new-password"></label>
        <div id="zg-f" class="breit" role="alert"></div>
        <div class="knoepfe breit"><button type="submit" class="knopf haupt">Weiter</button></div></form>
      ${window.kontor.tresor ? '<p class="blass">Du nutzt Kontor schon auf einem anderen Rechner? <button type="button" class="knopf klein" id="zg-tresor">Mit meinem Kontor anmelden</button></p>' : ''}`;
    fokus(box);
    const tz = box.querySelector('#zg-tresor');
    if (tz) tz.onclick = async () => {
      e.hidden = true;
      const { anmeldenDialog } = await import('./tresor-ui.js');
      const r = await anmeldenDialog({ zurueck: true });
      if (r) { e.remove(); location.reload(); return; }
      e.hidden = false;
    };
    box.querySelector('#zg-form').onsubmit = async ev => {
      ev.preventDefault(); const f = t => { box.querySelector('#zg-f').innerHTML = t ? `<p class="hinweiszeile">${esc(t)}</p>` : ''; };
      const name = box.querySelector('#zg-name').value.trim(), a = box.querySelector('#zg-pw1').value, b = box.querySelector('#zg-pw2').value;
      if (!name) return f('Bitte einen Anmeldenamen angeben.'); if (a.length < 8) return f('Das Passwort braucht mindestens 8 Zeichen.'); if (a !== b) return f('Die beiden Passwörter stimmen nicht überein.');
      try { const r = await Z().registrieren(name, a); schritt2(r.schluessel); } catch (x) { f(fehlertext(x)); }
    };
  };
  const schritt2 = schluessel => {
    box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span><h1 id="zg-titel">Dein Wiederherstellungsschlüssel</h1>
      <p>Falls du dein Passwort einmal vergisst, kommst du nur mit diesem Schlüssel wieder hinein.</p>
      <p class="zugang-schluessel" id="zg-sch">${esc(schluessel)}</p>
      <p class="blass">Bitte notieren oder ausdrucken und sicher aufbewahren – nicht auf diesem Rechner. Kontor speichert ihn nur unumkehrbar verschlüsselt.</p>
      <label class="ankreuz"><input type="checkbox" id="zg-ok"> Ich habe den Schlüssel sicher notiert.</label>
      <div id="zg-f" role="alert"></div>
      <div class="knoepfe"><button type="button" class="knopf" id="zg-kopie">Schlüssel kopieren</button><button type="button" class="knopf haupt" id="zg-los">Kontor starten</button></div>`;
    box.querySelector('#zg-kopie').onclick = () => { try { navigator.clipboard.writeText(schluessel); } catch (x) { /* Zwischenablage optional */ } };
    box.querySelector('#zg-los').onclick = async () => {
      if (!box.querySelector('#zg-ok').checked) { box.querySelector('#zg-f').innerHTML = '<p class="hinweiszeile">Bitte bestätige, dass du den Schlüssel notiert hast.</p>'; return; }
      e.remove();
      /* Gleich die Tresor-PIN festlegen: damit entsperrt man Kontor künftig (oder per Fingerabdruck) */
      try { if (window.kontor.sperre) { const { pinFestlegen } = await import('./sperre-ui.js'); await pinFestlegen(); } } catch (x) { /* später in den Einstellungen */ }
      fertig();
    };
    box.querySelector('#zg-ok').focus();
  };
  schritt1();
}

function anmelden(s, fertig) {
  const { e, box } = ebene();
  const tz = (() => { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend'; })();
  const form = modus => {
    box.innerHTML = modus === 'schluessel'
      ? `<h1 id="zg-titel">Passwort vergessen</h1><p>Gib deinen Wiederherstellungsschlüssel ein und wähle ein neues Passwort.</p>
        <form class="felder" id="zg-form" novalidate><label class="feld breit"><span>Wiederherstellungsschlüssel</span><input id="zg-ws" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"></label>
        <label class="feld"><span>Neues Passwort</span><input id="zg-n1" type="password" autocomplete="new-password"></label><label class="feld"><span>Wiederholen</span><input id="zg-n2" type="password" autocomplete="new-password"></label>
        <div id="zg-f" class="breit" role="alert"></div><div class="knoepfe breit"><button type="button" class="knopf" id="zg-zur">Zurück</button><button type="submit" class="knopf haupt">Passwort ändern und starten</button></div></form>`
      : `<span class="kugel gross" aria-hidden="true"></span><h1 id="zg-titel">${tz}</h1><p>Bitte melde dich an.</p>
        <form class="felder" id="zg-form" novalidate><label class="feld breit"><span>Anmeldename</span><input value="${esc(s.name)}" disabled></label>
        <label class="feld breit"><span>Passwort</span><input id="zg-pw" type="password" autocomplete="current-password"></label>
        <div id="zg-f" class="breit" role="alert"></div><div class="knoepfe breit"><button type="button" class="knopf" id="zg-vg">Passwort vergessen?</button><button type="submit" class="knopf haupt">Anmelden</button></div></form>`;
    fokus(box);
    const f = t => { box.querySelector('#zg-f').innerHTML = t ? `<p class="hinweiszeile">${esc(t)}</p>` : ''; };
    box.querySelector('#zg-form').onsubmit = async ev => {
      ev.preventDefault(); const knopf = box.querySelector('[type=submit]'); knopf.disabled = true; f('');
      try {
        if (modus === 'schluessel') {
          const a = box.querySelector('#zg-n1').value; if (a.length < 8 || a !== box.querySelector('#zg-n2').value) { f('Neues Passwort: mindestens 8 Zeichen, beide Eingaben gleich.'); knopf.disabled = false; return; }
          if (!await Z().mitSchluessel(box.querySelector('#zg-ws').value, a)) { f('Der Schlüssel stimmt nicht.'); knopf.disabled = false; return; }
        } else if (!await Z().anmelden(box.querySelector('#zg-pw').value)) { f('Das Passwort stimmt nicht.'); knopf.disabled = false; box.querySelector('#zg-pw').select(); return; }
        e.remove(); fertig();
      } catch (x) { f(fehlertext(x)); knopf.disabled = false; }
    };
    const vg = box.querySelector('#zg-vg'); if (vg) vg.onclick = () => form('schluessel');
    const zr = box.querySelector('#zg-zur'); if (zr) zr.onclick = () => form('pw');
  };
  form('pw');
}

/* Karte „Zugang“ für die Einstellungen */
export async function zugangKarte(box, meldung) {
  const s = await Z().status();
  box.innerHTML = `<h2 class="unter">Zugang auf diesem Rechner</h2>
    <p class="blass">Angemeldet als <b>${esc(s.name || '–')}</b>. Kontor bleibt angemeldet, bis du dich abmeldest.</p>
    <div class="felder"><label class="feld"><span>Bisheriges Passwort</span><input id="zk-alt" type="password" autocomplete="current-password"></label>
      <label class="feld"><span>Neues Passwort (mind. 8 Zeichen)</span><input id="zk-neu" type="password" autocomplete="new-password"></label></div>
    <div class="knoepfe"><button type="button" class="knopf" id="zk-aendern">Passwort ändern</button><button type="button" class="knopf gefahr" id="zk-ab">Abmelden</button></div>`;
  box.querySelector('#zk-aendern').onclick = async () => {
    try { if (await Z().aendern(box.querySelector('#zk-alt').value, box.querySelector('#zk-neu').value)) { meldung('Passwort geändert.'); box.querySelector('#zk-alt').value = box.querySelector('#zk-neu').value = ''; } else meldung('Das bisherige Passwort stimmt nicht.', true); }
    catch (x) { meldung(fehlertext(x), true); }
  };
  box.querySelector('#zk-ab').onclick = async () => { await Z().abmelden(); location.reload(); };
}
