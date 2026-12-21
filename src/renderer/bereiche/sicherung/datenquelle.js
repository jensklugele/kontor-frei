// Datenquelle einrichten: Lokal oder Mit Server (Supabase-Projekt oder eigene PostgreSQL-Adresse). Passwort nur verschlüsselt im Hauptprozess.
import { esc, meldung, fehlertext, frage } from '../../kern/oberflaeche.js';

export async function datenquelleKarte(box) {
  const v = await window.kontor.verbindung.lesen();
  const art = v.art === 'server' ? (v.adresse ? 'adresse' : 'supabase') : 'lokal';
  box.innerHTML = `<h2 class="unter">Datenquelle</h2>
    <p class="blass">„Lokal“ speichert alles auf diesem Rechner. „Mit Server“ nutzt eine Datenbank im Netz (heute Supabase, später dein eigener Server) – dann sehen PC und Laptop dieselben Rechnungen.${v.entwicklung ? ' <b>Diese Entwicklungsfassung öffnet Server-Daten grundsätzlich nur zum Lesen.</b>' : ''}</p>
    <fieldset class="wahlgruppe"><legend class="unsichtbar">Art der Datenquelle</legend>
      <label class="ankreuz"><input type="radio" name="dq-art" value="lokal" ${art === 'lokal' ? 'checked' : ''}> Lokal auf diesem Rechner</label>
      <label class="ankreuz"><input type="radio" name="dq-art" value="supabase" ${art === 'supabase' ? 'checked' : ''}> Mit Server: Supabase-Projekt</label>
      <label class="ankreuz"><input type="radio" name="dq-art" value="adresse" ${art === 'adresse' ? 'checked' : ''}> Mit Server: eigene PostgreSQL-Adresse</label>
    </fieldset>
    <div class="felder" id="dq-supabase">
      <label class="feld"><span>Projekt-ID (20 Zeichen, steht in der Adresse des Supabase-Projekts)</span><input id="dq-projekt" value="${esc(v.projekt)}" autocomplete="off" spellcheck="false"></label>
      <label class="feld"><span>Region</span><select id="dq-region">${['eu-central-1', 'eu-central-2', 'eu-west-1', 'eu-west-2', 'eu-west-3', 'eu-north-1'].map(r => `<option ${r === v.region ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    </div>
    <div class="felder" id="dq-adresse"><label class="feld breit"><span>Adresse (postgres://benutzer@server:5432/datenbank)</span><input id="dq-url" value="${esc(v.adresse)}" autocomplete="off" spellcheck="false"></label></div>
    <div class="felder" id="dq-pw"><label class="feld"><span>Datenbank-Passwort ${v.hatPasswort ? '(gespeichert – nur zum Ändern eingeben)' : ''}</span><input id="dq-passwort" type="password" autocomplete="off"></label></div>
    <div class="knoepfe"><button type="button" class="knopf" id="dq-test">Verbindung testen</button><button type="button" class="knopf haupt" id="dq-save">Speichern und verbinden</button></div>
    <div id="dq-st" role="status" aria-live="polite"></div>`;
  const $ = q => box.querySelector(q);
  const wahl = () => box.querySelector('input[name=dq-art]:checked').value;
  const zeigen = () => { const w = wahl(); $('#dq-supabase').hidden = w !== 'supabase'; $('#dq-adresse').hidden = w !== 'adresse'; $('#dq-pw').hidden = w === 'lokal'; $('#dq-test').disabled = w === 'lokal'; };
  box.querySelectorAll('input[name=dq-art]').forEach(r => r.onchange = zeigen); zeigen();
  const werte = () => { const w = wahl(); return w === 'lokal' ? { art: 'lokal' } : { art: 'server', projekt: w === 'supabase' ? $('#dq-projekt').value.trim() : '', region: $('#dq-region').value, adresse: w === 'adresse' ? $('#dq-url').value.trim() : '', passwort: $('#dq-passwort').value }; };
  const st = $('#dq-st');
  $('#dq-test').onclick = async () => {
    st.innerHTML = '<p class="blass">Teste die Verbindung (nur lesend) …</p>';
    try {
      const r = await window.kontor.verbindung.testen(werte());
      st.innerHTML = r.ok ? `<p class="gut">● Verbindung steht${r.zertifikatGeprueft === false ? ' – <span class="warnung">Achtung: Server-Zertifikat nicht geprüft</span>' : ''}.</p>
        <p>${r.schema ? `Kontor-Daten gefunden: ${r.kunden} Kunden, ${r.rechnungen} Rechnungen, Programmstand der Datenbank ${esc(r.version || '–')}.` : 'Die Datenbank ist leer – Kontor richtet sie beim ersten Verbinden ein.'}</p>
        <p class="blass">Schon vorhanden: ${esc((r.vorhanden || []).join(', ') || '–')} · würde ergänzt: ${esc((r.offen || []).join(', ') || 'nichts')}</p>`
        : `<p class="hinweiszeile">${esc(r.fehler)}</p>`;
    } catch (e) { st.innerHTML = `<p class="hinweiszeile">Keine Verbindung: ${esc(fehlertext(e))}</p>`; }
  };
  $('#dq-save').onclick = async () => {
    const w = werte();
    if (!await frage('Datenquelle wechseln?', w.art === 'lokal' ? 'Kontor arbeitet danach mit der Datenbank auf diesem Rechner.' : 'Kontor verbindet sich danach mit dem Server. Die lokale Datenbank bleibt unverändert erhalten.', { ja: 'Speichern und verbinden' })) return;
    try { const s = await window.kontor.verbindung.speichern(w); meldung(s.bereit ? 'Verbunden: ' + s.beschreibung : 'Gespeichert, aber: ' + s.meldung, !s.bereit); setTimeout(() => location.reload(), 900); }
    catch (e) { meldung(fehlertext(e), true); }
  };
}
