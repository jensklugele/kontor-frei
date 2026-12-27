// Startseite (Cockpit wie 2.2.4): Begrüßung, Schnellzugriff, Kacheln, Uhr, Arbeitszeit, Zu erledigen, Zahlungseingänge, Kalender, Zuletzt bearbeitet, Meilensteine.
// Übersicht: vier Kacheln wie in 2.2.1, direkt darunter die Karte „Erwartete Zahlungseingänge“ (Modul unter bereiche/auswertung/zahlungseingaenge).
// Datenquelle: die echte Datenbank, sobald sie Rechnungen enthält – vorher erfundene Beispieldaten.
import './start.css';
import { gruss } from './cockpit-kern.js';
import { kacheln } from '../auswertung/zahlungseingaenge/rechnen.js';
import { sicht, beiSicht } from '../../kern/sicht.js';
import { zahlungseingaengeAnbringen } from '../auswertung/zahlungseingaenge/karte.js';
import { abfrage } from '../../kern/speicher.js';
import { quelle } from '../../daten/quelle.js';
import { konsoleDa } from '../../kern/konsole.js';
const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
let QUELLE = null;   // bleibt beim Wechsel der Bereiche erhalten
let AKTIV = null, NAME = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default {
  id: 'start',
  titel: 'Startseite',
  symbol: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  inhalt: 'Übersicht: Kacheln, erwartete Zahlungseingänge, Schnellzugriff, Kalender',
  async zeigen(el, info) {
    if (AKTIV) { AKTIV.forEach(f => f()); AKTIV = null; }
    const ziel = location.hash;
    QUELLE = await quelle();
    if (location.hash !== ziel) return;   // inzwischen anderer Bereich gewählt
    const nameHolen = abfrage("select doc->>'inhaber' as i from rechnung.firma where id = 1").then(r => String((r[0] || {}).i || '').trim().split(/\s+/)[0] || '').catch(() => '');
    nameHolen.then(n => { NAME = n; }); const firmaName = NAME ?? await nameHolen;
    if (location.hash !== ziel && location.hash !== '') return;
    const jetzt = new Date();
    el.innerHTML = `<div class="st-gitter"><div class="st-haupt"><div class="st-kopf"><div class="st-kopf-raster"><div class="st-gruss"><h1>${gruss(jetzt.getHours())}${firmaName ? ', ' + esc(firmaName) : ''}</h1><p class="blass st-datum">${esc(jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p></div>
        <div class="st-system" role="group" aria-label="Sichern, sperren, beenden"><button type="button" class="medknopf nur-symbol" id="st-sichern" aria-label="Daten sichern" title="Daten sichern – Server, dieser PC und GoBD-Prüfung"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/></svg></button><button type="button" class="medknopf nur-symbol" id="st-sperren" aria-label="Bildschirm sperren" title="Bildschirm sperren – weiter geht es nur mit deiner PIN"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"/></svg></button><button type="button" class="medknopf nur-symbol st-aus" id="st-aus" aria-label="Sichern und Kontor beenden" title="Erst alles sichern, dann Kontor beenden"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/></svg></button></div>
        <div class="st-leiste" role="group" aria-label="Entdecken und Helfer"><button type="button" class="medknopf mit-symbol" id="st-med" title="Meilensteine ansehen"><svg viewBox="0 0 24 24" aria-hidden="true" class="sym"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3 3 0 0 0 7 10.5M17 6h3v1.5a3 3 0 0 1-3 3M12 14v4M8.5 20.5h7M10 18h4"/></svg>Meilensteine<span class="medneu" id="st-medneu" hidden></span></button><button type="button" class="medknopf mit-symbol intro-knopf" id="st-intro" title="Das Kontor-Intro mit Ton ansehen"><svg viewBox="0 0 24 24" aria-hidden="true" class="sym"><circle cx="12" cy="12" r="9"/><path d="M10 8.6v6.8l5.4-3.4z" class="voll"/></svg>Intro anschauen</button><button type="button" class="medknopf mit-symbol" id="st-kann" title="Die Stärken von Kontor"><svg viewBox="0 0 24 24" aria-hidden="true" class="sym"><path d="M12 3l2.1 5.4 5.7.4-4.4 3.7 1.4 5.6L12 15l-4.8 3.1 1.4-5.6-4.4-3.7 5.7-.4z"/></svg>Was kann Kontor?</button><button type="button" class="medknopf mit-symbol" id="st-medien" aria-pressed="false" title="Videos und Podcasts öffnen oder schließen"><svg viewBox="0 0 24 24" aria-hidden="true" class="sym-medien"><rect x="2.5" y="4.5" width="19" height="15" rx="4.2"/><path d="M10.2 9.1v5.8l5-2.9z" class="voll"/></svg>Medien</button><button type="button" class="medknopf mit-symbol" id="st-rechner" aria-pressed="false" title="Taschenrechner öffnen oder schließen"><svg viewBox="0 0 24 24" aria-hidden="true" class="sym-rechner"><rect x="4.5" y="2.5" width="15" height="19" rx="3"/><rect x="7.5" y="5.5" width="9" height="3.5" rx="1"/><path d="M8.4 12.6h.01M12 12.6h.01M15.6 12.6h.01M8.4 16.2h.01M12 16.2h.01M15.6 16.2h.01" class="punkte"/></svg>Rechner</button></div></div></div>
      ${QUELLE.art === 'beispiel' ? `<p class="beispielhinweis klein" role="note"><b>Beispieldaten</b> – in der verbundenen Datenbank sind noch keine Rechnungen. Abhaken und Rückgängig kannst du hier gefahrlos ausprobieren.</p>` : ''}
      <div class="werkbank" role="group" aria-label="Schnellzugriff">
        <div class="wb-gruppe" role="group" aria-label="Arbeiten"><button type="button" class="wb-knopf" id="st-druck" title="Alle versendeten, noch nicht gedruckten Rechnungen drucken"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/></svg><span>Drucken</span></button><button type="button" class="wb-knopf" id="st-mahn" title="Mahnungen"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg><span>Mahnungen</span></button><button type="button" class="wb-knopf" id="st-bank" title="Kontoauszug abgleichen"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18M12 3l9 5H3z"/></svg><span>Kontoauszug</span></button><button type="button" class="wb-knopf" id="st-stb" title="Unterlagen für den Steuerberater"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16v13H4zM9 7V4h6v3M4 12h16"/></svg><span>Steuerberater</span></button><button type="button" class="wb-knopf" id="st-csv" title="Tabellen für den Steuerberater ansehen (Ausgangsbuch, Zahlungen, offene Posten). Den Kontoauszug liest du unter „Bank“ ein."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4h16v16H4zM4 9h16M4 14.5h16M10 9v11"/></svg><span>Steuer-CSV</span></button><button type="button" class="wb-knopf" id="st-archiv" title="Dateiarchiv: Monatspakete und alle Rechnungen in Nummernfolge"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/></svg><span>Dateiarchiv</span></button><button type="button" class="wb-knopf" id="st-notizen" title="Arbeitsnotizen öffnen oder schließen – was noch abgerechnet werden muss"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h4"/></svg><span>Arbeitsnotizen</span></button></div>
        </div>
      <div class="kacheln" id="st-kacheln" aria-live="polite"></div>
      <div class="st-reihe"><div class="karte st-uhr" id="st-uhr"></div><div class="karte st-az" id="st-az"></div><div class="karte st-erledigen" id="st-erledigen"><h2 class="unter">Zu erledigen</h2><p class="blass">Wird geladen …</p></div></div>
      <div id="st-zahlungen"></div>
      <div class="karte" id="st-kalender"></div>
      <div class="karte" id="st-zuletzt"></div></div>
      ${konsoleDa() ? '' : `<div class="st-mb-platz" id="st-mb-platz"><aside class="karte st-monatsblick" id="st-monatsblick" aria-label="Monatsblick"><h2 class="unter">Monatsblick</h2><p class="blass">Wird geladen …</p></aside></div>`}</div>`;
    if (document.documentElement.classList.contains('horizont')) import('../../kern/horizont.js').then(m => m.heldAnbringen(el.querySelector('.st-kopf'))).catch(() => {});
    el.querySelector('#st-kann').onclick = () => import('../../kern/staerken.js').then(m => m.staerkenZeigen());
    el.querySelector('#st-intro').onclick = () => import('../../kern/staerken.js').then(m => m.filmZeigen());
    import('../../kern/medien.js').then(m => { const k = el.querySelector('#st-medien'); const stand = () => { k.classList.toggle('an', m.medienOffen()); k.setAttribute('aria-pressed', m.medienOffen()); }; stand(); k.onclick = async () => { if (m.medienOffen()) await m.medienSchliessen(); else m.medienOeffnen(); stand(); }; }).catch(() => {});
    import('../../kern/rechner.js').then(m => { const k = el.querySelector('#st-rechner'); m.rechnerKnopf(); k.onclick = async () => { const r = document.getElementById('rechner'); if (r && !r.hidden) await m.rechnerSchliessen(); else m.rechnerOeffnen(); }; }).catch(() => {});
    const si = el.querySelector('#st-sichern');
    si.onclick = () => import('../sicherung/allessichern.js').then(m => m.allesSichern({ von: si }));
    const sp = el.querySelector('#st-sperren');
    if (sp) sp.onclick = () => import('../../kern/sperrbild.js').then(m => m.sperren()).catch(() => {});
    import('../../kern/spickzettel.js').then(m => { m.spickzettelKnopf();
      const w = el.querySelector('#st-notizen'); if (w) w.onclick = () => m.spickzettelGross();
    }).catch(() => {});
    el.querySelector('#st-stb').onclick = () => import('../steuerberater/index.js').then(m => m.stbDialog());
    import('../steuerberater/ansicht.js').then(m => { const k = el.querySelector('#st-csv'); if (k) m.csvKnopf(k); }).catch(() => {});
    el.querySelector('#st-archiv').onclick = () => { location.hash = '#dateiarchiv'; };
    el.querySelector('#st-mahn').onclick = () => { location.hash = '#mahnungen'; };
    el.querySelector('#st-bank').onclick = () => { location.hash = '#bank'; };
    el.querySelector('#st-aus').onclick = () => import('../sicherung/allessichern.js').then(m => m.allesSichern({ aus: true }));
    /* Geld, das wirklich hereinkommt (Forderungen, Bezahlt, erwartete Eingänge), steht immer brutto da, egal was oben gewählt ist. */
    const kachelnZeichnen = async () => {
      const k = kacheln(await QUELLE.rechnungen(), { heute: QUELLE.heute(), standardZiel: QUELLE.standardZiel });
      const box = el.querySelector('#st-kacheln'); if (!box) return;
      const ueb = k.ueberfaellig || { anzahl: 0 };
      box.innerHTML = [
        ['Offene Forderungen', EUR.format(k.offeneForderungen.summe),
          `${k.offeneForderungen.anzahl} Rechnungen · brutto${ueb.anzahl ? ` · ${ueb.anzahl}\u00a0überfällig` : ''}`, 'unbezahlt', 'rot' + (ueb.anzahl ? ' dringend' : k.offeneForderungen.anzahl ? '' : ' nichts')],
        ['Entwürfe', k.entwuerfe.anzahl, 'noch nicht festgeschrieben', 'entwurf', 'gelb'],
        ['Noch nicht verschickt', k.nichtVersendet.anzahl, 'fertig, nicht versendet', 'offen', 'lila'],
        [`Bezahlt ${k.bezahlt.jahr}`, EUR.format(k.bezahlt.summe), `${k.bezahlt.anzahl} Rechnungen · brutto`, 'bezahlt', 'gruen']
      ].map(([t, w, n, f, farbe]) => `<button type="button" class="kachel klickbar leuchtet ${farbe}" data-status="${f}" aria-label="${t}: ${w} – Liste öffnen"><span class="kachel-t">${t}</span><span class="kachel-w">${w}</span><span class="klein">${n}</span></button>`).join('');
      /* Offene Forderungen: Gesamtsumme, darunter je Jahr eine eigene Zeile. Die Kachel ist hier nur der Rahmen, klickbar sind Kopf und Zeilen. */
      const erste = box.querySelector('[data-status="unbezahlt"]'), rahmen = document.createElement('div');
      rahmen.className = erste.className.replace(' klickbar', '') + ' mit-jahren'; erste.className = 'kachel-kopf'; erste.replaceWith(rahmen);
      rahmen.append(erste); rahmen.insertAdjacentHTML('beforeend', `<div class="kachel-jahre" role="group" aria-label="Offene Forderungen nach Jahr, brutto">${k.offeneForderungen.jahre.map(j => { const name = (j.bis ? 'bis ' : 'für ') + j.jahr, w = EUR.format(j.summe);
        return `<button type="button" data-leistung="${(j.bis ? '-' : '') + j.jahr}" class="${j.anzahl ? '' : 'leer'}" title="${j.anzahl ? `${j.anzahl} ${j.anzahl === 1 ? 'Rechnung' : 'Rechnungen'}, brutto` : 'Alles bezahlt'}" aria-label="${name}: ${w} brutto, ${j.anzahl} ${j.anzahl === 1 ? 'Rechnung' : 'Rechnungen'} offen – Liste öffnen"><span>${name}</span><span>${j.anzahl ? '' : '✓ '}${w}</span></button>`; }).join('')}</div>`);
      rahmen.querySelectorAll('[data-leistung]').forEach(b => { b.onclick = () => import('../rechnungen/index.js').then(m => m.listeZeigen({ status: 'unbezahlt', leistung: b.dataset.leistung })); });
      box.querySelectorAll('button[data-status]').forEach(b => { b.onclick = () => import('../rechnungen/index.js').then(m => m.listeZeigen({ status: b.dataset.status })); });
    };
    import('./kalender.js').then(async m => { let ort = ''; try { ort = ((await abfrage('select doc from rechnung.firma where id = 1'))[0] || {}).doc?.ort || ''; } catch (e) { /* ohne Firma */ } const b = el.querySelector('#st-kalender'); if (b) m.kalenderKarte(b, { ort }); }).catch(() => {});
    const zahlkarte = zahlungseingaengeAnbringen(el.querySelector('#st-zahlungen'), QUELLE);
    const abmelden = QUELLE.abonnieren(kachelnZeichnen);
    kachelnZeichnen();
    AKTIV = [() => zahlkarte.entfernen(), abmelden];
    import('./monatsblick.js').then(m => { const b = el.querySelector('#st-monatsblick'); if (b && AKTIV) AKTIV.push(m.monatsblickAnbringen(b, QUELLE)); }).catch(() => {});
    const C = await import('./cockpit.js');
    if (!el.querySelector('#st-uhr')) return;
    AKTIV.push(C.uhrAnbringen(el.querySelector('#st-uhr')));
    if (QUELLE.art !== 'beispiel') {
      AKTIV.push(C.arbeitszeitAnbringen(el.querySelector('#st-az')));
      el.querySelector('#st-med').onclick = () => C.meilensteine();
      const R = await import('../rechnungen/index.js');
      el.querySelector('#st-druck').onclick = () => R.sammelDruckStart();
      try {
        const d = await C.datenLaden(); let druck = 0; try { druck = R.sammelOffen(d).length; } catch (e) { /* ohne */ }
        const er = el.querySelector('#st-erledigen'); if (!er) return;
        er.innerHTML = C.erledigenHtml(d, druck);
        er.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => R.listeZeigen({ status: b.dataset.f }); });
        const dk = er.querySelector('[data-druck]'); if (dk) dk.onclick = () => R.sammelDruckStart();
        const zl = el.querySelector('#st-zuletzt');
        const zuletztZeichnen = () => { zl.innerHTML = C.zuletztHtml(d, sicht());
        zl.querySelectorAll('tr[data-nr]').forEach(tr => { const auf = () => R.rechnungOeffnen(tr.dataset.nr); tr.onclick = auf; tr.onkeydown = ev => { if (ev.key === 'Enter') auf(); }; }); };
        zuletztZeichnen(); beiSicht(zl, zuletztZeichnen);
        const n = C.medaillenPruefen(d); const b = el.querySelector('#st-medneu'); if (b && n) { b.hidden = false; b.textContent = String(n); }
      } catch (e) { const er = el.querySelector('#st-erledigen'); if (er) er.innerHTML = '<h2 class="unter">Zu erledigen</h2><p class="hinweiszeile">' + esc(String(e.message || e)) + '</p>'; }
    } else {
      el.querySelector('#st-az').innerHTML = '<span class="blass">Arbeitszeit</span><p class="blass">Erscheint, sobald Rechnungen in der Datenbank sind.</p>';
      el.querySelector('#st-erledigen').innerHTML = '<h2 class="unter">Zu erledigen</h2><p class="blass">Noch nichts.</p>';
      el.querySelector('#st-zuletzt').hidden = true; el.querySelector('#st-med').hidden = true; el.querySelector('#st-druck').hidden = true;
    }
  }
};
