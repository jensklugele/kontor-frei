// „Für den Steuerberater“: Monats-/Jahresübersicht, Paket als ZIP (PDF, CSV, DATEV, Belege mit E-Rechnung), Versand per E-Mail – wie Kontor 2.2.4.
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { rechnungsdatei, vorschauZeichnen } from '../../kern/pdf.js';
import { ausZeile, dateiname } from '../rechnungen/kern.js';
import { b64, mailHtml } from '../rechnungen/versand.js';
import { sende, versandMoeglich } from '../../kern/mailversand.js';
import { eur, dmy } from '../mahnungen/kern.js';
import { zeitraum, monatVorschlag, daten, csv, tabellen, liesmich } from './kern.js';
import { paketOrdner } from './paket-kern.js';
import { uebersichtPdf } from './pdf.js';
import './steuerberater.css';

export async function laden() {
  const [zeilen, firma, kunden] = await Promise.all([
    db.abfrage('select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen'),
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}),
    db.abfrage('select kdnr, doc from rechnung.kunden').then(r => new Map(r.map(z => [String(z.kdnr), { ...z.doc, kdnr: z.kdnr }])))]);
  return { liste: zeilen.map(ausZeile), firma, kunden };
}

/* Alle Teile des Pakets bauen (wie stbBauen) */
export async function bauen(art, wert, d) {
  const Z = zeitraum(art, wert); const D = daten(d.liste, Z.von, Z.bis, window.HMS.calc);
  const pdf = uebersichtPdf(window.jspdf.jsPDF, { ...Z, D, firma: d.firma }); const fehlt = []; const teile = [];
  teile.push({ name: '01_' + Z.titel.replace(/ /g, '_') + '.pdf', data: pdf, mime: 'application/pdf' });
  tabellen(Z, D).forEach(t => teile.push({ name: t.name, data: csv(t.zeilen), mime: 'text/csv' }));
  if (art === 'jahr') {
    try { const { datevDaten } = await import('../sicherung/index.js'); const r = await datevDaten(Z.jahr, d.firma, false); teile.push({ name: '05_DATEV_' + r.name, data: r.bytes, mime: 'text/csv' }); }
    catch (e) { fehlt.push('DATEV-Buchungsstapel: ' + fehlertext(e)); }
  }
  const zb = new window.JSZip();
  for (const i of D.belege) {
    try {
      const z = (await db.abfrage('select xml, firma_snapshot from rechnung.rechnungen where nr = $1', [i.nr]))[0] || {};
      const { bytes, xml } = await rechnungsdatei(i, { firma: d.firma, firmaBeimFestschreiben: z.firma_snapshot, xmlGespeichert: z.xml, kunde: d.kunden.get(String(i.kdnr)) || {} });
      zb.file('Belege_PDF/' + dateiname(i) + '.pdf', bytes); zb.file('E-Rechnung_XML/' + dateiname(i) + '.xml', xml);
    } catch (e) { fehlt.push(i.nr + ': ' + fehlertext(e)); }
    await new Promise(r => setTimeout(r));
  }
  teile.push({ name: 'LIESMICH.txt', data: liesmich({ firmaName: d.firma.name, ...Z, art, fehlt, altUnklar: D.altUnklar }), mime: 'text/plain' });
  const belegBlob = D.belege.length ? await zb.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }) : null;
  return { art, ...Z, D, pdf, teile, belegBlob, fehlt };
}

/* Das fertige Paket als eine ZIP-Datei */
async function paketZip(art, wert, d) {
  const P = await bauen(art, wert, d); const z = new window.JSZip();
  P.teile.forEach(t => z.file(t.name, t.data));
  if (P.belegBlob) { const zb = await window.JSZip.loadAsync(P.belegBlob); for (const [n, f] of Object.entries(zb.files)) if (!f.dir) z.file(n, await f.async('uint8array')); }
  const name = 'Steuerberater_' + P.label + '_' + String(d.firma.name || 'Kontor').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') + '.zip';
  return { P, name, bytes: await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }) };
}
const paketMerken = (P, mehr = {}) => db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Steuerberater-Paket', P.label, JSON.stringify({ belege: P.D.belege.length, fehlt: P.fehlt.length, ...mehr })]).catch(() => { /* nur lesen */ });

