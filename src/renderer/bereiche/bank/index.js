// Bereich „Bank & Zahlungseingänge“: Kontoauszug öffnen, prüfen (Konto, Zeitraum, schon importiert?), ablegen, Zahlungen zuordnen – wie Kontor 2.2.4.
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { ausZeile } from '../rechnungen/kern.js';
import { eur, dmy, heute } from '../mahnungen/kern.js';
import { bankParse, bankMeta, bankZuordnen, dekodieren, sha256hex, trennen, alsCsv, schonBezahlt } from './kern.js';
import './bank.css';

let BANK = { umsaetze: [], datei: '' };

async function offeneRechnungen() {
  return (await db.abfrage("select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen where status in ('offen','versendet')")).map(ausZeile);
}

async function zeigen(el) {
  if (!window.HMS) { el.innerHTML = '<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
  let offen = [], firma = {}, status = {}, bezahlt = [];
  try { [offen, bezahlt, firma, status] = await Promise.all([offeneRechnungen(), db.abfrage("select nr from rechnung.rechnungen where status = 'bezahlt'"), db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}), db.status()]); }
  catch (e) { el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const schreiben = !status.nurLesen;
  const zeile = u => ({ u, m: bankZuordnen(u, offen, window.HMS.calc), b: schonBezahlt(u, bezahlt) });
  /* Schon früher eingelesen, aber die passende Rechnung ist noch offen: trotzdem zeigen, sonst ginge die Zahlung unter */
  const zeilen = [...(BANK.frueher || []).filter(u => u.betrag > 0).map(zeile).filter(z => z.m && z.m.art === 'voll').map(z => ({ ...z, alt: true })), ...BANK.umsaetze.filter(u => u.betrag > 0).map(zeile)];
  const n = zeilen.filter(z => z.m).length;
  const mein = String(firma.iban || '').replace(/\s/g, '');
  el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1>
  <div class="karte"><h2 class="unter">Kontoauszug abgleichen</h2>
    <p>Kontoauszug im Online-Banking als <strong>CSV (CAMT-Format)</strong> oder <strong>CAMT.053 (XML)</strong> exportieren und hier einlesen. Buchungen, die schon in einem früheren Auszug standen, lässt Kontor von selbst weg. Kontor sucht in jedem Zahlungseingang nach der Rechnungsnummer und dem Betrag und schlägt die passende Rechnung vor. Nichts wird automatisch geändert – du bestätigst jede Zuordnung.</p>
    <div class="knoepfe">${window.kontor.bank ? '<button type="button" class="knopf haupt" id="bk-neu">Neuesten Kontoauszug einlesen (CSV-CAMT V2)</button>' : ''}<label class="knopf ${window.kontor.bank ? '' : 'haupt'}" for="bk-f" tabindex="0" role="button">${window.kontor.bank ? 'Andere Datei wählen' : 'Kontoauszug öffnen (CSV-CAMT V2)'}</label><input id="bk-f" type="file" accept=".csv,.txt,.xml" hidden></div>
    <p class="blass">Bei der Sparkasse: Umsätze, Zeitraum wählen, Exportieren, dann genau <strong>„CSV-CAMT V2“</strong>. ${window.kontor.bank ? 'Die Datei landet im Ordner „Downloads“, der große Knopf nimmt von dort die neueste.' : ''}</p>
    <p class="blass" id="bk-st" aria-live="polite">${BANK.datei ? esc(BANK.datei) + ': ' + BANK.umsaetze.filter(u => u.betrag > 0).length + ' Zahlungseingänge, ' + n + ' davon einer offenen Rechnung zugeordnet.' : ''}</p>
    ${BANK.datei ? `<div class="bank-pruefung ${BANK.fehler ? 'schlecht' : ''}"><strong>Prüfung der Datei</strong><br>
      Konto: ${esc(BANK.meta.konto || 'nicht erkannt')}${BANK.kontoOk === false ? ' – <strong class="bank-rot">nicht dein Geschäftskonto (' + esc(mein) + ')!</strong>' : BANK.kontoOk ? ' ✔ Geschäftskonto' : ''}<br>
      Zeitraum: ${BANK.meta.von ? dmy(BANK.meta.von) + ' bis ' + dmy(BANK.meta.bis) : 'unbekannt'} · ${BANK.gesamt} Buchungen<br>
      <strong>${BANK.umsaetze.length} neu</strong>${BANK.schon ? ', ' + BANK.schon + ' schon früher eingelesen und weggelassen' : ''}${BANK.vorgemerkt ? ', ' + BANK.vorgemerkt + ' nur vorgemerkt (kommen, wenn die Bank sie gebucht hat)' : ''}<br>
      ${BANK.unlesbar ? `<strong class="bank-rot">${BANK.unlesbar} ${BANK.unlesbar === 1 ? 'Zeile war' : 'Zeilen waren'} nicht lesbar und fehlen hier. Bitte im Kontoauszug nachsehen.</strong><br>` : ''}
      ${BANK.doppelt ? '<strong class="bank-rot">Diese Datei wurde bereits am ' + dmy(BANK.doppelt) + ' importiert.</strong>' : BANK.ueberlappt ? '✔ Der Zeitraum überschneidet sich mit einem früheren Auszug (' + esc(BANK.ueberlappt) + '). Die doppelten Buchungen sind schon herausgenommen.' : '✔ Neue Datei, noch nicht importiert.'}
      ${!BANK.abgelegt && !BANK.doppelt ? `<div class="knoepfe"><button type="button" class="knopf haupt" id="bk-ok" ${schreiben ? '' : 'disabled title="Datenbank nur zum Lesen geöffnet"'}>Import bestätigen und ablegen</button></div>` : BANK.abgelegt ? '<br>✔ Im Ablageordner unter „Kontoauszüge“ abgelegt und in der Datenbank vermerkt. Für die Steuerberatung liegt im Unterordner „Ohne Doppelte“ eine Fassung, in der jede Buchung nur einmal vorkommt.' : ''}</div>` : ''}
    <details class="bank-hilfe"><summary>So holst du den Kontoauszug aus dem Online-Banking</summary><ol class="blass">
      <li>Im Online-Banking das <strong>Geschäftskonto</strong> öffnen → Umsätze → Zeitraum wählen (am besten immer einen ganzen Monat).</li>
      <li>Exportieren als <strong>CSV-CAMT V2</strong> (bei der Sparkasse so genannt) oder <strong>CAMT.053</strong>. Nicht „PDF“ – das kann Kontor nicht lesen.</li>
      <li>Die Datei landet im Download-Ordner. Hier den Knopf für den Kontoauszug drücken.</li>
      <li>Kontor prüft Konto, Zeitraum und ob die Datei schon einmal importiert wurde. Erst dann bestätigen.</li></ol></details></div>
  ${zeilen.length ? `<div class="karte tabellenrahmen"><table class="liste"><thead><tr><th>Datum</th><th>Zahler / Verwendungszweck</th><th class="zahl">Betrag</th><th>Rechnung</th><th></th></tr></thead><tbody>
    ${zeilen.map((z, k) => `<tr><td>${dmy(z.u.datum)}${z.alt ? '<br><span class="blass">schon eingelesen, noch nicht verbucht</span>' : ''}</td><td>${esc(z.u.name)}<br><span class="blass">${esc(z.u.zweck.slice(0, 140))}</span></td><td class="zahl">${eur(z.u.betrag)}</td>
      <td>${z.m ? `<strong>${esc(z.m.inv.nr)}</strong><br><span class="blass">${esc(z.m.grund)}${z.m.art === 'abschlag' ? ' · monatlicher Abschlag' : z.m.art === 'teil' ? ' · Teilbetrag' : ''}</span>` : z.b ? `<span class="blass">${esc(z.b.nr)} ist schon als bezahlt vermerkt</span>` : '<span class="blass">keine eindeutige Rechnung</span>'}</td>
      <td>${z.m && z.m.art === 'voll' && schreiben ? `<button type="button" class="knopf" data-bk="${k}">Als bezahlt markieren</button>` : ''}</td></tr>`).join('')}
  </tbody></table></div>` : ''}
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
      BANK.fehler = BANK.kontoOk === false || !!BANK.doppelt; zeigen(el);
    } catch (e) { meldung(fehlertext(e), true); }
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
    try {
      const M = BANK.meta, ein = BANK.umsaetze.filter(u => u.betrag > 0).length;
      await db.abfrage('insert into rechnung.kontoauszuege(hash, datei, konto, von, bis, anzahl, eingaenge) values ($1,$2,$3,$4,$5,$6,$7) on conflict (hash) do nothing',
        [BANK.hash, BANK.datei, M.konto || '', M.von || null, M.bis || null, BANK.gesamt, ein]);
      await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Kontoauszug importiert', '', JSON.stringify({ datei: BANK.datei, konto: M.konto, von: M.von, bis: M.bis, buchungen: BANK.gesamt, neu: BANK.umsaetze.length, schonDa: BANK.schon, hash: BANK.hash, abdruecke: BANK.abdruecke })]);
      const ext = /\.xml$/i.test(BANK.datei) ? '.xml' : '.csv';
      await window.kontor.ablage.schreiben('Kontoauszüge/Kontoauszug ' + (M.von || heute()) + ' bis ' + (M.bis || heute()) + ext, BANK.text);
      if (BANK.umsaetze.length) await window.kontor.ablage.schreiben('Kontoauszüge/Ohne Doppelte/Neue Buchungen ' + (M.von || heute()) + ' bis ' + (M.bis || heute()) + '.csv', alsCsv(BANK.umsaetze));
      BANK.abgelegt = true; zeigen(el); meldung('Kontoauszug importiert und abgelegt.');
    } catch (e) { meldung('Ablegen fehlgeschlagen: ' + fehlertext(e), true); }
  };
  el.querySelectorAll('[data-bk]').forEach(b => {
    b.onclick = async () => {
      const z = zeilen[Number(b.dataset.bk)]; if (!z) return;
      if (!await frage('Als bezahlt markieren?', 'Rechnung ' + z.m.inv.nr + ' über ' + eur(z.u.betrag) + ' als bezahlt am ' + dmy(z.u.datum) + ' markieren?', { ja: 'Bezahlt' })) return;
      try { await db.abfrage('select rechnung.zahlung_eingang($1, $2::date, $3::jsonb)', [z.m.inv.nr, z.u.datum || heute(), JSON.stringify({ quelle: 'Bankabgleich', datei: BANK.datei, betrag: z.u.betrag })]); meldung('Rechnung ' + z.m.inv.nr + ' als bezahlt markiert.'); zeigen(el); }
      catch (e) { meldung(fehlertext(e), true); }
    };
  });
}

export default {
  id: 'bank',
  titel: 'Bank',
  symbol: 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  inhalt: 'Kontoauszug abgleichen, Zahlungseingänge zuordnen',
  zeigen
};
