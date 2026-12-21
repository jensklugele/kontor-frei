// Bereich „Bank & Zahlungseingänge“: Kontoauszug öffnen, prüfen (Konto, Zeitraum, schon importiert?), ablegen, Zahlungen zuordnen – wie Kontor 2.2.4.
import { esc, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { ausZeile } from '../rechnungen/kern.js';
import { eur, dmy, heute } from '../mahnungen/kern.js';
import { bankParse, bankMeta, bankZuordnen, dekodieren, sha256hex } from './kern.js';
import './bank.css';

let BANK = { umsaetze: [], datei: '' };

async function offeneRechnungen() {
  return (await db.abfrage("select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen where status in ('offen','versendet')")).map(ausZeile);
}

async function zeigen(el) {
  if (!window.HMS) { el.innerHTML = '<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">Der Rechnungskern ist nicht geladen.</p>'; return; }
  let offen = [], firma = {}, status = {};
  try { [offen, firma, status] = await Promise.all([offeneRechnungen(), db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}), db.status()]); }
  catch (e) { el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p>`; return; }
  const schreiben = !status.nurLesen;
  const zeilen = BANK.umsaetze.filter(u => u.betrag > 0).map(u => ({ u, m: bankZuordnen(u, offen, window.HMS.calc) }));
  const n = zeilen.filter(z => z.m).length;
  const mein = String(firma.iban || '').replace(/\s/g, '');
  el.innerHTML = `<h1>Bank &amp; Zahlungseingänge</h1>
  <div class="karte"><h2 class="unter">Kontoauszug abgleichen</h2>
    <p>Kontoauszug im Online-Banking als <strong>CSV (CAMT-Format)</strong> oder <strong>CAMT.053 (XML)</strong> exportieren und hier öffnen. Kontor sucht in jedem Zahlungseingang nach der Rechnungsnummer und dem Betrag und schlägt die passende Rechnung vor. Nichts wird automatisch geändert – du bestätigst jede Zuordnung.</p>
    <div class="knoepfe"><label class="knopf haupt" for="bk-f">Kontoauszug öffnen</label><input id="bk-f" type="file" accept=".csv,.txt,.xml" hidden></div>
    <p class="blass" id="bk-st" aria-live="polite">${BANK.datei ? esc(BANK.datei) + ': ' + BANK.umsaetze.filter(u => u.betrag > 0).length + ' Zahlungseingänge, ' + n + ' davon einer offenen Rechnung zugeordnet.' : ''}</p>
    ${BANK.datei ? `<div class="bank-pruefung ${BANK.fehler ? 'schlecht' : ''}"><strong>Prüfung der Datei</strong><br>
      Konto: ${esc(BANK.meta.konto || 'nicht erkannt')}${BANK.kontoOk === false ? ' – <strong class="bank-rot">nicht dein Geschäftskonto (' + esc(mein) + ')!</strong>' : BANK.kontoOk ? ' ✔ Geschäftskonto' : ''}<br>
      Zeitraum: ${BANK.meta.von ? dmy(BANK.meta.von) + ' bis ' + dmy(BANK.meta.bis) : 'unbekannt'} · ${BANK.umsaetze.length} Buchungen<br>
      ${BANK.doppelt ? '<strong class="bank-rot">Diese Datei wurde bereits am ' + dmy(BANK.doppelt) + ' importiert.</strong>' : BANK.ueberlappt ? 'Hinweis: Der Zeitraum überschneidet sich mit einem früheren Import (' + esc(BANK.ueberlappt) + '). Doppelte Zahlungen nicht zweimal verbuchen.' : '✔ Neue Datei, noch nicht importiert.'}
      ${!BANK.abgelegt && !BANK.doppelt ? `<div class="knoepfe"><button type="button" class="knopf haupt" id="bk-ok" ${schreiben ? '' : 'disabled title="Datenbank nur zum Lesen geöffnet"'}>Import bestätigen und ablegen</button></div>` : BANK.abgelegt ? '<br>✔ Im Ablageordner unter „Kontoauszüge“ abgelegt und in der Datenbank vermerkt.' : ''}</div>` : ''}
    <details class="bank-hilfe"><summary>So holst du den Kontoauszug aus dem Online-Banking</summary><ol class="blass">
      <li>Im Online-Banking das <strong>Geschäftskonto</strong> öffnen → Umsätze → Zeitraum wählen (am besten immer einen ganzen Monat).</li>
      <li>Exportieren als <strong>CSV-CAMT V2</strong> (bei der Sparkasse so genannt) oder <strong>CAMT.053</strong>. Nicht „PDF“ – das kann Kontor nicht lesen.</li>
      <li>Die Datei landet im Download-Ordner. Hier auf „Kontoauszug öffnen“ klicken und sie auswählen.</li>
      <li>Kontor prüft Konto, Zeitraum und ob die Datei schon einmal importiert wurde. Erst dann bestätigen.</li></ol></details></div>
  ${zeilen.length ? `<div class="karte tabellenrahmen"><table class="liste"><thead><tr><th>Datum</th><th>Zahler / Verwendungszweck</th><th class="zahl">Betrag</th><th>Rechnung</th><th></th></tr></thead><tbody>
    ${zeilen.map((z, k) => `<tr><td>${dmy(z.u.datum)}</td><td>${esc(z.u.name)}<br><span class="blass">${esc(z.u.zweck.slice(0, 140))}</span></td><td class="zahl">${eur(z.u.betrag)}</td>
      <td>${z.m ? `<strong>${esc(z.m.inv.nr)}</strong><br><span class="blass">${esc(z.m.grund)}${z.m.art === 'abschlag' ? ' · monatlicher Abschlag' : z.m.art === 'teil' ? ' · Teilbetrag' : ''}</span>` : '<span class="blass">keine eindeutige Rechnung</span>'}</td>
      <td>${z.m && z.m.art === 'voll' && schreiben ? `<button type="button" class="knopf" data-bk="${k}">Als bezahlt markieren</button>` : ''}</td></tr>`).join('')}
  </tbody></table></div>` : ''}
  <div class="karte"><h2 class="unter">Direkte Bankanbindung</h2><p class="blass">Vorbereitet: Der Abgleich arbeitet mit dem Standardformat CAMT, das alle deutschen Banken liefern. Eine automatische Abfrage direkt bei der Bank (FinTS/HBCI oder PSD2-Schnittstelle) kann später daran angeschlossen werden; dafür sind die Freischaltung des Online-Bankings für Fremdsoftware und – je nach Weg – ein zugelassener Kontoinformationsdienst nötig. Die Zuordnung zu den Rechnungen bleibt dieselbe.</p></div>`;

  el.querySelector('#bk-f').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const t = dekodieren(await f.arrayBuffer());
      const U = bankParse(t); const meta = bankMeta(t, U); const hash = await sha256hex(t);
      const m = mein.toUpperCase();
      BANK = { umsaetze: U, datei: f.name, text: t, meta, hash, kontoOk: meta.konto && m ? meta.konto.toUpperCase() === m : null };
      try {
        const r = await db.abfrage("select to_char(importiert_am,'YYYY-MM-DD') am from rechnung.kontoauszuege where hash = $1", [hash]); if (r[0]) BANK.doppelt = r[0].am;
        if (meta.von) { const o = await db.abfrage("select datei, to_char(von,'DD.MM.YYYY')||'–'||to_char(bis,'DD.MM.YYYY') z from rechnung.kontoauszuege where von <= $1 and bis >= $2 limit 1", [meta.bis, meta.von]); if (o[0]) BANK.ueberlappt = o[0].z; }
      } catch (e) { /* Prüfung ist Zusatz */ }
      BANK.fehler = BANK.kontoOk === false || !!BANK.doppelt; zeigen(el);
    } catch (e) { meldung(fehlertext(e), true); }
  };
  const ok = el.querySelector('#bk-ok');
  if (ok) ok.onclick = async () => {
    if (BANK.kontoOk === false && !await frage('Anderes Konto', 'Die Datei stammt nicht von deinem Geschäftskonto. Trotzdem importieren?', { ja: 'Trotzdem', gefahr: true })) return;
    try {
      const M = BANK.meta, ein = BANK.umsaetze.filter(u => u.betrag > 0).length;
      await db.abfrage('insert into rechnung.kontoauszuege(hash, datei, konto, von, bis, anzahl, eingaenge) values ($1,$2,$3,$4,$5,$6,$7) on conflict (hash) do nothing',
        [BANK.hash, BANK.datei, M.konto || '', M.von || null, M.bis || null, BANK.umsaetze.length, ein]);
      await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Kontoauszug importiert', '', JSON.stringify({ datei: BANK.datei, konto: M.konto, von: M.von, bis: M.bis, buchungen: BANK.umsaetze.length })]);
      const ext = /\.xml$/i.test(BANK.datei) ? '.xml' : '.csv';
      await window.kontor.ablage.schreiben('Kontoauszüge/Kontoauszug ' + (M.von || heute()) + ' bis ' + (M.bis || heute()) + ext, BANK.text);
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
