'use strict';
/* Offline-Betrieb (Kontor 3.2.28) – JK Soft · Jens Kutzscher
   Ohne Internet arbeitet Kontor mit einem lokalen Spiegel der Server-Daten (PGlite auf der Festplatte).
   Regel, nicht verhandelbar: Rechnungsnummern vergibt nur die Server-Datenbank. Offline gibt es deshalb
   kein Festschreiben, kein Stornieren, keinen Versand, keine Zahlungen und keine Firmendaten-Änderung –
   nur Entwürfe, Kunden, Bausteine und neue Arbeitsnotizen. Diese Änderungen werden in eine Warteliste
   geschrieben und beim nächsten Netz in derselben Reihenfolge auf dem Server nachgeholt.
   Danach wird der Spiegel neu vom Server geholt. */
const fs = require('fs');
const path = require('path');

const SCHREIBEND = /\b(insert\s+into|update\s+rechnung\.|delete\s+from|rechnung\.(speichern|loeschen|protokollieren|status|festschreiben|zahlung_\w+|mail_\w+|jahre_abschliessen|jahresabschluss_\w+|backup_merken|wiederherstellen|az|sprach_\w+)\s*\()/i;

const NETZFEHLER = /ECONNRE|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|getaddrinfo|Connection terminated|connection timeout|timeout exceeded|Query read timeout|not queryable|Client has encountered a connection error|EPIPE|Netz weg|Kein Netz/i;
const letzteZeit = g => Math.max(0, ...[g && g.erstellt, g && g.zuletzt].map(x => Date.parse((x && x.zeit) || '') || 0));   // Gerätesignatur

const istEntwurfsNr = nr => /^E-\d{8}-/.test(String(nr || ''));

/* Darf diese Abfrage offline laufen? → { ok, merken, grund } (merken = in die Warteliste) */
function pruefeOffline(sql, werte = []) {
  const s = String(sql || '').replace(/\s+/g, ' ').trim();
  if (!SCHREIBEND.test(s)) return { ok: true, merken: false };
  let m = s.match(/^select rechnung\.speichern\('(\w+)'/i);
  if (m) {
    const art = m[1];
    if (art === 'kunden' || art === 'bausteine') return { ok: true, merken: true };
    if (art === 'rechnungen') {
      let doc = {}; try { doc = typeof werte[1] === 'string' ? JSON.parse(werte[1]) : (werte[1] || {}); } catch (e) {}
      if ((doc.status || 'entwurf') === 'entwurf') return { ok: true, merken: true, nurEntwurf: String(werte[0]) };
      return { ok: false, grund: 'Offline lassen sich nur Entwürfe speichern. Die Rechnungsnummer vergibt Kontor erst wieder mit Internet.' };
    }
    return { ok: false, grund: 'Firmendaten lassen sich offline nicht ändern – das geht wieder, sobald Internet da ist.' };
  }
  m = s.match(/^select rechnung\.loeschen\('(\w+)'/i);
  if (m) {
    if (m[1] === 'bausteine') return { ok: true, merken: true };
    if (m[1] === 'rechnungen') return { ok: true, merken: true, nurEntwurf: String(werte[0]) };
    return { ok: false, grund: 'Offline lassen sich nur Entwürfe verwerfen.' };
  }
  if (/^select rechnung\.protokollieren\(/i.test(s)) return { ok: true, merken: true };
  if (/^insert into rechnung\.spickzettel /i.test(s)) return { ok: true, merken: true };
  if (/rechnung\.festschreiben\(/i.test(s)) return { ok: false, grund: 'Offline – Festschreiben geht erst wieder mit Internet. Nur so kann keine Rechnungsnummer doppelt vergeben werden. Dein Entwurf bleibt gespeichert.' };
  return { ok: false, grund: 'Offline – das geht erst wieder, sobald Internet da ist. Entwürfe kannst du weiter schreiben.' };
}

/* Warteliste als Datei: übersteht Absturz und Neustart */
function warteliste(datei) {
  const lesen = () => { try { const j = JSON.parse(fs.readFileSync(datei, 'utf8')); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
  const schreiben = (l) => { const tmp = datei + '.neu'; fs.writeFileSync(tmp, JSON.stringify(l)); fs.renameSync(tmp, datei); };
  return {
    alle: lesen,
    anzahl: () => lesen().length,
    hinzu: (sql, werte) => { const l = lesen(); l.push({ sql, werte, zeit: new Date().toISOString() }); schreiben(l); },
    ersterWeg: () => { const l = lesen(); l.shift(); schreiben(l); }
  };
}

/* Datenquelle „offline“: liest aus dem Spiegel, schreibt nur Erlaubtes und merkt es sich */
function offlineQuelle(spiegel, liste, stand) {
  const abfrage = async (sql, werte = []) => {
    const p = pruefeOffline(sql, werte);
    if (!p.ok) throw new Error(p.grund);
    if (p.nurEntwurf) {
      /* Nur echte Entwürfe: eine festgeschriebene Rechnung bleibt auch offline unantastbar */
      const z = (await spiegel.abfrage('select status from rechnung.rechnungen where nr = $1', [p.nurEntwurf]))[0];
      if (z && z.status !== 'entwurf') throw new Error('Diese Rechnung ist festgeschrieben und bleibt unveränderbar.');
    }
    const r = await spiegel.abfrage(sql, werte);
    if (p.merken) liste.hinzu(sql, werte);
    return r;
  };
  const gesperrt = async () => { throw new Error('Offline – das geht erst wieder, sobald Internet da ist.'); };
  return {
    art: 'server', offline: true, stand,
    beschreibung: 'Offline: lokaler Spiegel' + (stand ? ' vom ' + new Date(stand).toLocaleString('de-DE') : ''),
    nurLesen: false, zertifikatGeprueft: null,
    abfrage, ausfuehren: gesperrt, transaktion: gesperrt,
    schliessen: () => spiegel.schliessen()
  };
}

/* Warteliste auf dem Server nachholen, Eintrag für Eintrag. Ein Entwurf, der auf dem Server
   inzwischen festgeschrieben wurde, wird nicht überschrieben, sondern als eigener Entwurf gerettet. */
async function abgleichen(server, liste, { protokoll = () => {} } = {}) {
  let ok = 0, gerettet = 0;
  for (const e of liste.alle()) {
    let { sql, werte } = e;
    const m = /^select rechnung\.speichern\('rechnungen'/i.test(String(sql).trim());
    if (m) {
      const da = (await server.abfrage('select status, doc->\'geraet\' as g from rechnung.rechnungen where nr = $1', [werte[0]]))[0];
      const fest = da && da.status !== 'entwurf';
      /* An einem anderen Rechner inzwischen weitergeschrieben (Gerätesignatur jünger als die Offline-Änderung): beide Fassungen behalten */
      const juenger = da && !fest && letzteZeit(da.g) > (Date.parse(e.zeit) || Infinity);
      if (fest || juenger) {
        const neu = werte[0] + '-offline';
        werte = [neu, werte[1]]; gerettet++;
        protokoll('Offline-Entwurf ' + e.werte[0] + ' als ' + neu + ' gerettet (' + (fest ? 'auf dem Server schon festgeschrieben' : 'an einem anderen Rechner inzwischen weiter bearbeitet') + ')');
      }
    }
    try { await server.abfrage(sql, werte); ok++; }
    catch (x) {
      if (NETZFEHLER.test(String(x && x.message))) throw x;   // Netz wieder weg: Eintrag bleibt auf der Warteliste
      /* Ein Eintrag, der auf dem Server nicht mehr passt (z. B. schon gelöscht), darf den Rest nicht blockieren */
      protokoll('Offline-Änderung nicht übernommen: ' + x.message);
    }
    liste.ersterWeg();
  }
  return { ok, gerettet };
}

/* Spiegel neu bauen: Sicherung vom Server holen, in eine frische lokale Datenbank einspielen, dann tauschen */
async function spiegelBauen(server, { ordner, oeffneLokal, migrieren, migrationen, version }) {
  const daten = (await server.abfrage('select rechnung.sicherung() as s'))[0].s;
  const neu = ordner + '-neu';
  fs.rmSync(neu, { recursive: true, force: true });
  const db = await oeffneLokal({ ordner: neu });
  try {
    const mig = await migrieren(db, { ordner: migrationen, version });
    if (mig.fehler) throw new Error('Spiegel: ' + mig.fehler);
    await db.abfrage('select rechnung.wiederherstellen($1::jsonb)', [JSON.stringify(daten)]);
  } finally { await db.schliessen(); }
  /* Tausch: die bisherige Kopie bleibt als „-vorher“ liegen. So gibt es zu jedem Zeitpunkt mindestens eine vollständige Kopie. */
  const vorher = ordner + '-vorher';
  if (fs.existsSync(ordner)) { fs.rmSync(vorher, { recursive: true, force: true }); fs.renameSync(ordner, vorher); }
  fs.renameSync(neu, ordner);
  const stand = new Date().toISOString();
  fs.writeFileSync(path.join(path.dirname(ordner), 'spiegel-stand.json'), JSON.stringify({ stand }));
  return stand;
}
const spiegelDa = ordner => fs.existsSync(ordner) || fs.existsSync(ordner + '-vorher');
/* Kopie öffnen. Ist sie beschädigt oder fehlt sie (Absturz mitten im Tausch), gilt die vorige.
   Die beschädigte wird nicht gelöscht, sondern beiseitegelegt. */
async function spiegelOeffnen(ordner, oeffneLokal) {
  let fehler = null;
  if (fs.existsSync(ordner)) {
    let db = null;
    try { db = await oeffneLokal({ ordner }); await db.abfrage('select count(*) from rechnung.rechnungen'); return db; }
    catch (e) { fehler = e; try { if (db) await db.schliessen(); } catch (x) {} }
  }
  const vorher = ordner + '-vorher';
  if (!fs.existsSync(vorher)) throw fehler || new Error('Keine lokale Kopie vorhanden');
  if (fs.existsSync(ordner)) { fs.rmSync(ordner + '-defekt', { recursive: true, force: true }); fs.renameSync(ordner, ordner + '-defekt'); }
  fs.renameSync(vorher, ordner);
  const db = await oeffneLokal({ ordner }); await db.abfrage('select count(*) from rechnung.rechnungen'); return db;
}
function spiegelStand(ordner) {
  try { return JSON.parse(fs.readFileSync(path.join(path.dirname(ordner), 'spiegel-stand.json'), 'utf8')).stand; } catch (e) { return null; }
}

module.exports = { pruefeOffline, warteliste, offlineQuelle, abgleichen, spiegelBauen, spiegelStand, spiegelDa, spiegelOeffnen, NETZFEHLER, istEntwurfsNr };
