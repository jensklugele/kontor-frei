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

const NETZFEHLER = /ECONNRE|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|getaddrinfo|Connection terminated|connection timeout|timeout exceeded|Query read timeout|not queryable|Client has encountered a connection error|EPIPE|Netz weg|Kein Netz|ENETDOWN|EADDRNOTAVAIL|calling end on the pool/i;
const { randomUUID } = require('crypto');

const istEntwurfsNr = nr => /^E-\d{8}-/.test(String(nr || ''));

/* Darf diese Abfrage offline laufen? → { ok, merken, grund } (merken = in die Warteliste) */
function pruefeOffline(sql, werte = []) {
  const s = String(sql || '').replace(/\s+/g, ' ').trim();
  if (!SCHREIBEND.test(s)) return { ok: true, merken: false };
  /* Die Kennung muss als erster Wert übergeben sein, sonst ließe sich beim Abgleich nicht prüfen, ob ein anderer Rechner dasselbe geändert hat */
  if (/^select rechnung\.(speichern|loeschen)\('(kunden|bausteine|rechnungen)'/i.test(s) && !/^select rechnung\.\w+\('\w+', ?\$1\b/i.test(s)) return { ok: false, grund: 'Offline lässt sich das nicht sicher merken. Bitte mit Internet noch einmal.' };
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

/* Was will ein Eintrag? */
const ARTVON = sql => { const m = String(sql).match(/^\s*select rechnung\.(speichern|loeschen)\('(\w+)'/i); return m ? { tun: m[1].toLowerCase(), art: m[2] } : { tun: 'sonst', art: '' }; };
const ZEILE = { rechnungen: "select doc, status from rechnung.rechnungen where nr = $1", kunden: 'select doc from rechnung.kunden where kdnr = $1', bausteine: 'select doc from rechnung.bausteine where id = $1' };

/* Warteliste als Datei: übersteht Absturz und Neustart */
function warteliste(datei) {
  /* Ein unlesbares Merkbuch wird beiseitegelegt, nie überschrieben */
  const lesen = () => {
    let t; try { t = fs.readFileSync(datei, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    try { const j = JSON.parse(t); if (Array.isArray(j)) return j; } catch (e) { /* unten */ }
    fs.renameSync(datei, datei + '.defekt-' + Date.now()); return [];
  };
  const schreiben = (l) => { const tmp = datei + '.neu'; fs.writeFileSync(tmp, JSON.stringify(l)); fs.renameSync(tmp, datei); };
  return {
    alle: lesen,
    anzahl: () => lesen().length,
    hinzu: (sql, werte, basis) => { const l = lesen(), id = randomUUID(); l.push({ id, sql, werte, zeit: new Date().toISOString(), ...(basis === undefined ? {} : { basis }) }); schreiben(l); return id; },
    weg: id => schreiben(lesen().filter(e => e.id !== id)),
    /* Einträge aus älteren Fassungen haben noch keine Kennung */
    kennungen: () => { const l = lesen(); if (l.some(e => !e.id)) schreiben(l.map(e => (e.id ? e : { ...e, id: randomUUID() }))); },
    /* Entwurf oder neuer Kunde hat beim Abgleich eine andere Kennung bekommen: spätere Einträge folgen ihr */
    umleiten: (art, von, nach) => schreiben(lesen().map((e, i) => {
      if (!i) return e;
      const w = ARTVON(e.sql);
      if (w.art === art && e.werte[0] === von) return { ...e, werte: [nach, ...e.werte.slice(1).map(x => (typeof x === 'string' && art === 'kunden' ? JSON.stringify({ ...JSON.parse(x), kdnr: nach }) : x))], umgeleitet: true };
      if (art === 'kunden' && w.art === 'rechnungen' && w.tun === 'speichern') { const d = JSON.parse(e.werte[1]); if (String(d.kdnr) === String(von)) return { ...e, werte: [e.werte[0], JSON.stringify({ ...d, kdnr: nach })] }; }
      return e;
    })),
    leeren: () => schreiben([])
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
    if (!p.merken) return spiegel.abfrage(sql, werte);
    /* Erst ins Merkbuch, dann in die Kopie: Ein Absturz dazwischen verliert nichts. basis = Stand, auf dem die Änderung aufbaut (null = neu) */
    const w = ARTVON(sql); let basis;
    if (ZEILE[w.art]) { const z = (await spiegel.abfrage(ZEILE[w.art], [werte[0]]))[0]; basis = z ? z.doc : null; }
    const id = liste.hinzu(sql, werte, basis);
    try { return await spiegel.abfrage(sql, werte); } catch (e) { liste.weg(id); throw e; }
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

/* ---------- Abgleich ----------
   Schiedsrichter ist die Datenbank auf dem Server. Verglichen werden Inhalte, nie Uhrzeiten: Rechneruhren können falsch gehen.
   Jeder Eintrag läuft in einer Transaktion mit Sperre. Seine Kennung steht danach im Protokoll des Servers; bricht das Netz ab,
   nachdem der Server schon gespeichert hat, wird der Eintrag beim nächsten Mal erkannt und nicht doppelt ausgeführt. */
const stabil = v => Array.isArray(v) ? '[' + v.map(stabil).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stabil(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
const NEBENSACHE = ['geraet', '_id', '_orig', '_neu', '_db', 'id', 'nr', 'kdnr'];
const kern = d => { const o = { ...(d || {}) }; NEBENSACHE.forEach(k => delete o[k]); return o; };
const gleich = (a, b) => stabil(kern(a)) === stabil(kern(b));

/* Feld für Feld zusammenführen: basis (gemeinsamer alter Stand), dort (Server), hier (offline geändert) */
function zusammenfuehren(basis, dort, hier) {
  const doc = { ...dort }, streit = [];
  for (const k of new Set([...Object.keys(kern(basis)), ...Object.keys(kern(dort)), ...Object.keys(kern(hier))])) {
    const b = stabil((basis || {})[k]), d = stabil((dort || {})[k]), h = stabil((hier || {})[k]);
    if (h === b || h === d) continue;                                   // hier nichts geändert, oder beide dasselbe
    if (d === b) { if (hier[k] === undefined) delete doc[k]; else doc[k] = hier[k]; continue; }   // nur hier geändert
    streit.push({ feld: k, dort: (dort || {})[k] ?? null, hier: (hier || {})[k] ?? null });       // beide verschieden: Mensch entscheidet
  }
  if (hier && hier.geraet) doc.geraet = hier.geraet;
  return { doc, streit };
}
const ERLEDIGT = 'Offline-Änderung übertragen';
async function abgleichen(server, liste, { protokoll = () => {}, konflikt = () => {} } = {}) {
  let ok = 0, gerettet = 0, streitfaelle = 0, schonDa = 0;
  liste.kennungen();
  for (let e; (e = liste.alle()[0]);) {
    const { sql, werte, basis } = e, w = ARTVON(sql); let umleitung = null, merk = null;
    try {
      const r = await server.transaktion(async t => {
        await t.abfrage("select pg_advisory_xact_lock(470132)");         // nie zwei Rechner gleichzeitig
        if ((await t.abfrage("select 1 from rechnung.protokoll where aktion = $1 and details->>'op' = $2 limit 1", [ERLEDIGT, e.id])).length) return 'schonda';
        const da = ZEILE[w.art] ? (await t.abfrage(ZEILE[w.art] + ' for update', [werte[0]]))[0] : null;
        let neu = werte, tun = true, was = '';
        if (w.art === 'rechnungen' && w.tun === 'speichern') {
          const hier = JSON.parse(werte[1]), entwurf = da && da.status === 'entwurf';
          const passt = basis === undefined ? (!da || entwurf) : e.umgeleitet ? (!da || entwurf) : basis === null ? !da : entwurf && gleich(da.doc, basis);
          if (!passt && !(entwurf && gleich(da.doc, hier))) {
            umleitung = werte[0].replace(/-offline-\w+$/, '') + '-offline-' + e.id.slice(0, 4);
            was = !da ? 'am anderen Rechner schon fertiggestellt oder gelöscht' : entwurf ? 'am anderen Rechner auch geändert' : 'schon festgeschrieben';
            neu = [umleitung, JSON.stringify({ ...hier, nr: umleitung })];
          }
        } else if (w.art === 'kunden' && w.tun === 'speichern' && basis === null && da && String(da.doc.name || '').trim() !== String(JSON.parse(werte[1]).name || '').trim()) {
          /* Zwei Rechner haben dieselbe neue Kundennummer vergeben: zwei Kunden, nicht vermischen */
          umleitung = werte[0] + '-' + e.id.slice(0, 4); neu = [umleitung, JSON.stringify({ ...JSON.parse(werte[1]), kdnr: umleitung })]; was = 'Kundennummer war schon vergeben';
        } else if (w.tun === 'speichern' && !e.umgeleitet && basis !== undefined && da && !gleich(da.doc, basis)) {
          const z = zusammenfuehren(basis, da.doc, JSON.parse(werte[1])); neu = [werte[0], JSON.stringify(z.doc)];
          if (z.streit.length) merk = { art: w.art, id: werte[0], name: (da.doc.name || da.doc.text || werte[0]), felder: z.streit, geraet: { dort: da.doc.geraet, hier: z.doc.geraet } };
          was = 'zusammengeführt';
        } else if (w.tun === 'speichern' && basis && !da) { was = 'am anderen Rechner gelöscht, hier geändert: bleibt erhalten'; }
        else if (w.tun === 'loeschen') {
          if (!da) tun = false;
          else if ((basis && !gleich(da.doc, basis)) || (da.status && da.status !== 'entwurf')) { tun = false; was = 'nicht gelöscht, am anderen Rechner inzwischen geändert'; }
        }
        if (tun) await t.abfrage(sql, neu);
        await t.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', [ERLEDIGT, w.art === 'rechnungen' ? neu[0] : null, JSON.stringify({ op: e.id, ...(umleitung ? { neu: umleitung } : {}), zeit: e.zeit, ...(was ? { hinweis: was } : {}) })]);
        /* Vor dem Abschluss der Transaktion merken (doppelte Meldungen filtert die Liste): So geht auch bei einem Absturz jetzt kein Streitfall verloren */
        if (umleitung) konflikt({ op: e.id, art: w.art === 'kunden' ? 'kunde-doppelt' : 'entwurf', id: umleitung, name: (w.art === 'kunden' ? JSON.parse(werte[1]).name : (JSON.parse(werte[1]).betreff || JSON.parse(werte[1]).objekt)) || werte[0], original: werte[0], grund: was });
        if (merk) konflikt({ op: e.id, ...merk });
        return 'ok';
      });
      if (umleitung) gerettet++; if (merk) streitfaelle++;
      if (r === 'schonda') { schonDa++; const u = (await server.abfrage("select details->>'neu' as neu from rechnung.protokoll where aktion = $1 and details->>'op' = $2", [ERLEDIGT, e.id]))[0]; if (u && u.neu) umleitung = u.neu; }
      else ok++;
      if (umleitung) liste.umleiten(w.art, werte[0], umleitung);
    } catch (x) {
      if (NETZFEHLER.test(String(x && x.message)) || (x && /^(08|57P|53|40|28|42501)/.test(x.code || ''))) throw x;   // Netz weg oder Server gerade nicht bereit: Eintrag bleibt stehen
      /* Passt dauerhaft nicht: Inhalt aufheben und zeigen, nie still verwerfen */
      konflikt({ op: e.id, art: 'abgelehnt', id: String((werte || [])[0] || ''), name: String((werte || [])[0] || ''), grund: x.message, inhalt: { sql, werte } });
      protokoll('Offline-Änderung nicht übernommen: ' + x.message);
    }
    liste.weg(e.id);
  }
  return { ok, gerettet, streit: streitfaelle, schonDa };
}

/* Streitfälle als Datei: bleiben stehen, bis der Mensch entschieden hat */
function konfliktListe(datei) {
  const lesen = () => { let t; try { t = fs.readFileSync(datei, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } try { const j = JSON.parse(t); if (Array.isArray(j)) return j; } catch (e) { /* unten */ } fs.renameSync(datei, datei + '.defekt-' + Date.now()); return []; };
  const schreiben = l => { fs.writeFileSync(datei + '.neu', JSON.stringify(l)); fs.renameSync(datei + '.neu', datei); };
  return { alle: lesen, hinzu: k => { const l = lesen(); if (!l.some(x => x.op === k.op)) { l.push({ ...k, zeit: new Date().toISOString() }); schreiben(l); } }, weg: op => schreiben(lesen().filter(x => x.op !== op)) };
}
/* Entscheidung eintragen: wahl = { feld: 'hier' | 'dort' }. Der Server hat „dort“ schon. */
async function streitLoesen(server, k, wahl) {
  if (!['kunden', 'bausteine'].includes(k.art)) return;
  const felder = k.felder.filter(f => wahl[f.feld] === 'hier'); if (!felder.length) return;
  await server.transaktion(async t => {
    const z = (await t.abfrage(ZEILE[k.art] + ' for update', [k.id]))[0]; if (!z) throw new Error('Den Eintrag gibt es nicht mehr.');
    const doc = { ...z.doc }; for (const f of felder) { if (f.hier === null) delete doc[f.feld]; else doc[f.feld] = f.hier; }
    await t.abfrage(`select rechnung.speichern('${k.art}', $1, $2::jsonb)`, [k.id, JSON.stringify(doc)]);
  });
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

module.exports = { pruefeOffline, warteliste, offlineQuelle, abgleichen, zusammenfuehren, konfliktListe, streitLoesen, spiegelBauen, spiegelStand, spiegelDa, spiegelOeffnen, NETZFEHLER, SCHREIBEND, istEntwurfsNr };
