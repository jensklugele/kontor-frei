// Jahresabschluss: automatische Sperre am 31.01. des Folgejahres (macht die Datenbank selbst) und Abschlussdatei für den Steuerberater – wie Kontor 2.2.4.
// Die Abschlussdatei landet im Ablageordner unter „Steuerberater“; Name, Prüfsumme und Größe werden in der Datenbank vermerkt (einmalig, unveränderbar).
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';

const zeit = v => (v ? new Date(v).toLocaleString('de-DE') : '');

export function bestaetigung(A, firmaName, jetzt = new Date()) {
  const j = A.jahr;
  return `JAHRESABSCHLUSS ${j} – automatisch erstellt von Kontor
${firmaName || ''}

Das Rechnungsjahr ${j} wurde am 31.01.${j + 1} um 24:00 Uhr automatisch gesperrt.
Ab diesem Zeitpunkt kann für ${j} keine Rechnung mehr festgeschrieben werden.
Die Sperre gilt in der Datenbank selbst und kann nicht von Hand aufgehoben werden.

Erfasst in der Datenbank am:  ${zeit(A.erfasst_am)}
Anzahl Belege ${j}:            ${A.anzahl}
Prüfsumme aller Belege (SHA-256 über Nummer und Festschreibungs-Prüfsumme jeder Rechnung):
${A.belege_hash}

Inhalt dieses Pakets: siehe LIESMICH.txt
Datei erzeugt am ${jetzt.toLocaleString('de-DE')}.
`;
}

async function abschlussDatei(A, firma) {
  const { bauen } = await import('../steuerberater/index.js');
  const zeilen = await db.abfrage('select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen');
  const kunden = new Map((await db.abfrage('select kdnr, doc from rechnung.kunden')).map(z => [String(z.kdnr), { ...z.doc, kdnr: z.kdnr }]));
  const { ausZeile } = await import('../rechnungen/kern.js');
  const P = await bauen('jahr', String(A.jahr), { liste: zeilen.map(ausZeile), firma, kunden });
  const z = new window.JSZip();
  z.file('00_Jahresabschluss_' + A.jahr + '_Bestaetigung.txt', bestaetigung(A, firma.name));
  P.teile.forEach(t => z.file(t.name, t.data));
  if (P.belegBlob) { const zb = await window.JSZip.loadAsync(P.belegBlob); for (const [n, f] of Object.entries(zb.files)) if (!f.dir) z.file(n, await f.async('uint8array')); }
  const bytes = await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  const name = 'Jahresabschluss_' + A.jahr + '_' + String(firma.name || 'Kontor').replace(/[^A-Za-z0-9äöüÄÖÜß]+/g, '_').replace(/_+$/, '') + '.zip';
  const sha = await window.HMS.sha256(bytes);
  await window.kontor.ablage.schreiben('Steuerberater/' + name, bytes);
  await db.abfrage('select rechnung.jahresabschluss_datei($1, $2, $3, $4)', [A.jahr, name, sha, bytes.length]);
  return name;
}

let LAEUFT = false;
/* Beim Start und alle 6 Stunden: gesperrte Jahre erfassen, fehlende Abschlussdateien erzeugen. Nur mit Schreibrecht. */
export async function abschlussPruefen() {
  if (LAEUFT || !window.HMS || !window.JSZip) return []; LAEUFT = true;
  try {
    const st = await db.status(); if (!st.bereit || st.nurLesen) return [];
    const firma = (await db.abfrage('select doc from rechnung.firma where id = 1'))[0]?.doc || {};
    let L = (await db.abfrage('select rechnung.jahre_abschliessen() as r'))[0].r || [];
    for (const A of L) {
      if (A.datei) continue;
      try { const n = await abschlussDatei(A, firma); meldung('Jahr ' + A.jahr + ' automatisch abgeschlossen. Die Abschlussdatei für den Steuerberater liegt im Ablageordner unter „Steuerberater“: ' + n); }
      catch (e) { meldung('Jahr ' + A.jahr + ' ist gesperrt, aber die Abschlussdatei konnte nicht abgelegt werden: ' + fehlertext(e) + '. Kontor versucht es beim nächsten Start erneut.', true); }
    }
    L = (await db.abfrage('select coalesce(jsonb_agg(to_jsonb(j) order by j.jahr), \'[]\'::jsonb) as r from rechnung.jahresabschluss j'))[0].r;
    return L;
  } catch (e) { console.warn('Jahresabschluss', e); return []; } finally { LAEUFT = false; }
}

/* Karte für den Bereich Sicherung (nur lesen) */
export async function karte() {
  let L = []; try { L = (await db.abfrage('select coalesce(jsonb_agg(to_jsonb(j) order by j.jahr), \'[]\'::jsonb) as r from rechnung.jahresabschluss j'))[0].r || []; } catch (e) { /* Tabelle fehlt nur bei sehr alten Datenbanken */ }
  const h = new Date(); const naechstesJahr = h.getMonth() === 0 ? h.getFullYear() - 1 : h.getFullYear();
  return `<div class="karte"><h2 class="unter">Jahresabschlüsse (automatische Sperre)</h2>
    <p class="blass">Jedes Rechnungsjahr wird am 31. Januar des Folgejahres um 24 Uhr automatisch gesperrt – durch die Datenbank selbst, ohne Klick und nicht rückgängig zu machen. Danach kann für dieses Jahr nichts mehr festgeschrieben werden; Zahlungen und Stornos (mit aktuellem Datum) bleiben möglich. Gleichzeitig legt Kontor die Abschlussdatei für den Steuerberater im Ablageordner unter „Steuerberater“ ab.</p>
    ${L.length ? `<div class="tabellenrahmen"><table class="liste"><thead><tr><th>Jahr</th><th>Gesperrt seit</th><th class="zahl">Belege</th><th>Prüfsumme</th><th>Abschlussdatei</th></tr></thead><tbody>${L.map(a => `<tr><td><strong>${a.jahr}</strong></td><td>${esc(zeit(a.gesperrt_ab))}</td><td class="zahl">${a.anzahl}</td><td><code title="${esc(a.belege_hash)}">${esc(String(a.belege_hash).slice(0, 16))}…</code></td><td>${a.datei ? esc(a.datei) + '<br><span class="blass">' + esc(zeit(a.datei_am)) + '</span>' : '<span class="blass">wird beim nächsten Start erzeugt</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : `<p class="blass">Noch kein Jahr abgeschlossen. Nächste Sperre: Jahr ${naechstesJahr} am 31.01.${naechstesJahr + 1} um 24 Uhr.</p>`}</div>`;
}
