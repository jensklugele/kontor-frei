// Bereich „Sicherung“ – Sicherung auf den PC (Ablageordner), Versandprotokoll, DATEV-Export, Wiederherstellen, Datenquelle.
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { rechnungsdatei } from '../../kern/pdf.js';
import { sicherungsName, huelle, stempel, jahresordner, datevDatei, faellig } from './kern.js';
import { dateiname } from '../rechnungen/kern.js';
import { datenquelleKarte } from './datenquelle.js';

async function gz(u) { const s = new Blob([u]).stream().pipeThrough(new CompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }

/* Sicherung auf den PC in den Ablageordner „Sicherungen“ (Format wie 2.2.4) */
export async function aufPC(still = false) {
  const daten = (await db.abfrage('select rechnung.sicherung() s'))[0].s;
  const u = new TextEncoder().encode(JSON.stringify(huelle(daten)));
  const sha = await window.HMS.sha256(u); const z = await gz(u); const n = sicherungsName();
  const pfad = await window.kontor.ablage.schreiben('Sicherungen/' + n, z);
  try { await db.abfrage('select rechnung.backup_merken($1, $2, $3, $4, $5::jsonb)', ['pc', n, z.length, sha, JSON.stringify({ auto: !!still, rechnungen: daten.rechnungen.length, kunden: daten.kunden.length, protokoll: daten.protokoll.length })]); }
  catch (e) { if (!(await db.status()).nurLesen) throw e; /* nur lesen: Datei liegt trotzdem auf dem PC */ }
  return { pfad, n, bytes: z.length };
}
/* Tagessicherung beim Programmstart */
export async function autoSicherung() {
  try {
    const s = await db.status(); if (!s.bereit || s.nurLesen || s.leer) return;
    const letzte = (await db.abfrage("select max(zeit) z from rechnung.backups where ziel = 'pc'"))[0].z;
    if (faellig(letzte)) { const r = await aufPC(true); meldung('Tagessicherung gespeichert (' + Math.round(r.bytes / 1024) + ' KB)'); }
  } catch (e) { meldung('Automatische Sicherung fehlgeschlagen: ' + fehlertext(e), true); }
}
/* Nach dem Festschreiben: PDF in den Jahresordner, DATEV-Datei des Jahres neu (wie 2.2.4 „lokale Ablage“) */
export async function ablageNachFestschreiben(nr) {
  try {
    const z = (await db.abfrage('select nr, status, jahr, doc, xml, firma_snapshot from rechnung.rechnungen where nr = $1', [nr]))[0]; if (!z) return;
    const firma = (await db.abfrage('select doc from rechnung.firma where id = 1'))[0]?.doc || {};
    const kunde = (await db.abfrage('select doc from rechnung.kunden where kdnr = $1', [String(z.doc.kdnr || '')]))[0]?.doc;
    const inv = { ...z.doc, nr: z.nr, status: z.status };
    const { bytes } = await rechnungsdatei(inv, { firma, firmaBeimFestschreiben: z.firma_snapshot, xmlGespeichert: z.xml, kunde });
    const j = z.jahr || Number(String(inv.datum).slice(0, 4));
    await window.kontor.ablage.schreiben(jahresordner(j) + '/' + dateiname(inv) + '.pdf', bytes);
    await datevAblegen(j, firma);
    const bis = Number(String(inv.bis || '').slice(0, 4)); if (bis && bis !== Number(j)) await datevAblegen(bis, firma);   // Jahresrechnung fürs nächste Jahr (oder ihr Storno)
  } catch (e) { meldung('Ablage nach dem Festschreiben fehlgeschlagen: ' + fehlertext(e), true); }
}
export async function datevDaten(jahr, firma, probe) {
  const liste = (await db.abfrage('select nr, status, art, jahr, doc from rechnung.rechnungen')).map(z => ({ ...z.doc, nr: z.nr, status: z.status, jahr: z.jahr }));
  const kunden = (await db.abfrage('select kdnr, doc from rechnung.kunden')).map(z => ({ kdnr: z.kdnr, debitor: z.doc.debitor }));
  return datevDatei(window.HMS_DATEV, window.HMS.calc, { liste, kunden, firma, jahr, probe });
}
async function datevAblegen(jahr, firma) {
  const f = await datevDaten(jahr, firma, false); if (!f.zeilen) return null;
  const n = f.name.replace('.csv', '_Stand_' + stempel() + '.csv');
  return window.kontor.ablage.schreiben(jahresordner(jahr) + '/' + n, f.bytes);
}

const zeit = v => (v ? new Date(v).toLocaleString('de-DE') : '–');
const STATUSTEXT = { freigegeben: 'wartet', in_arbeit: 'wird gesendet', gesendet: 'gesendet', fehler: 'Fehler' };

export default {
  id: 'sicherung',
  titel: 'Sicherung',
  symbol: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  inhalt: 'Sicherung, Versandprotokoll, DATEV-Export, Datenquelle',
  async zeigen(el) {
    let s, firma, backups, jahre, ablage, mails = null, lokalO = null;
    try {
      [s, firma, backups, jahre, ablage] = await Promise.all([db.status(), db.abfrage('select doc from rechnung.firma where id = 1').then(r => r[0]?.doc || {}),
        db.abfrage('select zeit, ziel, datei, bytes from rechnung.backups order by zeit desc limit 12'), db.abfrage('select distinct jahr from rechnung.rechnungen where jahr is not null order by jahr desc').then(r => r.map(z => String(z.jahr))),
        window.kontor.ablage.ordner()]);
      try { lokalO = await window.kontor.ablage.lokalOrdner(); } catch (e) { lokalO = null; }
      mails = await db.abfrage('select rechnung.mail_liste() l').then(r => r[0].l || []).catch(() => null);
    } catch (e) { el.innerHTML = `<h1>Sicherung &amp; Datenquelle</h1><p class="hinweiszeile">${esc(fehlertext(e))}</p><div class="karte" id="dq-karte"></div>`; datenquelleKarte(el.querySelector('#dq-karte')); return; }
    const o = { ...(window.HMS_DATEV.DEFAULTS || {}), ...(firma.datev || {}) };
    const letztePC = backups.find(b => b.ziel === 'pc');
    let jaKarte = ''; try { jaKarte = await (await import('./jahresabschluss.js')).karte(); } catch (e) { /* optional */ }
    el.innerHTML = `<h1>Sicherung &amp; Datenquelle</h1>
      <div class="karte"><h2 class="unter">Wo deine Daten liegen</h2><dl class="werte">
        <dt>Datenbank</dt><dd>${s.art === 'server' ? 'Mit Server' : 'Lokal auf diesem Rechner'} – ${esc(s.beschreibung || '')} – <span class="${s.bereit ? 'gut' : 'warnung'}">${esc(s.meldung || '')}</span>${s.nurLesen ? ' · nur lesen' : ''}</dd>
        <dt>Ablageordner</dt><dd>${esc(ablage.ordner)}<br><span class="blass">Hier liegen die Rechnungs-PDFs je Jahr, die DATEV-Dateien und die Sicherungen.</span></dd>
        ${s.art === 'server' && lokalO ? `<dt>Lokal (ohne Internet)</dt><dd>${esc(lokalO.ordner)}<br><span class="blass">Kopie aller Daten für unterwegs. Kontor hält sie selbst aktuell${lokalO.lokal && lokalO.lokal.stand ? ' – Stand ' + esc(zeit(lokalO.lokal.stand)) : ''}. Keine Sicherung.</span></dd>` : ''}
      </dl><div class="knoepfe"><button type="button" class="knopf" id="a-oeffnen">Ordner öffnen</button><button type="button" class="knopf" id="a-waehlen">Ablageordner ändern …</button>${s.art === 'server' && lokalO ? '<button type="button" class="knopf" id="l-waehlen">Lokal-Ordner ändern …</button>' : ''}</div></div>
      <div class="karte"><h2 class="unter">Sicherung</h2>
        <p>Letzte Sicherung auf diesem PC: ${letztePC ? esc(zeit(letztePC.zeit) + ' · ' + letztePC.datei + ' · ' + Math.round((letztePC.bytes || 0) / 1024) + ' KB') : 'noch nie'}</p>
        <div class="knoepfe"><button type="button" class="knopf haupt" id="s-pc" ${s.leer ? 'disabled' : ''}>Jetzt auf diesem PC sichern</button></div>
        <p class="blass">Die Sicherung enthält alles: Firmendaten, Kunden, Produkte, alle Rechnungen mit E-Rechnungs-XML und Prüfsummen, das komplette Protokoll, Jahresabschlüsse, Kontoauszug-Vermerke und Arbeitszeiten. Kontor sichert außerdem einmal täglich beim Start automatisch. Die nächtliche Sicherung auf deinem Kontor-Server läuft unabhängig davon weiter.</p>
        ${backups.length ? `<details><summary>Letzte Sicherungen</summary><ul>${backups.map(b => `<li>${esc(zeit(b.zeit))} – ${esc(b.ziel)} – ${esc(b.datei || '')}</li>`).join('')}</ul></details>` : ''}</div>
      <div class="karte"><h2 class="unter">Alles auf einmal sichern</h2><p class="blass">Ein Klick: verschlüsselte Kopie auf deinem Kontor-Server in Berlin (falls eingerichtet), eine Kopie auf diesem Rechner (Ordner „Sicherungen“) und die GoBD-Prüfung. Beim Schließen von Kontor – auch mit dem Kreuz oben rechts – wird immer zuerst gesichert.</p><div class="knoepfe"><button type="button" class="knopf haupt" id="s-alles">Jetzt alles sichern</button></div></div>
      <div class="karte" id="s-server"></div>
      ${jaKarte}
      <div class="karte"><h2 class="unter">Versandprotokoll (E-Mail über IONOS)</h2>
        ${mails === null ? '<p class="blass">Im lokalen Betrieb gibt es noch keinen E-Mail-Versand.</p>' : mails.length ? `<div class="tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Zeit</th><th scope="col">Rechnung</th><th scope="col">An</th><th scope="col">Status</th></tr></thead><tbody>${mails.slice(0, 50).map(m => `<tr><td>${esc(zeit(m.gesendet || m.erstellt))}</td><td>${esc(m.nr || '')}</td><td>${esc(m.an)}</td><td>${m.status === 'fehler' ? `<span class="hinweiszeile">Fehler: ${esc(m.fehler || '')}</span>` : esc(STATUSTEXT[m.status] || m.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="blass">Noch keine Rechnung per E-Mail verschickt.</p>'}</div>
      <div class="karte"><h2 class="unter">DATEV-Export für den Steuerberater</h2>
        <p class="blass">Buchungsstapel im DATEV-Format (EXTF 700). Wird nach jedem Festschreiben automatisch im Jahresordner der Ablage neu abgelegt. Jahresrechnungen werden als Forderung in einer Summe im ersten Leistungsmonat gebucht, jeder Kunde hat sein eigenes Debitorenkonto.</p>
        <div class="knoepfe"><button type="button" class="knopf" id="s-stb">Monats-/Jahresunterlagen für den Steuerberater …</button></div>
        <div class="felder">
          <label class="feld"><span>Beraternummer</span><input id="d-ber" inputmode="numeric" value="${esc(o.berater || '')}"></label>
          <label class="feld"><span>Mandantennummer</span><input id="d-man" inputmode="numeric" value="${esc(o.mandant || '')}"></label>
          <label class="feld"><span>Kontenrahmen</span><select id="d-skr"><option value="03" ${o.skr !== '04' ? 'selected' : ''}>SKR 03</option><option value="04" ${o.skr === '04' ? 'selected' : ''}>SKR 04</option></select></label>
          <label class="feld"><span>Erlöskonto 19 %</span><input id="d-erl" inputmode="numeric" value="${esc(o.erloes19 || '')}" placeholder="${esc(window.HMS_DATEV.erloesKonto(o))}"></label>
          <label class="feld"><span>Debitor ohne Eintrag = Basis + Kd-Nr.</span><input id="d-deb" inputmode="numeric" value="${esc(o.debitorBasis ?? '')}"></label>
          <label class="feld"><span>Jahr</span><select id="d-j">${jahre.map(j => `<option>${esc(j)}</option>`).join('')}</select></label>
        </div>
        <label class="ankreuz"><input type="checkbox" id="d-mon" ${o.monatlich ? 'checked' : ''}> Jahresrechnungen stattdessen in 12 Monatsbuchungen aufteilen (nur bei Einnahmen-Überschuss-Rechnung)</label>
        <div class="knoepfe"><button type="button" class="knopf" id="d-save">Einstellungen speichern</button><button type="button" class="knopf haupt" id="d-dl" ${jahre.length ? '' : 'disabled'}>DATEV-Datei speichern …</button><button type="button" class="knopf" id="d-probe" ${jahre.length ? '' : 'disabled'}>Probedatei mit Entwürfen</button></div>
        <p class="blass" id="d-st" aria-live="polite"></p></div>
      <div class="karte" id="dq-karte"></div>`;
    datenquelleKarte(el.querySelector('#dq-karte'));

    const $ = q => el.querySelector(q);
    $('#a-oeffnen').onclick = () => window.kontor.ablage.oeffnen();
    if ($('#l-waehlen')) $('#l-waehlen').onclick = async ev => { ev.target.disabled = true; meldung('Lokale Kopie wird angelegt …'); try { const o2 = await window.kontor.ablage.lokalWaehlen(); if (o2) meldung('Lokal-Ordner: ' + o2); this.zeigen(el); } catch (e) { ev.target.disabled = false; meldung(fehlertext(e), true); } };
    $('#a-waehlen').onclick = async () => { const o2 = await window.kontor.ablage.waehlen(); if (o2) { meldung('Ablageordner: ' + o2); this.zeigen(el); } };
    $('#s-pc').onclick = async ev => { ev.target.disabled = true; try { const r = await aufPC(false); meldung('Gesichert: ' + r.pfad); this.zeigen(el); } catch (e) { ev.target.disabled = false; meldung(fehlertext(e), true); } };
    const dLesen = () => ({ ...(firma.datev || {}), berater: $('#d-ber').value.replace(/\D/g, ''), mandant: $('#d-man').value.replace(/\D/g, ''), skr: $('#d-skr').value,
      erloes19: $('#d-erl').value.replace(/\D/g, ''), debitorBasis: Number($('#d-deb').value.replace(/\D/g, '')) || 10000, monatlich: $('#d-mon').checked, kontenlaenge: 4 });
    const dSpeichern = async () => { firma.datev = dLesen(); await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(firma)]); };
    $('#d-save').onclick = async () => { try { await dSpeichern(); $('#d-st').textContent = 'Gespeichert.'; } catch (e) { meldung(fehlertext(e), true); } };
    const dl = async probe => {
      try {
        await dSpeichern(); const f = await datevDaten($('#d-j').value, firma, probe);
        if (!f.zeilen) { $('#d-st').textContent = probe ? 'Keine Rechnungen in diesem Jahr.' : 'Noch keine festgeschriebenen Rechnungen in diesem Jahr – für einen Test „Probedatei mit Entwürfen“ nehmen.'; return; }
        const ort = await window.kontor.datei.speichern(f.name, f.bytes);
        if (ort) $('#d-st').textContent = f.zeilen + ' Buchungszeilen exportiert' + (probe ? ' (Probe, inkl. Entwürfe – nicht buchen!)' : '') + ': ' + ort;
      } catch (e) { meldung(fehlertext(e), true); }
    };
    $('#s-alles').onclick = () => import('./allessichern.js').then(m => m.allesSichern({ von: $('#s-alles') }));
    import('./allessichern.js').then(m => m.serverKarte($('#s-server'), meldung)).catch(() => {});
    $('#s-stb').onclick = () => import('../steuerberater/index.js').then(m => m.stbDialog()); $('#d-dl').onclick = () => dl(false); $('#d-probe').onclick = () => dl(true);
  }
};
