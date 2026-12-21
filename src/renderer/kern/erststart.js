// Erststart: Kontor startet leer. Neues Firmenprofil anlegen – oder freiwillig eine Kontor-Sicherung übernehmen.
import { esc, fehlertext, db } from './oberflaeche.js';

const FELDER = [
  ['name', 'Firmenname', 'organization', true], ['inhaber', 'Inhaber/in', 'name'],
  ['strasse', 'Straße und Hausnummer', 'street-address'], ['plz', 'PLZ', 'postal-code'], ['ort', 'Ort', 'address-level2'],
  ['tel', 'Telefon', 'tel'], ['email', 'E-Mail', 'email'], ['web', 'Webseite', 'url'],
  ['steuernr', 'Steuernummer', 'off'], ['ustid', 'USt-IdNr.', 'off']
];

export async function erststartWennNoetig() {
  let s; try { s = await window.kontor.daten.status(); } catch (e) { return; }
  if (!s || !s.bereit || s.leer !== true) return;
  return new Promise(fertig => zeigen(fertig));
}

function zeigen(fertig) {
  const ebene = document.createElement('div');
  ebene.className = 'ebene';
  ebene.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="es-titel"><div id="es-inhalt"></div></div>`;
  document.body.append(ebene);
  const box = ebene.querySelector('#es-inhalt');
  const fokus = () => { const f = box.querySelector('input, button'); if (f) f.focus(); };

  const start = () => {
    box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span>
      <h1 id="es-titel">Willkommen bei Kontor</h1>
      <p>Kontor ist noch leer. Wie möchtest du anfangen?</p>
      <div class="wahl">
        ${window.kontor.tresor ? '<button type="button" id="es-tresor"><b>Mit meinem Kontor anmelden</b><span class="blass">Du nutzt Kontor schon woanders? Kennung und Kennwort eingeben – alles verbindet sich von selbst.</span></button>' : ''}
        <button type="button" id="es-neu"><b>Neues Firmenprofil anlegen</b><span class="blass">Mit leerem Bestand beginnen.</span></button>
        <button type="button" id="es-sich"><b>Kontor-Sicherung übernehmen</b><span class="blass">Freiwillig: Daten aus einer Sicherungsdatei (.json.gz) einspielen.</span></button>
        <button type="button" id="es-srv"><b>Mit Server verbinden</b><span class="blass">Supabase oder eigener PostgreSQL-Server – für mehrere Rechner mit denselben Daten.</span></button>
        <button type="button" id="es-umzug"><b>Von anderem Rechner übernehmen</b><span class="blass">Umzugsdatei (.kontorumzug) einspielen – alle Zugänge sind sofort da.</span></button>
        <button type="button" id="es-test" class="es-test"><b>Erst mal ausprobieren</b><span class="blass">Testmodus mit Beispieldaten: erfundene Firma, Kunden, Produkte und ein Jahr Rechnungen – nichts davon ist echt.</span></button>
      </div>`;
    box.querySelector('#es-test').onclick = async () => {
      box.innerHTML = '<span class="kugel gross" aria-hidden="true"></span><h1 id="es-titel">Beispieldaten werden eingespielt …</h1><p class="blass">Einen Moment, Kontor füllt sich.</p>';
      try { const m = await import('./beispieldaten.js'); await m.beispieldatenEinspielen(); setTimeout(() => location.reload(), 600); }
      catch (e) { box.innerHTML = `<h1 id="es-titel">Das hat nicht geklappt</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; setTimeout(start, 2500); }
    };
    box.querySelector('#es-umzug').onclick = () => umzug(null);
    const tz = box.querySelector('#es-tresor');
    if (tz) tz.onclick = async () => { const { anmeldeFormular } = await import('./tresor-ui.js'); anmeldeFormular(box, { zurueck: start, fertig: async () => { const { pinFestlegen } = await import('./sperre-ui.js'); try { if (!(await window.kontor.sperre.status()).pin) await pinFestlegen({ titel: 'Noch eine PIN für diesen Rechner' }); } catch (x) { /* ohne PIN */ } location.reload(); } }); };
    if (window.kontor.umzug) window.kontor.umzug.suchen().then(f => { if (f && f.length && box.querySelector('#es-umzug')) umzug(f[0]); }).catch(() => {});
    box.querySelector('#es-neu').onclick = neu;
    box.querySelector('#es-sich').onclick = sicherung;
    box.querySelector('#es-srv').onclick = server;
    fokus();
  };

  /* Umzug: Datei wird gesucht (Downloads, Schreibtisch, Dokumente, neben dem Programm) – nur noch das Kennwort eingeben */
  const umzug = datei => {
    box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span><h1 id="es-titel">Von anderem Rechner übernehmen</h1>
      <p>${datei ? `Ich habe deine Umzugsdatei gefunden:<br><b>${esc(datei.split(/[\\/]/).pop())}</b>` : 'Wähle die Umzugsdatei, die du auf dem anderen Rechner unter „Einstellungen → Auf anderen Rechner mitnehmen“ erstellt hast.'}</p>
      <form id="es-uz" class="felder" novalidate><label class="feld"><span>Kennwort der Umzugsdatei</span><input type="password" id="es-uzk" autocomplete="off" required></label></form>
      <div id="es-uzf" role="alert"></div>
      <div class="knoepfe"><button type="submit" form="es-uz" class="knopf haupt" id="es-uzl">${datei ? 'Übernehmen' : 'Datei wählen und übernehmen'}</button><button type="button" class="knopf" id="es-zurueck">Zurück</button></div>`;
    box.querySelector('#es-zurueck').onclick = start;
    box.querySelector('#es-uz').onsubmit = async ev => {
      ev.preventDefault(); const b = box.querySelector('#es-uzl'); const f = box.querySelector('#es-uzf'); b.disabled = true; f.innerHTML = '<p class="blass">Verbinde …</p>';
      try {
        const r = await window.kontor.umzug.importieren(datei, box.querySelector('#es-uzk').value);
        if (!r.ok) { f.innerHTML = ''; b.disabled = false; return; }
        if (r.status && r.status.bereit === false) throw new Error(r.status.meldung || 'Verbindung nicht möglich');
        f.innerHTML = '<p class="blass">Übernommen – Kontor startet neu …</p>'; setTimeout(() => location.reload(), 700);
      } catch (e) { f.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; b.disabled = false; }
    };
    box.querySelector('#es-uzk').focus();
  };

  const server = async () => {
    box.innerHTML = `<h1 id="es-titel">Mit Server verbinden</h1><div id="es-dq"></div><div class="knoepfe"><button type="button" class="knopf" id="es-zurueck">Zurück</button></div>`;
    box.querySelector('#es-zurueck').onclick = start;
    const { datenquelleKarte } = await import('../bereiche/sicherung/datenquelle.js');
    await datenquelleKarte(box.querySelector('#es-dq'));
    const r = box.querySelector('input[name=dq-art][value=supabase]'); if (r && !box.querySelector('input[name=dq-art]:checked:not([value=lokal])')) { r.checked = true; r.dispatchEvent(new Event('change')); }
    fokus();
  };

  const neu = () => {
    box.innerHTML = `<h1 id="es-titel">Dein Firmenprofil</h1>
      <p class="blass">Diese Angaben erscheinen auf deinen Rechnungen. Du kannst sie später in den Einstellungen ergänzen.</p>
      <form id="es-form" novalidate><div class="felder">
        ${FELDER.map(([f, t, ac, pflicht]) => `<label class="feld${f === 'name' ? ' breit' : ''}"><span>${t}${pflicht ? ' *' : ''}</span><input name="${f}" autocomplete="${ac}" ${pflicht ? 'required' : ''} ${f === 'email' ? 'type="email"' : ''}></label>`).join('')}
      </div><div id="es-fehler" role="alert"></div>
      <div class="knoepfe"><button type="submit" class="knopf haupt">Weiter</button><button type="button" class="knopf" id="es-zur">Zurück</button></div></form>`;
    box.querySelector('#es-zur').onclick = start;
    box.querySelector('#es-form').onsubmit = async ev => {
      ev.preventDefault();
      const w = Object.fromEntries(new FormData(ev.target).entries());
      for (const k in w) w[k] = String(w[k]).trim();
      const fb = box.querySelector('#es-fehler');
      if (!w.name) { fb.innerHTML = '<p class="hinweiszeile">Bitte den Firmennamen angeben.</p>'; ev.target.name.focus(); return; }
      betrieb({ ...w, zahlungszielTage: 14 });
    };
    fokus();
  };

  /* Schritt 2: Branche, Rechtsform, Mitarbeiter, Startpaket, Layout */
  const betrieb = async firmaBasis => {
    box.innerHTML = `<h1 id="es-titel">Dein Betrieb</h1>
      <p class="blass">Damit Kontor gleich zu dir passt: Branche wählen, Rechtsform und Mitarbeiter angeben. Alles lässt sich später unter „Einstellungen“ ändern.</p>
      <div id="es-betrieb"></div><div id="es-fehler" role="alert"></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="es-fertig">Anlegen und loslegen</button><button type="button" class="knopf" id="es-zur">Zurück</button></div>`;
    const { betriebFormular } = await import('../bereiche/einstellungen/betrieb-ui.js');
    const { betriebAnwenden } = await import('../bereiche/einstellungen/branchen.js');
    const F = betriebFormular(box.querySelector('#es-betrieb'), {}, { startpaketHaken: true, layoutAuto: true });
    box.querySelector('#es-zur').onclick = neu;
    box.querySelector('#es-fertig').onclick = async () => {
      const fb = box.querySelector('#es-fehler'); const b = box.querySelector('#es-fertig'); b.disabled = true;
      try {
        const { firma, produkte } = betriebAnwenden(firmaBasis, F.werte(), { jahr: new Date().getFullYear() });
        await window.kontor.einrichtung.neuAnfangen(firma);
        for (const p of produkte) { const { id, ...doc } = p; await db.abfrage("select rechnung.speichern('bausteine', $1, $2::jsonb)", [id, JSON.stringify({ ...doc, id })]); }
        schliessen();
      } catch (e) { fb.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; b.disabled = false; }
    };
    fokus();
  };

  const sicherung = async () => {
    box.innerHTML = `<h1 id="es-titel">Kontor-Sicherung übernehmen</h1>
      <p>Wähle eine Sicherungsdatei aus Kontor (z. B. aus dem Ordner „Sicherungen“). Sie wird vollständig eingespielt und danach nach GoBD geprüft.</p>
      <div id="es-wahl"></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="es-datei">Datei wählen …</button><button type="button" class="knopf" id="es-zur">Zurück</button></div>`;
    box.querySelector('#es-zur').onclick = start;
    box.querySelector('#es-datei').onclick = async () => {
      const ziel = box.querySelector('#es-wahl');
      try {
        const u = await window.kontor.einrichtung.sicherungWaehlen();
        if (!u) return;
        const datum = u.erstellt ? new Date(u.erstellt).toLocaleString('de-DE') : 'unbekannt';
        ziel.innerHTML = `<div class="karte"><p><b>${esc(u.datei)}</b><br><span class="blass">erstellt ${esc(datum)}</span></p>
          <dl class="werte"><dt>Kunden</dt><dd>${u.kunden}</dd><dt>Produkte</dt><dd>${u.bausteine}</dd><dt>Rechnungen</dt><dd>${u.rechnungen}</dd><dt>Protokolleinträge</dt><dd>${u.protokoll}</dd></dl>
          <div class="knoepfe"><button type="button" class="knopf haupt" id="es-los">Jetzt übernehmen</button></div></div>`;
        box.querySelector('#es-los').onclick = async ev => {
          ev.target.disabled = true; ev.target.textContent = 'Wird eingespielt …';
          try {
            const p = await window.kontor.einrichtung.sicherungUebernehmen();
            box.innerHTML = `<span class="kugel gross" aria-hidden="true"></span><h1 id="es-titel">${p.ok ? 'Übernommen und geprüft' : 'Übernommen – Prüfung meldet Abweichungen'}</h1>
              <p>${p.belege} festgeschriebene Rechnungen und ${p.protokoll} Protokolleinträge geprüft.</p>
              ${p.ok ? '<p class="gut">● GoBD-Prüfung ohne Fehler.</p>' : `<ul class="fehlerliste">${(p.fehler || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>`}
              <div class="knoepfe"><button type="button" class="knopf haupt" id="es-ende">Weiter zu Kontor</button></div>`;
            box.querySelector('#es-ende').onclick = schliessen; fokus();
          } catch (e) { ev.target.disabled = false; ev.target.textContent = 'Jetzt übernehmen'; ziel.insertAdjacentHTML('beforeend', `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`); }
        };
        box.querySelector('#es-los').focus();
      } catch (e) { ziel.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; }
    };
    fokus();
  };

  const schliessen = () => { ebene.remove(); fertig(); };
  start();
  /* Im Installer „Mit Server“ gewählt? Dann gleich die Server-Einrichtung zeigen. */
  if (window.kontor.einrichtung.installwahl) window.kontor.einrichtung.installwahl().then(w => { if (w && w.art === 'server' && box.querySelector('#es-srv')) server(); }).catch(() => {});
}
