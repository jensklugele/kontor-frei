// Bereich „Bank & Zahlungseingänge“: Kontoauszug öffnen, prüfen (Konto, Zeitraum, schon importiert?), ablegen und Zahlungen verbuchen.
// Eindeutige Zahlungen verbucht Kontor von selbst, bei allem anderen fragt es. Die Regeln dafür stehen in zahlbuch.js.
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { ausZeile, wofuer } from '../rechnungen/kern.js';
import { eur, dmy, heute } from '../mahnungen/kern.js';
import { bankParse, bankMeta, dekodieren, sha256hex, trennen, alsCsv, schonBezahlt } from './kern.js';
import { plan, rueckgaenge } from './zahlbuch.js';
import { buchLaden, vorschlagBuchen, teilZurueck, vollZurueck } from './buchen.js';
import './bank.css';

let BANK = { umsaetze: [], datei: '' };

async function offeneRechnungen() {
  return (await db.abfrage("select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen where status in ('offen','versendet')")).map(ausZeile);
}

const ARTTEXT = m => (m.art === 'voll' ? 'vollständig bezahlt' : m.art === 'sammel' ? m.alle.length + ' Rechnungen auf einmal' : m.art === 'abschlag' ? (m.raten > 1 ? m.raten + ' monatliche Abschläge' : 'monatlicher Abschlag')
  : m.art === 'ueber' ? eur(m.zuviel) + ' zu viel gezahlt' : 'Teilzahlung, es fehlen noch ' + eur(m.rest));
const KNOPFTEXT = m => (m.art === 'sammel' ? 'Alle ' + m.alle.length + ' als bezahlt markieren' : m.art === 'abschlag' ? 'Abschlag buchen' : m.art === 'teil' ? 'Teilzahlung buchen' : 'Als bezahlt markieren');
const NUMMERN = m => (m.art === 'sammel' ? m.alle.map(i => i.nr).join(', ') : m.inv.nr);

