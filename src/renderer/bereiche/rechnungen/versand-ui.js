// Versand per E-Mail und per Post – Oberfläche (Ablauf wie Kontor 2.2.4).
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { rechnungsdatei } from '../../kern/pdf.js';
import { festschreiben, voraussichtlicheNr } from './editor.js';
import { dateiname } from './kern.js';
import { seiteScannen, seitenAlsPdf } from '../../kern/scan.js';
import { empfaengerVon, versandPruefen, schonVersendet, mailTexte, mailHtml, b64 } from './versand.js';
import { sende, versandMoeglich } from '../../kern/mailversand.js';
import { anlagen, hatNachtrag, hatPreisanpassung, nachtragName, preisBriefName } from './anlagen.js';

export const vorjahr = async nr => { const z = (await db.abfrage('select nr, status, doc from rechnung.rechnungen where nr = $1', [nr]))[0]; return z ? { ...z.doc, nr: z.nr, status: z.status } : null; };

/* Fotos auf höchstens 1600 Pixel verkleinern (JPEG) – wie 2.2.4 */
async function bildVerkleinern(f, groesse = 1600) {
  try {
    const bmp = await createImageBitmap(f); const k = Math.min(1, groesse / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    return { name: f.name.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', bytes: new Uint8Array(await b.arrayBuffer()) };
  } catch (e) { return { name: f.name, mime: f.type || 'application/octet-stream', bytes: new Uint8Array(await f.arrayBuffer()) }; }
}
const jetztZeit = v => { const d = new Date(v); return d.toLocaleDateString('de-DE') + ' um ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };

function dialog(I, an, texte, anhangNamen, firmaSig = '') {
  return new Promise(fertig => {
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<form class="dialog" role="dialog" aria-modal="true" aria-labelledby="vs-t">
      <h2 class="unter" id="vs-t">Rechnung ${esc(I.nr)} per E-Mail senden</h2>
      <div class="felder">
        <label class="feld breit"><span>An (mehrere mit Komma trennen)</span><input id="vs-an" value="${esc(an.join(', '))}" autocomplete="off"></label>
        <label class="feld breit"><span>Betreff</span><input id="vs-betreff" value="${esc(texte.betreff)}"></label>
        <label class="feld breit"><span>Text (die Signatur aus den Einstellungen wird angehängt)</span><textarea id="vs-text" rows="8">${esc(texte.text)}</textarea></label>
      </div>
      <p class="blass">Anhänge: ${anhangNamen.map(esc).join(' · ')}</p>
      <div class="knoepfe"><label class="knopf" for="vs-dat">+ Weitere Anhänge (Fotos, PDF …)</label><button type="button" class="knopf" id="vs-scan" title="Mit dem Scanner eine Seite scannen – mehrere Seiten werden ein PDF">Scannen</button><input id="vs-dat" type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.zip" hidden><span class="blass" id="vs-sum"></span></div>
      <ul class="vs-extra" id="vs-liste"></ul>
      <details class="vs-vorschau" open><summary>Vorschau: So kommt die E-Mail beim Kunden an</summary><div class="vs-mail"><p class="blass">An: <b id="vs-pan"></b></p><p class="blass">Betreff: <b id="vs-pb"></b></p><div id="vs-pt" class="vs-pt"></div><div class="vs-sig">${esc(firmaSig || '')}</div><div class="vs-anh" id="vs-panh" aria-label="Anhänge der E-Mail"></div></div></details>
      <p class="blass">Versand über deinen Kontor-Server bzw. den Postausgangsserver aus den Einstellungen. Fotos werden automatisch verkleinert, zusammen höchstens 15 MB. ${I.status === 'entwurf' ? '<b>Die Rechnung wird vorher festgeschrieben.</b>' : ''}</p>
      <div id="vs-fort" class="fortschritt" role="status" aria-live="polite"></div>
      <div class="knoepfe"><button type="submit" class="knopf haupt" id="vs-los">Jetzt senden</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`;
    const zu = w => { if (w === null) e.remove(); fertig(w); };
    const extra = []; const MAX = 15 * 1024 * 1024;
    if (Array.isArray(I.scans) && I.scans.length) { try { extra.push({ name: 'Scan_' + I.nr + '.pdf', mime: 'application/pdf', bytes: seitenAlsPdf(I.scans), scan: true, ausEditor: true }); } catch (x) { /* Scan nicht lesbar */ } }
    const kb = n => Math.max(1, Math.round(n / 1024)) + ' KB';
    function anhZeigen() {
      const box = e.querySelector('#vs-panh'); if (!box) return;
      box.innerHTML = `<p class="blass">Anhänge (${anhangNamen.length + extra.length}):</p>` + anhangNamen.map(n => `<span class="vs-chip">📎 ${esc(n)}</span>`).join('')
        + extra.map((x, i) => `<button type="button" class="vs-chip vs-chip-neu" data-auf="${i}" title="${/pdf$/i.test(x.name) ? 'Zum Prüfen öffnen' : ''}">📎 ${esc(x.name)} <span class="blass">${kb(x.bytes.length)}</span></button>`).join('');
      box.querySelectorAll('[data-auf]').forEach(b => { b.onclick = async () => { const x = extra[+b.dataset.auf]; if (!x) return; if (/pdf$/i.test(x.name) || x.mime === 'application/pdf') { try { await window.kontor.datei.pdfOeffnen(x.name, x.bytes); } catch (y) { meldung(fehlertext(y), true); } } else meldung(x.name + ' ist angehängt (' + kb(x.bytes.length) + ').'); }; });
    }
    const liste = () => { anhZeigen(); e.querySelector('#vs-liste').innerHTML = extra.map((x, i) => `<li>${esc(x.name)} <span class="blass">(${Math.max(1, Math.round(x.bytes.length / 1024))} KB)</span> <button type="button" class="knopf klein" data-weg="${i}" aria-label="${esc(x.name)} entfernen">✕</button></li>`).join(''); e.querySelector('#vs-sum').textContent = extra.length ? (extra.reduce((s, x) => s + x.bytes.length, 0) / 1048576).toFixed(1) + ' MB zusätzlich' : ''; e.querySelectorAll('[data-weg]').forEach(b => { b.onclick = () => { const x = extra.splice(+b.dataset.weg, 1)[0]; if (x && x.scan) scanSeiten.length = 0; liste(); }; }); };
    /* Scannen: jede Seite kommt in das gemeinsame Scan-PDF (inkl. der im Editor gescannten Seiten) */
    const scanSeiten = Array.isArray(I.scans) ? [...I.scans] : [];
    e.querySelector('#vs-scan').onclick = async () => {
      const b = e.querySelector('#vs-scan'); const sum = e.querySelector('#vs-sum'); b.disabled = true; sum.textContent = 'Scanner wird geöffnet …';
      try {
        const s = await seiteScannen(); if (!s) { liste(); sum.textContent = 'Scannen abgebrochen.'; return; }
        scanSeiten.push(s); const pdf = seitenAlsPdf(scanSeiten);
        const alt = extra.findIndex(x => x.scan); const neu = { name: 'Scan_' + I.nr + '.pdf', mime: 'application/pdf', bytes: pdf, scan: true };
        if ((extra.reduce((t, y, i) => t + (i === alt ? 0 : y.bytes.length), 0) + pdf.length) > MAX) { scanSeiten.pop(); sum.textContent = 'Zu groß – zusammen höchstens 15 MB.'; return; }
        if (alt >= 0) extra[alt] = neu; else extra.push(neu);
        liste(); sum.textContent += ' · Scan: ' + scanSeiten.length + (scanSeiten.length === 1 ? ' Seite' : ' Seiten');
      } catch (x) { sum.textContent = fehlertext(x); }
      finally { b.disabled = false; }
    };
    liste();
    e.querySelector('#vs-dat').onchange = async ev => { for (const f of ev.target.files) { const x = /^image\//.test(f.type) ? await bildVerkleinern(f) : { name: f.name, mime: f.type || 'application/octet-stream', bytes: new Uint8Array(await f.arrayBuffer()) }; if (extra.reduce((s, y) => s + y.bytes.length, 0) + x.bytes.length > MAX) { e.querySelector('#vs-sum').textContent = 'Zu groß – zusammen höchstens 15 MB.'; break; } extra.push(x); } ev.target.value = ''; liste(); };
    const pv = () => { e.querySelector('#vs-pan').textContent = e.querySelector('#vs-an').value || '– noch kein Empfänger –'; e.querySelector('#vs-pb').textContent = e.querySelector('#vs-betreff').value; e.querySelector('#vs-pt').textContent = e.querySelector('#vs-text').value; }; pv();
    e.querySelector('#vs-text').addEventListener('input', pv); e.querySelector('#vs-betreff').addEventListener('input', pv); e.querySelector('#vs-an').addEventListener('input', pv);
    e.querySelector('form').onsubmit = ev => { ev.preventDefault(); zu({ an: e.querySelector('#vs-an').value.split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean), betreff: e.querySelector('#vs-betreff').value, text: e.querySelector('#vs-text').value, extra, ebene: e }); };
    e.querySelector('[data-nein]').onclick = () => zu(null);
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(null); });
    document.body.append(e); e.querySelector('#vs-los').focus();
  });
}

/* E — Entwurf aus dem Editor (oder null); nr — festgeschriebene Rechnung. k — Kontext aus kontextLaden(). Liefert true bei Erfolg. */
export async function perEmail({ E = null, nr = null, k }) {
  const status = await db.status();
  { const grund = await versandMoeglich(k.firma); if (grund) { meldung(grund, true); return false; } }
  if (status.nurLesen) { meldung('Die Datenbank ist nur zum Lesen geöffnet – Versand gesperrt.', true); return false; }
  let I = E || { ...(await db.abfrage('select doc from rechnung.rechnungen where nr = $1', [nr]))[0].doc, nr };
  if (!E) I.status = (await db.abfrage('select status from rechnung.rechnungen where nr = $1', [nr]))[0].status;
  const kunde = k.kunden.get(String(I.kdnr)) || {};
  let an = empfaengerVon(I, kunde);
  const fehler = versandPruefen(I, an, k.firma); if (fehler) { meldung('Versand nicht möglich: ' + fehler, true); return false; }
  let erneut = false;
  if (schonVersendet(I)) {
    if (!await frage('Erneut senden?', `Rechnung ${I.nr} wurde bereits${I.versendetAm ? ' am ' + jetztZeit(I.versendetAm) : ''}${I.versendetAn ? ' an ' + I.versendetAn : ''} verschickt. Wirklich ein zweites Mal senden?`, { ja: 'Ja, erneut senden' })) return false;
    erneut = true;
  }
  const xr = !!(kunde.leitwegId || kunde.xrechnung);
  /* Entwurf: Mail-Texte schon mit der Nummer, die beim Festschreiben vergeben wird */
  let vorNr = null;
  if (I.status === 'entwurf' && I.art !== 'storno') { try { vorNr = (await voraussichtlicheNr(I, k)).nr; } catch (x) { /* ohne Vorschau-Nummer */ } }
  const IV = vorNr ? { ...I, nr: vorNr } : I;
  const namen = [dateiname(IV) + '.pdf (E-Rechnung)', ...(xr ? [dateiname(IV) + '_XRechnung.xml'] : []), ...(hatNachtrag(IV) ? [nachtragName(IV)] : []), ...(hatPreisanpassung(IV) ? [preisBriefName(IV)] : [])];
  const d = await dialog(IV, an, mailTexte(window.HMS, k.firma, IV), namen, k.firma.mailSignaturText || ''); if (!d) return false;
  const fort = d.ebene.querySelector('#vs-fort'); const knopf = d.ebene.querySelector('#vs-los'); knopf.disabled = true;
  const schritt = t => { fort.textContent = t; };
  try {
    an = d.an; const f2 = versandPruefen(I, an, k.firma); if (f2) throw new Error(f2);
    if (I.status === 'entwurf') { schritt('Rechnung wird festgeschrieben …'); I.email = an.join(', '); if (!await festschreiben(I, k, { rueckfrage: false })) throw new Error('Festschreiben nicht möglich.');
      if (vorNr && I.nr !== vorNr) { const t = x => String(x).split(vorNr).join(I.nr); d.betreff = t(d.betreff); d.text = t(d.text); (d.extra || []).forEach(x => { x.name = t(x.name); }); } }
    schritt('E-Rechnung wird erstellt …');
    const z = (await db.abfrage('select status, doc, xml, firma_snapshot from rechnung.rechnungen where nr = $1', [I.nr]))[0];
    /* Letzter Blick auf den Server: Hat inzwischen ein anderer Rechner verschickt oder storniert? */
    if (z.status === 'storniert') throw new Error('Diese Rechnung wurde inzwischen an einem anderen Rechner storniert.');
    if (!erneut && schonVersendet({ ...z.doc, status: z.status })) throw new Error('Diese Rechnung wurde inzwischen schon an einem anderen Rechner verschickt.');
    const inv = { ...z.doc, nr: I.nr, status: z.status };
    const { bytes } = await rechnungsdatei(inv, { firma: k.firma, firmaBeimFestschreiben: z.firma_snapshot, xmlGespeichert: z.xml, kunde });
    const anhaenge = [{ name: dateiname(inv) + '.pdf', mime: 'application/pdf', b64: b64(bytes) }];
    if (xr) anhaenge.push({ name: dateiname(inv) + '_XRechnung.xml', mime: 'application/xml', b64: b64(new TextEncoder().encode(z.xml)) });
    for (const a of await anlagen(inv, k.firma, { vorjahr })) anhaenge.push({ name: a.name, mime: 'application/pdf', b64: b64(a.bytes) });
    for (const x of d.extra || []) anhaenge.push({ name: x.name, mime: x.mime, b64: b64(x.bytes) });
    const sigT = k.firma.mailSignaturText || '';
    const r = await sende(k.firma, { fortschritt: (s, x) => schritt(s === 'einreihen' ? 'Wird an den Server übergeben …' : s === 'smtp' ? 'Wird über den Postausgangsserver gesendet …' : `Warte auf Bestätigung von IONOS … (${x.versuch}/${x.von})`),
      nr: inv.nr, an, betreff: d.betreff, text: d.text + (sigT ? '\n\n' + sigT : ''), html: mailHtml(d.text, k.firma), anhaenge, erneut });
    if (r.status === 'gesendet' || r.status === 'test') {
      if (z.status === 'offen') await db.abfrage('select rechnung.status($1, $2, $3::jsonb, $4, $5::jsonb)', [inv.nr, 'versendet', JSON.stringify({ versendetAm: new Date().toISOString(), versendetAn: an.join(', '), mailId: (status.art === 'lokal' ? 'smtp-' : 'ionos-') + r.id }), 'versendet', JSON.stringify({ an: an.join(', ') })]);
      else await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['erneut versendet', inv.nr, JSON.stringify({ an: an.join(', ') })]);
      d.ebene.remove(); meldung(r.status === 'test' ? 'Entwicklungsfassung: nicht wirklich gesendet – die Mail liegt als Datei vor: ' + r.datei : 'Gesendet an ' + an.join(', ') + (status.art === 'lokal' ? ' (über ' + k.firma.smtpHost + ')' : ' (über IONOS)')); return true;
    }
    if (r.status === 'fehler') throw new Error(r.fehler || 'unbekannter Fehler beim Server');
    d.ebene.remove(); meldung('Die Mail ist eingereiht, aber IONOS hat noch nicht bestätigt. Bitte nicht sofort erneut senden – erst unter Sicherung → Versandprotokoll nachsehen.', true); return false;
  } catch (e) {
    try { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Versand fehlgeschlagen', I.nr, JSON.stringify({ an: an.join(', '), fehler: fehlertext(e) })]); } catch (x) {}
    schritt(''); knopf.disabled = false; d.ebene.remove(); meldung('Versand fehlgeschlagen: ' + fehlertext(e), true); return false;
  }
}

/* Per Post: (falls Entwurf) festschreiben, als „per Post verschickt“ markieren, dann PDF zum Drucken speichern */
export async function perPost({ E = null, nr = null, k }) {
  const I = E || { ...(await db.abfrage('select doc, status from rechnung.rechnungen where nr = $1', [nr]))[0].doc, nr };
  if (!await frage('Per Post verschicken?', `Rechnung ${I.nr}${E ? ' festschreiben und' : ''} als „per Post verschickt“ markieren?`, { ja: 'Per Post' })) return false;
  if (E && !await festschreiben(E, k, { rueckfrage: false })) return false;
  try {
    await db.abfrage('select rechnung.status($1, $2, $3::jsonb, $4, $5::jsonb)', [I.nr, 'versendet', JSON.stringify({ versendetAm: new Date().toISOString(), versendetAn: 'Post', versandArt: 'post' }), 'per Post verschickt', JSON.stringify({ an: 'Post' })]);
    meldung('Rechnung ' + I.nr + ' als „per Post verschickt“ markiert – bitte ausdrucken.'); return true;
  } catch (e) { meldung('Status konnte nicht gesetzt werden: ' + fehlertext(e), true); return false; }
}
