// Rechnung bearbeiten (Entwurf), festschreiben, stornieren, bezahlt, kopieren – Abläufe wie Kontor 2.2.4.
import { zeilen as geraetZeilen } from '../../kern/geraet.js';
import { esc, EUR, meldung, fehlertext, db, frage } from '../../kern/oberflaeche.js';
import { rechnungsdatei, vorschauZeichnen } from '../../kern/pdf.js';
import { EINHEITEN, heute, nrFuer, stornoNr, zaehlerNach, entwurfsId, istEntwurfsId, naechsteFeste, eigeneLuecke, ustFuer, kat, positionAusProdukt, pruefen, zeitraumOrdnen, nummerGueltig, alsEntwurf, stornoAus, kopieAlsEntwurf } from './schreiben.js';
import { betragsTafel, dateiname } from './kern.js';
import { sicht, beiSicht, steuerMerken } from '../../kern/sicht.js';
import { nachrechnen } from './saetze.js';
import { alsJahresrechnung, alsEinzelrechnung, jahrNachfuehren, jahrHinweis, eigeneTexte, monate, monatsZeile } from './jahr.js';
import { anwenden, nachAenderung, vorschauHtml } from '../../kern/format.js';

/* Rechtsklick-Menü/Tastatur → Formatierung des markierten Texts in der aktiven Position */
let FORMAT = null;
if (window.kontor && window.kontor.beiFormat) window.kontor.beiFormat((art, wert) => { if (FORMAT) FORMAT(art, wert); });
const fmtZeigen = (tr, P) => { const v = tr.querySelector('[data-fv]'); if (!v) return; const an = Array.isArray(P.fmt) && P.fmt.length > 0; v.hidden = !an; v.innerHTML = an ? vorschauHtml(P.text || '', P.fmt) : ''; };
import { anlagen, hatNachtrag, hatPreisanpassung } from './anlagen.js';
import { ARTEN, neueId, ausZeile as produktAusZeile } from '../produkte/kern.js';
import { saetzeAnbringen } from './saetze-ui.js';
import { scannenAnbringen } from './scan-ui.js';
import { schriftleisteAnbringen } from '../../kern/schriftleiste.js';

/* Cent-Rundung wie im Rechenkern (ohne Gleitkomma-Rest, symmetrisch) */
const r2 = v => { const x = Number(v) || 0; const s = x < 0 ? -1 : 1; return s * Math.round(Number((Math.abs(x) * 100).toPrecision(15))) / 100; };
const zahl = v => { const s = String(v ?? '').trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = Number(s); return Number.isFinite(n) ? n : 0; };
const komma = n => (Number(n) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* Kontext: { firma, kunden: Map, produkte: [], vorhanden: Set(nr) } */
export async function kontextLaden() {
  const [firma, kunden, produkte, nrs] = await Promise.all([
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}),
    db.abfrage('select kdnr, doc from rechnung.kunden').then(r => new Map(r.map(z => [String(z.kdnr), { ...z.doc, kdnr: z.kdnr }]))),
    db.abfrage('select id, doc from rechnung.bausteine').then(r => r.map(z => ({ ...z.doc, id: z.id })).sort((a, b) => String(a.text).localeCompare(String(b.text), 'de'))),
    db.abfrage('select nr from rechnung.rechnungen').then(r => new Set(r.map(z => z.nr)))
  ]);
  return { firma, kunden, produkte, vorhanden: nrs };
}

async function firmaAendern(k, patch) {
  const neu = { ...k.firma, ...patch };
  await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]);
  k.firma = neu;
}

/* ---------- Mehrere Rechner, eine Datenbank ----------
   Schiedsrichter ist die Datenbank: Eine Nummer kann es dort nur einmal geben (Primärschlüssel), und einen Entwurf kann nur einer nehmen. */