async function zeigen(el) {
  if (!window.HMS) { el.innerHTML = '<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
  let offen = [], firma = {}, status = {}, bezahlt = [], buch;
  try { [offen, bezahlt, buch, firma, status] = await Promise.all([offeneRechnungen(), db.abfrage("select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen where status = 'bezahlt'").then(z => z.map(ausZeile)), buchLaden(), db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}), db.status()]); }
  catch (e) { el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const schreiben = !status.nurLesen && !status.offline;
  const alle = [...(BANK.frueher || []).map(u => ({ ...u, alt: true })), ...BANK.umsaetze];
  const P = plan(alle, offen, window.HMS.calc, buch), fertig = new Set((BANK.verbucht || []).map(v => v.u.abdruck));
  const fragen = P.filter(z => z.m), rest = P.filter(z => !z.m && !z.u.alt && !fertig.has(z.u.abdruck)).map(z => ({ ...z, b: schonBezahlt(z.u, bezahlt) }));
  const zurueck = rueckgaenge(alle, bezahlt, window.HMS.calc);
  const mein = String(firma.iban || '').replace(/\s/g, '');
  el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1>
  <div class="karte"><h2 class="unter">Kontoauszug abgleichen</h2>
    <p>Kontoauszug im Online-Banking als <strong>CSV (CAMT-Format)</strong> oder <strong>CAMT.053 (XML)</strong> exportieren und hier einlesen. Buchungen, die schon in einem früheren Auszug standen, lässt Kontor von selbst weg. Eindeutige Zahlungen verbucht Kontor danach <strong>von selbst</strong>. Ist etwas unklar, fragt es dich. Jede Buchung steht im Protokoll und lässt sich zurücknehmen.</p>
    <div class="knoepfe">${window.kontor.bank ? '<button type="button" class="knopf haupt" id="bk-neu">Neuesten Kontoauszug einlesen (CSV-CAMT V2)</button>' : ''}<label class="knopf ${window.kontor.bank ? '' : 'haupt'}" for="bk-f" tabindex="0" role="button">${window.kontor.bank ? 'Andere Datei wählen' : 'Kontoauszug öffnen (CSV-CAMT V2)'}</label><input id="bk-f" type="file" accept=".csv,.txt,.xml" hidden></div>
    <p class="blass">Bei der Sparkasse: Umsätze, Zeitraum wählen, Exportieren, dann genau <strong>„CSV-CAMT V2“</strong>. ${window.kontor.bank ? 'Die Datei landet im Ordner „Downloads“, der große Knopf nimmt von dort die neueste.' : ''}</p>
    <p class="blass" id="bk-st" aria-live="polite">${BANK.datei ? esc(BANK.datei) + ': ' + BANK.umsaetze.filter(u => u.betrag > 0).length + ' neue Zahlungseingänge.' : ''}${status.offline ? '<strong class="bank-rot">Gerade ohne Internet. Der Kontoauszug lässt sich einlesen, sobald die Verbindung wieder da ist.</strong>' : ''}</p>
    ${BANK.datei ? `<div class="bank-pruefung ${BANK.fehler ? 'schlecht' : ''}"><strong>Prüfung der Datei</strong><br>
      Konto: ${esc(BANK.meta.konto || 'nicht erkannt')}${BANK.kontoOk === false ? ' – <strong class="bank-rot">nicht dein Geschäftskonto (' + esc(mein) + ')!</strong>' : BANK.kontoOk ? ' ✔ Geschäftskonto' : ''}<br>
      Zeitraum: ${BANK.meta.von ? dmy(BANK.meta.von) + ' bis ' + dmy(BANK.meta.bis) : 'unbekannt'} · ${BANK.gesamt} Buchungen<br>
      <strong>${BANK.umsaetze.length} neu</strong>${BANK.schon ? ', ' + BANK.schon + ' schon früher eingelesen und weggelassen' : ''}${BANK.vorgemerkt ? ', ' + BANK.vorgemerkt + ' nur vorgemerkt (kommen, wenn die Bank sie gebucht hat)' : ''}<br>
      ${BANK.unlesbar ? `<strong class="bank-rot">${BANK.unlesbar} ${BANK.unlesbar === 1 ? 'Zeile war' : 'Zeilen waren'} nicht lesbar und fehlen hier. Bitte im Kontoauszug nachsehen.</strong><br>` : ''}
      ${BANK.doppelt ? '<strong class="bank-rot">Diese Datei wurde bereits am ' + dmy(BANK.doppelt) + ' importiert.</strong>' : BANK.ueberlappt ? '✔ Der Zeitraum überschneidet sich mit einem früheren Auszug (' + esc(BANK.ueberlappt) + '). Die doppelten Buchungen sind schon herausgenommen.' : '✔ Neue Datei, noch nicht importiert.'}
      ${!BANK.abgelegt && !BANK.doppelt ? `<div class="knoepfe"><button type="button" class="knopf haupt" id="bk-ok" ${schreiben ? '' : 'disabled title="Gerade nicht möglich: ohne Internet oder nur zum Lesen geöffnet"'}>Import bestätigen und ablegen</button></div>` : BANK.abgelegt ? BANK.ablage === false ? '<br>In der Datenbank vermerkt, die Kopie im Ablageordner fehlt.' : '<br>✔ Im Ablageordner unter „Kontoauszüge“ abgelegt und in der Datenbank vermerkt. Für die Steuerberatung liegt im Unterordner „Ohne Doppelte“ eine Fassung, in der jede Buchung nur einmal vorkommt.' : ''}</div>` : ''}
    <details class="bank-hilfe"><summary>So holst du den Kontoauszug aus dem Online-Banking</summary><ol class="blass">
      <li>Im Online-Banking das <strong>Geschäftskonto</strong> öffnen → Umsätze → Zeitraum wählen (am besten immer einen ganzen Monat).</li>
      <li>Exportieren als <strong>CSV-CAMT V2</strong> (bei der Sparkasse so genannt) oder <strong>CAMT.053</strong>. Nicht „PDF“ – das kann Kontor nicht lesen.</li>
      <li>Die Datei landet im Download-Ordner. Hier den Knopf für den Kontoauszug drücken.</li>
      <li>Kontor prüft Konto, Zeitraum und ob die Datei schon einmal importiert wurde, legt sie ab und verbucht die eindeutigen Zahlungen. Nur bei einem fremden Konto fragt es vorher.</li></ol></details></div>
  ${BANK.verbucht && BANK.verbucht.length ? `<div class="karte tabellenrahmen bank-fertig"><h2 class="unter">✔ Verbucht: ${BANK.verbucht.length} ${BANK.verbucht.length === 1 ? 'Zahlung' : 'Zahlungen'}, zusammen ${eur(BANK.verbucht.reduce((x, v) => x + v.u.betrag, 0))}</h2><table class="liste"><thead><tr><th>Datum</th><th>Zahler</th><th class="zahl">Betrag</th><th>Rechnung</th><th></th></tr></thead><tbody>
    ${BANK.verbucht.map((v, k) => `<tr><td>${dmy(v.u.datum)}</td><td>${esc(v.u.name)}<br><span class="blass">${esc(v.u.zweck.slice(0, 140))}</span></td><td class="zahl">${eur(v.u.betrag)}</td><td><strong>${esc(NUMMERN(v.m))}</strong><br><span class="blass">${esc(ARTTEXT(v.m))} · ${esc(v.m.grund)}</span></td><td><button type="button" class="knopf" data-zurueck="${k}">Zurücknehmen</button></td></tr>`).join('')}</tbody></table></div>` : ''}
  ${zurueck.length ? `<div class="karte bank-pruefung schlecht"><strong>Geld ging zurück</strong><br>${zurueck.map(z => `${dmy(z.u.datum)}: ${eur(-z.u.betrag)} zu Rechnung <strong>${esc(z.inv.nr)}</strong> (${esc(z.u.name)}). Die Rechnung steht noch auf „bezahlt“. <button type="button" class="knopf" data-rueck="${esc(z.inv.nr)}">Wieder auf offen setzen</button>`).join('<br>')}</div>` : ''}
  ${fragen.length ? `<div class="karte tabellenrahmen"><h2 class="unter">Bitte kurz ansehen: ${fragen.length}</h2><p class="blass">Hier ist Kontor nicht sicher genug, um allein zu buchen. Buchst du einen monatlichen Abschlag einmal selbst, erkennt Kontor den gleichen Zahler mit dem gleichen Betrag künftig von allein.</p><table class="liste"><thead><tr><th>Datum</th><th>Zahler / Verwendungszweck</th><th class="zahl">Betrag</th><th>Vorschlag</th><th></th></tr></thead><tbody>
    ${fragen.map((z, k) => `<tr><td>${dmy(z.u.datum)}${z.u.alt ? '<br><span class="blass">schon eingelesen, noch nicht verbucht</span>' : ''}</td><td>${esc(z.u.name)}<br><span class="blass">${esc(z.u.zweck.slice(0, 140))}</span></td><td class="zahl">${eur(z.u.betrag)}</td>
      <td><strong>${esc(NUMMERN(z.m))}</strong> ${esc(wofuer(z.m.inv))}<br><span class="blass">${esc(ARTTEXT(z.m))} · ${esc(z.m.grund)}</span></td>
      <td>${schreiben && !(z.m.art === 'sammel' && !z.m.sicher) ? `<button type="button" class="knopf" data-bk="${k}">${KNOPFTEXT(z.m)}</button>` : ''}</td></tr>`).join('')}
  </tbody></table></div>` : ''}
  ${rest.length ? `<details class="karte tabellenrahmen"><summary><strong>Andere Zahlungseingänge (${rest.length})</strong>, ohne passende offene Rechnung</summary><table class="liste"><tbody>
    ${rest.map(z => `<tr><td>${dmy(z.u.datum)}</td><td>${esc(z.u.name)}<br><span class="blass">${esc(z.u.zweck.slice(0, 140))}</span></td><td class="zahl">${eur(z.u.betrag)}</td><td class="blass">${z.b ? esc(z.b.nr) + ' ist schon als bezahlt vermerkt' : ''}</td></tr>`).join('')}</tbody></table></details>` : ''}
  <div class="karte"><h2 class="unter">Direkte Bankanbindung</h2><p class="blass">Vorbereitet: Der Abgleich arbeitet mit dem Standardformat CAMT, das alle deutschen Banken liefern. Eine automatische Abfrage direkt bei der Bank (FinTS/HBCI oder PSD2-Schnittstelle) kann später daran angeschlossen werden; dafür sind die Freischaltung des Online-Bankings für Fremdsoftware und – je nach Weg – ein zugelassener Kontoinformationsdienst nötig. Die Zuordnung zu den Rechnungen bleibt dieselbe.</p></div>`;

  const einlesen = async (name, buf) => {
    try {
      const t = dekodieren(buf);
      const alles = bankParse(t), U = alles.filter(u => !u.unlesbar && u.datum); if (!U.length) throw new Error('In der Datei steht keine lesbare Buchung.'); const meta = bankMeta(t, U.filter(u => !u.vorgemerkt)); const hash = await sha256hex(t);
      const m = mein.toUpperCase();
      BANK = { umsaetze: U, datei: name, text: t, gesamt: U.length, unlesbar: alles.length - U.length, meta, hash, kontoOk: meta.konto && m ? meta.konto.toUpperCase() === m : null };
      try {
        const r = await db.abfrage("select to_char(importiert_am,'YYYY-MM-DD') am from rechnung.kontoauszuege where hash = $1", [hash]); if (r[0]) BANK.doppelt = r[0].am;
        /* Frühere Importe desselben Kontos: Fingerabdrücke aus dem Protokoll, bei älteren Importen ohne Fingerabdrücke zählt der Zeitraum */
        const alt = await db.abfrage("select hash, to_char(von,'YYYY-MM-DD') von, to_char(bis,'YYYY-MM-DD') bis from rechnung.kontoauszuege where von is not null and (konto = $1 or konto = '')", [meta.konto || '']);
        const P = await db.abfrage("select details->>'hash' as hash, details->'abdruecke' as a from rechnung.protokoll where aktion = 'Kontoauszug importiert' and details ? 'abdruecke'");
        const mit = new Set(P.map(p => p.hash));
        const T = trennen(U, { bekannt: new Set(P.flatMap(p => p.a || [])), zeitraeume: alt.filter(z => !mit.has(z.hash)) });
        Object.assign(BANK, { umsaetze: T.neu, schon: T.doppelt.length, frueher: T.doppelt, vorgemerkt: T.vorgemerkt, abdruecke: T.abdruecke });
        if (meta.von) { const o = await db.abfrage("select datei, to_char(von,'DD.MM.YYYY')||'–'||to_char(bis,'DD.MM.YYYY') z from rechnung.kontoauszuege where von <= $1 and bis >= $2 limit 1", [meta.bis, meta.von]); if (o[0]) BANK.ueberlappt = o[0].z; }
      } catch (e) { BANK = { umsaetze: [], datei: '' }; throw new Error('Die Prüfung auf doppelte Buchungen ging nicht: ' + fehlertext(e) + ' Es wurde nichts eingelesen.'); }
      BANK.fehler = BANK.kontoOk === false || !!BANK.doppelt;
      /* Eigenes Konto erkannt: ablegen und alles Eindeutige gleich verbuchen. Fremdes oder unbekanntes Konto: erst fragen (Knopf „Import bestätigen“). */
      if (BANK.kontoOk && schreiben) await ablegenUndBuchen(); else zeigen(el);
    } catch (e) { meldung(fehlertext(e), true); }
  };
  const ablegen = async () => {
    const M = BANK.meta, ein = BANK.umsaetze.filter(u => u.betrag > 0).length;
    await db.abfrage('insert into rechnung.kontoauszuege(hash, datei, konto, von, bis, anzahl, eingaenge) values ($1,$2,$3,$4,$5,$6,$7) on conflict (hash) do nothing',
      [BANK.hash, BANK.datei, M.konto || '', M.von || null, M.bis || null, BANK.gesamt, ein]);
    await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Kontoauszug importiert', '', JSON.stringify({ datei: BANK.datei, konto: M.konto, von: M.von, bis: M.bis, buchungen: BANK.gesamt, neu: BANK.umsaetze.length, schonDa: BANK.schon, hash: BANK.hash, abdruecke: BANK.abdruecke })]);
    BANK.abgelegt = true;
    const ext = /\.xml$/i.test(BANK.datei) ? '.xml' : '.csv', zeit = (M.von || heute()) + ' bis ' + (M.bis || heute());
    try {
      await window.kontor.ablage.schreiben('Kontoauszüge/Kontoauszug ' + zeit + ext, BANK.text);
      if (BANK.umsaetze.length) await window.kontor.ablage.schreiben('Kontoauszüge/Ohne Doppelte/Neue Buchungen ' + zeit + '.csv', alsCsv(BANK.umsaetze));
      BANK.ablage = true;
    } catch (e) { BANK.ablage = false; meldung('Der Auszug ist eingelesen, die Kopie im Ablageordner ging nicht: ' + fehlertext(e), true); }
  };
  const ablegenUndBuchen = async () => {
    const V = [], F = [];
    try {
      if (!BANK.doppelt && !BANK.abgelegt) await ablegen();
      const [O, B] = await Promise.all([offeneRechnungen(), buchLaden()]);
      for (const z of plan([...(BANK.frueher || []), ...BANK.umsaetze], O, window.HMS.calc, B)) {
        if (!z.m || !z.m.sicher) continue;
        try { await vorschlagBuchen(z, { datei: BANK.datei, automatisch: true }); V.push(z); } catch (e) { F.push(NUMMERN(z.m) + ': ' + fehlertext(e)); }
      }
    } catch (e) { F.push(fehlertext(e)); }
    BANK.verbucht = [...(BANK.verbucht || []), ...V]; await zeigen(el);
    if (F.length) meldung('Nicht alles ließ sich verbuchen. ' + F.join(' '), true);
    else meldung(V.length ? V.length + (V.length === 1 ? ' Zahlung' : ' Zahlungen') + ' verbucht, zusammen ' + eur(V.reduce((x, v) => x + v.u.betrag, 0)) + '.' : 'Kontoauszug eingelesen. Es war keine neue eindeutige Zahlung dabei.');
  };
  el.querySelector('#bk-f').onchange = async ev => { const f = ev.target.files[0]; if (f) await einlesen(f.name, await f.arrayBuffer()); };
  el.querySelector('label[for="bk-f"]').onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.querySelector('#bk-f').click(); } };
  const nk = el.querySelector('#bk-neu');
  if (nk) nk.onclick = async () => {
    try { const f = await window.kontor.bank.neueste(); if (!f) { meldung('Im Ordner „Downloads“ liegt kein Kontoauszug. Bitte bei der Sparkasse als CSV-CAMT V2 exportieren.', true); return; }
      if (await frage('Diese Datei einlesen?', f.name + ', gespeichert am ' + new Date(f.zeit).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) + ' Uhr.', { ja: 'Einlesen' })) await einlesen(f.name, f.inhalt); }
    catch (e) { meldung(fehlertext(e), true); }
  };
  const ok = el.querySelector('#bk-ok');
  if (ok) ok.onclick = async () => {
    if (BANK.kontoOk === false && !await frage('Anderes Konto', 'Die Datei stammt nicht von deinem Geschäftskonto. Trotzdem importieren?', { ja: 'Trotzdem', gefahr: true })) return;
    ok.disabled = true; await ablegenUndBuchen();
  };
  el.querySelectorAll('[data-bk]').forEach(b => {
    b.onclick = async () => {
      const z = fragen[Number(b.dataset.bk)]; if (!z) return;
      if (!await frage(KNOPFTEXT(z.m) + '?', eur(z.u.betrag) + ' vom ' + dmy(z.u.datum) + ' von ' + z.u.name + ' auf Rechnung ' + NUMMERN(z.m) + ' buchen (' + ARTTEXT(z.m) + ')?', { ja: 'Ja, buchen' })) return;
      try { await vorschlagBuchen(z, { datei: BANK.datei }); BANK.verbucht = [...(BANK.verbucht || []), z]; meldung('Verbucht: ' + NUMMERN(z.m)); zeigen(el); }
      catch (e) { meldung(fehlertext(e), true); }
    };
  });
  el.querySelectorAll('[data-zurueck]').forEach(b => {
    b.onclick = async () => {
      const v = BANK.verbucht[Number(b.dataset.zurueck)]; if (!v || !await frage('Buchung zurücknehmen?', 'Die Zahlung über ' + eur(v.u.betrag) + ' wird von Rechnung ' + NUMMERN(v.m) + ' wieder heruntergenommen. Beides bleibt im Protokoll sichtbar.', { ja: 'Zurücknehmen' })) return;
      try {
        if (v.m.art === 'teil' || v.m.art === 'abschlag') await teilZurueck(v.m.inv.nr, v.u.abdruck);
        else for (const i of v.m.alle || [v.m.inv]) await vollZurueck(i.nr, 'Bankabgleich');
        BANK.verbucht = BANK.verbucht.filter(x => x !== v); meldung('Zurückgenommen: ' + NUMMERN(v.m)); zeigen(el);
      } catch (e) { meldung(fehlertext(e), true); }
    };
  });
  el.querySelectorAll('[data-rueck]').forEach(b => { b.onclick = async () => {
    if (!await frage('Wieder auf offen setzen?', 'Rechnung ' + b.dataset.rueck + ' gilt dann wieder als unbezahlt und kommt bei Bedarf ins Mahnwesen.', { ja: 'Ja, wieder offen' })) return;
    try { await vollZurueck(b.dataset.rueck, 'Rückgang laut Kontoauszug'); meldung(b.dataset.rueck + ' ist wieder offen.'); zeigen(el); } catch (e) { meldung(fehlertext(e), true); }
  }; });
}

export default {
  id: 'bank',
  titel: 'Bank',
  symbol: 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  inhalt: 'Kontoauszug einlesen, Zahlungseingänge verbuchen',
  zeigen
};
