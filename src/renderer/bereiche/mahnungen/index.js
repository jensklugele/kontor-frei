// Bereich „Mahnungen“: überfällige Rechnungen, drei Mahnstufen, Versand per E-Mail oder als PDF für die Post.
// Abläufe und Texte 1:1 wie Kontor 2.2.4. Nichts wird automatisch verschickt – jede Mahnung wird vorher gezeigt und bestätigt.
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { rechnungsdatei, vorschauZeichnen } from '../../kern/pdf.js';
import { ausZeile, dateiname } from '../rechnungen/kern.js';
import { empfaengerVon, mailHtml, b64 } from '../rechnungen/versand.js';
import { sende, versandMoeglich } from '../../kern/mailversand.js';
import { STUFEN, eur, dmy, heute, plusTage, tageZwischen, einstellungen, gebuehrFuer, faelligAm, mahnungen, naechsteStufe, ueberfaellig, texte, mahnName, eintrag, raten } from './kern.js';
import { ZAHLBUCH_SQL, zahlbuch, gezahlt, restVon } from '../bank/zahlbuch.js';
import { mahnPdf } from './pdf.js';
import './mahnungen.css';

async function laden() {
  const [zeilen, firma, kunden, buch] = await Promise.all([
    db.liste('rechnungen').then(r => r.filter(z => z.status === 'offen' || z.status === 'versendet')),
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}),
    db.liste('kunden').then(r => new Map(r.map(z => [String(z.kdnr), { ...z.doc, kdnr: z.kdnr }]))),
    db.abfrage(ZAHLBUCH_SQL).then(zahlbuch)
  ]);
  return { liste: zeilen.map(z => ({ ...ausZeile(z), _gezahlt: gezahlt(buch, z.nr) })), firma, kunden };
}
/* Was noch fehlt: Rechnungsbetrag abzüglich gebuchter Teilzahlungen */
const brutto = I => restVon(window.HMS.calc(I).brutto, I._gezahlt);

/* Anzahl überfälliger Rechnungen – für das Abzeichen im Menü */
export async function anzahlUeberfaellig() { try { const d = await laden(); return ueberfaellig(d.liste, d.firma).A.length; } catch (e) { return 0; } }

/* Mahnung in der Rechnung vermerken (doc.mahnungen) – über rechnung.status, landet im Protokoll */
async function merken(nr, st, frist, geb, versand, an, betrag = null) {
  const z = (await db.abfrage('select status, doc from rechnung.rechnungen where nr = $1', [nr]))[0];
  const liste = [...mahnungen(z.doc), eintrag(st, frist, geb, versand, an, heute(), betrag)];
  await db.abfrage('select rechnung.status($1, $2, $3::jsonb, $4, $5::jsonb)',
    [nr, z.status, JSON.stringify({ mahnungen: liste }), STUFEN[st].t + (versand === 'post' ? ' erstellt (Post)' : ' versendet'), JSON.stringify({ stufe: st, frist, gebuehr: geb, an: an || '', versand })]);
}

function vorschauEbene(bytes, titel) {
  const e = document.createElement('div'); e.className = 'ebene';
  e.innerHTML = `<div class="dialog breit" role="dialog" aria-modal="true" aria-label="${esc(titel)}"><h2 class="unter">${esc(titel)}</h2><div class="pdfbox"></div><div class="knoepfe"><button type="button" class="knopf haupt" data-zu>Schließen</button></div></div>`;
  const zu = () => e.remove(); e.querySelector('[data-zu]').onclick = zu; e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
  document.body.append(e); vorschauZeichnen(e.querySelector('.pdfbox'), bytes); e.querySelector('[data-zu]').focus();
}