export async function paketSpeichern(art, wert, d) {
  meldung('Erzeuge Steuerberater-Paket …'); const { P, name, bytes } = await paketZip(art, wert, d);
  const ort = await window.kontor.datei.speichern(name, bytes);
  if (!ort) return null;
  await paketMerken(P);
  meldung('Paket ' + P.label + ' gespeichert' + (P.fehlt.length ? ' – ' + P.fehlt.length + ' Hinweis(e) in LIESMICH.txt' : '') + ': ' + ort);
  return ort;
}

/* Ohne Nachfrage in den Ablageordner: Steuerberater/2026/2026-12/ bzw. Steuerberater/2026/Jahr/. Ganzes Paket als ZIP, daneben die Tabellen einzeln zum Anklicken. */
export async function paketAblegen(art, wert, d) {
  const { P, name, bytes } = await paketZip(art, wert, d); const ordner = paketOrdner(art, wert); const dateien = [];
  const zip = await window.kontor.ablage.schreiben(ordner + '/' + name, bytes); dateien.push(name);
  for (const t of P.teile) { await window.kontor.ablage.schreiben(ordner + '/' + t.name, t.data); dateien.push(t.name); }
  await paketMerken(P, { ordner, datei: name, sha256: await window.HMS.sha256(bytes) });
  return { ordner: zip.slice(0, -name.length - 1), dateien, fehlt: P.fehlt };
}

function ebene(html) { const e = document.createElement('div'); e.className = 'ebene'; e.innerHTML = html; document.body.append(e); e.addEventListener('keydown', ev => { if (ev.key === 'Escape') e.remove(); }); return e; }