export const standVon = d => JSON.stringify((d && d.geraet && (d.geraet.zuletzt || d.geraet.erstellt)) || null);
export const doppelt = e => /duplicate key|rechnungen_pkey|23505/i.test(String((e && e.message) || e));
async function standMerken(E) { const z = (await db.abfrage('select doc from rechnung.rechnungen where nr = $1', [E.nr]))[0]; if (z) { E.geraet = z.doc.geraet; E._stand = standVon(z.doc); } }
/* Anlegen, nie überschreiben. Kam nur die Antwort nicht an (Netzabbruch), ist der eigene Entwurf schon da: dann normal speichern */
export async function neuAnlegen(nr, doc, q = db.abfrage) {
  const st = q === db.abfrage ? await window.kontor.daten.status().catch(() => ({})) : {};
  if (st.offline) return q("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [nr, JSON.stringify(doc)]);
  try { return await q("insert into rechnung.rechnungen(nr, status, doc) values ($1, 'entwurf', $2::jsonb) returning nr", [nr, JSON.stringify(doc)]); }
  catch (e) { if (!doppelt(e) || !istEntwurfsId(nr)) throw e; return q("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [nr, JSON.stringify(doc)]); }
}
/* Entwurf unter neuer Nummer ablegen: löschen und anlegen in einer Anweisung. false = ein anderer Rechner war schneller */
export async function uebernehmen(alt, neu, doc, q = db.abfrage) {
  return (await q("with weg as (delete from rechnung.rechnungen where nr = $3 and status = 'entwurf' returning nr) insert into rechnung.rechnungen(nr, status, doc) select $1, 'entwurf', $2::jsonb from weg returning nr", [neu, JSON.stringify({ ...doc, nr: neu }), alt])).length === 1;
}

/* Entwurf speichern (wie persistDraft) – liefert true/false */
export async function entwurfSpeichern(E, k, { leise = false } = {}) {
  const probs = pruefen(E, false);
  if (probs.length && !leise) { meldung('Bitte prüfen: ' + probs.join(', '), true); return false; }
  if (!nummerGueltig(E.nr)) { meldung('Rechnungsnummer darf nur Buchstaben, Ziffern, Punkt, - und _ enthalten.', true); return false; }
  const nr = String(E.nr).trim();
  const umbenannt = E._orig && E._orig !== nr;
  if ((E._neu || umbenannt) && k.vorhanden.has(nr)) { meldung('Die Nummer ' + nr + ' gibt es schon.', true); return false; }
  const doc = alsEntwurf(E);
  try {
    const vor = E._neu ? null : await db.abfrage('select status, doc from rechnung.rechnungen where nr = $1', [E._orig || nr]).then(r => r[0] || { weg: true });
    /* Hat ein anderer Rechner inzwischen etwas mit diesem Entwurf gemacht? Dann nichts überschreiben */
    if (vor && (vor.weg || vor.status !== 'entwurf' || standVon(vor.doc) !== (E._stand ?? standVon(E)))) {
      if (!await frage('Am anderen Rechner geändert', vor.weg || vor.status !== 'entwurf' ? 'Dieser Entwurf wurde inzwischen an einem anderen Rechner fertiggestellt oder gelöscht. Soll deine Fassung als eigener Entwurf erhalten bleiben?'
        : 'Dieser Entwurf wurde inzwischen an einem anderen Rechner geändert. Soll deine Fassung als zweiter Entwurf gespeichert werden? Die andere bleibt, wie sie ist.', { ja: 'Als eigenen Entwurf speichern', nein: 'Abbrechen' })) return false;
      const neu = entwurfsId(); const d = { ...doc, nr: neu }; delete d.geraet;
      await neuAnlegen(neu, d); k.vorhanden.add(neu); E.nr = neu; E._orig = neu; E._neu = false; await standMerken(E); meldung('Deine Fassung ist als eigener Entwurf gespeichert.'); return !leise;
    }
    if (umbenannt) {
      /* Neue Nummer: alten Entwurf nehmen und unter der neuen Nummer ablegen ist EIN Schritt in der Datenbank */
      if (!E._neu) doc.geraet = (vor.doc && vor.doc.geraet) || doc.geraet || {};
      if (!await uebernehmen(E._orig, nr, doc)) { meldung('Diesen Entwurf hat gerade ein anderer Rechner übernommen.', true); return false; }
    } else if (E._neu) await neuAnlegen(nr, doc);
    else await db.abfrage("select rechnung.speichern('rechnungen', $1, $2::jsonb)", [nr, JSON.stringify(doc)]);
    if (E._neu && E.art !== 'storno' && !istEntwurfsId(nr)) { const nn = zaehlerNach(k.firma, nr, doc.jahr); if (nn) await firmaAendern(k, { naechsteNr: nn }); }
    /* wie bisher: E-Mail beim Kunden ergänzen, wenn dort noch keine steht */
    const kd = E.kdnr && k.kunden.get(String(E.kdnr));
    if (E.email && kd && !kd.email) { await db.abfrage("select rechnung.speichern('kunden', $1, $2::jsonb)", [String(E.kdnr), JSON.stringify({ ...kd, email: E.email })]); kd.email = E.email; }
    if (umbenannt) k.vorhanden.delete(E._orig);
    /* Spickzettel: Eintrag merkt sich den Entwurf; beim Umbenennen wandert die Verknüpfung mit */
    if ((E._spick && E._spick.length) || umbenannt) import('../../kern/spickzettel-daten.js').then(async sz => { if (umbenannt) await sz.nummerGeaendert(E._orig, nr); if (E._spick && E._spick.length) await sz.mitEntwurfVerbinden(E._spick, nr); }).catch(() => {});
    k.vorhanden.add(nr); E.nr = nr; E._neu = false; E._orig = nr; E.jahr = doc.jahr; await standMerken(E);
    return true;
  } catch (e) { meldung(doppelt(e) ? 'Die Nummer ' + nr + ' ist gerade vergeben worden. Bitte noch einmal versuchen.' : fehlertext(e), true); return false; }
}

/* Festschreiben (wie festschreiben() in 2.2.4): XML + Prüfsummen, alles in einem Datenbank-Vorgang */
export async function festschreiben(E, k, { rueckfrage = true } = {}) {
  /* Rechnungsnummern vergibt nur der Server: ohne Internet kein Festschreiben, damit nie eine Nummer doppelt entsteht */
  try { const st = await window.kontor.daten.status(); if (st && st.offline) { meldung('Offline – Festschreiben geht erst wieder mit Internet. Dein Entwurf ist lokal gespeichert und wird beim nächsten Netz übertragen.', true); return false; } } catch (e) { /* weiter wie bisher */ }
  const probs = pruefen(E, true);
  if (probs.length) { meldung('Festschreiben nicht möglich: ' + probs.join(', '), true); return false; }
  const spickVorher = { ids: [...(E._spick || [])], alteNr: String(E._orig || E.nr || '') };
  /* Die echte Rechnungsnummer wird erst jetzt vergeben: die nächste freie nach der höchsten festgeschriebenen */
  let ziel = null, vor = null;
  if (E.art !== 'storno') { try { vor = await voraussichtlicheNr(E, k); ziel = vor.nr; } catch (e) { meldung('Rechnungsnummer konnte nicht ermittelt werden: ' + fehlertext(e), true); return false; } }
  if (rueckfrage && !await frage('Rechnung festschreiben?', `Die Rechnung erhält jetzt die Nummer ${ziel || E.nr} und wird festgeschrieben. Betrag: netto ${EUR.format(window.HMS.calc(E).netto)}, brutto ${EUR.format(window.HMS.calc(E).brutto)}. Danach ist sie unveränderbar – Korrekturen sind nur noch per Storno möglich.`, { ja: 'Festschreiben' })) return false;
  /* 1. Den Entwurf sichern, wie er jetzt ist. Dabei wird geprüft, ob ihn inzwischen ein anderer Rechner geändert oder fertiggestellt hat */
  if (ziel && (E._neu || !istEntwurfsId(E.nr))) E.nr = E._neu && !istEntwurfsId(E.nr) ? entwurfsId() : (E._orig || E.nr);
  if (!await entwurfSpeichern(E, k, { leise: true })) return false;
  /* 2. Nummer und Entwurf in einem Schritt. Hat ein anderer Rechner die Nummer gerade genommen, kommt die nächste freie */
  for (let versuch = 0; ziel && ziel !== E.nr; versuch++) {
    const belegt = vor.zeilen.find(z => z.nr === ziel && z.status === 'entwurf');
    try {
      if (belegt) { const d = (await db.abfrage('select doc from rechnung.rechnungen where nr = $1', [ziel]))[0]; if (d) { const neu = entwurfsId(); await uebernehmen(ziel, neu, d.doc); k.vorhanden.delete(ziel); k.vorhanden.add(neu); } }   // ein Entwurf trug diese Nummer noch: er bekommt einen vorläufigen Namen
      const alt = E.nr, d = alsEntwurf({ ...E, nr: ziel }); d.geraet = E.geraet;
      if (!await uebernehmen(alt, ziel, d)) { meldung('Diese Rechnung hat gerade ein anderer Rechner fertiggestellt. Hier wurde nichts festgeschrieben.', true); return false; }
      if ((E._spick && E._spick.length) || alt) import('../../kern/spickzettel-daten.js').then(async sz => { await sz.nummerGeaendert(alt, ziel); if (E._spick && E._spick.length) await sz.mitEntwurfVerbinden(E._spick, ziel); }).catch(() => {});
      k.vorhanden.delete(alt); k.vorhanden.add(ziel); E.nr = ziel; E._orig = ziel; await standMerken(E); break;
    } catch (e) {
      if (!doppelt(e) || versuch > 8) { meldung('Rechnungsnummer konnte nicht vergeben werden: ' + fehlertext(e) + ' Der Entwurf ist gespeichert.', true); return false; }
      vor = await voraussichtlicheNr(E, k); ziel = vor.nr;
    }
  }
  if (ziel) { const nn = zaehlerNach(k.firma, ziel, vor.jahr); if (nn) await firmaAendern(k, { naechsteNr: nn }).catch(() => {}); }
  try {
    const z = (await db.abfrage('select doc from rechnung.rechnungen where nr = $1', [E.nr]))[0];
    const inv = { ...z.doc };
    const kunde = k.kunden.get(String(inv.kdnr));
    const am = new Date().toISOString();
    const xml = window.HMS.xrechnung(inv, k.firma, kunde);
    const xmlHash = await window.HMS.sha256(xml); const hash = await window.HMS.sha256(window.HMS.canon(inv));
    const doc = { ...inv, rundung: 2, ...(inv.art !== 'storno' && !inv.tage ? { tage: Number(k.firma.zahlungszielTage || 14) } : {}), ...(window.HMS.calc(inv).satz === 0 ? { steuerfrei: 19 } : {}), festgeschrieben: { am, hash, xmlHash } };   /* rundung 2 = korrigierte Cent-Rundung (wie im XML dieser Rechnung) */
    const g = inv.art === 'storno' ? -1 : 1;
    await db.abfrage('select rechnung.festschreiben($1, $2::jsonb, $3, $4::jsonb, $5::jsonb)',
      [inv.nr, JSON.stringify(doc), xml, JSON.stringify(k.firma), JSON.stringify({ brutto: g * window.HMS.calc(inv).brutto, kdnr: inv.kdnr || '', art: inv.art || '' })]);
    import('../../kern/spickzettel-daten.js').then(sz => sz.beimFestschreiben({ ...spickVorher, nr: inv.nr })).catch(() => {});   // Spickzettel: Eintrag durchstreichen
    if (rueckfrage) meldung('Rechnung ' + inv.nr + ' ist festgeschrieben.');
    import('../sicherung/index.js').then(m => m.ablageNachFestschreiben(inv.nr)).catch(() => {});   // PDF + DATEV in den Jahresordner (wie 2.2.4)
    return true;
  } catch (e) { meldung('Festschreiben fehlgeschlagen: ' + fehlertext(e), true); return false; }
}

/* Stornieren (wie stornieren() in 2.2.4): Stornorechnung anlegen, festschreiben, Original auf „storniert“ */
export async function stornieren(orig, k, grund) {
  if (!orig || !['offen', 'versendet', 'bezahlt', 'archiv'].includes(orig.status) || orig.art === 'storno') return null;
  /* Erst nachsehen, ob ein anderer Rechner schon storniert hat */
  { const z = (await db.abfrage('select status from rechnung.rechnungen where nr = $1', [orig.nr]))[0]; const st = z && z.status === 'storniert' ? null : (await db.abfrage("select nr from rechnung.rechnungen where art = 'storno' and doc->'bezug'->>'nr' = $1 limit 1", [orig.nr]))[0];
    if (!z || z.status === 'storniert' || st) { meldung(st ? 'Zu dieser Rechnung gibt es schon eine Stornorechnung (' + st.nr + ').' : 'Diese Rechnung ist schon storniert.', true); return null; } }
  const iso = heute(); const j = Number(iso.slice(0, 4));
  const nr = stornoNr(k.firma, k.vorhanden, j);
  const st = { ...stornoAus(orig, { nr, grund, iso }), _neu: true };
  if (!await entwurfSpeichern(st, k, { leise: true })) return null;
  const ns = zaehlerNach(k.firma, nr, j, 'naechsteStorno'); if (ns) await firmaAendern(k, { naechsteStorno: ns });
  if (!await festschreiben(st, k, { rueckfrage: false })) return null;
  try {
    await db.abfrage('select rechnung.status($1, $2, $3::jsonb, $4, $5::jsonb)', [orig.nr, 'storniert', JSON.stringify({ storniertDurch: nr, storniertAm: new Date().toISOString() }), 'storniert', JSON.stringify({ durch: nr, grund })]);
  } catch (e) { meldung('Stornorechnung ' + nr + ' ist festgeschrieben, aber der Status der Rechnung ' + orig.nr + ' konnte nicht gesetzt werden: ' + fehlertext(e), true); return null; }
  meldung('Rechnung ' + orig.nr + ' storniert – Stornorechnung ' + nr + ' erstellt.');
  return nr;
}

export function neueNummerKopie() { return entwurfsId(); }
/* Voraussichtliche Nummer beim Festschreiben (ohne den eigenen Entwurf) */
export async function voraussichtlicheNr(E, k) {
  const jahr = Number(String(E.datum || heute()).slice(0, 4)) || Number(E.jahr) || Number(heute().slice(0, 4));
  const zeilen = await db.abfrage('select nr, status from rechnung.rechnungen where jahr = $1', [jahr]);
  const eigen = E._orig || E.nr;
  return { jahr, zeilen, nr: eigeneLuecke(k.firma, zeilen, eigen, jahr, E.datum) || naechsteFeste(k.firma, zeilen.filter(z => z.nr !== eigen), jahr, E.datum) };
}
export { kopieAlsEntwurf };

/* ---------- Oberfläche: Entwurf bearbeiten ---------- */
export function editorZeigen(el, E, k, { zurueck, oeffnen }) {
  /* Entwürfe von unterwegs können einen vertauschten Zeitraum haben – gleich beim Öffnen richtigstellen */
  const getauscht = E.status === 'entwurf' && zeitraumOrdnen(E);
  if (E.art !== 'storno') E.ustSatz = ustFuer(k.firma, E.bis || E.von || E.datum);
  const ST = E.art === 'storno';
  const kundenListe = [...k.kunden.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
  el.innerHTML = `<a href="#rechnungen" class="zurueck" id="e-zur">← zurück zu Rechnungen</a>
    <h1>${E._neu ? 'Neue Rechnung' : ST ? 'Stornorechnung ' + esc(E.nr) : 'Rechnung' + (istEntwurfsId(E.nr) ? '' : ' ' + esc(E.nr))} <span class="pille entwurf">Entwurf</span></h1>
    ${E.geraet && (E.geraet.erstellt || E.geraet.zuletzt) ? `<dl class="werte geraet-zeile">${geraetZeilen(E)}</dl>` : ''}
    <p class="blass">Entwurf – frei bearbeitbar. Erst mit „Festschreiben“ wird die Rechnung endgültig (GoBD).</p>
    ${E._hinweise && E._hinweise.length ? `<div class="karte" role="status"><h2 class="unter">Bitte noch ansehen</h2><ul class="fehlerliste">${E._hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>` : ''}
    <form id="e-form" novalidate>
    ${ST ? '<input type="hidden" id="e-art" value="storno">' : `<div class="karte art-karte"><h2 class="unter" id="e-art-t">Was für eine Rechnung?</h2><input type="hidden" id="e-art" value="${E.art === 'jahresrechnung' ? 'jahresrechnung' : 'einzelrechnung'}">
      <div class="art-wahl" role="radiogroup" aria-labelledby="e-art-t"><button type="button" role="radio" data-art="einzelrechnung"><b>Einzelrechnung</b><small>eine Leistung oder ein Monat</small></button><button type="button" role="radio" data-art="jahresrechnung"><b>Jahresrechnung</b><small>ganzes Jahr, oder ab deinem Beginn bis 31.12.</small></button></div>
      <p class="art-hinweis" id="e-art-h" role="status" hidden></p></div>`}
    <div class="karte"><div class="felder">
      ${ST ? `<label class="feld"><span>Rechnungsnummer</span><input id="e-nr" value="${esc(E.nr)}" autocomplete="off"></label>` : `<div class="feld"><span>Rechnungsnummer</span><div class="nr-vorlaeufig" id="e-nr-v" role="status" aria-live="polite"><span class="nr-v-wert"><span class="nr-v-punkt" aria-hidden="true"></span><span id="e-nr-vt">wird ermittelt …</span></span><small>Endgültig erst beim Festschreiben</small></div><input id="e-nr" type="hidden" value="${esc(E.nr)}"></div>`}
      <label class="feld"><span>Rechnungsdatum</span><input id="e-datum" type="date" value="${esc(E.datum)}"></label>
    </div></div>
    <div class="karte"><h2 class="unter">Empfänger</h2><div class="felder">
      <label class="feld breit"><span>Kunde wählen (übernimmt Anschrift und E-Mail)</span><input id="e-kunde" list="e-kl" autocomplete="off" placeholder="Name, Kd-Nr. oder Objekt" value="${E.kdnr ? esc(E.kdnr + ' – ' + ((k.kunden.get(String(E.kdnr)) || {}).name || '')) : ''}">
        <datalist id="e-kl">${kundenListe.map(x => `<option value="${esc(x.kdnr + ' – ' + x.name)}">${esc((x.objekte || []).join(', '))}</option>`).join('')}</datalist></label>
      <div class="zwei">
        <label class="feld"><span>Anschrift (eine Zeile je Feld, letzte Zeile PLZ Ort)</span><textarea id="e-emp" rows="5">${esc((E.empfaenger || []).join('\n'))}</textarea></label>
        <div class="feld"><label class="feld"><span>E-Mail für den Versand</span><input id="e-mail" type="email" value="${esc(E.email || '')}"></label>
          <label class="feld"><span>Kd-Nr.</span><input id="e-kdnr" value="${esc(E.kdnr || '')}"></label></div>
      </div>
    </div></div>
    <div class="karte"><h2 class="unter">Leistung</h2><div class="felder">
      <label class="feld"><span>Objekt</span><input id="e-obj" value="${esc(E.objekt || '')}"></label>
      <label class="feld"><span>Objektanschrift</span><input id="e-oadr" value="${esc(E.objektadresse || '')}"></label>
      <label class="feld"><span>Leistung von</span><input id="e-von" type="date" value="${esc(E.von || '')}"></label>
      <label class="feld"><span>bis</span><input id="e-bis" type="date" value="${esc(E.bis || '')}" min="${esc(E.von || '')}"></label>
      <label class="feld breit"><span>Betreff / Überschrift</span><input id="e-bet" value="${esc(E.betreff || '')}" title="Text markieren, dann oben formatieren (Strg+B/I/U)"><div class="fmt-vorschau" data-fv-feld="betreff" ${Array.isArray(E.betreffFmt) && E.betreffFmt.length ? '' : 'hidden'}>${vorschauHtml(E.betreff || '', E.betreffFmt)}</div></label>
      <label class="feld breit"><span>Einleitungstext (nach der Anrede)</span><textarea id="e-einl" rows="2" title="Text markieren, dann oben formatieren (Strg+B/I/U)">${esc(E.einleitung || '')}</textarea><div class="fmt-vorschau" data-fv-feld="einleitung" ${Array.isArray(E.einleitungFmt) && E.einleitungFmt.length ? '' : 'hidden'}>${vorschauHtml(E.einleitung || '', E.einleitungFmt)}</div></label>
    </div></div>
    <div class="karte"><h2 class="unter">Positionen</h2>
      <div class="tabellenrahmen"><table class="liste positionen"><colgroup><col class="sp-nr"><col><col class="sp-menge"><col class="sp-einheit"><col class="sp-preis"><col class="sp-preis"><col class="sp-gesamt"><col class="sp-mat"><col class="sp-weg"></colgroup>
        <thead><tr><th scope="col">#</th><th scope="col">Beschreibung</th><th scope="col" class="zahl">Menge</th><th scope="col">Einheit</th><th scope="col" class="zahl sp-netto" title="Einzelpreis netto in Euro"><span class="preismarke netto">Netto €</span><small class="sp-hilfe">weniger</small></th><th scope="col" class="zahl sp-brutto" title="Einzelpreis brutto in Euro – Eingabe rechnet den Nettopreis aus"><span class="preismarke brutto">Brutto €</span><small class="sp-hilfe">mehr</small></th><th scope="col" class="zahl sp-netto"><span class="preismarke netto" id="e-gesamt">Gesamt</span></th><th scope="col" title="Material – zählt nicht zu den Arbeitskosten nach § 35a EStG">Mat.</th><th scope="col"><span class="unsichtbar">Entfernen</span></th></tr></thead>
        <tbody id="e-pos"></tbody></table></div>
      <p class="sicht-satz" id="e-sicht" role="status"></p>
      <datalist id="e-einh">${EINHEITEN.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="filterzeile">
        <label class="feld breit"><span>Produkt hinzufügen</span><select id="e-prod"><option value="">– Produkt wählen –</option>${k.produkte.map(b => `<option value="${esc(b.id)}">${esc(b.text)} (${b.ep ? EUR.format(b.ep) : 'Preis frei'} / ${esc(b.einheit)})</option>`).join('')}</select></label>
        <button type="button" class="knopf" id="e-neuprod" title="Neues Produkt anlegen und gleich einfügen – ohne die Rechnung zu verlassen">+ Neues Produkt</button>
        <button type="button" class="knopf" id="e-leer">+ Leere Position</button>
        <button type="button" class="knopf" id="e-kom">+ Kommentar</button>
      </div>
      <div id="e-tafel" aria-live="polite"></div>
      <dl class="summen" id="e-summen"></dl>
      <label class="ankreuz"><input type="checkbox" id="e-ab" ${E.abschlag ? 'checked' : ''}> Zahlung in 12 monatlichen Abschlägen</label>
      <p class="blass">Umsatzsteuer ${E.ustSatz == null ? 19 : E.ustSatz} % wird automatisch berechnet.</p>
      <div class="felder">
        <label class="feld breit"><span>Zusätzlicher Hinweis auf der Rechnung (optional)</span><textarea id="e-hin" rows="2" title="Text markieren, dann oben formatieren (Strg+B/I/U)">${esc(E.hinweis || '')}</textarea><div class="fmt-vorschau" data-fv-feld="hinweis" ${Array.isArray(E.hinweisFmt) && E.hinweisFmt.length ? '' : 'hidden'}>${vorschauHtml(E.hinweis || '', E.hinweisFmt)}</div></label>
        <label class="feld breit"><span>Kleiner Hinweis (klein und grau gedruckt, optional)</span><input id="e-fn" value="${esc(E.fussnote || '')}" title="Text markieren, dann oben formatieren (Strg+B/I/U)"><div class="fmt-vorschau" data-fv-feld="fussnote" ${Array.isArray(E.fussnoteFmt) && E.fussnoteFmt.length ? '' : 'hidden'}>${vorschauHtml(E.fussnote || '', E.fussnoteFmt)}</div></label>
      </div>
    </div>
    <div id="e-fehler" role="alert"></div>
    <div class="knoepfe aktionsleiste">
      <button type="submit" class="knopf haupt" id="e-speichern">Speichern</button>
      <button type="button" class="knopf" id="e-fest">Festschreiben</button>
      <button type="button" class="knopf" id="e-senden">Festschreiben &amp; senden</button>
      ${ST ? '' : '<button type="button" class="knopf" id="e-post">Festschreiben &amp; per Post</button>'}
      <button type="button" class="knopf" id="e-vorschau">Vorschau</button>
      ${hatPreisanpassung(E) ? '<button type="button" class="knopf" data-anlage="Preisanpassung">Preisanpassung ansehen</button>' : ''}${hatNachtrag(E) ? '<button type="button" class="knopf" data-anlage="Vertragsnachtrag">Vertragsnachtrag ansehen</button>' : ''}
      <button type="button" class="knopf" id="e-dup">Duplizieren</button>
      <div class="leisten-gruppe">${E._neu ? '' : '<button type="button" class="knopf gefahr" id="e-del">Entwurf löschen</button>'}
      <button type="button" class="knopf" id="e-scan" aria-haspopup="dialog" aria-expanded="false" title="Seiten hängen an dieser Rechnung und gehen beim Versand mit">Scannen</button>
      <button type="button" class="knopf" id="e-saetze" aria-haspopup="dialog" aria-expanded="false" title="Stundensätze, Anfahrt, Pauschalen, Zuschläge, Rabatte">Konditionen</button>
      <button type="button" class="knopf" id="e-verwerfen" title="${E._neu ? 'Neue Rechnung nicht speichern' : 'Änderungen seit dem letzten Speichern verwerfen, der Entwurf bleibt'}">Verwerfen</button></div>
    </div>
    </form>
    <div id="e-box" class="pdfbox" hidden></div>`;

  const $ = s => el.querySelector(s);
  const satz = () => (E.ustSatz == null ? 19 : Number(E.ustSatz));
  const lesen = () => {
    E.nr = $('#e-nr').value.trim(); E.datum = $('#e-datum').value; if (!ST) E.art = $('#e-art').value;
    E.empfaenger = $('#e-emp').value.split('\n').map(s => s.trim()).filter(Boolean); E.email = $('#e-mail').value.trim(); E.kdnr = $('#e-kdnr').value.trim();
    E.objekt = $('#e-obj').value.trim(); E.objektadresse = $('#e-oadr').value.trim(); E.von = $('#e-von').value; E.bis = $('#e-bis').value;
    E.betreff = $('#e-bet').value; E.einleitung = $('#e-einl').value; E.abschlag = $('#e-ab').checked; E.hinweis = $('#e-hin').value; E.fussnote = $('#e-fn').value;
    if (!E.fussnote) { delete E.fussnote; delete E.fussnoteFmt; }
    { const kdP = E.kdnr && k.kunden.get(String(E.kdnr)); const priv = E.privatWahl ? E.privatWahl === 'privat' : !!(kdP && kdP.privat); if (priv) E.privatkunde = true; else delete E.privatkunde; }  /* § 14 Abs. 4 Nr. 9 UStG */
  };
  const summen = () => {
    const c = window.HMS.calc(E); const a = window.HMS.arbeitskosten(E);
    steuerMerken($('#e-tafel'), c); $('#e-tafel').innerHTML = betragsTafel(c, v => EUR.format(v), { monat: true });
    $('#e-summen').innerHTML = `<dt>davon Arbeitskosten § 35a (brutto)</dt><dd>${EUR.format(a.brutto)}</dd>`;
  };
  /* Eingeben geht nur in der aktiven Ansicht (Knöpfe Netto/Brutto oben): das andere Preisfeld rechnet mit und ist gesperrt */
  const gesamt = P => EUR.format(r2((Number(P.ep) || 0) * (Number(P.menge) || 0) * (sicht() === 'brutto' ? 1 + satz() / 100 : 1)));
  const sperren = () => {
    const brutto = sicht() === 'brutto'; const name = brutto ? 'Brutto' : 'Netto';
    el.querySelector('#e-sicht').innerHTML = `Du gibst gerade <b class="${brutto ? 'brutto' : 'netto'}">${name}</b> ein. ${brutto ? 'Netto' : 'Brutto'} rechnet mit und ist gesperrt. Umschalten oben mit den Knöpfen Netto und Brutto.`;
    el.querySelector('#e-gesamt').textContent = 'Gesamt'; el.querySelector('#e-gesamt').title = 'Gesamtpreis ' + name.toLowerCase(); el.querySelector('#e-gesamt').className = 'preismarke ' + (brutto ? 'brutto' : 'netto');
    $('#e-pos').querySelectorAll('tr[data-i]').forEach(tr => { const P = E.positionen[+tr.dataset.i]; if (!P || P.typ === 'kommentar') return;
      for (const [w, an] of [['[data-k=ep]', !brutto], ['[data-epb]', brutto]]) { const f = tr.querySelector(w); if (!f) continue; f.readOnly = !an || !!P.prozent; f.tabIndex = f.readOnly ? -1 : 0;
        f.title = P.prozent ? 'Wird aus den Positionen berechnet (Prozent-Zuschlag/Rabatt)' : an ? 'Hier eingeben' : `Gesperrt, rechnet mit. Zum Eingeben oben auf ${brutto ? 'Netto' : 'Brutto'} umschalten.`; }
      const g = tr.querySelector('[data-gp]'); if (g) { g.textContent = gesamt(P); g.className = 'zahl ' + (brutto ? 'sp-brutto' : 'sp-netto'); } });
  };
  beiSicht(el.querySelector('#e-pos'), () => sperren());
  const zeilen = () => {
    let n = 0; nachrechnen(E, window.HMS.istMaterial);
    $('#e-pos').innerHTML = E.positionen.map((p, i) => p.typ === 'kommentar'
      ? `<tr data-i="${i}" class="kommentar"><td><span class="blass">Kom.</span></td><td colspan="7"><textarea data-k="text" rows="2" aria-label="Kommentar (ohne Preis)" placeholder="Kommentar – erscheint hervorgehoben auf der Rechnung, ohne Preis">${esc(p.text)}</textarea><div class="fmt-vorschau" data-fv ${Array.isArray(p.fmt) && p.fmt.length ? '' : 'hidden'}>${vorschauHtml(p.text || '', p.fmt)}</div></td><td><button type="button" class="knopf klein" data-weg aria-label="Kommentar entfernen">✕</button></td></tr>`
      : `<tr data-i="${i}"><td>${++n}.</td><td><textarea data-k="text" rows="2" aria-label="Beschreibung Position ${n}">${esc(p.text)}</textarea><div class="fmt-vorschau" data-fv ${Array.isArray(p.fmt) && p.fmt.length ? '' : 'hidden'}>${vorschauHtml(p.text || '', p.fmt)}</div></td>
          <td><input data-k="menge" class="rechts" inputmode="decimal" value="${esc(String(p.menge ?? '').replace('.', ','))}" aria-label="Menge"></td>
          <td><input data-k="einheit" list="e-einh" value="${esc(p.einheit || '')}" aria-label="Einheit"></td>
          <td class="sp-netto"><input data-k="ep" class="rechts preis-netto" inputmode="decimal" value="${komma(p.ep)}" aria-label="Einzelpreis netto"></td>
          <td class="sp-brutto"><input data-epb class="rechts preis-brutto" inputmode="decimal" value="${komma(r2(p.ep * (1 + satz() / 100)))}" aria-label="Einzelpreis brutto" title="Brutto eingeben – Kontor rechnet den Nettopreis aus"></td>
          <td class="zahl sp-netto" data-gp>${EUR.format(r2((Number(p.ep) || 0) * (Number(p.menge) || 0)))}</td>
          <td><input type="checkbox" data-mat ${window.HMS.istMaterial(p) ? 'checked' : ''} aria-label="Position ${n} ist Material (nicht § 35a)"></td>
          <td><button type="button" class="knopf klein" data-weg aria-label="Position ${n} entfernen">✕</button></td></tr>`).join('')
      || '<tr><td colspan="9" class="blass">Noch keine Positionen – Produkt wählen oder leere Position hinzufügen.</td></tr>';
    $('#e-pos').querySelectorAll('tr[data-i]').forEach(tr => { if (E.positionen[+tr.dataset.i].prozent) tr.querySelectorAll('[data-k=ep],[data-epb],[data-k=menge]').forEach(x => { x.readOnly = true; x.title = 'Wird aus den Positionen berechnet (Prozent-Zuschlag/Rabatt)'; }); });
    sperren(); summen();
  };
  /* Rechnungsart: zwei Knöpfe. Jahresrechnung setzt Zeitraum, Texte, Monatsmengen und Abschläge in einem Zug (jahr.js) */
  const artZeigen = () => {
    if (ST) return; $('#e-art').value = E.art === 'jahresrechnung' ? 'jahresrechnung' : 'einzelrechnung';
    el.querySelectorAll('[data-art]').forEach(b => { const an = b.dataset.art === $('#e-art').value; b.classList.toggle('an', an); b.setAttribute('aria-checked', an); b.tabIndex = an ? 0 : -1; });
    const h = jahrHinweis(E), p = $('#e-art-h'); p.hidden = !h; if (!h) return;
    p.classList.toggle('warnung', h.warnung); p.textContent = h.text;
    if (h.teil) { const b = document.createElement('button'); b.type = 'button'; b.className = 'knopf klein'; b.textContent = 'Ganzes Jahr ab 1. Januar'; b.onclick = () => { lesen(); alsJahresrechnung(E, k.firma, { behalten: eigeneTexte(E, k.firma), ganzesJahr: true }); artFelder(); }; p.append(' ', b); }
  };
  const artFelder = () => {
    $('#e-von').value = E.von || ''; $('#e-bis').value = E.bis || ''; $('#e-bis').min = E.von || ''; $('#e-bet').value = E.betreff || ''; $('#e-einl').value = E.einleitung || ''; $('#e-ab').checked = !!E.abschlag;
    for (const f of ['betreff', 'einleitung']) { const v = el.querySelector(`[data-fv-feld="${f}"]`), a = E[f + 'Fmt'], an = Array.isArray(a) && a.length > 0; if (v) { v.hidden = !an; v.innerHTML = an ? vorschauHtml(E[f] || '', a) : ''; } }
    E.ustSatz = ustFuer(k.firma, E.bis || E.von || E.datum); zeilen(); artZeigen();
  };
  const artWechseln = async art => {
    lesen(); if (E.art === art) return;
    if (art === 'jahresrechnung') {
      let behalten = eigeneTexte(E, k.firma);
      if (behalten.length) { const was = behalten.length > 1 ? 'Betreff und Einleitung' : behalten[0] === 'betreff' ? 'den Betreff' : 'die Einleitung';
        if (await frage('Eigenen Text ersetzen?', `Du hast ${was} selbst geschrieben. Soll Kontor das durch den üblichen Text einer Jahresrechnung ersetzen? Beim Zurückwechseln kommt dein Text wieder.`, { ja: 'Ersetzen', nein: 'Meinen Text behalten' })) behalten = []; }
      alsJahresrechnung(E, k.firma, { behalten });
    } else alsEinzelrechnung(E);
    artFelder();
  };
  if (!ST) { const W = el.querySelector('.art-wahl');
    W.onclick = ev => { const b = ev.target.closest('[data-art]'); if (b) artWechseln(b.dataset.art); };
    W.onkeydown = ev => { if (!/^Arrow/.test(ev.key)) return; ev.preventDefault(); const b = [...W.children].find(x => x !== document.activeElement); b.focus(); artWechseln(b.dataset.art); }; }
  const mitMonaten = p => { const m = monate(E.von, E.bis); if (E.art === 'jahresrechnung' && m.ganz && monatsZeile(p) && Number(p.menge) === 1) p.menge = m.anzahl; return p; };
  zeilen(); artZeigen();
  saetzeAnbringen(el, k, p => { E.positionen.push(p); zeilen(); });
  scannenAnbringen(el, E);
  /* Voraussichtliche Nummer anzeigen (ändert sich mit dem Jahr des Rechnungsdatums) */
  const nrZeigen = async () => { const t = el.querySelector('#e-nr-vt'); if (!t) return; try { E.datum = $('#e-datum').value || E.datum; const v = await voraussichtlicheNr(E, k); t.textContent = 'voraussichtlich ' + v.nr; } catch (e) { t.textContent = 'wird beim Festschreiben vergeben'; } };
  nrZeigen(); const dat = $('#e-datum'); if (dat) dat.addEventListener('change', nrZeigen);
  /* Verwerfen: nur das, was in dieser Maske offen ist. Der gespeicherte Entwurf bleibt, ganz weg geht es nur mit „Entwurf löschen“. */
  const stand = () => { lesen(); return JSON.stringify(E); }; const anfangs = stand();
  $('#e-verwerfen').onclick = async () => {
    if (E._neu ? !await frage('Neue Rechnung verwerfen?', 'Sie wurde noch nicht gespeichert und ist danach weg. Es wird keine Rechnungsnummer verbraucht.', { ja: 'Verwerfen', nein: 'Weiter bearbeiten', gefahr: true })
      : stand() !== anfangs && !await frage('Änderungen verwerfen?', 'Deine Änderungen seit dem letzten Speichern gehen verloren. Der Entwurf selbst bleibt erhalten.', { ja: 'Änderungen verwerfen', nein: 'Weiter bearbeiten', gefahr: true })) return;
    zurueck();
  };
  const formatieren = (ta, art, wert) => {
    const tr = ta.closest('tr[data-i]'); if (!tr) return; const P = E.positionen[+tr.dataset.i]; const a = ta.selectionStart, z = ta.selectionEnd;
    if (z <= a) { meldung('Bitte zuerst Text markieren.', true); return; }
    P.text = ta.value; P.fmt = anwenden(P.text, P.fmt, a, z, art, wert); if (!P.fmt.length) delete P.fmt; fmtZeigen(tr, P); ta.focus(); ta.setSelectionRange(a, z);
  };
  document.querySelectorAll('.schriftleiste').forEach(x => x.remove());
  schriftleisteAnbringen($('#e-pos'), t => t.matches && t.matches('textarea[data-k="text"]'), formatieren);
  /* Formatierung auch für Einleitungstext und Hinweis (getrennt gespeichert: einleitungFmt, hinweisFmt) */
  const FELDER = { 'e-bet': 'betreff', 'e-einl': 'einleitung', 'e-hin': 'hinweis', 'e-fn': 'fussnote' };
  const feldVorschau = key => { const v = el.querySelector(`[data-fv-feld="${key}"]`); if (!v) return; const f = E[key + 'Fmt']; const an = Array.isArray(f) && f.length > 0; v.hidden = !an; v.innerHTML = an ? vorschauHtml(E[key] || '', f) : ''; };
  const formatierenFeld = (ta, art, wert) => {
    const key = FELDER[ta.id]; if (!key) return; const a = ta.selectionStart, z = ta.selectionEnd;
    if (z <= a) { meldung('Bitte zuerst Text markieren.', true); return; }
    E[key] = ta.value; const f = anwenden(E[key], E[key + 'Fmt'], a, z, art, wert); if (f.length) E[key + 'Fmt'] = f; else delete E[key + 'Fmt'];
    feldVorschau(key); ta.focus(); ta.setSelectionRange(a, z);
  };
  schriftleisteAnbringen($('#e-form'), t => !!(t && t.id && FELDER[t.id]), formatierenFeld);
  Object.keys(FELDER).forEach(id => { const ta = $('#' + id); if (!ta) return; const key = FELDER[id];
    ta.addEventListener('input', () => { const f = E[key + 'Fmt']; if (f && f.length) { const n = nachAenderung(E[key] || '', ta.value, f); if (n.length) E[key + 'Fmt'] = n; else delete E[key + 'Fmt']; } E[key] = ta.value; feldVorschau(key); });
    ta.addEventListener('keydown', ev => { if (!(ev.ctrlKey || ev.metaKey)) return; const art = { b: 'b', i: 'i', u: 'u' }[ev.key.toLowerCase()]; if (!art) return; ev.preventDefault(); formatierenFeld(ta, art); });
  });
  FORMAT = (art, wert) => { const ta = document.activeElement; if (ta && ta.matches && ta.matches('#e-pos textarea[data-k="text"]') && el.contains(ta)) formatieren(ta, art, wert); };
  $('#e-pos').addEventListener('keydown', ev => {
    const ta = ev.target; if (!ta.matches('textarea[data-k="text"]') || !(ev.ctrlKey || ev.metaKey)) return;
    const art = { b: 'b', i: 'i', u: 'u' }[ev.key.toLowerCase()]; if (!art) return; ev.preventDefault(); formatieren(ta, art);
  });

  $('#e-pos').addEventListener('input', ev => {
    const tr = ev.target.closest('tr[data-i]'); if (!tr) return; const P = E.positionen[+tr.dataset.i]; const f = ev.target;
    if (f.dataset.k === 'text') { if (P.fmt && P.fmt.length) { P.fmt = nachAenderung(P.text || '', f.value, P.fmt); if (!P.fmt.length) delete P.fmt; } P.text = f.value; fmtZeigen(tr, P); if (P.typ !== 'kommentar') P.kategorie = kat(f.value); }
    else if (f.dataset.k === 'menge' || f.dataset.k === 'ep') { P[f.dataset.k] = zahl(f.value); if (f.dataset.k === 'ep') tr.querySelector('[data-epb]').value = komma(r2(P.ep * (1 + satz() / 100))); }
    else if (f.dataset.k === 'einheit') P.einheit = f.value;
    else if (f.hasAttribute('data-epb')) { P.ep = r2(zahl(f.value) / (1 + satz() / 100)); tr.querySelector('[data-k=ep]').value = komma(P.ep); }
    const gp = tr.querySelector('[data-gp]'); if (gp) gp.textContent = gesamt(P);
    nachrechnen(E, window.HMS.istMaterial).forEach(i => { const z = $('#e-pos').querySelector(`tr[data-i="${i}"]`); if (!z) return; const Q = E.positionen[i];
      z.querySelector('[data-k=ep]').value = komma(Q.ep); z.querySelector('[data-epb]').value = komma(r2(Q.ep * (1 + satz() / 100))); z.querySelector('[data-gp]').textContent = gesamt(Q); });
    summen();
  });
  $('#e-pos').addEventListener('change', ev => { if (ev.target.hasAttribute('data-mat')) { const P = E.positionen[+ev.target.closest('tr').dataset.i]; P.material = ev.target.checked; zeilen(); } });
  $('#e-pos').addEventListener('click', ev => { if (ev.target.closest('[data-weg]')) { E.positionen.splice(+ev.target.closest('tr').dataset.i, 1); zeilen(); } });
  $('#e-prod').onchange = e => { const b = k.produkte.find(x => x.id === e.target.value); if (b) { E.positionen.push(mitMonaten(positionAusProdukt(b))); zeilen(); } e.target.value = ''; };
  $('#e-neuprod').onclick = async () => {
    const st = await db.status(); if (st.nurLesen) { meldung('Die Datenbank ist nur zum Lesen geöffnet.', true); return; }
    const e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<form class="dialog klein" role="dialog" aria-modal="true" aria-labelledby="np-h"><h2 class="unter" id="np-h">Neues Produkt</h2>
      <div class="felder"><label class="feld breit"><span>Text</span><input id="np-text" required></label>
        <label class="feld"><span>Einheit</span><input id="np-einheit" list="e-einh" value="Stk."></label>
        <label class="feld"><span><span class="preismarke netto">Preis netto €</span></span><input id="np-ep" class="rechts preis-netto" inputmode="decimal" placeholder="0,00"></label>
        <label class="feld breit"><span>Art (§ 35a)</span><select id="np-art">${ARTEN.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label></div>
      <div id="np-f" role="alert"></div>
      <div class="knoepfe"><button type="submit" class="knopf haupt">Anlegen und einfügen</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`;
    const zu = () => e.remove(); e.querySelector('[data-nein]').onclick = zu; e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
    e.querySelector('form').onsubmit = async ev => {
      ev.preventDefault();
      const { produkt, fehler } = produktAusZeile({ id: neueId(), text: e.querySelector('#np-text').value, einheit: e.querySelector('#np-einheit').value, ep: e.querySelector('#np-ep').value, art: e.querySelector('#np-art').value });
      if (fehler.length) { e.querySelector('#np-f').innerHTML = `<ul class="fehlerliste">${fehler.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; return; }
      try {
        await db.abfrage("select rechnung.speichern('bausteine', $1, $2::jsonb)", [produkt.id, JSON.stringify(produkt)]);
        k.produkte.push(produkt); k.produkte.sort((a, b) => String(a.text).localeCompare(String(b.text), 'de'));
        $('#e-prod').insertAdjacentHTML('beforeend', `<option value="${esc(produkt.id)}">${esc(produkt.text)} (${produkt.ep ? EUR.format(produkt.ep) : 'Preis frei'} / ${esc(produkt.einheit)})</option>`);
        E.positionen.push(positionAusProdukt(produkt)); zeilen(); zu(); meldung('Produkt „' + produkt.text + '“ angelegt und eingefügt.');
      } catch (x) { e.querySelector('#np-f').innerHTML = `<p class="hinweiszeile">${esc(fehlertext(x))}</p>`; }
    };
    document.body.append(e); e.querySelector('#np-text').focus();
  };
  $('#e-leer').onclick = () => { E.positionen.push({ text: '', menge: 1, einheit: 'pauschal', ep: 0 }); zeilen(); const t = [...el.querySelectorAll('#e-pos textarea')].pop(); if (t) t.focus(); };
  $('#e-kom').onclick = () => { E.positionen.push({ typ: 'kommentar', text: '', menge: 0, ep: 0, einheit: '' }); zeilen(); const t = [...el.querySelectorAll('#e-pos textarea')].pop(); if (t) t.focus(); };
  $('#e-ab').onchange = () => { lesen(); if (jahrNachfuehren(E, { von: E.von, bis: E.bis })) artFelder(); else summen(); };
  $('#e-kunde').onchange = () => {
    const kd = String($('#e-kunde').value).split(' – ')[0].trim(); const x = k.kunden.get(kd); if (!x) return;
    E.kdnr = kd; E.empfaenger = [...(x.adresse || [])]; E.email = x.email || ''; if ((x.objekte || []).length === 1) E.objekt = x.objekte[0];
    $('#e-kdnr').value = kd; $('#e-emp').value = E.empfaenger.join('\n'); $('#e-mail').value = E.email; $('#e-obj').value = E.objekt || '';
  };
  /* Leistungszeitraum: „bis“ darf nie vor „von“ liegen */
  const zeitraumPruefen = feld => {
    const v = $('#e-von'), b = $('#e-bis');
    if (v.value && b.value && b.value < v.value) {
      if (feld === '#e-von') b.value = v.value; else v.value = b.value;
      meldung('Leistungszeitraum angepasst: „bis“ kann nicht vor „von“ liegen.');
    }
    b.min = v.value || '';
  };
  ['#e-von', '#e-bis', '#e-datum'].forEach(s => $(s).addEventListener('change', () => { const vorher = { von: E.von, bis: E.bis }; if (s !== '#e-datum') zeitraumPruefen(s); lesen(); if (s !== '#e-datum' && jahrNachfuehren(E, vorher)) { artFelder(); return; } if (!ST) { artZeigen(); E.ustSatz = ustFuer(k.firma, E.bis || E.von || E.datum); summen(); } }));
  if (getauscht) meldung('Leistungszeitraum war vertauscht und wurde richtiggestellt – bitte prüfen und speichern.');

  $('#e-zur').onclick = e => { e.preventDefault(); zurueck(); };
  $('#e-form').onsubmit = async ev => { ev.preventDefault(); lesen(); if (await entwurfSpeichern(E, k)) { delete E._hinweise; meldung('Gespeichert'); editorZeigen(el, E, k, { zurueck, oeffnen }); } };
  $('#e-fest').onclick = async () => { lesen(); if (await festschreiben(E, k)) oeffnen(E.nr); };
  $('#e-senden').onclick = async () => { lesen(); const { perEmail } = await import('./versand-ui.js'); if (await perEmail({ E, k })) oeffnen(E.nr, true); };
  if ($('#e-post')) $('#e-post').onclick = async () => { lesen(); const { perPost } = await import('./versand-ui.js'); if (await perPost({ E, k })) oeffnen(E.nr); };
  el.querySelectorAll('[data-anlage]').forEach(b => { b.onclick = async () => { try { lesen(); const vorjahr = async n => (await import('./versand-ui.js')).vorjahr(n); const a = (await anlagen(E, k.firma, { vorjahr })).find(x => x.name.startsWith(b.dataset.anlage)); if (a) await window.kontor.datei.pdfOeffnen(a.name, a.bytes); } catch (e) { meldung(fehlertext(e), true); } }; });
  $('#e-vorschau').onclick = async () => {
    lesen(); const box = $('#e-box'); box.hidden = false;
    try { const { bytes } = await rechnungsdatei({ ...E, status: 'entwurf' }, { firma: k.firma, kunde: k.kunden.get(String(E.kdnr)) }); await vorschauZeichnen(box, bytes); box.scrollIntoView({ behavior: 'smooth' }); }
    catch (e) { box.innerHTML = `<p class="hinweiszeile">${esc(fehlertext(e))}</p>`; }
  };
  $('#e-dup').onclick = () => { lesen(); const c = kopieAlsEntwurf(E, { nr: neueNummerKopie(k), firma: k.firma }); editorZeigen(el, c, k, { zurueck, oeffnen }); meldung('Kopie als neuer Entwurf – noch nicht gespeichert'); };
  const del = $('#e-del');
  if (del) del.onclick = async () => {
    if (!await frage('Entwurf löschen?', `Entwurf ${E._orig || E.nr} wird gelöscht. Das wird im Protokoll vermerkt.`, { ja: 'Löschen', gefahr: true })) return;
    try { await db.abfrage("select rechnung.loeschen('rechnungen', $1)", [E._orig || E.nr]); k.vorhanden.delete(E._orig || E.nr); meldung('Entwurf gelöscht'); zurueck(); }
    catch (e) { meldung(fehlertext(e), true); }
  };
}

export { dateiname };