/* Der Mahndialog (wie mahnDialog in 2.2.4). fertig() wird nach Versand/Vermerk aufgerufen. */
export async function mahnDialog(nr, { fertig = () => {} } = {}) {
  const d = await laden(); const I = d.liste.find(x => x.nr === nr); if (!I) { meldung('Rechnung ' + nr + ' ist nicht offen.', true); return; }
  const status = await db.status();
  const f = d.firma; const m = einstellungen(f); const kunde = d.kunden.get(String(I.kdnr)) || {};
  const st0 = naechsteStufe(I); const frist0 = plusTage(heute(), m.frist); const geb0 = gebuehrFuer(st0, m);
  const Rt = I.abschlag ? raten(I, f, window.HMS.calc(I), heute(), I._gezahlt) : null; const offen0 = Rt ? Rt.summe : brutto(I);
  const T0 = texte(I, st0, frist0, geb0, { firma: f, kunde, brutto: offen0, rate: Rt && Rt.rate, schon: I._gezahlt });
  const vorher = mahnungen(I); const an = empfaengerVon(I, kunde);
  const sperre = await versandMoeglich(f);
  const mailGeht = an.length && !sperre;
  const grund = !an.length ? '<strong>keine E-Mail-Adresse hinterlegt</strong> – bitte als PDF für die Post erstellen'
    : sperre ? esc(sperre) + ' – oder als PDF erstellen' : esc(an.join(', '));
  const e = document.createElement('div'); e.className = 'ebene';
  e.innerHTML = `<form class="dialog breit" role="dialog" aria-modal="true" aria-labelledby="mh-h">
    <h2 class="unter" id="mh-h">${esc(STUFEN[st0].t)} · Rechnung ${esc(I.nr)}</h2>
    <p class="blass">${esc((I.empfaenger || [])[0] || kunde.name || '')}${I.objekt ? ' · ' + esc(I.objekt) : ''} · ${eur(brutto(I))}${Rt ? ' im Jahr, erster Abschlag' : ''} · fällig seit ${dmy(faelligAm(I, f))} (${tageZwischen(faelligAm(I, f), heute())} Tage)${vorher.length ? '<br>Bisher: ' + vorher.map(v => esc((STUFEN[v.stufe] || {}).t || '') + ' am ' + dmy(v.am)).join(', ') : ''}</p>
    <div class="felder">
      <label class="feld"><span>Stufe</span><select id="mh-st">${[1, 2, 3].map(s => `<option value="${s}" ${s === st0 ? 'selected' : ''}>${STUFEN[s].t}</option>`).join('')}</select></label>
      <label class="feld"><span>Neue Zahlungsfrist</span><input id="mh-fr" type="date" value="${frist0}"></label>
      <label class="feld"><span>Mahngebühr (€)</span><input id="mh-gb" type="number" min="0" step="0.5" value="${geb0}"></label>
      ${Rt ? `<label class="feld breit"><span>Offener Betrag (€)</span><input id="mh-offen" type="number" min="0.01" step="0.01" required value="${offen0.toFixed(2)}"><small class="blass">Bis heute fällig: ${Rt.anzahl} ${Rt.anzahl === 1 ? 'Abschlag' : 'Abschläge'} zu je ${eur(Rt.rate)}. ${I._gezahlt ? 'Schon gebucht und abgezogen: ' + eur(I._gezahlt) + '.' : 'Bisher ist kein Abschlag gebucht. Bitte vorher den neuesten Kontoauszug einlesen.'}</small></label>` : ''}
      <label class="feld breit"><span>Betreff</span><input id="mh-b" value="${esc(T0.betreff)}"></label>
      <label class="feld breit"><span>E-Mail-Text</span><textarea id="mh-t" rows="11">${esc(T0.mail)}</textarea></label>
    </div>
    <p class="blass">An: ${grund} · Anhänge: Schreiben als PDF und die Rechnung</p>
    <div id="mh-fort" class="fortschritt" role="status" aria-live="polite"></div>
    <div class="knoepfe"><button type="submit" class="knopf haupt" id="mh-send" ${mailGeht ? '' : 'disabled'}>Per E-Mail senden</button><button type="button" class="knopf" id="mh-vs">Vorschau</button><button type="button" class="knopf" id="mh-post">Als PDF für die Post</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`;
  const $ = s => e.querySelector(s);
  const offen = () => (Rt ? Math.round(Number(String($('#mh-offen').value).replace(',', '.')) * 100) / 100 || 0 : brutto(I));
  const betragDa = () => { if (offen() > 0) return true; meldung('Bitte den offenen Betrag eintragen. Ist nichts offen, brauchst du auch keine Mahnung.', true); $('#mh-offen').focus(); return false; };
  const neu = () => { const s = Number($('#mh-st').value), fr = $('#mh-fr').value, g = Number($('#mh-gb').value || 0); const o = offen(); return { s, fr, g, o, T: texte(I, s, fr, g, { firma: f, kunde, brutto: o, rate: Rt && Rt.rate, schon: I._gezahlt }) }; };
  const pdf = n => mahnPdf(window.jspdf.jsPDF, { I, st: n.s, frist: n.fr, geb: n.g, T: n.T, firma: f, kunde, brutto: n.o, rate: Rt && Rt.rate });
  $('#mh-st').onchange = () => { const s = Number($('#mh-st').value); $('#mh-gb').value = gebuehrFuer(s, m); const n = neu(); $('#mh-b').value = n.T.betreff; $('#mh-t').value = n.T.mail; $('#mh-h').textContent = STUFEN[n.s].t + ' · Rechnung ' + I.nr; };
  $('#mh-fr').onchange = $('#mh-gb').onchange = () => { $('#mh-t').value = neu().T.mail; };
  if (Rt) $('#mh-offen').onchange = () => { $('#mh-t').value = neu().T.mail; };
  const zu = () => e.remove(); $('[data-nein]').onclick = zu; e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
  $('#mh-vs').onclick = () => { if (!betragDa()) return; const n = neu(); try { vorschauEbene(pdf(n), STUFEN[n.s].t + ' ' + I.nr); } catch (x) { meldung('Vorschau nicht möglich: ' + fehlertext(x), true); } };
  $('#mh-post').onclick = async ev => {
    if (!betragDa()) return;
    ev.target.disabled = true; const n = neu();
    try {
      const ort = await window.kontor.datei.speichern(mahnName(I, n.s), pdf(n));
      if (ort && !status.nurLesen && await frage('Als verschickt vermerken?', STUFEN[n.s].t + ' für ' + I.nr + ' als verschickt (per Post) vermerken?', { ja: 'Ja, vermerken' })) {
        await merken(I.nr, n.s, n.fr, n.g, 'post', 'Post', Rt ? n.o : null); meldung(STUFEN[n.s].t + ' zu ' + I.nr + ' vermerkt.'); zu(); fertig();
      }
    } catch (x) { meldung(fehlertext(x), true); }
    ev.target.disabled = false;
  };
  $('form').onsubmit = async ev => {
    ev.preventDefault(); if (!mailGeht || !betragDa()) return; const n = neu();
    if (!f.versandVon) { meldung('Unter Einstellungen → E-Mail-Versand ist keine Absender-Adresse eingetragen.', true); return; }
    if (!await frage('Jetzt senden?', STUFEN[n.s].t + ' zu Rechnung ' + I.nr + ' jetzt an ' + an.join(', ') + ' senden?', { ja: 'Ja, senden' })) return;
    const knopf = $('#mh-send'); knopf.disabled = true; const fort = $('#mh-fort'); const schritt = t => { fort.textContent = t; };
    try {
      schritt('Schreiben und Rechnung werden erstellt …');
      const anh = [{ name: mahnName(I, n.s), mime: 'application/pdf', b64: b64(pdf(n)) }];
      try {
        const z = (await db.abfrage('select status, doc, xml, firma_snapshot from rechnung.rechnungen where nr = $1', [I.nr]))[0];
        const inv = { ...z.doc, nr: I.nr, status: z.status };
        const { bytes } = await rechnungsdatei(inv, { firma: f, firmaBeimFestschreiben: z.firma_snapshot, xmlGespeichert: z.xml, kunde });
        anh.push({ name: dateiname(inv) + '.pdf', mime: 'application/pdf', b64: b64(bytes) });
      } catch (x) { /* Rechnung als Anhang optional wie in 2.2.4 */ }
      const text = $('#mh-t').value; const sigT = f.mailSignaturText || '';
      const r = await sende(f, { fortschritt: (s, x) => schritt(s === 'einreihen' ? 'Wird an den Server übergeben …' : s === 'smtp' ? 'Wird über den Postausgangsserver gesendet …' : `Warte auf Bestätigung von IONOS … (${x.versuch}/${x.von})`),
        nr: I.nr, an, betreff: $('#mh-b').value, text: text + (sigT ? '\n\n' + sigT : ''), html: mailHtml(text, f), anhaenge: anh, erneut: true });
      if (r.status === 'fehler') throw new Error('Versand fehlgeschlagen: ' + (r.fehler || ''));
      await merken(I.nr, n.s, n.fr, n.g, 'mail', an.join(', '), Rt ? n.o : null);
      zu(); fertig();
      if (r.status === 'gesendet') meldung(STUFEN[n.s].t + ' gesendet an ' + an.join(', '));
      else if (r.status === 'test') meldung('Entwicklungsfassung: nicht wirklich gesendet – die Mail liegt als Datei vor: ' + r.datei);
      else meldung('Eingereiht – IONOS hat noch nicht bestätigt. Bitte im Versandprotokoll nachsehen.', true);
    } catch (x) { schritt(''); knopf.disabled = false; meldung(fehlertext(x), true); }
  };
  document.body.append(e); setTimeout(() => $('#mh-st').focus(), 30);
}