export async function mailDialog(art, wert, d) {
  const f = d.firma; const an = String(f.stbEmail || '').trim(); if (!an) { meldung('Keine E-Mail-Adresse des Steuerberaters hinterlegt (Einstellungen).', true); return; }
  { const grund = await versandMoeglich(f); if (grund) { meldung(grund, true); return; } }
  meldung('Unterlagen werden zusammengestellt …'); const P = await bauen(art, wert, d);
  const MAX = 9 * 1024 * 1024;
  const att = P.teile.filter(t => t.name !== 'LIESMICH.txt').map(t => ({ name: t.name, mime: t.mime, bytes: typeof t.data === 'string' ? new TextEncoder().encode(t.data) : t.data }));
  const groesse = () => att.reduce((s, a) => s + a.bytes.length, 0); let belegeDabei = false;
  if (P.belegBlob && groesse() + P.belegBlob.length < MAX) { att.push({ name: 'Belege_E-Rechnungen_' + P.label + '.zip', mime: 'application/zip', bytes: P.belegBlob }); belegeDabei = true; }
  const zr = P.art === 'monat' ? P.titel.replace('Monatsübersicht ', 'den Monat ') : 'das Jahr ' + P.jahr;
  const text0 = `${f.stbAnrede || 'Sehr geehrte Damen und Herren,'}

anbei erhalten Sie die Unterlagen zum Rechnungsausgang für ${zr} (${dmy(P.von)} bis ${dmy(P.bis)}):

- Übersicht als PDF mit Summen und Umsatzsteuer nach Steuersatz
- Rechnungsausgangsbuch, Zahlungseingänge und offene Posten als CSV${P.art === 'jahr' ? '\n- DATEV-Buchungsstapel (EXTF) für das Wirtschaftsjahr ' + P.jahr : ''}
${belegeDabei ? '- alle ' + P.D.belege.length + ' im Zeitraum ausgestellten Rechnungen als PDF mit eingebetteter E-Rechnung sowie die XML-Dateien (ZIP)' : (P.D.belege.length ? '- die ' + P.D.belege.length + ' Rechnungsbelege sind wegen der Dateigröße nicht angehängt; ich lasse sie Ihnen gesondert zukommen' : '')}

Im Zeitraum: ${P.D.belege.length} neu ausgestellte Rechnungen; Leistungen des Zeitraums ${eur(P.D.sR.b)} brutto (darin ${eur(P.D.sR.u)} Umsatzsteuer), Zahlungseingänge ${eur(P.D.sZ.b)}.
${(f.tel || f.telefon) ? '\nBei Rückfragen erreichen Sie mich gern unter ' + (f.tel || f.telefon) + '.\n' : ''}
Mit freundlichen Grüßen
${f.inhaber || f.name || ''}`;
  const e = ebene(`<form class="dialog breit" role="dialog" aria-modal="true" aria-labelledby="sm-h"><h2 class="unter" id="sm-h">Unterlagen an den Steuerberater senden</h2>
    <p class="blass">An: <strong>${esc(f.stbName || '')} &lt;${esc(an)}&gt;</strong>${f.stbKanzlei ? ' · ' + esc(f.stbKanzlei) : ''}<br>Absender: ${esc(f.versandVon || '')} · Anhänge: ${att.map(a => esc(a.name)).join(', ')} (${(groesse() / 1048576).toFixed(1)} MB)</p>
    <div class="felder"><label class="feld breit"><span>Betreff</span><input id="sm-b" value="${esc('Unterlagen Rechnungsausgang ' + (P.art === 'monat' ? P.titel.replace('Monatsübersicht ', '') : P.jahr) + ' – ' + (f.name || ''))}"></label>
    <label class="feld breit"><span>Text</span><textarea id="sm-t" rows="14">${esc(text0)}</textarea></label></div>
    <div id="sm-fort" class="fortschritt" role="status" aria-live="polite"></div>
    <div class="knoepfe"><button type="submit" class="knopf haupt" id="sm-go">Jetzt an ${esc(f.stbName || 'den Steuerberater')} senden</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`);
  e.querySelector('[data-nein]').onclick = () => e.remove();
  e.querySelector('form').onsubmit = async ev => {
    ev.preventDefault(); const knopf = e.querySelector('#sm-go'); knopf.disabled = true; const fort = e.querySelector('#sm-fort');
    const body = e.querySelector('#sm-t').value; const sigT = f.mailSignaturText || '';
    try {
      const r = await sende(f, { fortschritt: (s, x) => { fort.textContent = s === 'einreihen' ? 'Wird an den Server übergeben …' : s === 'smtp' ? 'Wird über den Postausgangsserver gesendet …' : `Warte auf Bestätigung von IONOS … (${x.versuch}/${x.von})`; },
        nr: 'STB-' + P.label, an: [an], betreff: e.querySelector('#sm-b').value, text: body + (sigT ? '\n\n' + sigT : ''), html: mailHtml(body, f), anhaenge: att.map(a => ({ name: a.name, mime: a.mime, b64: b64(a.bytes) })), erneut: true, versuche: 30 });
      if (r.status === 'fehler') throw new Error(r.fehler || 'unbekannter Fehler beim Server');
      if (r.status === 'gesendet') { try { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Steuerberater-Unterlagen gesendet', P.label, JSON.stringify({ an, anhaenge: att.length })]); } catch (x) { /* Protokoll Zusatz */ } meldung('Unterlagen an ' + an + ' gesendet.'); }
      else if (r.status === 'test') meldung('Entwicklungsfassung: nicht wirklich gesendet – die Mail liegt als Datei vor: ' + r.datei);
      else meldung('Eingereiht, IONOS hat noch nicht bestätigt – bitte im Versandprotokoll nachsehen.', true);
      e.remove();
    } catch (x) { fort.textContent = ''; knopf.disabled = false; meldung('Versand fehlgeschlagen: ' + fehlertext(x), true); }
  };
  e.querySelector('#sm-t').focus();
}

/* Der Dialog „Für den Steuerberater“ (Monats- oder Jahresabschluss) */
export async function stbDialog() {
  let d; try { d = await laden(); } catch (x) { meldung(fehlertext(x), true); return; }
  const h = new Date(); const jahre = [...new Set(d.liste.map(i => String(i.jahr)).filter(j => j && j !== 'undefined'))].sort().reverse();
  const jdef = String(h.getFullYear() - (h.getMonth() < 2 ? 1 : 0));
  const e = ebene(`<div class="dialog breit" role="dialog" aria-modal="true" aria-labelledby="stb-h">
    <div class="stb-kopf"><h2 class="unter" id="stb-h">Für den Steuerberater</h2><button type="button" class="knopf klein" data-zu aria-label="Schließen">✕</button></div>
    <p class="blass">Alle Ausgangsrechnungen, Zahlungen und offenen Posten eines Zeitraums – als Übersicht zum Drucken oder als komplettes Paket mit E-Rechnungen.</p>
    <div class="stb-reiter" role="tablist"><button type="button" role="tab" class="an" data-a="monat" aria-selected="true">Monatsabschluss</button><button type="button" role="tab" data-a="jahr" aria-selected="false">Jahresabschluss</button></div>
    <div class="felder"><label class="feld" id="stb-lm"><span>Monat</span><input type="month" id="stb-m" value="${monatVorschlag(h)}"></label>
      <label class="feld" id="stb-lj" hidden><span>Jahr</span><select id="stb-j">${(jahre.length ? jahre : [jdef]).map(j => `<option ${j === jdef ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label></div>
    <div id="stb-sum" class="stb-summen"></div>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="stb-zip">Paket speichern (ZIP)</button><button type="button" class="knopf" id="stb-pdf">Übersicht ansehen</button>
      <button type="button" class="knopf" id="stb-mail" ${d.firma.stbEmail ? '' : 'disabled title="E-Mail des Steuerberaters in den Einstellungen eintragen"'}>An ${esc(d.firma.stbName || 'Steuerberater')} senden</button></div>
    <div id="stb-box" class="pdfbox" hidden></div>
    <p class="blass">Das Paket enthält: Übersicht als PDF, Rechnungsausgangsbuch, Zahlungseingänge und offene Posten als CSV (Excel/DATEV), alle Rechnungen als PDF mit eingebetteter E-Rechnung und die E-Rechnungs-XML. Beim Jahresabschluss zusätzlich der DATEV-Buchungsstapel.</p></div>`);
  let art = 'monat';
  const wert = () => (art === 'monat' ? e.querySelector('#stb-m').value : e.querySelector('#stb-j').value);
  const upd = () => {
    const w = wert(); if (!w) return; const Z = zeitraum(art, w); const D = daten(d.liste, Z.von, Z.bis, window.HMS.calc);
    e.querySelector('#stb-sum').innerHTML = [['Neue Rechnungen', D.belege.length], ['Umsatz brutto (Leistungen im Zeitraum)', eur(D.sR.b)], ['davon USt', eur(D.sR.u)], ['Zahlungseingänge', eur(D.sZ.b)], ['Offene Posten zum ' + dmy(Z.bis), eur(D.sOP.b)]]
      .map(([t, v]) => `<div><span>${t}</span><b>${v}</b></div>`).join('');
  };
  e.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { art = b.dataset.a; e.querySelectorAll('[data-a]').forEach(x => { x.classList.toggle('an', x === b); x.setAttribute('aria-selected', x === b ? 'true' : 'false'); }); e.querySelector('#stb-lm').hidden = art !== 'monat'; e.querySelector('#stb-lj').hidden = art !== 'jahr'; upd(); }; });
  e.querySelector('#stb-m').onchange = upd; e.querySelector('#stb-j').onchange = upd; upd();
  e.querySelector('[data-zu]').onclick = () => e.remove();
  e.querySelector('#stb-zip').onclick = async ev => { ev.target.disabled = true; try { await paketSpeichern(art, wert(), d); } catch (x) { meldung('Paket nicht möglich: ' + fehlertext(x), true); } ev.target.disabled = false; };
  e.querySelector('#stb-mail').onclick = async ev => { ev.target.disabled = true; try { await mailDialog(art, wert(), d); } catch (x) { meldung('Zusammenstellen nicht möglich: ' + fehlertext(x), true); } ev.target.disabled = false; };
  e.querySelector('#stb-pdf').onclick = async () => {
    try { const Z = zeitraum(art, wert()); const D = daten(d.liste, Z.von, Z.bis, window.HMS.calc); const box = e.querySelector('#stb-box'); box.hidden = false; await vorschauZeichnen(box, uebersichtPdf(window.jspdf.jsPDF, { ...Z, D, firma: d.firma })); }
    catch (x) { meldung('Übersicht nicht möglich: ' + fehlertext(x), true); }
  };
  e.querySelector('#stb-m').focus();
}
