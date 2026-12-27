import kontorZeichen from '../../assets/Kontor-Zeichen.svg';
// Bereich „Einstellungen“ – Firma, Logo & Stempel, Nummern, Layout je Jahr, Zahlung, E-Mail-Versand, Texte (wie Kontor 2.2.4).
import { siegel, signatur, eigenerName, nameSetzen, standardName } from '../../kern/geraet.js';
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { rechnungsdatei, vorschauZeichnen } from '../../kern/pdf.js';
import { FIRMENFELDER, VERSANDFELDER, STBFELDER, layoutJahre, firmaAusFormular, musterRechnung } from './kern.js';

/* Bild einlesen und verkleinern (Logo JPEG ≤ 900 px auf Weiß, Stempel PNG ≤ 700 px) – wie 2.2.4 */
function bildLesen(datei, art) {
  return new Promise((ok, nein) => {
    if (!datei) return nein(new Error('Keine Datei')); if (!/^image\/(png|jpeg)$/.test(datei.type)) return nein(new Error('Bitte eine PNG- oder JPG-Datei wählen.'));
    if (datei.size > 8 * 1024 * 1024) return nein(new Error('Das Bild ist größer als 8 MB.'));
    const r = new FileReader(); r.onerror = () => nein(new Error('Datei konnte nicht gelesen werden.'));
    r.onload = () => { const im = new Image(); im.onload = () => {
      const max = art === 'logo' ? 900 : 700; const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d'); if (art === 'logo') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height);
      ok(art === 'logo' ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png'));
    }; im.onerror = () => nein(new Error('Bild konnte nicht geöffnet werden.')); im.src = r.result; };
    r.readAsDataURL(datei);
  });
}

export default {
  id: 'einstellungen',
  titel: 'Einstellungen',
  symbol: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  inhalt: 'Firma, Logo und Stempel, Nummern, Layout je Jahr, E-Mail-Versand, Texte',
  async zeigen(el) {
    let firma, jahre, nurLesen;
    try {
      firma = (await db.abfrage('select doc from rechnung.firma where id = 1'))[0]?.doc || {};
      jahre = (await db.abfrage('select distinct jahr from rechnung.rechnungen where jahr is not null')).map(z => z.jahr);
      nurLesen = !!(await db.status()).nurLesen;
    } catch (e) { el.innerHTML = `<h1>Einstellungen</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
    zeichnen(el, firma, jahre, nurLesen);
  }
};

function zeichnen(el, f, jahre, nurLesen) {
  const fld = ([k, t, typ = 'text']) => `<label class="feld"><span>${esc(t)}</span><input data-k="${k}" type="${typ}" value="${esc(f[k] ?? '')}"></label>`;
  const LJ = layoutJahre(f, jahre);
  const THEMEN = (window.HMS && window.HMS.THEMEN) || { klassisch: 'Klassisch' };
  const bild = (feld, titel, hinweis) => `<div class="bildwahl"><b>${titel}</b>
      ${f[feld] ? `<img src="${esc(f[feld])}" alt="${titel}">` : '<span class="blass">Noch kein Bild hinterlegt – die Rechnung erscheint ohne.</span>'}
      <span class="blass">${hinweis}</span>
      <div class="knoepfe"><label class="knopf"><input type="file" accept="image/png,image/jpeg" data-bild="${feld}" class="unsichtbar"><span>Bild wählen …</span></label>${f[feld] ? `<button type="button" class="knopf" data-weg="${feld}">Entfernen</button>` : ''}</div></div>`;
  el.innerHTML = `<h1>Einstellungen</h1>
    <div class="karte" id="s-erscheinung"></div>
    <div class="karte" id="s-demo"><h2 class="unter">Kontor Demo</h2><p class="blass">Zeigt dir Kontor Schritt für Schritt und beantwortet Fragen zur Bedienung. Geht auch jederzeit mit F1.</p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="s-demo-los">Demo öffnen</button></div></div>
    <form id="s-form" novalidate>
    <div class="karte"><h2 class="unter">Firma</h2><div class="felder">${FIRMENFELDER.map(fld).join('')}</div></div>
    <div class="karte"><h2 class="unter">Logo und Stempel</h2><p class="blass">Erscheinen auf Rechnungen und Dokumenten. Am Inhalt festgeschriebener Rechnungen ändert das nichts.</p>
      <div class="zwei">${bild('logoBild', 'Firmenlogo', 'PNG oder JPG, am besten quer, mindestens 600 Pixel breit.')}${bild('stempelBild', 'Stempel mit Unterschrift', 'PNG mit durchsichtigem Hintergrund sieht am besten aus.')}</div></div>
    <div class="karte"><h2 class="unter">Nummern</h2><div class="felder">
      <label class="feld breit"><span>Nummernformat Rechnungen</span><input id="s-nf" value="${esc(f.nummernFormat || '{JAHR}-{NR}')}"></label>
      <div class="feld breit"><span>Vorlagen (anklicken, danach anpassbar)</span><div class="knoepfe nr-vorlagen">${[['{JAHR}-{NR}', 'Standard'], ['RE-{JAHR}-{NR}', 'mit RE-'], ['JA-{JAHR}-{NR}', 'Jahresrechnung JA-'], ['RE{JJ}{MONAT}-{NR4}', 'Jahr + Monat'], ['HMS-{JAHR}-{NR5}', 'Firmenkürzel, 5-stellig']].map(([v, t]) => `<button type="button" class="knopf klein" data-nfv="${esc(v)}" title="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>
      <p class="blass breit" id="s-nf-bsp" aria-live="polite"></p>
      <label class="feld"><span>Nummernformat Stornorechnungen</span><input id="s-sf" value="${esc(f.stornoFormat || 'ST-{JAHR}-{NR}')}"></label>
      ${Object.entries(f.naechsteNr || {}).sort().map(([j, n]) => `<label class="feld"><span>Nächste Nr. ${esc(j)}</span><input data-nn="${esc(j)}" type="number" min="1" value="${esc(n)}"></label>`).join('')}
    </div><p class="blass">Platzhalter: <b>{JAHR}</b> 2027 · <b>{JJ}</b> 27 · <b>{MONAT}</b> 01–12 · <b>{NR}</b> laufende Nummer · <b>{NR4}</b>, <b>{NR5}</b>, <b>{NR6}</b> laufende Nummer mit führenden Nullen. Davor oder dazwischen beliebige Kürzel (z. B. RE-, JA-). Die Nummer wird erst beim Festschreiben vergeben – Entwürfe verbrauchen keine Nummer. Nummern müssen eindeutig und fortlaufend sein (§ 14 Abs. 4 Nr. 4 UStG); ein Formatwechsel mitten im Jahr ist erlaubt, sollte aber für den Steuerberater nachvollziehbar sein. Festgeschriebene Nummern bleiben unverändert.</p></div>
    <div class="karte"><h2 class="unter">Layout je Geschäftsjahr</h2><p class="blass">Jedes Geschäftsjahr bekommt sein eigenes Aussehen. Festgeschriebene Rechnungen behalten ihr Layout.</p>
      <div class="tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Jahr</th><th scope="col">Thema</th><th scope="col">Farbe</th><th scope="col"><span class="unsichtbar">Vorschau</span></th></tr></thead><tbody>
      ${LJ.map(j => { const ly = (f.layouts || {})[j] || {}; const fb = ly.farbe || (f.farben || {})[j] || '#1f4e79'; return `<tr><td><b>${j}</b></td><td><select data-th="${j}" aria-label="Thema ${j}">${Object.entries(THEMEN).map(([k, l]) => `<option value="${k}" ${(ly.theme || 'klassisch') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td><td><input type="color" data-col="${j}" aria-label="Farbe ${j}" value="${esc(fb)}" class="farbwahl"></td><td><button type="button" class="knopf klein" data-vs="${j}">Vorschau</button></td></tr>`; }).join('')}
      </tbody></table></div><div id="s-box" class="pdfbox" hidden></div></div>
    <div class="karte"><h2 class="unter">Zahlung und Überschrift</h2><div class="felder">
      <label class="feld"><span>Zahlungsziel (Tage)</span><input id="s-ziel" type="number" min="0" value="${esc(f.zahlungszielTage ?? 14)}"></label>
      <label class="feld breit"><span>Überschrift von Jahresrechnungen, deren Betreff nicht mit „Jahresrechnung“ beginnt</span><input id="s-titel" value="${esc(f.titelJahresrechnung || '')}"></label>
    </div><p class="blass">Jede Rechnung bekommt automatisch einen GiroCode zum Bezahlen und ist immer eine E-Rechnung (ZUGFeRD/XRechnung).</p></div>
    <div class="karte"><h2 class="unter">E-Mail-Versand der Rechnungen</h2><p class="blass">Von dieser Adresse gehen Rechnungen, Mahnungen und Steuerberater-Unterlagen raus. Im Server-Betrieb versendet der Kontor-Server; im Betrieb „Lokal auf diesem Rechner“ sendet Kontor direkt über den Postausgangsserver (IONOS: smtp.ionos.de, Port 465).</p>
      <div class="felder">${VERSANDFELDER.map(fld).join('')}</div>
      <div class="felder"><label class="feld"><span>Postfach-Passwort (nur für den Betrieb „Lokal“)</span><input id="s-smtp-pw" type="password" autocomplete="new-password" placeholder="wird verschlüsselt nur auf diesem Rechner gespeichert"></label>
        <div class="feld"><span>&nbsp;</span><div class="knoepfe"><button type="button" class="knopf" id="s-smtp-sp">Passwort speichern</button><button type="button" class="knopf" id="s-smtp-weg">Entfernen</button></div></div></div>
      <p class="blass" id="s-smtp-st" aria-live="polite"></p></div>
    <div class="karte"><h2 class="unter">Steuerberater</h2><p class="blass">Für den Versand der Monats- und Jahresunterlagen („Für den Steuerberater“ auf der Startseite).</p><div class="felder">${STBFELDER.map(fld).join('')}</div></div>
    <div class="karte"><h2 class="unter">Texte</h2><p class="blass">Platzhalter: {NR}, {ABSCHLAG}, {TAGE}, {FAELLIG}, {FREISTELLUNG_BIS}, {JAHR}</p><div class="felder">
      <label class="feld breit"><span>Standard-Einleitung</span><textarea id="s-einl" rows="2">${esc(f.einleitung || '')}</textarea></label>
      <label class="feld breit"><span>Zahlungstext bei Abschlägen</span><textarea id="s-ta" rows="3">${esc(f.textAbschlag || '')}</textarea></label>
      <label class="feld breit"><span>Zahlungstext Einzelrechnung</span><textarea id="s-tz" rows="2">${esc(f.textZahlung || '')}</textarea></label>
      <label class="feld"><span>Umsatzsteuer-Regelsatz % (0 = Kleinunternehmer, § 19 UStG)</span><input id="s-ust" type="number" step="0.1" min="0" value="${esc(f.ust && f.ust.satz != null ? f.ust.satz : 19)}"></label>
      <label class="feld"><span>neuer Satz % (falls er sich ändert)</span><input id="s-ustn" type="number" step="0.1" min="0" value="${esc((f.ust && f.ust.neuSatz) ?? '')}"></label>
      <label class="feld"><span>gilt für Leistungen ab</span><input id="s-usta" type="date" value="${esc((f.ust && f.ust.neuAb) || '')}"></label>
      <label class="feld breit"><span>Fußtexte (ein Absatz je Zeile)</span><textarea id="s-tf" rows="3">${esc((f.textFuss || []).join('\n'))}</textarea></label>
      <label class="feld breit"><span>Datenschutzhinweis auf der Rechnung (optional)</span><textarea id="s-ds" rows="2">${esc(f.datenschutzHinweis || '')}</textarea></label>
      <label class="feld breit"><span>Text auf Stornorechnungen ({BEZUG}, {BEZUGDATUM})</span><textarea id="s-ts" rows="2">${esc(f.textStorno || (window.HMS && window.HMS.TEXT_STORNO) || '')}</textarea></label>
      <label class="feld breit"><span>E-Mail-Betreff ({NR})</span><input id="s-mb" value="${esc(f.mailBetreff || 'Rechnung {NR}' + (f.name ? ' – ' + f.name : ''))}"></label>
      <label class="feld breit"><span>Mailtext</span><textarea id="s-mt" rows="5">${esc(f.mailText || '')}</textarea></label>
      <label class="feld breit"><span>E-Mail-Signatur (Text, für Mailprogramme ohne HTML)</span><textarea id="s-st" rows="5">${esc(f.mailSignaturText || '')}</textarea></label>
      <label class="feld breit"><span>E-Mail-Signatur (HTML, so sieht sie beim Empfänger aus)</span><textarea id="s-sh" rows="5" spellcheck="false">${esc(f.mailSignaturHtml || '')}</textarea></label>
      <div class="knoepfe breit"><button type="button" class="knopf" id="s-sig-aus-text">HTML-Signatur aus dem Text erzeugen</button></div>
    </div></div>
    <div id="s-fehler" role="alert"></div>
    <div class="knoepfe aktionsleiste"><button type="submit" class="knopf haupt" ${nurLesen ? 'disabled title="Datenbank nur zum Lesen geöffnet"' : ''}>Einstellungen speichern</button></div>
    </form>
    <div class="karte" id="s-betrieb"><h2 class="unter">Betrieb, Branche und Layout-Katalog</h2><p class="blass">Branche, Rechtsform und Mitarbeiter. Ein Layout aus dem Katalog gilt für das laufende Geschäftsjahr. Das Startpaket ergänzt nur, was noch fehlt.</p><div id="s-betrieb-form"></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="s-betrieb-sp" ${nurLesen ? 'disabled' : ''}>Betrieb speichern</button></div></div>
    <div class="karte" id="s-hexe"><h2 class="unter">Vorführung (verhexen)</h2><p class="blass">Kontor jemandem zeigen, ohne echte Kunden, Adressen oder Beträge zu verraten. Geht jederzeit auch mit Klick auf das K oben links.</p><div class="knoepfe"><button type="button" class="knopf" id="s-hexe-los">Kontorhexe rufen</button></div></div>
    <div class="karte"><h2 class="unter">Darstellung</h2><div class="wahlschalter" role="radiogroup" aria-label="Darstellung" id="s-dar"><button type="button" role="radio" data-d="system">Automatisch</button><button type="button" role="radio" data-d="light">Hell</button><button type="button" role="radio" data-d="dark">Dunkel</button></div><p class="blass">„Automatisch“ folgt der Einstellung von Windows bzw. macOS. Gilt nur für diesen Rechner.</p><p class="blass" id="s-dar-hz" hidden>„Horizont“ ist immer dunkel. Hell und Automatisch gehören zu „Klassisch“.</p><h3 class="unter">Bewegung</h3><div class="wahlschalter" role="radiogroup" aria-label="Bewegung" id="s-bew"><button type="button" role="radio" data-b="0">Mit Animationen</button><button type="button" role="radio" data-b="1">Ruhig</button></div><p class="blass">„Ruhig“ schaltet Startbildschirm-Effekte, Lichtstreifen und atmende Kugeln ab.</p>
      <h3 class="unter">Privatsphäre</h3><div class="felder">
      <label class="feld"><span>Beträge verschwimmen nach</span><select id="s-pb"><option value="5">5 Sekunden</option><option value="10">10 Sekunden</option><option value="20">20 Sekunden</option><option value="60">1 Minute</option><option value="aus">nie</option></select></label>
      <label class="feld"><span>Ruhebild (nur Uhr und Arbeitszeit) nach</span><select id="s-ps"><option value="30">30 Sekunden</option><option value="60">1 Minute</option><option value="300">5 Minuten</option><option value="aus">nie</option></select></label></div>
      <p class="blass">Ohne Maus und Tastatur verschwimmen Geldbeträge, später schläft das ganze Bild. Eine Bewegung, und alles ist sofort wieder da. Läuft ein Video, bleibt das Bild wach.</p></div>
    <div class="karte" id="s-zugang"></div>
    <div class="karte" id="s-geraete" hidden></div>
    <div class="karte" id="s-tresor"></div>
    <div class="karte" id="s-sperre"></div>
    <div class="karte" id="s-stimme"></div>
    <div class="karte" id="s-umzug"><h2 class="unter">Auf anderen Rechner mitnehmen</h2><p class="blass">Erstellt eine Umzugsdatei mit deinen Zugängen (Datenbank-Server und Kontor-Server), verschlüsselt mit einem Kennwort, das du hier festlegst. Auf dem neuen Rechner – auch einem Mac – Kontor installieren, die Datei in „Downloads“ legen und beim ersten Start das Kennwort eingeben. Deine Rechnungen bleiben auf dem Server; lokale Daten nimmst du mit „Alles sichern“ mit.</p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="s-uzl">Umzugsdatei erstellen</button></div></div>
    <div class="karte" id="s-geraet"><h2 class="unter">Dieser Rechner</h2>
      <p class="blass">Mit diesem Namen unterschreibt Kontor alles, was hier entsteht: Rechnungen, Kunden, Arbeitsnotizen und die Einträge im Protokoll. So siehst du auch später noch, an welchem Rechner etwas gemacht wurde. Auf der Rechnung für den Kunden steht das nicht.</p>
      <label class="feld"><span>Name dieses Rechners</span><input id="s-g-name" maxlength="30" autocomplete="off" value="${esc(eigenerName())}" placeholder="${esc(standardName())}"></label>
      <p>So sieht die Signatur aus: <span id="s-g-siegel">${siegel(signatur())}</span></p>
      <div class="knoepfe"><button type="button" class="knopf" id="s-g-ok">Name übernehmen</button></div></div>
    <div class="karte" id="s-update"><h2 class="unter">Updates</h2><p class="blass">Wird geladen …</p></div>
    <div class="karte"><h2 class="unter">Über dieses Programm</h2><div class="jk-visitenkarte"><img class="jk-zeichen" src="${kontorZeichen}" alt="Kontor-Zeichen"><div class="jk-vk-text"><div class="jk-vk-name">Jens Kutzscher</div><div class="jk-vk-firma">JK Soft · Softwareentwicklung</div><div class="jk-vk-slogan">Ideen aus dem Handwerk</div><div class="jk-vk-daten">E-Mail: <a href="mailto:jensklugele@gmail.com">jensklugele@gmail.com</a></div></div></div><dl class="werte"><dt>Programm</dt><dd>Kontor</dd><dt>Herausgeber</dt><dd>JK Soft · Jens Kutzscher, Leipzig</dd><dt>Lizenz</dt><dd>Apache 2.0 – kostenlos, darf unentgeltlich weitergegeben werden</dd><dt>Daten</dt><dd>Alle Rechnungs- und Kundendaten liegen in der eigenen Datenbank des Nutzers. Der Entwickler hat keinen Zugriff darauf.</dd><dt>Hinweis</dt><dd>Kontor hilft bei GoBD und E-Rechnungspflicht, ersetzt aber keine steuerliche Beratung. Nutzung ohne Gewähr.</dd></dl></div>`;

  const $ = s => el.querySelector(s);
  $('#s-demo-los').onclick = async () => (await import('../jensi/index.js')).demoUmschalten();
  { const nf = el.querySelector('#s-nf'); const bsp = el.querySelector('#s-nf-bsp');
    const zeig = () => { if (!nf || !bsp) return; const j = new Date().getFullYear(); const nn = Number(((f || {}).naechsteNr || {})[j] || 1001);
      if (!/\{NR\d?\}/.test(nf.value)) { bsp.innerHTML = '<b>Achtung:</b> Das Format braucht {NR}, {NR4}, {NR5} oder {NR6}.'; return; }
      import('../rechnungen/schreiben.js').then(m => { bsp.innerHTML = 'Beispiel: <b>' + esc(m.nummerBauen(nf.value, j, nn)) + '</b>, danach <b>' + esc(m.nummerBauen(nf.value, j, nn + 1)) + '</b>'; }).catch(() => {}); };
    if (nf) { nf.addEventListener('input', zeig); zeig(); }
    el.querySelectorAll('[data-nfv]').forEach(b => { b.onclick = () => { nf.value = b.dataset.nfv; zeig(); nf.focus(); }; }); }
  $('#s-sig-aus-text').onclick = async () => { const { signaturHtml } = await import('../rechnungen/versand.js'); $('#s-sh').value = signaturHtml($('#s-st').value); };
  const smtpStatus = async () => { try { const x = await window.kontor.mail.status(); $('#s-smtp-st').textContent = x.hatPasswort ? 'Passwort ist auf diesem Rechner verschlüsselt gespeichert.' : 'Noch kein Passwort gespeichert.' + (x.entwicklung ? ' (Entwicklungsfassung: Mails werden ohnehin nur als Datei gespeichert, nie gesendet.)' : ''); } catch (e) { /* ohne Anzeige */ } };
  smtpStatus();
  $('#s-smtp-sp').onclick = async () => { const pw = $('#s-smtp-pw').value; if (!pw) { meldung('Bitte zuerst das Passwort eingeben.', true); return; } try { await window.kontor.mail.passwort(pw); $('#s-smtp-pw').value = ''; meldung('Passwort gespeichert.'); smtpStatus(); } catch (e) { meldung(fehlertext(e), true); } };
  $('#s-smtp-weg').onclick = async () => { try { await window.kontor.mail.passwort(''); meldung('Passwort entfernt.'); smtpStatus(); } catch (e) { meldung(fehlertext(e), true); } };
  const darMarkieren = d => el.querySelectorAll('#s-dar [data-d]').forEach(b => { b.classList.toggle('an', b.dataset.d === d); b.setAttribute('aria-checked', b.dataset.d === d ? 'true' : 'false'); });
  import('./erscheinung.js').then(m => m.erscheinungKarte($('#s-erscheinung'), meldung, async o => { const hz = o !== 'klassisch'; $('#s-dar-hz').hidden = !hz; el.querySelectorAll('#s-dar button').forEach(b => { b.disabled = hz; }); if (window.kontor.darstellung) setTimeout(() => window.kontor.darstellung().then(darMarkieren).catch(() => {}), 150); })).catch(() => {});
  import('../../kern/effekte.js').then(m => { const mark = () => el.querySelectorAll('#s-bew [data-b]').forEach(b => { const an = (b.dataset.b === '1') === m.ruhig(); b.classList.toggle('an', an); b.setAttribute('aria-checked', an ? 'true' : 'false'); }); mark(); el.querySelectorAll('#s-bew [data-b]').forEach(b => { b.onclick = () => { m.ruhigSetzen(b.dataset.b === '1'); mark(); }; }); }).catch(() => {});
  if (window.kontor.darstellung) { window.kontor.darstellung().then(darMarkieren).catch(() => {}); el.querySelectorAll('#s-dar [data-d]').forEach(b => { b.onclick = async () => darMarkieren(await window.kontor.darstellung(b.dataset.d)); }); }
  [['#s-pb', 'kontor-privat-betraege', '5'], ['#s-ps', 'kontor-privat-schlaf', '60']].forEach(([sel, k, d]) => { const x = $(sel); try { x.value = localStorage.getItem(k) || d; } catch (e) { x.value = d; } x.onchange = () => { try { localStorage.setItem(k, x.value); } catch (e) { /* egal */ } }; });
  import('../../kern/zugang.js').then(m => m.zugangKarte($('#s-zugang'), meldung)).catch(() => {});
  import('./geraete.js').then(m => m.geraeteKarte($('#s-geraete'), meldung)).catch(() => {});
  import('../../kern/tresor-ui.js').then(m => m.tresorKarte($('#s-tresor'), meldung)).catch(() => {});
  import('../../kern/sperre-ui.js').then(m => m.sperreKarte($('#s-sperre'), meldung)).catch(() => {});
  $('#s-hexe-los').onclick = () => import('../../kern/hexe.js').then(m => m.hexeRufen());
  import('../../kern/zeichen3d.js').then(m => m.zeichenEinsetzen($('.jk-zeichen'), 'dreh')).catch(() => {});
  $('#s-g-ok').onclick = () => { const n = $('#s-g-name'); n.value = nameSetzen(n.value); $('#s-g-siegel').innerHTML = siegel(signatur()); meldung('Dieser Rechner unterschreibt jetzt als „' + (n.value || standardName()) + '“.'); };
  updateKarte($('#s-update'));
  if (!window.kontor.umzug && $('#s-umzug')) $('#s-umzug').hidden = true; /* Grundprogramm 3.0.x kennt den Umzug noch nicht */
  /* Kennwort wird in einem Fenster abgefragt – zweimal, damit kein Tippfehler drinsteckt */
  $('#s-uzl').onclick = async () => {
    const { frageWert } = await import('../../kern/oberflaeche.js');
    let pw = '';
    for (;;) {
      pw = await frageWert('Umzugsdatei erstellen', 'Kennwort festlegen (mindestens 6 Zeichen). Du brauchst es auf dem neuen Rechner wieder.', { art: 'password', ja: 'Weiter', pflicht: true });
      if (pw === null) return;
      if (String(pw).length >= 6) break;
      meldung('Das Kennwort braucht mindestens 6 Zeichen.', true);
    }
    const pw2 = await frageWert('Kennwort bestätigen', 'Bitte dasselbe Kennwort noch einmal eingeben.', { art: 'password', ja: 'Umzugsdatei erstellen', pflicht: true });
    if (pw2 === null) return;
    if (pw2 !== pw) { meldung('Die beiden Kennwörter sind nicht gleich. Bitte noch einmal.', true); return; }
    try { const r = await window.kontor.umzug.exportieren(pw); if (r.ok) meldung('Umzugsdatei gespeichert: ' + r.datei); }
    catch (e) { meldung(fehlertext(e), true); }
  };
  import('./betrieb-ui.js').then(async m => {
    const { betriebAnwenden } = await import('./branchen.js');
    const F = m.betriebFormular($('#s-betrieb-form'), f);
    $('#s-betrieb-sp').onclick = async () => {
      try {
        const w = F.werte(); const jahr = new Date().getFullYear();
        const produkte = w.startpaket ? (await db.abfrage('select id, doc from rechnung.bausteine')).map(z => ({ ...z.doc, id: z.id })) : [];
        const { firma, produkte: neu } = betriebAnwenden({ ...f }, w, { jahr, produkte }); delete firma._id;
        await speichern(firma);
        for (const p of neu) await db.abfrage("select rechnung.speichern('bausteine', $1, $2::jsonb)", [p.id, JSON.stringify(p)]);
        Object.assign(f, firma);
        meldung(w.startpaket ? `Gespeichert – ${neu.length} Produkte ergänzt` : 'Betrieb gespeichert');
        zeichnen(el, f, jahre, nurLesen);
      } catch (e) { meldung(fehlertext(e), true); }
    };
  }).catch(() => {});
  const sti = $('#s-stimme'); if (sti) sti.hidden = true;   // Kontor spricht nicht mehr – die Demo läuft mit Schrift
  const werte = () => {
    const w = {}; el.querySelectorAll('[data-k]').forEach(i => { w[i.dataset.k] = i.value; });
    w.nummernFormat = $('#s-nf').value; w.stornoFormat = $('#s-sf').value;
    w.naechsteNr = {}; el.querySelectorAll('[data-nn]').forEach(i => { w.naechsteNr[i.dataset.nn] = i.value; });
    w.layouts = {}; el.querySelectorAll('[data-col]').forEach(i => { const j = i.dataset.col; w.layouts[j] = { farbe: i.value, theme: el.querySelector(`[data-th="${j}"]`).value }; });
    w.zahlungszielTage = $('#s-ziel').value; w.titelJahresrechnung = $('#s-titel').value;
    Object.assign(w, { einleitung: $('#s-einl').value, textAbschlag: $('#s-ta').value, textZahlung: $('#s-tz').value, ustSatz: $('#s-ust').value, ustNeu: $('#s-ustn').value, ustAb: $('#s-usta').value,
      textFuss: $('#s-tf').value, datenschutzHinweis: $('#s-ds').value, textStorno: $('#s-ts').value, mailBetreff: $('#s-mb').value, mailText: $('#s-mt').value, mailSignaturText: $('#s-st').value, mailSignaturHtml: $('#s-sh').value });
    return w;
  };
  const speichern = async neu => { await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]); };
  $('#s-form').onsubmit = async ev => {
    ev.preventDefault();
    const { firma, fehler } = firmaAusFormular(f, werte());
    const fb = $('#s-fehler');
    if (fehler.length) { fb.innerHTML = `<ul class="fehlerliste">${fehler.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; fb.scrollIntoView({ block: 'center' }); return; }
    fb.innerHTML = '';
    try { await speichern(firma); Object.assign(f, firma); meldung('Einstellungen gespeichert'); } catch (e) { meldung(fehlertext(e), true); }
  };
  el.querySelectorAll('[data-vs]').forEach(b => b.onclick = async () => {
    const j = b.dataset.vs; const box = $('#s-box'); box.hidden = false;
    const fl = { ...f, layouts: { ...(f.layouts || {}), [j]: { theme: el.querySelector(`[data-th="${j}"]`).value, farbe: el.querySelector(`[data-col="${j}"]`).value } } };
    try { const { bytes } = await rechnungsdatei(musterRechnung(j), { firma: fl }); await vorschauZeichnen(box, bytes); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    catch (e) { box.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; }
  });
  el.querySelectorAll('[data-bild]').forEach(inp => inp.onchange = async () => {
    const feld = inp.dataset.bild;
    try { const url = await bildLesen(inp.files[0], feld === 'logoBild' ? 'logo' : 'stempel'); const neu = { ...f, [feld]: url }; delete neu._id; await speichern(neu); f[feld] = url; meldung(feld === 'logoBild' ? 'Logo gespeichert' : 'Stempel gespeichert'); zeichnen(el, f, jahre, nurLesen); }
    catch (e) { meldung(fehlertext(e), true); }
  });
  el.querySelectorAll('[data-weg]').forEach(b => b.onclick = async () => {
    const feld = b.dataset.weg; const neu = { ...f }; delete neu[feld]; delete neu._id;
    try { await speichern(neu); delete f[feld]; meldung('Bild entfernt'); zeichnen(el, f, jahre, nurLesen); } catch (e) { meldung(fehlertext(e), true); }
  });
}

/* Updates: nur signierte Kontor-3-Updates, nur auf Knopfdruck. Das Programm ändert sich nie von selbst. */
async function updateKarte(box) {
  if (!box || !window.kontor.update) return;
  let u; try { u = await window.kontor.update.status(); } catch (e) { box.querySelector('p').textContent = fehlertext(e); return; }
  box.innerHTML = `<h2 class="unter">Updates</h2>
    <dl class="werte"><dt>Läuft</dt><dd>Version ${esc(u.version)} (${esc(u.art)})</dd><dt>Installiert</dt><dd>Grundprogramm ${esc(u.grundVersion)}</dd></dl>
    ${u.warnung ? `<p class="hinweiszeile">${esc(u.warnung)}</p>` : ''}
    <p class="blass">Kontor ändert sich nie von selbst. Neuerungen kommen als Datei „Kontor-Update-….kontorupdate“ oder vom eigenen Kontor-Server. Sie werden vor dem Einspielen vollständig geprüft (Signatur von JK Soft und jede einzelne Datei).</p>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="s-upds" ${u.entwicklung ? 'disabled title="Nicht in der Entwicklungsfassung"' : ''}>Nach Updates suchen</button>
      <button type="button" class="knopf" id="s-upd" ${u.entwicklung ? 'disabled title="Nicht in der Entwicklungsfassung"' : ''}>Update aus Datei …</button>
      <button type="button" class="knopf" id="s-updv">Update veröffentlichen …</button></div>
    <p class="blass" id="s-updv-hinweis">Veröffentlichen legt ein geprüftes Update in den Veröffentlichen-Ordner und schreibt die Liste updates.json dazu. Der Inhalt dieses Ordners gehört auf den Kontor-Server nach /updates/ – dann finden alle eigenen Rechner das Update von allein.</p>`;
  const suchKnopf = box.querySelector('#s-upds');
  import('../../kern/matrixknopf.js').then(m => {
    const regen = m.matrixAnbringen(suchKnopf);
    suchKnopf.onclick = async () => {
      if (suchKnopf.disabled) return;
      suchKnopf.disabled = true; regen.schnell(true);
      const mindestens = new Promise(r => setTimeout(r, 1200));
      try { await import('../../kern/updatesuche.js').then(m2 => m2.updateSuchen({ manuell: true, gesucht: () => mindestens.then(() => { regen.schnell(false); suchKnopf.disabled = false; }) })); }
      catch (e) { meldung(fehlertext(e), true); }
      finally { await mindestens; regen.schnell(false); suchKnopf.disabled = false; }
    };
  }).catch(() => {});
  box.querySelector('#s-upd').onclick = async () => {
    try {
      const r = await window.kontor.update.einspielen(); if (!r) return;
      if (await frage('Update geprüft und abgelegt', `Version ${r.version} ist bereit.${r.hinweis ? ' ' + r.hinweis : ''} Kontor muss dafür neu starten.`, { ja: 'Jetzt neu starten', nein: 'Später' })) window.kontor.update.neustart();
      else meldung('Version ' + r.version + ' wird beim nächsten Start verwendet.');
    } catch (e) { meldung(fehlertext(e), true); }
  };
  box.querySelector('#s-updv').onclick = async () => {
    try {
      const r = await window.kontor.update.veroeffentlichen(); if (!r) return;
      const h = r.hochgeladen;
      meldung(h && !h.fehler
        ? `Version ${r.version} ist geprüft und liegt auf dem Kontor-Server. Alle Rechner finden sie ab jetzt von allein (${h.pakete.length} Pakete auf dem Server).`
        : `Version ${r.version} (für Kontor ${r.basis}.x) ist geprüft und liegt als ${r.datei} bereit.` + (h && h.fehler ? ` Auf den Server kam sie nicht: ${h.fehler}` : ''), !!(h && h.fehler));
      const hw = box.querySelector('#s-updv-hinweis'); if (hw) hw.textContent = 'Zuletzt veröffentlicht: ' + r.version + ' · Ordner: ' + r.ordner + ' · Inhalt auf den Kontor-Server nach /updates/ kopieren.';
    } catch (e) { meldung(fehlertext(e), true); }
  };
}