function tabelle(L, f, abschlag, h) {
  return `<div class="karte tabellenrahmen"><table class="liste"><thead><tr><th>Rechnung</th><th>Kunde / Objekt</th><th class="zahl">Betrag</th><th>Fällig</th><th>Zuletzt</th><th></th></tr></thead><tbody>${L.map(I => {
    const fa = faelligAm(I, f); const t = tageZwischen(fa, h); const v = mahnungen(I); const l = v[v.length - 1]; const n = naechsteStufe(I);
    const fristOffen = l && l.frist && l.frist >= h;
    return `<tr class="klickbar" data-nr="${esc(I.nr)}"><td><strong>${esc(I.nr)}</strong><br><span class="blass">${dmy(I.datum)}</span></td>
      <td>${esc((I.empfaenger || [])[0] || '')}<br><span class="blass">${esc(I.objekt || '')}</span></td>
      <td class="zahl">${eur(brutto(I))}${abschlag ? '<br><span class="blass">Abschlag ' + eur(window.HMS.calc(I).abschlag) + '/Monat</span>' : ''}</td>
      <td>${dmy(fa)}<br><span class="${t > 30 ? 'mahn-spaet' : 'blass'}">${t} Tage überfällig</span></td>
      <td>${l ? esc((STUFEN[l.stufe] || {}).k || '') + ' am ' + dmy(l.am) + '<br><span class="blass">Frist bis ' + dmy(l.frist) + (l.versand === 'post' ? ' · Post' : '') + '</span>' : '<span class="blass">noch keine</span>'}</td>
      <td class="zahl"><button type="button" class="knopf ${fristOffen ? '' : 'haupt'}" data-m="${esc(I.nr)}" ${v.length >= 3 ? 'disabled title="Alle drei Stufen sind verschickt – nächster Schritt: gerichtliches Mahnverfahren"' : ''}>${v.length >= 3 ? 'Alle Stufen erledigt' : esc(STUFEN[n].t)}</button>${fristOffen ? '<br><span class="blass">Frist läuft noch</span>' : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}

async function zeigen(el) {
  if (!window.HMS) { el.innerHTML = '<h1>Mahnungen</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
  let d; try { d = await laden(); } catch (e) { el.innerHTML = `<h1>Mahnungen</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const h = heute(); const f = d.firma; const { A, B: alleB } = ueberfaellig(d.liste, f, h); const B = alleB.filter(I => raten(I, f, window.HMS.calc(I), h, I._gezahlt).summe > 0); const sum = A.reduce((s, I) => s + brutto(I), 0); const m = einstellungen(f);
  const status = await db.status();
  el.innerHTML = `<h1>Mahnungen</h1>
    <div class="mahn-kacheln"><div class="karte mahn-kachel"><span>Überfällige Rechnungen</span><b>${A.length}</b></div><div class="karte mahn-kachel"><span>Überfällig gesamt (brutto)</span><b>${eur(sum)}</b></div><div class="karte mahn-kachel"><span>Abschlagsrechnungen zu prüfen</span><b>${B.length}</b></div></div>
    <h2 class="unter">Überfällige Rechnungen</h2>
    ${A.length ? tabelle(A, f, false, h) : '<div class="karte"><p class="blass">Keine überfälligen Rechnungen. 👍</p></div>'}
    <p class="blass">Ablauf: Zahlungserinnerung → 1. Mahnung → letzte Mahnung, jeweils mit neuer Frist (Standard ${m.frist} Tage). Nichts wird automatisch verschickt – jede Mahnung siehst du vorher und bestätigst sie. Jede Mahnung steht im Protokoll und an der Rechnung. Bezahlte Rechnungen verschwinden hier, sobald du sie als bezahlt markierst oder im Bankabgleich zuordnest.</p>
    ${B.length ? `<details class="karte"><summary><strong>Jahres- und Abschlagsrechnungen (${B.length})</strong> – hier fehlt ein Abschlag</summary><p class="blass">Diese Rechnungen werden in monatlichen Abschlägen bezahlt. Hier stehen die, bei denen bis heute ein Abschlag fehlt. Gebuchte Abschläge sind abgezogen. Lies vor einer Erinnerung den neuesten Kontoauszug ein.</p>${tabelle(B, f, true, h)}</details>` : ''}
    <details class="karte"><summary><strong>Einstellungen Mahnwesen</strong></summary>
      <div class="felder"><label class="feld"><span>Neue Zahlungsfrist je Stufe (Tage)</span><input id="km-fr" type="number" min="1" value="${m.frist}"></label>
      <label class="feld"><span>Mahngebühr 1. Mahnung (€)</span><input id="km-g2" type="number" min="0" step="0.5" value="${m.geb2}"></label>
      <label class="feld"><span>Mahngebühr letzte Mahnung (€)</span><input id="km-g3" type="number" min="0" step="0.5" value="${m.geb3}"></label></div>
      <p class="blass">Die Zahlungserinnerung ist immer gebührenfrei. Mahngebühren nur in Höhe der tatsächlichen Kosten.</p>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="km-save" ${status.nurLesen ? 'disabled' : ''}>Speichern</button></div></details>
    <div class="karte"><h2 class="unter">Rechtlicher Rahmen</h2><ul class="mahn-recht">
      <li><strong>Verzug (§ 286 BGB):</strong> Mit einer Mahnung nach Fälligkeit gerät der Kunde in Verzug. Ohne Mahnung: Geschäftskunden 30 Tage nach Zugang der Rechnung, Privatkunden nur, wenn die Rechnung auf diese Folge hinweist.</li>
      <li><strong>Mahngebühren:</strong> Erst ab Verzug und nur in Höhe der tatsächlichen Kosten (Porto, Material) – üblich sind wenige Euro. Die erste Mahnung, die den Verzug erst auslöst, ist nicht erstattungsfähig. Bei Geschäftskunden zusätzlich 40 € Verzugspauschale möglich (§ 288 Abs. 5 BGB).</li>
      <li><strong>Verzugszinsen (§ 288 BGB):</strong> Privatkunden 5, Geschäftskunden 9 Prozentpunkte über dem Basiszinssatz – werden hier nicht automatisch berechnet.</li>
      <li><strong>Danach:</strong> gerichtliches Mahnverfahren über das Online-Mahngericht (online-mahnantrag.de) oder ein Inkassobüro. Im Einzelfall bitte anwaltlich prüfen lassen.</li></ul></div>`;
  el.querySelectorAll('button[data-m]').forEach(b => { b.onclick = ev => { ev.stopPropagation(); mahnDialog(b.dataset.m, { fertig: () => zeigen(el) }); }; });
  el.querySelectorAll('tr[data-nr]').forEach(r => { r.onclick = ev => { if (ev.target.closest('button')) return; import('../rechnungen/index.js').then(x => x.rechnungOeffnen(r.dataset.nr)); }; });
  const sp = el.querySelector('#km-save');
  if (sp) sp.onclick = async () => {
    try {
      const neu = { ...f, mahnFrist: Number(el.querySelector('#km-fr').value || 7), mahnGeb2: Number(el.querySelector('#km-g2').value || 0), mahnGeb3: Number(el.querySelector('#km-g3').value || 0) };
      await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]); meldung('Mahn-Einstellungen gespeichert.'); zeigen(el);
    } catch (e) { meldung(fehlertext(e), true); }
  };
  abzeichen(A.length);
}

/* Zahl am Menüpunkt „Mahnungen“ */
export function abzeichen(n) {
  const a = document.querySelector('#menue a[data-id="mahnungen"]'); if (!a) return;
  let b = a.querySelector('.menuezahl'); if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); b.className = 'menuezahl'; a.append(b); }
  b.textContent = String(n); b.setAttribute('aria-label', n + ' überfällig');
}

export default {
  id: 'mahnungen',
  titel: 'Mahnungen',
  symbol: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0',
  inhalt: 'Überfällige Rechnungen, drei Mahnstufen',
  zeigen
};
