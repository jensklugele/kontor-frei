/* Kontor – Karte „Erwartete Zahlungseingänge“ (Oberfläche).
   JK Soft · Jens Kutzscher, Leipzig · Apache 2.0
   Eigenes Modul im Bereich Übersicht/Auswertung. Rechnet nichts selbst – alles kommt aus rechnen.js. */
import './karte.css';
import { erwartet, zuletzt, offenVon, ZEITRAEUME, STANDARD_ZEITRAUM, LISTENFILTER, tageZwischen } from './rechnen.js';

const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eur = x => EUR.format(Number(x || 0));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = iso => new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
const dm = iso => D(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const dmy = iso => D(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const wtag = iso => D(iso).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const lang = iso => D(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STATUS = { offen: 'offen', bezahlt: 'bezahlt', ueberfaellig: 'überfällig' };
const HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

let laufendeNr = 0;

export function zahlungseingaengeAnbringen(el, quelle) {
  const id = 'ze' + (++laufendeNr);
  const Z = { zeitraum: STANDARD_ZEITRAUM, filter: 'zehn', jahresrechnungen: false, tag: null, offenBei: null, bestand: [], angezeigt: 0 };

  el.innerHTML = `
  <section class="karte zahlkarte" aria-labelledby="${id}-t">
    <header class="zk-kopf">
      <div>
        <h2 id="${id}-t">Erwartete Zahlungseingänge</h2>
        <p class="klein" id="${id}-bis"></p>
      </div>
      <div class="segment" role="group" aria-label="Zeitraum">
        <span class="segment-schieber" aria-hidden="true"></span>
        ${ZEITRAEUME.map(t => `<button type="button" data-zeitraum="${t}">${t} Tage</button>`).join('')}
      </div>
    </header>
    <div class="zk-summe">
      <output class="zk-betrag" id="${id}-summe" aria-live="polite">–</output>
      <p class="zk-unter" id="${id}-unter"></p>
    </div>
    <div class="zk-leiste" id="${id}-leiste"></div>
    <div class="zk-tag" id="${id}-tag" hidden></div>
    <p class="zk-hinweis klein" id="${id}-hinweis"></p>

    <div class="zk-liste">
      <div class="zk-liste-kopf">
        <h3>Zuletzt geschrieben</h3>
        <div class="chips" role="group" aria-label="Rechnungen anzeigen">
          ${LISTENFILTER.map(f => `<button type="button" class="chip" data-filter="${f.id}">${f.titel}</button>`).join('')}
        </div>
        <label class="zk-schalter klein"><input type="checkbox" id="${id}-jr"> Jahresrechnungen einblenden</label>
      </div>
      <div class="zk-tabelle" role="table" aria-label="Zuletzt geschriebene Rechnungen">
        <div class="zk-zeile zk-th" role="row">
          <span role="columnheader">Datum</span><span role="columnheader">Rechnung</span><span role="columnheader">Kunde</span>
          <span role="columnheader" class="re">Brutto</span><span role="columnheader">Fällig</span><span role="columnheader">Status</span>
          <span role="columnheader"><span class="unsichtbar">Zahlung</span></span>
        </div>
        <div id="${id}-zeilen" role="rowgroup"></div>
      </div>
      <p class="zk-gesamt" id="${id}-gesamt"></p>
    </div>
    <p class="unsichtbar" id="${id}-meldung" role="status" aria-live="polite"></p>
  </section>`;

  const $ = s => el.querySelector(s);
  const karte = $('.zahlkarte');

  /* ---------- Zeitraum-Umschalter mit gleitendem Schieber ---------- */
  function segmentSetzen() {
    karte.querySelectorAll('[data-zeitraum]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.zeitraum) === Z.zeitraum)));
    const aktiv = karte.querySelector(`[data-zeitraum="${Z.zeitraum}"]`);
    const s = karte.querySelector('.segment-schieber');
    if (aktiv && s) { s.style.width = aktiv.offsetWidth + 'px'; s.style.transform = `translateX(${aktiv.offsetLeft - 3}px)`; }
  }
  karte.querySelector('.segment').addEventListener('click', e => {
    const b = e.target.closest('[data-zeitraum]'); if (!b) return;
    Z.zeitraum = Number(b.dataset.zeitraum); Z.tag = null; zeichnen();
  });

  /* ---------- Summe mit ruhiger Zähl-Animation ---------- */
  let animation;
  function betragZeigen(ziel) {
    const o = $(`#${id}-summe`);
    const start = Z.angezeigt; Z.angezeigt = ziel;
    cancelAnimationFrame(animation);
    if (ruhig() || start === ziel) { o.textContent = eur(ziel); return; }
    const t0 = performance.now(), dauer = 520;
    const schritt = t => {
      const p = Math.min(1, (t - t0) / dauer), k = 1 - Math.pow(1 - p, 3);
      o.textContent = eur(Math.round((start + (ziel - start) * k) * 100) / 100);
      if (p < 1) animation = requestAnimationFrame(schritt);
    };
    animation = requestAnimationFrame(schritt);
  }

  /* ---------- Säulen: jeder Tag eine Säule, die Höhe ist der Betrag ---------- */
  const rund = x => Math.round(x).toLocaleString('de-DE') + ' €';
  function leisteZeichnen(e) {
    const max = Math.max(...e.tage.map(t => t.summe), 1), viele = e.zeitraum > 14;
    const leiste = $(`#${id}-leiste`); leiste.className = 'zk-leiste z' + e.zeitraum;
    leiste.innerHTML = `${e.anzahl ? '<p class="zk-lesehilfe klein">Jede Säule ist ein Tag. Je höher, desto mehr Geld ist an dem Tag fällig. Antippen zeigt die Rechnungen.</p>' : ''}
      <ol class="zk-tage">${e.tage.map((t, i) => {
      const wt = D(t.datum).getUTCDay(), da = t.rechnungen.length > 0, hoch = da ? Math.max(5, Math.round(t.summe / max * 100)) : 0;
      const zeigt = i === 0 || !viele || (wt === 1 && i > 2), n = t.rechnungen.length + (t.rechnungen.length === 1 ? ' Rechnung' : ' Rechnungen');
      const kopf = `<span class="zk-datum${zeigt ? '' : ' leer'}" aria-hidden="true"><b>${i === 0 ? 'Heute' : D(t.datum).toLocaleDateString('de-DE', { weekday: 'short', timeZone: 'UTC' })}</b><span>${dm(t.datum)}</span></span>`;
      const saeule = da
        ? `<button type="button" class="zk-saeule" data-tag="${t.datum}" aria-pressed="${Z.tag === t.datum}" data-hoch="${hoch}" data-nr="${i}"
             aria-label="${esc(lang(t.datum))}: ${n} fällig, ${esc(eur(t.summe))}" title="${esc(wtag(t.datum))}: ${esc(eur(t.summe))}, ${n}"><span class="zk-wert${t.summe === max ? ' groesste' : ''}">${esc(rund(t.summe))}</span><span class="zk-balken"></span></button>` : '';
      return `<li class="${wt === 0 || wt === 6 ? 'we' : ''}${i === 0 ? ' heute' : ''}"><div class="zk-feld">${saeule}</div>${kopf}</li>`;
    }).join('')}</ol>`;
    leiste.querySelectorAll('.zk-saeule').forEach(b => { b.style.setProperty('--hoch', b.dataset.hoch + '%'); b.style.setProperty('--nr', b.dataset.nr); });
    tagZeigen(e);
  }
  function tagZeigen(e) {
    const box = $(`#${id}-tag`);
    const t = Z.tag && e.tage.find(x => x.datum === Z.tag);
    if (!t || !t.rechnungen.length) { box.hidden = true; box.classList.remove('ein'); return; }
    box.innerHTML = `<p class="zk-tag-kopf"><b>${esc(lang(t.datum))}</b><span>${t.rechnungen.length} ${t.rechnungen.length === 1 ? 'Rechnung' : 'Rechnungen'} · ${esc(eur(t.summe))}</span></p>
      <ul>${t.rechnungen.map(r => `<li><span class="nr">${esc(r.nr)}</span><span class="kd">${esc(r.kunde)}</span><span class="re">${esc(eur(offenVon(r)))}${r.gezahlt ? ' Rest' : ''}</span></li>`).join('')}</ul>`;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('ein'));
  }
  $(`#${id}-leiste`).addEventListener('click', e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    Z.tag = Z.tag === b.dataset.tag ? null : b.dataset.tag;
    $(`#${id}-leiste`).querySelectorAll('[data-tag]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tag === Z.tag)));
    tagZeigen(erwartet(Z.bestand, { heute: quelle.heute(), tage: Z.zeitraum, standardZiel: quelle.standardZiel }));
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && Z.tag) { Z.tag = null; zeichnen(); } });

  /* ---------- Liste ---------- */
  function listeZeichnen() {
    const heute = quelle.heute();
    const z = zuletzt(Z.bestand, { heute, filter: Z.filter, mitJahresrechnungen: Z.jahresrechnungen, standardZiel: quelle.standardZiel });
    karte.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === Z.filter)));
    $(`#${id}-zeilen`).innerHTML = z.zeilen.length ? z.zeilen.map(r => {
      const bezahlt = r.zahlStatus === 'bezahlt';
      const ueber = r.zahlStatus === 'ueberfaellig';
      const seit = ueber ? ` · seit ${tageZwischen(r.faelligAm, heute)} Tg.` : '';
      const offen = Z.offenBei === r.nr;
      return `<div class="zk-zeile ${r.zahlStatus}${offen ? ' fragt' : ''}" role="row" data-nr="${esc(r.nr)}">
        <span role="cell" class="dat">${esc(dmy(String(r.festgeschriebenAm || r.datum)))}</span>
        <span role="cell" class="nr">${esc(r.nr)}</span>
        <span role="cell" class="kd">${esc(r.kunde)}</span>
        <span role="cell" class="re betrag">${esc(eur(r.brutto))}${!bezahlt && r.gezahlt ? `<span class="klein rest">Rest ${esc(eur(offenVon(r)))}</span>` : ''}</span>
        <span role="cell" class="fae"><span class="etikett">Fällig </span>${r.faelligAm ? esc(dmy(r.faelligAm)) : '–'}</span>
        <span role="cell" class="st"><span class="pille ${r.zahlStatus}">${STATUS[r.zahlStatus]}${esc(seit)}</span>${bezahlt && r.bezahltAm ? `<span class="klein am">am ${esc(dmy(r.bezahltAm))}</span>` : ''}</span>
        <span role="cell" class="akt">${quelle.nurLesen ? '' : bezahlt
          ? `<button type="button" class="leise" data-zurueck="${esc(r.nr)}">Rückgängig</button>`
          : `<button type="button" class="haken" data-bezahlt="${esc(r.nr)}" aria-expanded="${offen}" aria-label="Rechnung ${esc(r.nr)} als bezahlt abhaken">${HAKEN}<span>Bezahlt</span></button>`}</span>
        ${offen ? `<form class="zk-frage" data-form="${esc(r.nr)}">
            <label>Zahlungseingang am <input type="date" name="am" value="${heute}" max="${heute}" required></label>
            <button type="submit" class="primaer">Als bezahlt abhaken</button>
            <button type="button" class="leise" data-abbrechen>Abbrechen</button>
          </form>` : ''}
      </div>`;
    }).join('') : `<p class="zk-leer klein">Keine Rechnungen in diesem Zeitraum.</p>`;
    $(`#${id}-gesamt`).innerHTML = (z.anzahl
      ? `<span>Von ${z.anzahl === 1 ? 'dieser Rechnung' : 'diesen ' + z.anzahl + ' Rechnungen'} (zusammen ${esc(eur(z.summe))}):</span><span class="zk-teile"><span>schon bezahlt <b class="bezahlt">${esc(eur(z.bezahlt.summe))}</b></span><span>noch offen <b class="offen">${esc(eur(z.offen.summe))}</b></span></span>` : '')
      + (quelle.nurLesen ? `<span class="zk-nurlesen">Nur lesen – Abhaken ist bei dieser Verbindung gesperrt.</span>` : '');
    const f = Z.offenBei && el.querySelector(`[data-form="${CSS.escape(Z.offenBei)}"] input`);
    if (f) f.focus();
  }
  karte.querySelector('.chips').addEventListener('click', e => {
    const b = e.target.closest('[data-filter]'); if (!b) return;
    Z.filter = b.dataset.filter; listeZeichnen();
  });
  $(`#${id}-jr`).addEventListener('change', e => { Z.jahresrechnungen = e.target.checked; listeZeichnen(); });

  function melden(text) { const m = $(`#${id}-meldung`); m.textContent = ''; requestAnimationFrame(() => { m.textContent = text; }); }
  async function ausfuehren(fn, erfolg) {
    try { await fn(); melden(erfolg); }
    catch (err) { melden(err.message || String(err)); window.alert(err.message || String(err)); }
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-bezahlt]');
    if (b) { Z.offenBei = Z.offenBei === b.dataset.bezahlt ? null : b.dataset.bezahlt; listeZeichnen(); return; }
    if (e.target.closest('[data-abbrechen]')) {
      const nr = Z.offenBei; Z.offenBei = null; listeZeichnen();
      const k = nr && el.querySelector(`[data-bezahlt="${CSS.escape(nr)}"]`); if (k) k.focus();
      return;
    }
    const z = e.target.closest('[data-zurueck]');
    if (z) { const nr = z.dataset.zurueck; ausfuehren(() => quelle.zahlungZuruecknehmen(nr), `Zahlung für Rechnung ${nr} zurückgenommen.`); }
  });
  el.addEventListener('submit', e => {
    const f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault();
    const nr = f.dataset.form, am = f.elements.am.value;
    Z.offenBei = null;
    ausfuehren(() => quelle.alsBezahlt(nr, am), `Rechnung ${nr} als bezahlt am ${dmy(am)} abgehakt.`);
  });

  /* ---------- Alles neu zeichnen ---------- */
  async function zeichnen() {
    Z.bestand = await quelle.rechnungen();
    const e = erwartet(Z.bestand, { heute: quelle.heute(), tage: Z.zeitraum, standardZiel: quelle.standardZiel });
    if (Z.tag && !e.tage.some(t => t.datum === Z.tag && t.rechnungen.length)) Z.tag = null;
    segmentSetzen();
    $(`#${id}-bis`).textContent = `Fällig bis ${lang(e.bis)}`;
    betragZeigen(e.summe);
    $(`#${id}-unter`).innerHTML = (e.anzahl
      ? `${e.anzahl} ${e.anzahl === 1 ? 'Rechnung wird' : 'Rechnungen werden'} in den nächsten ${e.zeitraum} Tagen fällig · brutto`
      : `In den nächsten ${e.zeitraum} Tagen wird keine Rechnung fällig`)
      + (e.ueberfaellig.anzahl ? ` <span class="pille ueberfaellig">+ ${esc(eur(e.ueberfaellig.summe))} überfällig (${e.ueberfaellig.anzahl})</span>` : '')
      + (e.spaeter.anzahl ? ` <span class="zk-spaeter">Danach kommen noch ${esc(eur(e.spaeter.summe))} (${e.spaeter.anzahl} ${e.spaeter.anzahl === 1 ? 'Rechnung' : 'Rechnungen'}).</span>` : '');
    $(`#${id}-hinweis`).textContent = e.jahresrechnungen.anzahl
      ? `Nicht enthalten: ${e.jahresrechnungen.anzahl} ${e.jahresrechnungen.anzahl === 1 ? 'Jahresrechnung' : 'Jahresrechnungen'} mit monatlichen Abschlägen (zusammen ${eur(e.jahresrechnungen.summe)} brutto).` : '';
    leisteZeichnen(e);
    listeZeichnen();
  }

  const abmelden = quelle.abonnieren ? quelle.abonnieren(zeichnen) : () => {};
  const beiGroesse = new ResizeObserver(segmentSetzen); beiGroesse.observe(karte);
  zeichnen();
  return { aktualisieren: zeichnen, entfernen() { abmelden(); beiGroesse.disconnect(); cancelAnimationFrame(animation); } };
}
