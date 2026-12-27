/* Kontor – Hauptprozess (Electron)
   JK Soft · Jens Kutzscher, Leipzig · Apache 2.0
   Stand Etappe 3: Datenschicht (lokal mit PGlite oder Server/Supabase). Keine Updates, kein Zugriff auf die installierte Kontor-Fassung. */
'use strict';
const { app, BrowserWindow, Menu, ipcMain, dialog, shell, session, safeStorage, nativeTheme, net, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const MARKE = require('../shared/marke');
const DATEN = require('./daten');
const { sicherungLesen } = require('./daten/sicherungsdatei');
const OFFLINE = require('./daten/offline');
const { oeffneLokal } = require('./daten/lokal');

const ENTWICKLUNG = /-dev/.test(app.getVersion());

/* Eigener Datenordner: die Entwicklungsfassung darf die Daten der installierten Kontor-Fassung (…\AppData\Roaming\Kontor) nie berühren. */
app.setName(ENTWICKLUNG ? 'Kontor Entwicklung' : 'Kontor');
app.setPath('userData', path.join(app.getPath('appData'), ENTWICKLUNG ? 'Kontor-Entwicklung' : 'Kontor'));
if (process.platform === 'win32') app.setAppUserModelId(ENTWICKLUNG ? 'de.jksoft.kontor.entwicklung' : 'de.kontor.rechnung');   // wie 1.8.0: angeheftete Verknüpfungen bleiben gültig
if (!app.requestSingleInstanceLock()) app.quit();

let FENSTER = null;
let DB = null;
let START = null;
let GEWAEHLT = null;
let DARF_SCHLIESSEN = false;
let OBERFLAECHE = null;   // geladene Oberfläche: Grundinstallation oder geprüftes Update
let DATENSTATUS = { bereit: false, meldung: 'Datenbank wird geöffnet …' };

/* ---------- Ablageordner (Rechnungs-PDFs, Sicherungen, DATEV) – wie „lokale Ablage“ in 2.2.4 ---------- */
const PROGRAMM_EINST = () => path.join(app.getPath('userData'), 'einstellungen.json');
function einstLesen() { try { return JSON.parse(fs.readFileSync(PROGRAMM_EINST(), 'utf8')); } catch (e) { return {}; } }
function einstSchreiben(neu) { fs.writeFileSync(PROGRAMM_EINST(), JSON.stringify({ ...einstLesen(), ...neu }, null, 1)); }
const ablage = () => einstLesen().ablage || path.join(app.getPath('documents'), ENTWICKLUNG ? 'Kontor-Entwicklung' : 'Kontor');
/* Pfad innerhalb der Ablage – nie außerhalb (keine ..-Tricks, keine unzulässigen Zeichen) */
function ablagePfad(rel) {
  const b = path.resolve(ablage());
  const teile = String(rel || '').split(/[\\/]+/).filter(Boolean).map(t => t.replace(/[<>:"|?*\x00-\x1f]/g, '_').replace(/^\.+$/, '_'));
  const p = path.resolve(b, ...teile);
  if (p === b || !p.startsWith(b + path.sep)) throw new Error('Ungültiger Pfad');
  return p;
}

/* ---------- Datenquelle ---------- */
const VERBINDUNG = () => path.join(app.getPath('userData'), 'verbindung.json');
function einstellungLesen() { try { return JSON.parse(fs.readFileSync(VERBINDUNG(), 'utf8')); } catch (e) { return { art: 'lokal' }; } }
function passwort(e) {
  if (!e.pw) return undefined;
  try { return safeStorage.decryptString(Buffer.from(e.pw, 'base64')); } catch (x) { return undefined; }
}
/* Nach einer Neuinstallation gibt der Schlüsselbund (Mac) das Passwort erst nach Zustimmung heraus. Das ist kein fehlendes Internet und muss auch so heißen */
const SCHLUESSELBUND = 'Der Schlüsselbund gibt das gespeicherte Datenbank-Passwort nicht heraus';
/* Anderer Server heißt andere Daten: Das Merkbuch gehört zum alten, die lokale Kopie auch */
function zielWechsel(neu) {
  const alt = einstellungLesen(), z = v => (v.art === 'server' ? String(v.adresse || v.projekt || '') : ''); if (!z(alt) || z(alt) === z(neu)) return;
  if (WARTELISTE().anzahl()) throw new Error('Es warten noch Änderungen von unterwegs auf die bisherige Datenbank. Bitte erst einmal mit Internet starten, dann die Verbindung wechseln.');
  for (const o of [SPIEGEL(), SPIEGEL() + '-vorher']) fs.rmSync(o, { recursive: true, force: true }); fs.rmSync(path.join(path.dirname(SPIEGEL()), 'spiegel-stand.json'), { force: true }); LOKAL = { stand: null, ausstehend: 0, zustand: 'aus', meldung: '' };
}
function verbindungSpeichern(e) {
  zielWechsel({ art: e.art === 'server' ? 'server' : 'lokal', adresse: e.adresse, projekt: e.projekt });
  const neu = { art: e.art === 'server' ? 'server' : 'lokal' };
  if (neu.art === 'server') {
    if (e.adresse) { neu.adresse = String(e.adresse).trim(); if (e.benutzer && e.benutzer !== 'postgres') { const u = new URL(neu.adresse); u.username = ''; u.password = ''; neu.adresse = u.toString(); } } else { neu.projekt = String(e.projekt || '').trim(); neu.region = String(e.region || 'eu-central-1').trim(); }
    const alt = einstellungLesen();
    if (e.benutzer && e.benutzer !== 'postgres') neu.benutzer = String(e.benutzer);   // eigener Zugang dieses Rechners
    if (e.passwort) neu.pw = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(e.passwort)).toString('base64') : null;
    else if (alt.pw && (alt.projekt === neu.projekt || alt.adresse === neu.adresse)) { neu.pw = alt.pw; if (alt.benutzer) neu.benutzer = alt.benutzer; }
    if (e.passwort && !neu.pw) throw new Error('Das Passwort kann auf diesem Rechner nicht verschlüsselt gespeichert werden.');
  }
  fs.writeFileSync(VERBINDUNG(), JSON.stringify(neu, null, 1));
}
async function neuVerbinden() {
  const alt = DB; DB = null; DATENSTATUS = { bereit: false, meldung: 'Verbinde neu …' };
  if (alt) { try { await alt.schliessen(); } catch (x) {} }
  START = datenStarten(); await START; return DATENSTATUS;
}

/* ---------- Offline-Betrieb: lokaler Spiegel, Warteliste, Abgleich ---------- */
/* Lokal-Ordner: frei wählbar (z. B. D:\kontor\Lokal), sonst im Programmordner. Darin liegt die Datenbank-Kopie. */
const LOKAL_ORDNER = () => einstLesen().lokalOrdner || null;
const SPIEGEL = () => LOKAL_ORDNER() ? path.join(LOKAL_ORDNER(), 'datenbank') : path.join(app.getPath('userData'), 'spiegel');
/* Dem Ordner unter Windows ein eigenes Bild geben (desktop.ini + Symbol), überall sonst nur eine Lies-mich-Datei */
function lokalOrdnerSchmuecken(ordner) {
  try {
    fs.mkdirSync(ordner, { recursive: true });
    fs.writeFileSync(path.join(ordner, 'LIES MICH.txt'), 'Kontor – lokale Kopie für die Arbeit ohne Internet.\r\nBitte nichts darin ändern oder löschen. Kontor hält diesen Ordner selbst aktuell.\r\nDas ist keine Sicherung: Sicherungen macht Kontor auf der Seite „Sicherung“.\r\n\r\nJK Soft · Jens Kutzscher\r\n');
    if (process.platform !== 'win32') return;
    const ico = path.join(ordner, 'Kontor-Lokal.ico');
    fs.copyFileSync(path.join(__dirname, 'assets', 'Kontor-Lokal.ico'), ico);
    const ini = path.join(ordner, 'desktop.ini');
    try { require('child_process').execFileSync('attrib', ['-s', '-h', ini], { windowsHide: true }); } catch (e) {}
    fs.writeFileSync(ini, '[.ShellClassInfo]\r\nIconResource=Kontor-Lokal.ico,0\r\nInfoTip=Kontor – lokale Kopie für unterwegs ohne Internet\r\n[ViewState]\r\nMode=\r\nVid=\r\nFolderType=Generic\r\n', 'latin1');
    const cp = require('child_process');
    cp.execFileSync('attrib', ['+h', '+s', ini], { windowsHide: true });
    cp.execFileSync('attrib', ['+h', ico], { windowsHide: true });
    cp.execFileSync('attrib', ['+r', ordner], { windowsHide: true });   // erst damit zeigt der Explorer das eigene Bild
  } catch (e) { /* Schmuck ist kein Muss */ }
}
const WARTELISTE = () => OFFLINE.warteliste(path.join(app.getPath('userData'), 'offline-warteliste.json'));
const MIGRATIONEN = path.join(__dirname, '../../db/migrations');
let LOKAL = { stand: null, ausstehend: 0, zustand: 'aus', meldung: '' };   // zustand: aus | bereit | offline | sync | fehler
const { istLesen, adressen, verloren, leitung } = require('./daten/leitung.js');
let NETZ_UHR = null, SPIEGEL_UHR = null;
function lokalStatus(patch = {}) {
  LOKAL = { ...LOKAL, ...patch, ausstehend: WARTELISTE().anzahl(), rueckfragen: KONFLIKTE().alle().length, stand: patch.stand || LOKAL.stand || OFFLINE.spiegelStand(SPIEGEL()) };
  DATENSTATUS.lokal = LOKAL;
}
/* Gibt es eine lokale Kopie, wartet Kontor nur kurz auf den Server (WLAN ohne Internet), sonst wie bisher */
function serverOeffnen(e) {
  if (e.pw && passwort(e) === undefined) return Promise.reject(new Error(SCHLUESSELBUND));
  if (OFFLINE.spiegelDa(SPIEGEL()) && !net.isOnline() && !LOKALER_SERVER(e)) return Promise.reject(new Error('Kein Netz (ENETUNREACH)'));
  return DATEN.oeffne({ wartezeit: OFFLINE.spiegelDa(SPIEGEL()) ? 5000 : 12000, art: 'server', projekt: e.projekt, region: e.region, adresse: e.adresse, passwort: passwort(e), benutzer: e.benutzer || 'postgres',
    nurLesen: ENTWICKLUNG ? true : !!e.nurLesen, programm: 'Kontor ' + app.getVersion() }).then(async db => {
    if (!e.benutzer) return db;
    db.nurRechner = true;
    /* Freigegeben? Ein gesperrter Rechner bekommt weder die Datenbank noch die lokale Kopie zu sehen */
    try { const m = await GERAETE.melden(db, app.getVersion()); if (m.status === 'frei') { gesperrtMerken(false); return db; } }
    catch (x) { Promise.resolve(db.schliessen()).catch(() => {}); throw x; }
    Promise.resolve(db.schliessen()).catch(() => {}); gesperrtMerken(true); throw new Error(GESPERRT);
  });
}
const GERAETE = require('./geraete.js');
const GESPERRT = 'Dieser Rechner ist für Kontor gesperrt. Freigeben kannst du ihn an einem anderen Rechner unter Einstellungen, „Meine Geräte“.';
/* Merker auf der Platte: Auch ohne Internet bleibt ein gesperrter Rechner zu, bis die Datenbank ihn wieder freigibt */
const SPERRMERKER = () => path.join(app.getPath('userData'), 'geraet-gesperrt.json');
function gesperrtMerken(an) { try { if (an) fs.writeFileSync(SPERRMERKER(), JSON.stringify({ seit: new Date().toISOString() })); else fs.rmSync(SPERRMERKER(), { force: true }); } catch (e) { /* dann entscheidet die Datenbank */ } }
const istGesperrt = () => fs.existsSync(SPERRMERKER());
const LOKALER_SERVER = e => /@?(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(String((e && e.adresse) || ''));   // eigener Server auf demselben Rechner braucht kein Netz
const KONFLIKTE = () => OFFLINE.konfliktListe(path.join(app.getPath('userData'), 'offline-streitfaelle.json'));
let FRISCH_UHR = null, ABGLEICH = null;
async function spiegelAktualisieren(nochmal = false) {
  if (!DB || DB.offline || DB.art !== 'server' || WARTELISTE().anzahl()) return;   // solange Offline-Änderungen warten, bleibt die Kopie, die sie enthält
  try {
    lokalStatus({ zustand: 'sync', meldung: 'Lokaler Spiegel wird aktualisiert …' });
    const stand = await OFFLINE.spiegelBauen(DB, { ordner: SPIEGEL(), oeffneLokal, migrieren: DATEN.migrieren, migrationen: MIGRATIONEN, version: app.getVersion() });
    lokalStatus({ zustand: 'bereit', stand, meldung: '' });
  } catch (x) {
    if (!nochmal && istNetzfehler(x) && DB && !DB.offline && await LEITUNG.erneuern(DB)) return spiegelAktualisieren(true);
    if (DB && !DB.offline) lokalStatus({ zustand: 'fehler', meldung: 'Spiegel: ' + x.message });
  }
}
/* Mit Server verbunden: erst die Warteliste nachholen, dann den Spiegel neu holen */
function nachVerbindung() { ABGLEICH = ABGLEICH || nachVerbindungLauf().finally(() => { ABGLEICH = null; }); return ABGLEICH; }   // nie zwei Abgleiche gleichzeitig
/* Nach eigenen Änderungen die Kopie bald auffrischen, damit sie beim Zuklappen aktuell ist */
function kopieBald() { clearTimeout(FRISCH_UHR); FRISCH_UHR = setTimeout(() => { if (DB && !DB.offline) nachVerbindung().catch(() => {}); }, 60e3); }
async function abgleichLauf() {
    lokalStatus({ zustand: 'sync', meldung: 'Offline-Änderungen werden übertragen …' });
    const proto = (t) => DB.abfrage("select rechnung.protokollieren($1, null, '{}'::jsonb)", [t]).catch(() => {});
    const r = await OFFLINE.abgleichen(DB, WARTELISTE(), { protokoll: proto, konflikt: k => KONFLIKTE().hinzu(k) });
    await proto('Offline-Abgleich: ' + r.ok + ' Änderung(en) übernommen' + (r.gerettet ? ', ' + r.gerettet + ' Fassung(en) zusätzlich aufgehoben' : '') + (r.streit ? ', ' + r.streit + ' Rückfrage(n)' : ''));
}
async function nachVerbindungLauf() {
  if (DB.nurLesen) { lokalStatus({ zustand: 'bereit' }); return; }
  if (WARTELISTE().anzahl()) {
    try { await abgleichLauf(); }
    catch (x) { lokalStatus({ zustand: 'fehler', meldung: 'Abgleich unterbrochen, wird wiederholt' }); if (NETZFEHLER.test(String(x.message))) setTimeout(() => offlineSchalten(x.message).catch(() => {}), 500); return; }
  }
  await spiegelAktualisieren();
}
/* Offline: alle 30 Sekunden prüfen, ob der Server wieder da ist, und sofort, wenn das Netz zurückkommt – dann umschalten */
let PROBE = null;
function netzBeobachten(e, ohneKopie = false) {
  clearInterval(NETZ_UHR);
  let takt = 0, warDa = net.isOnline(), laeuft = false;
  PROBE = async () => {
    if (laeuft || START_LAEUFT || (ohneKopie ? !!DB : (!DB || !DB.offline))) return;
    if (ohneKopie) { if (!net.isOnline()) return; clearInterval(NETZ_UHR); PROBE = null; START_LAEUFT = true; START = datenStarten().finally(() => { START_LAEUFT = false; }); return; }
    laeuft = true; const uhr = NETZ_UHR;
    let srv; try { srv = await serverOeffnen(e); } catch (x) { DATENSTATUS = { ...DATENSTATUS, grund: x.message }; return; } finally { laeuft = false; }
    if (uhr !== NETZ_UHR || START_LAEUFT || !DB || !DB.offline) { Promise.resolve(srv.schliessen()).catch(() => {}); return; }   // inzwischen neu gestartet oder schon umgeschaltet
    clearInterval(NETZ_UHR); PROBE = null;
    START_LAEUFT = true;
    START = (async () => {
      const alt = DB; DB = srv;
      try { await alt.schliessen(); } catch (x) {}
      DATENSTATUS = { ...DATENSTATUS, bereit: true, offline: false, grund: undefined, beschreibung: DB.beschreibung, nurLesen: DB.nurLesen, meldung: 'Verbunden' };
      await nachVerbindung();
    })().finally(() => { START_LAEUFT = false; });
  };
  NETZ_UHR = setInterval(() => {
    const da = net.isOnline(), frisch = da && !warDa; warDa = da; takt += 1;
    if (PROBE && (frisch || takt % 10 === 0)) PROBE().catch(() => {});
  }, 3000);
}
let START_LAEUFT = false;
const NETZFEHLER = OFFLINE.NETZFEHLER;
/* Netz während der Arbeit weg: auf den Spiegel umschalten (falls vorhanden) */
let UMSCHALTEN = null;
function offlineSchalten(grund) { UMSCHALTEN = UMSCHALTEN || offlineSchaltenLauf(grund).finally(() => { UMSCHALTEN = null; }); return UMSCHALTEN; }   // scheitern mehrere Abfragen zugleich, schaltet Kontor nur einmal um
async function offlineSchaltenLauf(grund) {
  if (DB && DB.offline) return true;
  if (!DB || DB.offline || DB.art !== 'server' || DB.nurLesen || !OFFLINE.spiegelDa(SPIEGEL()) || START_LAEUFT) return false;
  START_LAEUFT = true;
  try {
    const alt = DB;
    const spiegel = await OFFLINE.spiegelOeffnen(SPIEGEL(), oeffneLokal);
    DB = OFFLINE.offlineQuelle(spiegel, WARTELISTE(), OFFLINE.spiegelStand(SPIEGEL()));
    altSchliessen(alt);
    DATENSTATUS = { ...DATENSTATUS, bereit: true, offline: true, beschreibung: DB.beschreibung, meldung: 'Offline – Arbeit mit dem lokalen Spiegel.', grund };
    lokalStatus({ zustand: 'offline' });
    netzBeobachten(einstellungLesen());
    return true;
  } finally { START_LAEUFT = false; }
}

/* Die alte Leitung erst schließen, wenn kein Abgleich mehr über sie läuft */
function altSchliessen(alt) { Promise.resolve(ABGLEICH).catch(() => {}).then(() => alt.schliessen()).catch(() => {}); }
/* Tote Leitung: erst frisch verbinden, dann erst von „ohne Verbindung“ reden */
const LEITUNG = leitung({ aktuell: () => DB, oeffnen: () => serverOeffnen(einstellungLesen()),
  setzen: (neu, alt) => { DB = neu; DATENSTATUS = { ...DATENSTATUS, bereit: true, offline: false, grund: undefined, beschreibung: neu.beschreibung, nurLesen: neu.nurLesen, meldung: 'Verbunden' }; altSchliessen(alt); } });
const istNetzfehler = x => NETZFEHLER.test(String(x && x.message));

/* Eine Abfrage kann nach dem Zuklappen des Laptops ewig hängen: Die Leitung ist tot, aber niemand meldet es.
   Abgebrochen wird sie, wenn das Netz länger als drei Sekunden fehlt, wenn die Netzadresse weg ist, über die sie lief (anderes WLAN), oder wenn reines Lesen länger als fünfzehn Sekunden schweigt. */
function mitNetzwacht(db, versprechen, lesen = false) {
  if (!db || db.offline || db.art !== 'server' || LOKALER_SERVER(einstellungLesen())) return versprechen;
  let uhr, ohne = 0, weg = 0, sek = 0; const vorher = adressen();
  const wacht = new Promise((_, nein) => { uhr = setInterval(() => {
    ohne = net.isOnline() ? 0 : ohne + 1; weg = verloren(vorher, adressen()) ? weg + 1 : 0; sek += 1;
    if (ohne >= 3 || weg >= 2 || (lesen && sek >= 15)) nein(new Error('Netz weg'));
  }, 1000); });
  versprechen.catch(() => {});
  return Promise.race([versprechen, wacht]).finally(() => clearInterval(uhr));
}
/* Aufgewacht oder Netz gewechselt: kurz auf das WLAN warten, dann die Leitung erneuern und die Kopie auffrischen */
let WECHSEL = null;
function netzWechsel(anlass) {
  WECHSEL = WECHSEL || (async () => {
    if (START) await START;
    if (!DB || DB.art !== 'server' || LOKALER_SERVER(einstellungLesen())) return;
    for (let i = 0; i < 12 && !net.isOnline(); i++) await new Promise(r => setTimeout(r, 1000));
    if (DB.offline) { if (PROBE) await PROBE(); return; }
    if (net.isOnline() && await LEITUNG.erneuern(DB)) { nachVerbindung().catch(() => {}); return; }
    await offlineSchalten(net.isOnline() ? anlass + ', die Datenbank antwortet nicht (timeout)' : anlass + ', kein Netz (ENETUNREACH)');
  })().catch(() => {}).finally(() => { WECHSEL = null; });
  return WECHSEL;
}

/* Mitten in der Arbeit gesperrt: sofort zu, und beim nächsten Start auch ohne Internet */
async function sperreGreift(db) {
  let m; try { m = await GERAETE.melden(db, app.getVersion()); } catch (x) { return false; }
  if (m.status === 'frei') return false;
  gesperrtMerken(true); clearInterval(SPIEGEL_UHR); if (DB === db) DB = null;
  DATENSTATUS = { bereit: false, art: 'server', gesperrt: true, meldung: GESPERRT };
  Promise.resolve(db.schliessen()).catch(() => {}); netzBeobachten(einstellungLesen(), true);
  if (FENSTER && !FENSTER.isDestroyed()) FENSTER.webContents.reload();
  return true;
}
setInterval(() => { const db = DB; if (db && db.nurRechner && !db.offline) sperreGreift(db).catch(() => {}); }, 60e3).unref();

async function datenStarten() {
  const e = einstellungLesen();
  clearInterval(SPIEGEL_UHR); clearInterval(NETZ_UHR);
  try {
    if (e.art === 'server') {
      /* Die Entwicklungsfassung liest echte Server-Daten nur, sie schreibt nie. */
      try { DB = await serverOeffnen(e); }
      catch (x) {
        if (istGesperrt()) { netzBeobachten(e, true); throw new Error(GESPERRT); }
        /* Kein Netz: mit dem lokalen Spiegel weiterarbeiten, wenn es einen gibt */
        if (!OFFLINE.spiegelDa(SPIEGEL())) { netzBeobachten(e, true); throw new Error(x.message + '. Auf diesem Rechner liegt noch keine lokale Kopie. Kontor holt sie sich von selbst, sobald es einmal mit Internet gestartet wurde.'); }
        const spiegel = await OFFLINE.spiegelOeffnen(SPIEGEL(), oeffneLokal);
        DB = OFFLINE.offlineQuelle(spiegel, WARTELISTE(), OFFLINE.spiegelStand(SPIEGEL()));
        DATENSTATUS = { bereit: true, art: 'server', offline: true, beschreibung: DB.beschreibung, nurLesen: false, leer: false,
          meldung: 'Offline – Arbeit mit dem lokalen Spiegel. Festschreiben erst wieder mit Internet.', grund: x.message };
        lokalStatus({ zustand: 'offline', meldung: '' });
        netzBeobachten(e);
        return;
      }
    } else {
      DB = await DATEN.oeffne({ art: 'lokal', ordner: path.join(app.getPath('userData'), 'datenbank') });
    }
    const migration = await DATEN.migrieren(DB, { ordner: MIGRATIONEN, version: app.getVersion() });
    const leer = DB.nurLesen ? null : await DATEN.einrichtung.istLeer(DB).catch(() => null);
    DATENSTATUS = { bereit: !migration.fehler, art: DB.art, beschreibung: DB.beschreibung, nurLesen: DB.nurLesen,
      zertifikatGeprueft: DB.zertifikatGeprueft, leer, migration, meldung: migration.fehler ? 'Migration: ' + migration.fehler : 'Verbunden' };
    if (DB.art === 'server' && !migration.fehler) {
      lokalStatus({ zustand: 'bereit' });
      /* Warten noch Änderungen von unterwegs? Dann zuerst übertragen, sonst arbeitet man auf altem Stand weiter */
      if (WARTELISTE().anzahl()) { try { await abgleichLauf(); } catch (x) { lokalStatus({ zustand: 'fehler', meldung: 'Abgleich unterbrochen, wird wiederholt' }); if (NETZFEHLER.test(String(x.message))) setTimeout(() => offlineSchalten(x.message).catch(() => {}), 500); } }
      setTimeout(() => nachVerbindung().catch(() => {}), 4000);   // nebenher, nie blockierend
      SPIEGEL_UHR = setInterval(() => { if (DB && !DB.offline) nachVerbindung().catch(() => {}); }, 15 * 60e3);
    }
  } catch (x) {
    DATENSTATUS = { bereit: false, art: e.art || 'lokal', gesperrt: x.message === GESPERRT, meldung: x.message === GESPERRT ? GESPERRT : 'Datenbank nicht erreichbar: ' + x.message };
  }
}

function info() {
  return {
    version: OBERFLAECHE ? OBERFLAECHE.version : app.getVersion(),
    grundVersion: app.getVersion(),
    oberflaeche: OBERFLAECHE ? OBERFLAECHE.art : 'Grundinstallation',
    entwicklung: ENTWICKLUNG,
    plattform: process.platform,
    electron: process.versions.electron,
    marke: MARKE.zeile
  };
}

function ueberKontor() {
  const i = info();
  dialog.showMessageBox(FENSTER, {
    type: 'info',
    title: 'Über Kontor',
    message: 'Kontor ' + i.version,
    detail: MARKE.zeile + '\nLizenz: ' + MARKE.lizenz + '\n\nElectron ' + i.electron + ' · ' + i.plattform,
    buttons: ['OK']
  });
}

/* Mac-Menü „Einstellungen …“: Bereich in der Oberfläche öffnen (dort gilt die Sperre wie immer) */
function zeigen(bereich) { if (FENSTER && !FENSTER.isDestroyed()) { FENSTER.show(); FENSTER.webContents.send('kontor:zeigen', bereich); } }

function menue() {
  const mac = process.platform === 'darwin';
  const vorlage = [
    ...(mac ? [{ label: 'Kontor', submenu: [
      { label: 'Über Kontor', click: ueberKontor }, { type: 'separator' },
      { label: 'Einstellungen …', accelerator: 'Cmd+,', click: () => zeigen('einstellungen') }, { type: 'separator' },
      { role: 'services', label: 'Dienste' }, { type: 'separator' },
      { role: 'hide', label: 'Kontor ausblenden' }, { role: 'hideOthers', label: 'Andere ausblenden' }, { role: 'unhide', label: 'Alle einblenden' }, { type: 'separator' },
      { role: 'quit', label: 'Kontor beenden' }] }] : []),
    { label: 'Datei', submenu: [mac ? { role: 'close', label: 'Fenster schließen' } : { role: 'quit', label: 'Beenden' }] },
    { label: 'Bearbeiten', submenu: [
      { role: 'undo', label: 'Rückgängig' }, { role: 'redo', label: 'Wiederholen' }, { type: 'separator' },
      { role: 'cut', label: 'Ausschneiden' }, { role: 'copy', label: 'Kopieren' }, { role: 'paste', label: 'Einfügen' },
      { role: 'selectAll', label: 'Alles markieren' }
    ] },
    { label: 'Ansicht', submenu: [
      { role: 'resetZoom', label: 'Originalgröße' }, { role: 'zoomIn', label: 'Vergrößern' }, { role: 'zoomOut', label: 'Verkleinern' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Vollbild' },
      ...(ENTWICKLUNG ? [{ type: 'separator' }, { role: 'reload', label: 'Neu laden' }, { role: 'toggleDevTools', label: 'Entwicklerwerkzeuge' }] : [])
    ] },
    ...(mac ? [{ role: 'windowMenu', label: 'Fenster', submenu: [
      { role: 'minimize', label: 'Im Dock ablegen' }, { role: 'zoom', label: 'Zoomen' }, { type: 'separator' }, { role: 'front', label: 'Alle nach vorne bringen' }] }] : []),
    { label: 'Hilfe', ...(mac ? { role: 'help' } : {}), submenu: [{ label: 'Über Kontor', click: ueberKontor }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(vorlage));
}

/* Natives Rechtsklick-Menü – Einfügen funktioniert damit überall (Vormerkung 16.12.2026, Punkt 1). */
function rechtsklick(wc) {
  wc.on('context-menu', (_e, p) => {
    const f = p.editFlags || {};
    Menu.buildFromTemplate([
      { role: 'cut', label: 'Ausschneiden', enabled: !!f.canCut },
      { role: 'copy', label: 'Kopieren', enabled: !!f.canCopy },
      { role: 'paste', label: 'Einfügen', enabled: !!f.canPaste },
      { type: 'separator' },
      { role: 'selectAll', label: 'Alles markieren' },
      ...(p.isEditable && p.selectionText ? [
        { type: 'separator' },
        { label: 'Fett', accelerator: 'CmdOrCtrl+B', click: () => wc.send('kontor:format', 'b') },
        { label: 'Kursiv', accelerator: 'CmdOrCtrl+I', click: () => wc.send('kontor:format', 'i') },
        { label: 'Unterstrichen', accelerator: 'CmdOrCtrl+U', click: () => wc.send('kontor:format', 'u') },
        { label: 'Farbe', submenu: [['Schwarz', '#1d1b20'], ['Lila', '#7c3aed'], ['Rot', '#c0392b'], ['Grün', '#1e8449'], ['Blau', '#1f5fa8'], ['Orange', '#d35400']].map(([l, c]) => ({ label: l, click: () => wc.send('kontor:format', 'c', c) })) },
        { label: 'Formatierung entfernen', click: () => wc.send('kontor:format', 'x') }] : [])
    ]).popup({ window: FENSTER });
  });
}

/* Farbe der Fensterknöpfe passend zu Hell/Dunkel (Kopfzeile über dem Inhaltsbereich) */
function fensterknoepfe() {
  const dunkel = nativeTheme.shouldUseDarkColors;
  return { color: dunkel ? '#1a171f' : '#faf7f2', symbolColor: dunkel ? '#e9e4f2' : '#3b3346', height: 40 };
}
nativeTheme.on('updated', () => { try { if (FENSTER && process.platform !== 'darwin' && FENSTER.setTitleBarOverlay) FENSTER.setTitleBarOverlay(fensterknoepfe()); } catch (e) { /* ältere Systeme */ } });

function fenster() {
  FENSTER = new BrowserWindow({
    width: 1320, height: 860, minWidth: 960, minHeight: 600,
    show: false,
    backgroundColor: '#141218',
    title: 'Kontor',
    /* Keine Browser-Ansicht: kein Menüband, kein Windows-Rahmen. Kontor zeichnet die Kopfzeile selbst,
       Windows/Linux legen nur Minimieren/Maximieren/Schließen darüber, macOS die Ampel-Knöpfe. */
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 16 } }
      : { titleBarStyle: 'hidden', titleBarOverlay: fensterknoepfe() }),
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true
    }
  });
  if (process.platform !== 'darwin') FENSTER.setMenuBarVisibility(false);   // Tastenkürzel (Zoom usw.) bleiben, das Menüband ist weg
  FENSTER.once('ready-to-show', () => FENSTER.show());
  FENSTER.on('close', ev => {
    if (DARF_SCHLIESSEN || !DATENSTATUS.bereit || process.env.KONTOR_TESTAUSGABE) return;
    ev.preventDefault(); FENSTER.webContents.send('kontor:vor-schliessen');
    setTimeout(() => { if (!DARF_SCHLIESSEN && FENSTER) { DARF_SCHLIESSEN = true; FENSTER.close(); } }, 240000);   // Sicherheitsnetz: nach 4 Minuten trotzdem schließen
  });
  rechtsklick(FENSTER.webContents);

  /* Das Programm bleibt in seinem Fenster: keine fremden Seiten, Links nach außen gehen in den Browser. */
  FENSTER.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  FENSTER.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });

  const dev = process.env.KONTOR_DEV_URL;
  if (dev && ENTWICKLUNG) FENSTER.loadURL(dev);
  else FENSTER.loadFile(path.join(OBERFLAECHE ? OBERFLAECHE.dir : path.join(__dirname, '../../dist/renderer'), 'index.html'));
}

app.on('second-instance', () => { if (FENSTER) { if (FENSTER.isMinimized()) FENSTER.restore(); FENSTER.focus(); } });

// Sanftes Scrollen mit dem Mausrad (wie im Browser)
app.commandLine.appendSwitch('enable-smooth-scrolling');
app.whenReady().then(async () => {
  /* Nach dem Aufwachen und bei jedem Netzwechsel: frische Leitung statt gleich „ohne Verbindung“ */
  powerMonitor.on('resume', () => netzWechsel('Aufgewacht'));
  { let vorher = adressen(); setInterval(() => { const jetzt = adressen(); if (verloren(vorher, jetzt)) netzWechsel('Netz gewechselt'); vorher = jetzt; }, 4000); }
  /* Nur im automatischen Test der Entwicklungsfassung unter Linux ohne Schlüsselbund: einfache Verschlüsselung erlauben */
  if (ENTWICKLUNG && process.env.KONTOR_TESTAUSGABE && process.platform === 'linux' && !safeStorage.isEncryptionAvailable() && typeof safeStorage.setUsePlainTextEncryption === 'function') safeStorage.setUsePlainTextEncryption(true);
  { const d = einstLesen().darstellung; nativeTheme.themeSource = ['light', 'dark'].includes(d) ? d : 'system'; }
  /* Nur das Nötigste erlauben (Zwischenablage schreiben); Kamera, Standort usw. bleiben aus. */
  session.defaultSession.setPermissionRequestHandler((_wc, recht, ok, info) => ok(recht === 'clipboard-sanitized-write' || (recht === 'fullscreen' && /^https:\/\/www\.youtube-nocookie\.com\//.test((info && info.requestingUrl) || ''))));
  ipcMain.handle('kontor:info', () => info());
  ipcMain.handle('kontor:daten-status', async () => { if (START) await START; if (DATENSTATUS.lokal) lokalStatus(); return DATENSTATUS; });
  ipcMain.handle('kontor:abfrage', async (_e, sql, werte) => {
    if (typeof sql !== 'string' || (werte != null && !Array.isArray(werte))) throw new Error('Ungültige Abfrage');
    if (START) await START;
    if (!DB || !DATENSTATUS.bereit) throw new Error(DATENSTATUS.meldung || 'Keine Datenbank');
    const w = werte || [], db = DB, lesen = istLesen(sql);
    try { const r = await mitNetzwacht(db, db.abfrage(sql, w), lesen); if (db.art === 'server' && !db.offline && OFFLINE.SCHREIBEND.test(sql)) kopieBald(); return r; }
    catch (x) {
      if (db.nurRechner && !db.offline && GERAETE.verweigert(x) && await sperreGreift(db)) throw new Error(GESPERRT);
      if (db.offline || db.art !== 'server' || !istNetzfehler(x)) throw x;
      /* Lesen wird still wiederholt. Schreiben nie: Es könnte den Server noch erreicht haben */
      if (await LEITUNG.erneuern(db)) {
        if (lesen) return DB.abfrage(sql, w);
        throw new Error('Die Verbindung zur Datenbank war kurz unterbrochen und steht wieder. Bitte prüfen, ob es schon gespeichert ist, sonst noch einmal speichern.');
      }
      if (await offlineSchalten(x.message)) {
        if (lesen) return DB.abfrage(sql, w);
        const p = OFFLINE.pruefeOffline(sql, w); if (p.ok && !p.merken) return DB.abfrage(sql, w);
        throw new Error('Die Verbindung zur Datenbank ist gerade weggebrochen. Kontor arbeitet jetzt mit der lokalen Kopie. Bitte noch einmal speichern.');
      }
      throw x;
    }
  });
  /* Erststart: neu anfangen (mit Firmenprofil) oder freiwillig eine Kontor-Sicherung übernehmen */
  const schreibbar = async () => { if (START) await START; if (!DB || !DATENSTATUS.bereit) throw new Error(DATENSTATUS.meldung || 'Keine Datenbank'); if (DB.nurLesen) throw new Error('Die Datenbank ist nur zum Lesen geöffnet.'); };
  ipcMain.handle('kontor:neu-anfangen', async (_e, firma) => {
    await schreibbar();
    if (!firma || typeof firma !== 'object' || !String(firma.name || '').trim()) throw new Error('Bitte mindestens den Firmennamen angeben.');
    const ok = await DATEN.einrichtung.neuAnfangen(DB, app.getVersion(), firma);
    if (!ok) throw new Error('Die Datenbank ist nicht mehr leer.');
    DATENSTATUS.leer = false; return true;
  });
  ipcMain.handle('kontor:sicherung-waehlen', async () => {
    await schreibbar();
    /* Nur Entwicklungsfassung: automatischer Ablauftest ohne Dateidialog */
    const r = (ENTWICKLUNG && process.env.KONTOR_TESTDATEI) ? { canceled: false, filePaths: [process.env.KONTOR_TESTDATEI] }
      : await dialog.showOpenDialog(FENSTER, { title: 'Kontor-Sicherung übernehmen', properties: ['openFile'],
        filters: [{ name: 'Kontor-Sicherung', extensions: ['gz', 'json'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const { uebersicht } = sicherungLesen(fs.readFileSync(r.filePaths[0]));
    GEWAEHLT = r.filePaths[0];
    return { datei: path.basename(GEWAEHLT), ...uebersicht };
  });
  ipcMain.handle('kontor:sicherung-uebernehmen', async () => {
    await schreibbar();
    if (!GEWAEHLT) throw new Error('Bitte zuerst eine Sicherung wählen.');
    const { daten } = sicherungLesen(fs.readFileSync(GEWAEHLT));
    const pruefung = await DATEN.einrichtung.wiederherstellen(DB, daten);
    GEWAEHLT = null; DATENSTATUS.leer = false;
    return pruefung;
  });
  /* Datei speichern (z. B. Kunden-CSV): Ort wählt immer der Nutzer */
  ipcMain.handle('kontor:datei-speichern', async (_e, name, inhalt) => {
    const binaer = inhalt instanceof Uint8Array || inhalt instanceof ArrayBuffer;
    if (typeof name !== 'string' || (typeof inhalt !== 'string' && !binaer)) throw new Error('Ungültige Datei');
    /* Nur Entwicklungsfassung: automatischer Ablauftest ohne Speichern-Dialog */
    const r = (ENTWICKLUNG && process.env.KONTOR_TESTAUSGABE) ? { canceled: false, filePath: path.join(process.env.KONTOR_TESTAUSGABE, path.basename(name)) }
      : await dialog.showSaveDialog(FENSTER, { defaultPath: path.join(app.getPath('documents'), path.basename(name)) });
    if (r.canceled || !r.filePath) return null;
    if (binaer) fs.writeFileSync(r.filePath, Buffer.from(inhalt instanceof ArrayBuffer ? new Uint8Array(inhalt) : inhalt));
    else fs.writeFileSync(r.filePath, inhalt, 'utf8');
    return r.filePath;
  });
  /* Umzugspaket: Zugangsdaten verschlüsselt mit eigenem Kennwort auf einen anderen Rechner (z. B. Mac) mitnehmen */
  const UMZUG = require('./umzug.js');
  const srvToken = s => { try { return s.token ? safeStorage.decryptString(Buffer.from(s.token, 'base64')) : ''; } catch (x) { return ''; } };
  ipcMain.handle('kontor:umzug-export', async (_e, kennwort) => {
    if (einstellungLesen().benutzer) throw new Error('Dieser Rechner hat einen eigenen Zugang, der sich nicht kopieren lässt. Melde den neuen Rechner über „Anmeldung von überall“ an.');
    const v = einstellungLesen(); const s = JSON.parse((() => { try { return fs.readFileSync(path.join(app.getPath('userData'), 'kontorserver.json'), 'utf8'); } catch (x) { return '{}'; } })());
    if (v.art !== 'server' && !s.adresse) throw new Error('Kontor arbeitet hier nur lokal – es gibt keine Zugangsdaten zum Mitnehmen. Nutze für die Daten „Alles sichern“.');
    const text = UMZUG.verpacken(UMZUG.inhaltBauen({ verbindung: v, dbPasswort: passwort(v), server: s, serverToken: srvToken(s) }), kennwort);
    const r = await dialog.showSaveDialog(FENSTER, { title: 'Umzugsdatei speichern', defaultPath: path.join(app.getPath('documents'), 'Kontor-Umzug.kontorumzug'), filters: [{ name: 'Kontor-Umzug', extensions: ['kontorumzug'] }] });
    if (r.canceled || !r.filePath) return { ok: false };
    fs.writeFileSync(r.filePath, text, { mode: 0o600 }); return { ok: true, datei: r.filePath };
  });
  ipcMain.handle('kontor:umzug-suchen', () => {
    const orte = ['downloads', 'desktop', 'documents'].map(k => { try { return app.getPath(k); } catch (x) { return null; } }).filter(Boolean);
    orte.push(path.dirname(process.execPath)); if (process.platform === 'darwin') orte.push(path.resolve(process.execPath, '../../../..'));
    const treffer = [];
    for (const o of orte) { try { for (const f of fs.readdirSync(o)) if (/\.kontorumzug$/i.test(f)) treffer.push(path.join(o, f)); } catch (x) { /* Ordner fehlt */ } }
    return [...new Set(treffer)].slice(0, 5);
  });
  ipcMain.handle('kontor:umzug-import', async (_e, datei, kennwort) => {
    if (!datei) { const r = await dialog.showOpenDialog(FENSTER, { title: 'Umzugsdatei wählen', filters: [{ name: 'Kontor-Umzug', extensions: ['kontorumzug'] }], properties: ['openFile'] }); if (r.canceled || !r.filePaths[0]) return { ok: false }; datei = r.filePaths[0]; }
    if (!/\.kontorumzug$/i.test(String(datei))) throw new Error('Bitte eine .kontorumzug-Datei wählen.');
    const inhalt = UMZUG.auspacken(fs.readFileSync(datei, 'utf8'), kennwort);
    if (inhalt.server && inhalt.server.adresse) {
      if (!/^https:\/\//.test(inhalt.server.adresse)) throw new Error('Server-Adresse in der Datei ist ungültig.');
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Der Zugangsschlüssel kann auf diesem Rechner nicht verschlüsselt gespeichert werden.');
      fs.writeFileSync(path.join(app.getPath('userData'), 'kontorserver.json'), JSON.stringify({ adresse: inhalt.server.adresse, token: inhalt.server.token ? safeStorage.encryptString(inhalt.server.token).toString('base64') : undefined }));
    }
    if (inhalt.verbindung && inhalt.verbindung.art === 'server') verbindungSpeichern(inhalt.verbindung);
    const st = await neuVerbinden(); return { ok: true, status: st, datei };
  });
  ipcMain.handle('kontor:wetter', (_e, ort) => require('./wetter.js').wetter(ort));
  /* Kontor-Server (Sicherung in Berlin): Adresse + Zugangsschlüssel, verschlüsselt je Rechner. Entwicklungsfassung löst nie eine Server-Sicherung aus. */
  const SRV = () => path.join(app.getPath('userData'), 'kontorserver.json');
  const srvLesen = () => { try { return JSON.parse(fs.readFileSync(SRV(), 'utf8')); } catch (e) { return {}; } };
  ipcMain.handle('kontor:server-status', () => { const s = srvLesen(); return { adresse: s.adresse || '', hatToken: !!s.token, entwicklung: ENTWICKLUNG }; });
  ipcMain.handle('kontor:server-speichern', (_e, adresse, token) => {
    adresse = String(adresse || '').trim().replace(/\/+$/, ''); if (adresse && !/^https:\/\//.test(adresse)) throw new Error('Die Server-Adresse muss mit https:// beginnen.');
    const neu = { adresse }; const alt = srvLesen();
    if (token) { if (!safeStorage.isEncryptionAvailable()) throw new Error('Der Zugangsschlüssel kann auf diesem Rechner nicht verschlüsselt gespeichert werden.'); neu.token = safeStorage.encryptString(String(token)).toString('base64'); }
    else if (alt.token && alt.adresse === adresse) neu.token = alt.token;
    fs.writeFileSync(SRV(), JSON.stringify(neu)); tresorNachziehen(); return { adresse, hatToken: !!neu.token };
  });
  /* Kalender über den Kontor-Server (wie 2.2.4): iCal-Links von Google/iCloud liegen dort, Kontor holt nur die Termine.
     Nur diese festen Pfade, mit Zugangsschlüssel. Die Entwicklungsfassung liest nur. */
  ipcMain.handle('kontor:server-kalender', async (_e, art, d = {}) => {
    const s = srvLesen(); if (!s.adresse || !s.token) return { eingerichtet: false };
    const iso = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
    let pfad, methode = 'GET', body;
    if (art === 'termine') { const von = iso(d.von), bis = iso(d.bis); if (!von || !bis) throw new Error('Zeitraum ungültig'); pfad = '/kalender/termine?von=' + von + '&bis=' + bis; }
    else if (art === 'quellen') pfad = '/kalender/quellen';
    else if (art === 'hinzu' || art === 'loeschen') {
      if (ENTWICKLUNG) throw new Error('Die Entwicklungsfassung ändert keine Kalender auf dem Server.');
      pfad = '/kalender/quellen'; methode = 'POST';
      if (art === 'hinzu') { const url = String(d.url || '').trim(); if (!/^(https|webcal):\/\/[^\s]{8,2000}$/i.test(url)) throw new Error('Bitte einen iCal-Link (https:// oder webcal://) einfügen.'); body = { url: url.replace(/^webcal:/i, 'https:'), name: String(d.name || 'Kalender').slice(0, 60) }; }
      else body = { loeschen: Number.isInteger(d.nr) ? d.nr : -1 };
    } else throw new Error('Unbekannte Kalender-Anfrage');
    const token = safeStorage.decryptString(Buffer.from(s.token, 'base64'));
    const r = await fetch(s.adresse + pfad, { method: methode, headers: { 'X-Kontor-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(art === 'hinzu' ? 40000 : 15000) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.fehler || ('Server ' + r.status));
    return { eingerichtet: true, ...j };
  });
  /* Lebenszeichen des Kontor-Servers (nur lesend, ohne Schlüssel) – wie 2.2.4: GET /gesund */
  ipcMain.handle('kontor:server-ping', async () => {
    const s = srvLesen(); if (!s.adresse) return { eingerichtet: false };
    const t0 = Date.now();
    try { const r = await fetch(s.adresse + '/gesund', { cache: 'no-store', signal: AbortSignal.timeout(6000) }); return { eingerichtet: true, ok: r.ok, ms: Date.now() - t0, host: new URL(s.adresse).host }; }
    catch (x) { return { eingerichtet: true, ok: false, host: (() => { try { return new URL(s.adresse).host; } catch (e) { return ''; } })() }; }
  });
  ipcMain.handle('kontor:server-sichern', async () => {
    if (ENTWICKLUNG) throw new Error('In der Entwicklungsfassung wird keine Server-Sicherung ausgelöst.');
    const s = srvLesen(); if (!s.adresse || !s.token) throw new Error('Kein Kontor-Server eingerichtet.');
    const token = safeStorage.decryptString(Buffer.from(s.token, 'base64'));
    const r = await fetch(s.adresse + '/sicherung/jetzt', { method: 'POST', headers: { 'X-Kontor-Token': token }, signal: AbortSignal.timeout(170000) });
    const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.fehler || ('Server ' + r.status)); return j;
  });
  /* Beim Schließen erst sichern: das Fenster fragt die Oberfläche, die meldet sich mit „beenden“ zurück */
  ipcMain.handle('kontor:beenden', () => { DARF_SCHLIESSEN = true; if (FENSTER) FENSTER.close(); return true; });
  /* Darstellung: Automatisch (wie das System) / Hell / Dunkel – je Rechner */
  ipcMain.handle('kontor:darstellung', (_e, d) => {
    if (d !== undefined) { const w = ['light', 'dark'].includes(d) ? d : 'system'; nativeTheme.themeSource = w; einstSchreiben({ darstellung: w }); }
    return nativeTheme.themeSource;
  });
  /* Zugang: einmal registrieren, angemeldet bleiben bis zum Abmelden */
  const ZUGANG = require('./zugang.js').zugang(path.join(app.getPath('userData'), 'zugang.json'), { altDatei: ENTWICKLUNG ? null : path.join(app.getPath('appData'), 'Kontor', 'speicher.json') });
  ipcMain.handle('kontor:zugang-status', () => ZUGANG.status());
  ipcMain.handle('kontor:zugang-registrieren', (_e, name, pw) => ZUGANG.registrieren(name, pw));
  ipcMain.handle('kontor:zugang-anmelden', (_e, pw) => ZUGANG.anmelden(String(pw || '')));
  ipcMain.handle('kontor:zugang-abmelden', () => ZUGANG.abmelden());
  ipcMain.handle('kontor:zugang-schluessel', (_e, s, pw) => ZUGANG.mitSchluessel(s, pw));
  ipcMain.handle('kontor:zugang-aendern', (_e, a, n) => ZUGANG.aendern(String(a || ''), n));
  /* Drucken: PDF in einen eigenen Temp-Ordner schreiben und im PDF-Programm des Systems öffnen (dort drucken) */
  // Natürliche Stimme für Jensi (Piper, kostenlos, ohne Internet beim Sprechen) – Laden nur auf Wunsch
  const STIMME = require('./stimme.js').stimme(path.join(app.getPath('userData'), 'stimme'));
  ipcMain.handle('kontor:stimme-status', () => STIMME.status());
  ipcMain.handle('kontor:stimme-laden', (ev, id) => STIMME.installieren(String(id || 'kerstin'), x => { try { ev.sender.send('kontor:stimme-fortschritt', x); } catch (e) { /* Fenster zu */ } }));
  ipcMain.handle('kontor:stimme-sprechen', (_e, text, id, tempo) => STIMME.sprechen(String(text || ''), String(id || 'kerstin'), Number(tempo) || 1));
  // Medien-Kachel: Suche läuft hier, die Oberfläche bekommt nur die Ergebnisse
  ipcMain.handle('kontor:medien-videos', (_e, q) => require('./medien.js').videoSuche(q));
  ipcMain.handle('kontor:medien-podcasts', (_e, q) => require('./medien.js').podcastSuche(q));
  ipcMain.handle('kontor:medien-folgen', (_e, feed) => require('./medien.js').podcastFolgen(feed));
  // YouTube-Einbettung verlangt eine Herkunftsangabe; eine Datei-Seite hat keine – deshalb hier setzen (nur für youtube-nocookie)
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/*'] }, (d, cb) => { d.requestHeaders.Referer = 'https://kontor.jksoft.de/'; cb({ requestHeaders: d.requestHeaders }); });
  ipcMain.handle('kontor:scannen', () => require('./scanner.js').scannen({ testbild: ENTWICKLUNG && process.env.KONTOR_SCAN_TESTBILD ? process.env.KONTOR_SCAN_TESTBILD : null }));
  ipcMain.handle('kontor:pdf-oeffnen', async (_e, name, inhalt) => {
    if (typeof name !== 'string' || !(inhalt instanceof Uint8Array || inhalt instanceof ArrayBuffer)) throw new Error('Ungültige Datei');
    const ordner = (ENTWICKLUNG && process.env.KONTOR_TESTAUSGABE) ? process.env.KONTOR_TESTAUSGABE : path.join(app.getPath('temp'), 'Kontor-Druck');
    fs.mkdirSync(ordner, { recursive: true });
    const datei = path.join(ordner, path.basename(name).replace(/[<>:"/\\|?*]/g, '_'));
    fs.writeFileSync(datei, Buffer.from(inhalt instanceof ArrayBuffer ? new Uint8Array(inhalt) : inhalt));
    if (ENTWICKLUNG && process.env.KONTOR_TESTAUSGABE) return datei;
    const fehler = await shell.openPath(datei); if (fehler) throw new Error('PDF konnte nicht geöffnet werden: ' + fehler);
    return datei;
  });
  /* SMTP-Versand im Betrieb „Lokal“: Passwort verschlüsselt je Rechner; Entwicklungsfassung schreibt nur .eml-Dateien */
  const SMTP = () => path.join(app.getPath('userData'), 'smtp.json');
  const smtpLesen = () => { try { return JSON.parse(fs.readFileSync(SMTP(), 'utf8')); } catch (e) { return {}; } };
  ipcMain.handle('kontor:smtp-status', () => ({ hatPasswort: !!smtpLesen().pw, entwicklung: ENTWICKLUNG }));
  ipcMain.handle('kontor:smtp-passwort', (_e, pw) => {
    if (typeof pw !== 'string') throw new Error('Ungültig');
    if (!pw) { fs.rmSync(SMTP(), { force: true }); return { hatPasswort: false }; }
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Das Passwort kann auf diesem Rechner nicht verschlüsselt gespeichert werden.');
    fs.writeFileSync(SMTP(), JSON.stringify({ pw: safeStorage.encryptString(pw).toString('base64') })); tresorNachziehen(); return { hatPasswort: true };
  });
  ipcMain.handle('kontor:mail-senden', async (_e, m, zugang) => {
    const { senden } = require('./mail/smtp.js');
    const s = smtpLesen(); let pw; try { pw = s.pw ? safeStorage.decryptString(Buffer.from(s.pw, 'base64')) : undefined; } catch (x) { pw = undefined; }
    const test = ENTWICKLUNG ? (process.env.KONTOR_TESTAUSGABE || path.join(ablage(), 'Testmails')) : null;
    return senden(m, { ...(zugang || {}), passwort: pw }, { testOrdner: test });
  });
  /* Datenquelle: anzeigen, testen (immer nur lesend), speichern (Passwort verschlüsselt), neu verbinden */
  ipcMain.handle('kontor:verbindung', () => { const e = einstellungLesen(); return { art: e.art || 'lokal', projekt: e.projekt || '', region: e.region || 'eu-central-1', adresse: e.adresse ? e.adresse.replace(/:[^:@/]*@/, ':•••@') : '', hatPasswort: !!e.pw, entwicklung: ENTWICKLUNG }; });
  ipcMain.handle('kontor:verbindung-testen', async (_e, c) => {
    const alt = einstellungLesen();
    const pw = c.passwort || (alt.pw && (alt.projekt === c.projekt || (c.adresse && alt.adresse === c.adresse)) ? passwort(alt) : undefined);
    const t = await DATEN.oeffne({ art: 'server', projekt: c.projekt, region: c.region, adresse: c.adresse, passwort: pw, benutzer: !c.passwort && alt.benutzer || 'postgres', nurLesen: true, max: 1, programm: 'Kontor ' + app.getVersion() + ' (Test)' });
    try {
      const r = (await t.abfrage("select to_regclass('rechnung.rechnungen') is not null as schema, (select version from rechnung.programm_version where id = 1) as version, (select count(*)::int from rechnung.kunden) as kunden, (select count(*)::int from rechnung.rechnungen) as rechnungen"))[0];
      const sim = await DATEN.migrieren(t, { ordner: path.join(__dirname, '../../db/migrations'), version: app.getVersion() });
      return { ok: true, zertifikatGeprueft: t.zertifikatGeprueft, ...r, offen: sim.offen, vorhanden: sim.vorhanden };
    } catch (x) { return { ok: false, fehler: /rechnung\./.test(x.message) ? 'Verbunden, aber in dieser Datenbank gibt es keine Kontor-Daten (Schema „rechnung“ fehlt).' : x.message }; }
    finally { try { await t.schliessen(); } catch (x) {} }
  });
  ipcMain.handle('kontor:verbindung-speichern', async (_e, c) => { verbindungSpeichern(c); const st = await neuVerbinden(); if (c && c.passwort) tresorNachziehen(); return st; });
  /* Anmeldung von überall (Zugangs-Tresor in der eigenen Supabase-Datenbank) */
  const TRESOR = require('./tresor.js');
  const TRESOR_DATEI = () => path.join(app.getPath('userData'), 'tresor.json');
  const tresorLokal = () => { try { return JSON.parse(fs.readFileSync(TRESOR_DATEI(), 'utf8')); } catch (e) { return null; } };
  const tresorSchluessel = t => { try { return Buffer.from(safeStorage.decryptString(Buffer.from(t.schluessel, 'base64')), 'hex'); } catch (e) { return null; } };
  const tresorMerken = (kennung, schluessel) => {
    if (!safeStorage.isEncryptionAvailable()) return;
    fs.writeFileSync(TRESOR_DATEI(), JSON.stringify({ kennung, schluessel: safeStorage.encryptString(schluessel.toString('hex')).toString('base64'), stand: new Date().toISOString() }), { mode: 0o600 });
  };
  const smtpPw = () => { const s = smtpLesen(); try { return s.pw ? safeStorage.decryptString(Buffer.from(s.pw, 'base64')) : ''; } catch (x) { return ''; } };
  const tresorInhalt = (eigeneZugaenge = false) => { const v = einstellungLesen(); const s = srvLesen(); return TRESOR.inhaltBauen({ eigeneZugaenge, projekt: v.projekt, region: v.region, dbPasswort: passwort(v), server: s, serverToken: srvToken(s), smtpPasswort: smtpPw() }); };
  const tresorBereit = async () => {
    if (ENTWICKLUNG) throw new Error('Die Entwicklungsfassung richtet keine Anmeldung auf dem Server ein.');
    await schreibbar(); const v = einstellungLesen();
    if (v.art !== 'server' || !v.projekt) throw new Error('Die Anmeldung von überall braucht ein verbundenes Supabase-Projekt (Sicherung → Datenquelle).');
    return v;
  };
  /* Zugänge geändert (Mail-Passwort, Kontor-Server, Datenbank-Passwort)? Dann den Tresor still nachziehen. */
  async function tresorNachziehen() {
    try {
      const t = tresorLokal(); if (!t || ENTWICKLUNG) return;
      const v = einstellungLesen(); if (v.art !== 'server' || v.projekt !== t.kennung || !DB || DB.nurLesen) return;
      const k = tresorSchluessel(t); if (!k) return;
      if (await GERAETE.vorhanden(DB)) await DB.abfrage('select rechnung.anmeldung_ablegen($1)', [TRESOR.verpacken(tresorInhalt(true), k)]);
      else await DB.abfrage(TRESOR.ablegenSql, [TRESOR.verpacken(tresorInhalt(), k)]);
    } catch (x) { /* nächster Versuch bei der nächsten Änderung */ }
  }
  ipcMain.handle('kontor:tresor-status', () => {
    const v = einstellungLesen(); const t = tresorLokal();
    return { kennung: (t && t.kennung) || '', eingerichtet: !!(t && v.projekt === t.kennung), verbunden: v.art === 'server' && !!v.projekt, projekt: v.projekt || '', entwicklung: ENTWICKLUNG };
  });
  ipcMain.handle('kontor:tresor-einrichten', async (_e, kennwort) => {
    TRESOR.kennwortPruefen(kennwort); const v = await tresorBereit();
    const k = await TRESOR.ableiten(v.projekt, kennwort);
    const neu = await GERAETE.vorhanden(DB), paket = TRESOR.verpacken(tresorInhalt(neu), k.schluessel);
    if (neu) await DB.abfrage('select rechnung.anmeldung_einrichten($1, $2)', [TRESOR.scram(k.login), paket]);
    else await DB.transaktion(async t => { await t.ausfuehren(TRESOR.einrichtenSql(TRESOR.scram(k.login))); await t.abfrage(TRESOR.ablegenSql, [paket]); });
    tresorMerken(v.projekt, k.schluessel);
    return { kennung: v.projekt };
  });
  ipcMain.handle('kontor:tresor-entfernen', async () => {
    await tresorBereit(); if (await GERAETE.vorhanden(DB)) await DB.abfrage('select rechnung.anmeldung_aus()'); else await DB.ausfuehren(TRESOR.entfernenSql); fs.rmSync(TRESOR_DATEI(), { force: true }); return true;
  });
  const zugaengeUebernehmen = async (inhalt, projekt, schluessel) => {
    if (inhalt.server && inhalt.server.adresse) {
      if (!/^https:\/\//.test(inhalt.server.adresse)) throw new Error('Server-Adresse im Tresor ist ungültig.');
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Die Zugänge können auf diesem Rechner nicht verschlüsselt gespeichert werden.');
      fs.writeFileSync(SRV(), JSON.stringify({ adresse: inhalt.server.adresse, token: inhalt.server.token ? safeStorage.encryptString(inhalt.server.token).toString('base64') : undefined }));
    }
    if (inhalt.smtp && inhalt.smtp.pw && safeStorage.isEncryptionAvailable()) fs.writeFileSync(SMTP(), JSON.stringify({ pw: safeStorage.encryptString(inhalt.smtp.pw).toString('base64') }));
    verbindungSpeichern(inhalt.verbindung);
    tresorMerken(projekt, schluessel);
    const st = await neuVerbinden(); return { ok: st.bereit, status: st, kennung: projekt };
  };
  let ANFRAGE = null;   // { c, id, s, projekt, region, schluessel } – wartet auf die Freigabe an einem bekannten Rechner
  const anfrageBeenden = () => { const a = ANFRAGE; ANFRAGE = null; if (a) Promise.resolve(a.c.end()).catch(() => {}); };
  ipcMain.handle('kontor:tresor-anmelden', async (_e, kennung, kennwort, name) => {
    anfrageBeenden();
    const t = await TRESOR.sitzung(String(kennung || ''), String(kennwort || ''));
    if (!await TRESOR.kannAnfragen(t.c).catch(() => false)) {   // Datenbank noch ohne „Meine Geräte“
      await t.c.end().catch(() => {});
      const { inhalt, projekt, schluessel } = await TRESOR.holen(String(kennung || ''), String(kennwort || ''), { regionen: [t.region] });
      return zugaengeUebernehmen(inhalt, projekt, schluessel);
    }
    if (!safeStorage.isEncryptionAvailable()) { t.c.end().catch(() => {}); throw new Error('Die Zugänge können auf diesem Rechner nicht verschlüsselt gespeichert werden.'); }
    const s = GERAETE.neuerSchluessel();
    try { ANFRAGE = { ...t, s, id: await TRESOR.anfragen(t.c, { name: String(name || '').trim() || require('os').hostname(), art: GERAETE.art(), version: app.getVersion(), pruefwert: s.pruefwert }) }; }
    catch (x) { t.c.end().catch(() => {}); throw x; }
    return { wartet: true, code: GERAETE.code(s.pruefwert) };
  });
  ipcMain.handle('kontor:tresor-warten', async () => {
    const a = ANFRAGE; if (!a) return { status: 'keine' };
    let st; try { st = await TRESOR.stand(a.c, a.id); }
    catch (x) {   // Leitung weg: still neu verbinden geht hier nicht ohne Kennwort, also ehrlich melden
      anfrageBeenden(); throw new Error('Die Verbindung ist abgebrochen. Bitte noch einmal anmelden.');
    }
    if (st.status === 'wartet') return { status: 'wartet' };
    if (ANFRAGE !== a) return { status: 'keine' };
    anfrageBeenden();
    if (st.status !== 'frei' || !st.paket) return { status: st.status === 'frei' ? 'unvollstaendig' : 'abgelehnt' };
    const inhalt = TRESOR.auspacken(st.paket, a.schluessel);
    inhalt.verbindung = { ...inhalt.verbindung, projekt: a.projekt, region: a.region, benutzer: st.rolle, passwort: a.s.pw };
    return { status: 'frei', ...(await zugaengeUebernehmen(inhalt, a.projekt, a.schluessel)) };
  });
  ipcMain.handle('kontor:tresor-abbrechen', () => { anfrageBeenden(); return true; });
  /* Meine Geräte: Liste, Freigeben und Sperren laufen als normale Abfragen (bereiche/einstellungen/geraete.js). Hier nur, was den Schlüssel dieses Rechners betrifft */
  ipcMain.handle('kontor:geraet-status', async () => {
    const v = einstellungLesen(); if (START) await START;
    if (v.art !== 'server' || !DB || DB.offline || !DATENSTATUS.bereit) return { server: v.art === 'server', erreichbar: false, eigen: !!v.benutzer };
    return { server: true, erreichbar: true, eigen: !!v.benutzer, eingerichtet: await GERAETE.vorhanden(DB) };
  });
  ipcMain.handle('kontor:geraet-eintragen', async (_e, name) => {
    await schreibbar(); const v = einstellungLesen();
    if (ENTWICKLUNG) throw new Error('Die Entwicklungsfassung stellt nichts um.');
    if (v.art !== 'server' || v.benutzer || DB.offline) throw new Error('Dieser Rechner ist schon eingetragen oder gerade nicht verbunden.');
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Der Schlüssel kann auf diesem Rechner nicht sicher gespeichert werden.');
    if (WARTELISTE().anzahl()) throw new Error('Es warten noch Änderungen von unterwegs. Bitte erst abgleichen lassen.');
    const n = await GERAETE.eintragen(DB, { name: String(name || '').trim() || require('os').hostname(), version: app.getVersion(),
      oeffnen: z => DATEN.oeffne({ art: 'server', projekt: v.projekt, region: v.region, adresse: v.adresse, ...z, nurLesen: false, programm: 'Kontor ' + app.getVersion() }) });
    Promise.resolve(n.db.schliessen()).catch(() => {});
    verbindungSpeichern({ art: 'server', projekt: v.projekt, region: v.region, adresse: v.adresse, benutzer: n.benutzer, passwort: n.passwort });   // das Hauptpasswort ist damit von diesem Rechner weg
    const st = await neuVerbinden(); tresorNachziehen(); return { ok: st.bereit, status: st };
  });
  /* Bildschirmsperre: PIN / Touch ID; sperrt bei Bildschirmsperre, Ruhezustand und nach Untätigkeit */
  const { systemPreferences } = require('electron');
  const touchIdMoeglich = () => { try { return process.platform === 'darwin' && systemPreferences.canPromptTouchID(); } catch (e) { return false; } };
  const SPERRE = require('./sperre.js').sperre(path.join(app.getPath('userData'), 'sperre.json'), { touchIdMoeglich });
  const sperren = grund => { if (FENSTER && !FENSTER.isDestroyed() && SPERRE.status().pin) FENSTER.webContents.send('kontor:sperren', grund); };
  powerMonitor.on('lock-screen', () => sperren('bildschirm'));
  powerMonitor.on('suspend', () => sperren('ruhezustand'));
  let LEERLAUF_GESPERRT = false;
  setInterval(() => {
    const m = SPERRE.status().minuten; if (!m) return;
    const idle = powerMonitor.getSystemIdleTime();
    if (idle >= m * 60) { if (!LEERLAUF_GESPERRT) { LEERLAUF_GESPERRT = true; sperren('leerlauf'); } } else LEERLAUF_GESPERRT = false;
  }, 20000).unref();
  ipcMain.handle('kontor:sperre-status', () => SPERRE.status());
  ipcMain.handle('kontor:sperre-setzen', (_e, pin, altPin, optionen) => {
    if (SPERRE.status().pin && !SPERRE.pruefen(String(altPin || '')).ok) throw new Error('Die bisherige PIN stimmt nicht.');
    return SPERRE.setzen(String(pin || ''), optionen || {});
  });
  ipcMain.handle('kontor:sperre-entfernen', (_e, pin) => { if (!SPERRE.pruefen(String(pin || '')).ok) throw new Error('Die PIN stimmt nicht.'); return SPERRE.entfernen(); });
  ipcMain.handle('kontor:sperre-pruefen', (_e, pin) => SPERRE.pruefen(String(pin || '')));
  ipcMain.handle('kontor:sperre-touchid', async () => {
    if (!SPERRE.status().touchId) return false;
    try { await systemPreferences.promptTouchID('Kontor entsperren'); SPERRE.zuruecksetzen(); return true; } catch (e) { return false; }
  });
  ipcMain.handle('kontor:sperre-touchid-setzen', (_e, an) => SPERRE.touchId(!!an));
  ipcMain.handle('kontor:sperre-minuten', (_e, n) => SPERRE.minuten(n));
  ipcMain.handle('kontor:sperre-passwort', async (_e, pw) => { const ok = await ZUGANG.anmelden(String(pw || '')); if (ok) SPERRE.zuruecksetzen(); return ok; });
  ipcMain.handle('kontor:ping', async () => { if (!DB || !DATENSTATUS.bereit) return { ok: false, meldung: DATENSTATUS.meldung }; if (DB.offline) return { ok: false, offline: true, meldung: 'Offline – lokaler Spiegel' }; const t0 = Date.now(); const db = DB;
    try { await mitNetzwacht(db, db.abfrage('select 1'), true); return { ok: true, ms: Date.now() - t0 }; }
    catch (x) { const t1 = Date.now(); if (istNetzfehler(x) && await LEITUNG.erneuern(db)) return { ok: true, ms: Date.now() - t1 }; if (istNetzfehler(x)) await offlineSchalten(x.message).catch(() => {}); return { ok: false, offline: !!(DB && DB.offline), meldung: x.message }; } });
  ipcMain.handle('kontor:rueckfragen', () => KONFLIKTE().alle());
  ipcMain.handle('kontor:rueckfrage-loesen', async (_e, op, wahl) => {
    if (START) await START;
    const k = KONFLIKTE().alle().find(x => x.op === String(op)); if (!k) return true;
    if (k.felder) { if (!DB || DB.offline || !DATENSTATUS.bereit) throw new Error('Das geht erst wieder mit Internet.'); await OFFLINE.streitLoesen(DB, k, wahl && typeof wahl === 'object' ? wahl : {}); kopieBald(); }
    KONFLIKTE().weg(k.op); lokalStatus(); return true;
  });
  /* Neuester Kontoauszug im Download-Ordner. Es werden nur Dateien angefasst, die nach Kontoauszug aussehen (Name und Kopfzeile) */
  ipcMain.handle('kontor:bank-neueste', () => {
    const d = app.getPath('downloads'), L = fs.readdirSync(d).filter(n => /\.(csv|xml)$/i.test(n) && /umsatz|umsaetze|umsätze|camt|kontoauszug/i.test(n)).map(n => { try { const s = fs.statSync(path.join(d, n)); return { name: n, zeit: s.mtimeMs, ok: s.isFile() && s.size < 20 * 1024 * 1024 }; } catch (e) { return { ok: false }; } }).filter(x => x.ok).sort((a, b) => b.zeit - a.zeit);
    for (const x of L.slice(0, 20)) { const b = fs.readFileSync(path.join(d, x.name)), kopf = b.subarray(0, 3000).toString('latin1'); if (/Verwendungszweck/i.test(kopf) && /Betrag/i.test(kopf) || /BkToCstmrStmt|camt\.05/.test(kopf)) return { name: x.name, zeit: x.zeit, inhalt: new Uint8Array(b) }; }
    return null;
  });
  ipcMain.handle('kontor:ablage', () => ({ ordner: ablage() }));
  ipcMain.handle('kontor:lokal-ordner', () => ({ ordner: LOKAL_ORDNER() || SPIEGEL(), eigen: !!LOKAL_ORDNER(), lokal: LOKAL }));
  ipcMain.handle('kontor:lokal-ordner-waehlen', async () => {
    if (DB && DB.offline) throw new Error('Offline lässt sich der Lokal-Ordner nicht wechseln – bitte erst wieder mit Internet.');
    const r = await dialog.showOpenDialog(FENSTER, { title: 'Ordner für die lokale Kopie (Arbeit ohne Internet) wählen', properties: ['openDirectory', 'createDirectory'],
      defaultPath: LOKAL_ORDNER() || ablage() });
    if (r.canceled || !r.filePaths[0]) return null;
    let ziel = r.filePaths[0];
    if (path.basename(ziel).toLowerCase() !== 'lokal') ziel = path.join(ziel, 'Lokal');   // immer ein eigener Unterordner „Lokal“
    const alt = SPIEGEL();
    einstSchreiben({ lokalOrdner: ziel });
    lokalOrdnerSchmuecken(ziel);
    await spiegelAktualisieren();
    if (alt !== SPIEGEL() && fs.existsSync(SPIEGEL())) { try { fs.rmSync(alt, { recursive: true, force: true }); } catch (e) {} }
    return ziel;
  });
  ipcMain.handle('kontor:ablage-waehlen', async () => {
    const r = await dialog.showOpenDialog(FENSTER, { title: 'Ablageordner für Rechnungen und Sicherungen wählen', properties: ['openDirectory', 'createDirectory'], defaultPath: ablage() });
    if (r.canceled || !r.filePaths[0]) return null; einstSchreiben({ ablage: r.filePaths[0] }); return r.filePaths[0];
  });
  ipcMain.handle('kontor:ablage-schreiben', async (_e, rel, inhalt) => {
    const binaer = inhalt instanceof Uint8Array || inhalt instanceof ArrayBuffer;
    if (typeof rel !== 'string' || (typeof inhalt !== 'string' && !binaer)) throw new Error('Ungültige Datei');
    const p = ablagePfad(rel); fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, binaer ? Buffer.from(inhalt instanceof ArrayBuffer ? new Uint8Array(inhalt) : inhalt) : inhalt);
    return p;
  });
  ipcMain.handle('kontor:ablage-oeffnen', async () => { fs.mkdirSync(ablage(), { recursive: true }); return shell.openPath(ablage()); });
  /* Bestehende Installation (bis 2.2.4) einmalig übernehmen: Verbindung, Ablage, Kontor-Server, Logo/Stempel (nur auf Nachfrage) */
  const UEB = require('./uebernahme.js'); let UEBERNAHME = null;
  if (!ENTWICKLUNG || process.env.KONTOR_UEBERNAHME_TEST) {
    try { UEBERNAHME = UEB.uebernehmen({ ordner: app.getPath('userData'), altStandardOrdner: process.platform === 'win32' && fs.existsSync('D:\\Kontor') ? 'D:\\Kontor' : null, schluessel: process.env.KONTOR_UEBERNAHME_TEST ? process.env.KONTOR_UEBERNAHME_SCHLUESSEL : undefined,
      hilfen: { verschluesseln: t => (safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(t)).toString('base64') : null) } }); } catch (x) { UEBERNAHME = { fehler: x.message }; }
  }
  ipcMain.handle('kontor:installwahl', () => { try { const w = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'installwahl.json'), 'utf8')); return { art: w.art === 'server' ? 'server' : 'lokal' }; } catch (e) { return null; } });
  ipcMain.handle('kontor:uebernahme', () => {
    let m = {}; try { m = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'uebernahme.json'), 'utf8')); } catch (e) { /* keine */ }
    return { schritte: (UEBERNAHME && UEBERNAHME.schritte) || [], ausVersion: m.ausVersion || null, bilderOffen: !!(m.bilder && m.bilder.offen) };
  });
  ipcMain.handle('kontor:uebernahme-bilder', () => UEB.bilderHolen(app.getPath('userData'), process.env.KONTOR_UEBERNAHME_TEST ? process.env.KONTOR_UEBERNAHME_SCHLUESSEL : undefined));
  ipcMain.handle('kontor:uebernahme-bilder-erledigt', () => { UEB.bilderErledigt(app.getPath('userData')); return true; });
  /* Signierte Updates der Oberfläche (Kontor 3). Die Entwicklungsfassung lädt keine Updates (außer im Test). */
  const UPD = require('./updates.js'); const UPD_TEST = ENTWICKLUNG && process.env.KONTOR_UPDATE_TEST ? process.env.KONTOR_UPDATE_SCHLUESSEL : null;
  const GRUND_OBERFLAECHE = path.join(__dirname, '../../dist/renderer');
  if (!ENTWICKLUNG || UPD_TEST) OBERFLAECHE = UPD.quelleWaehlen({ ordner: app.getPath('userData'), grundDir: GRUND_OBERFLAECHE, grundVersion: app.getVersion(), schluessel: UPD_TEST || undefined });
  ipcMain.handle('kontor:update-status', () => ({ version: OBERFLAECHE ? OBERFLAECHE.version : app.getVersion(), grundVersion: app.getVersion(), art: OBERFLAECHE ? OBERFLAECHE.art : 'Grundinstallation', warnung: OBERFLAECHE ? OBERFLAECHE.warnung : '', entwicklung: ENTWICKLUNG && !UPD_TEST }));
  ipcMain.handle('kontor:update-einspielen', async () => {
    if (ENTWICKLUNG && !UPD_TEST) throw new Error('Die Entwicklungsfassung spielt keine Updates ein.');
    const r = process.env.KONTOR_UPDATE_DATEI ? { canceled: false, filePaths: [process.env.KONTOR_UPDATE_DATEI] }
      : await dialog.showOpenDialog(FENSTER, { title: 'Kontor-Update einspielen', properties: ['openFile'], filters: [{ name: 'Kontor-Update', extensions: ['kontorupdate'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    return UPD.einspielen(fs.readFileSync(r.filePaths[0]), { ordner: app.getPath('userData'), grundVersion: app.getVersion(), schluessel: UPD_TEST || undefined });
  });
  /* Update veröffentlichen: Datei prüfen, in den Veröffentlichen-Ordner legen und updates.json schreiben.
     Signiert wird beim Bauen (privater Schlüssel von JK Soft) – hier wird nur geprüft und bereitgestellt. */
  ipcMain.handle('kontor:update-veroeffentlichen', async () => {
    const r = process.env.KONTOR_UPDATE_DATEI ? { canceled: false, filePaths: [process.env.KONTOR_UPDATE_DATEI] }
      : await dialog.showOpenDialog(FENSTER, { title: 'Welches Update soll veröffentlicht werden?', properties: ['openFile'], filters: [{ name: 'Kontor-Update', extensions: ['kontorupdate'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const bytes = fs.readFileSync(r.filePaths[0]);
    const k = UPD.paketLesen(bytes, { schluessel: UPD_TEST || undefined });   // wirft bei falscher Signatur
    const e = einstLesen();
    let ordner = e.veroeffentlichenOrdner && fs.existsSync(e.veroeffentlichenOrdner) ? e.veroeffentlichenOrdner : null;
    if (!ordner) {
      const w = process.env.KONTOR_UPDATE_ORDNER ? { canceled: false, filePaths: [process.env.KONTOR_UPDATE_ORDNER] }
        : await dialog.showOpenDialog(FENSTER, { title: 'Ordner zum Veröffentlichen wählen', defaultPath: path.join(app.getPath('documents'), 'Kontor-Updates'), properties: ['openDirectory', 'createDirectory'] });
      if (w.canceled || !w.filePaths[0]) return null;
      ordner = w.filePaths[0]; einstSchreiben({ veroeffentlichenOrdner: ordner });
    }
    const datei = 'Kontor-' + k.version + '-fuer-' + k.basis + '.kontorupdate';
    fs.mkdirSync(ordner, { recursive: true });
    fs.writeFileSync(path.join(ordner, datei), bytes);
    const liste = path.join(ordner, 'updates.json');
    let alt = { format: 'kontor-updates-1', pakete: [] };
    try { const x = JSON.parse(fs.readFileSync(liste, 'utf8')); if (x && Array.isArray(x.pakete)) alt = x; } catch (x) { /* neue Liste */ }
    alt.pakete = alt.pakete.filter(p2 => !(p2.version === k.version && p2.basis === k.basis));
    alt.pakete.push({ version: k.version, basis: k.basis, hinweis: k.hinweis, datei, sha256: k.sha256, groesse: k.groesse, veroeffentlicht: new Date().toISOString() });
    alt.pakete.sort((a, b) => (a.basis === b.basis ? UPD.vgl(a.version, b.version) : (a.basis < b.basis ? -1 : 1)));
    alt.stand = new Date().toISOString();
    fs.writeFileSync(liste, JSON.stringify(alt, null, 1));
    /* Wenn ein Kontor-Server eingerichtet ist: gleich dorthin hochladen. Der Server prueft die Signatur
       noch einmal selbst und schreibt seine Liste neu; die drei neuesten Pakete je Grundversion bleiben liegen. */
    let hochgeladen = null;
    const srv = srvLesen();
    if (srv.adresse) {
      try {
        const tok = srvToken(srv);
        if (!tok) throw new Error('Für den Server ist kein Zugangsschlüssel hinterlegt.');
        const a = await fetch(srv.adresse + '/updates-hoch/' + datei, {
          method: 'POST', headers: { 'X-Kontor-Token': tok, 'Content-Type': 'application/octet-stream' },
          body: bytes, signal: AbortSignal.timeout(300000) });
        const j = await a.json().catch(() => ({}));
        if (!a.ok || !j.ok) throw new Error(j.fehler || ('Der Server antwortet mit ' + a.status + '.'));
        hochgeladen = { pakete: j.pakete || [] };
      } catch (e) { hochgeladen = { fehler: e.message }; }
    }
    return { ...k, datei, ordner, anzahl: alt.pakete.length, hochgeladen };
  });
  /* Updates auf dem eigenen Kontor-Server suchen und holen (gleiche Adresse und gleicher Schlüssel wie Sicherung und Kalender) */
  const updListe = async () => {
    const st = srvLesen(); if (!st.adresse) return { eingerichtet: false };
    const tok = srvToken(st);
    const a = await fetch(st.adresse + '/updates/updates.json', { cache: 'no-store', headers: tok ? { 'X-Kontor-Token': tok } : {}, signal: AbortSignal.timeout(15000) });
    if (a.status === 404) return { eingerichtet: true, vorhanden: false, pakete: [] };
    if (!a.ok) throw new Error('Der Kontor-Server antwortet mit ' + a.status + '.');
    const j2 = await a.json();
    return { eingerichtet: true, vorhanden: true, pakete: Array.isArray(j2.pakete) ? j2.pakete : [], stand: j2.stand || '' };
  };
  ipcMain.handle('kontor:update-server-suchen', async () => {
    const grund = app.getVersion(), basis = String(grund).split('.').slice(0, 2).join('.');
    const l = await updListe(); if (!l.eingerichtet || !l.vorhanden) return { ...l, neu: null };
    const jetzt = OBERFLAECHE ? OBERFLAECHE.version : grund;
    const passend = l.pakete.filter(p2 => p2.basis === basis && UPD.vgl(p2.version, jetzt) > 0).sort((a, b) => UPD.vgl(a.version, b.version));
    return { eingerichtet: true, vorhanden: true, jetzt, basis, neu: passend.length ? passend[passend.length - 1] : null };
  });
  ipcMain.handle('kontor:update-server-einspielen', async (_e, datei) => {
    if (ENTWICKLUNG && !UPD_TEST) throw new Error('Die Entwicklungsfassung spielt keine Updates ein.');
    const st = srvLesen(); if (!st.adresse) throw new Error('Es ist kein Kontor-Server eingerichtet.');
    if (!/^[A-Za-z0-9._-]+\.kontorupdate$/.test(String(datei))) throw new Error('Dateiname im Verzeichnis ist ungültig.');
    const tok = srvToken(st);
    const a = await fetch(st.adresse + '/updates/' + datei, { cache: 'no-store', headers: tok ? { 'X-Kontor-Token': tok } : {}, signal: AbortSignal.timeout(180000) });
    if (!a.ok) throw new Error('Der Kontor-Server antwortet mit ' + a.status + '.');
    const bytes = Buffer.from(await a.arrayBuffer());
    if (bytes.length > 80 * 1024 * 1024) throw new Error('Die Datei ist unerwartet groß.');
    return UPD.einspielen(bytes, { ordner: app.getPath('userData'), grundVersion: app.getVersion(), schluessel: UPD_TEST || undefined });
  });
  /* Update, das Kontor selbst geholt hat (vom eigenen Server), einspielen */
  ipcMain.handle('kontor:update-einspielen-bytes', async (e, bytes) => {
    if (ENTWICKLUNG && !UPD_TEST) throw new Error('Die Entwicklungsfassung spielt keine Updates ein.');
    if (!bytes || !bytes.byteLength) throw new Error('Das Update ist leer.');
    return UPD.einspielen(Buffer.from(bytes.buffer ? bytes.buffer : bytes), { ordner: app.getPath('userData'), grundVersion: app.getVersion(), schluessel: UPD_TEST || undefined });
  });
  /* Update von einer Adresse im Netz holen (https, eigener Server) und einspielen */
  ipcMain.handle('kontor:update-vom-netz', async (e, adresse) => {
    if (ENTWICKLUNG && !UPD_TEST) throw new Error('Die Entwicklungsfassung spielt keine Updates ein.');
    const u = new URL(String(adresse));
    if (u.protocol !== 'https:') throw new Error('Updates werden nur über https geholt.');
    const antwort = await net.fetch(u.href, { cache: 'no-store' });
    if (!antwort.ok) throw new Error('Der Server antwortet mit ' + antwort.status + '.');
    const bytes = Buffer.from(await antwort.arrayBuffer());
    if (bytes.length > 80 * 1024 * 1024) throw new Error('Die Datei ist unerwartet groß.');
    return UPD.einspielen(bytes, { ordner: app.getPath('userData'), grundVersion: app.getVersion(), schluessel: UPD_TEST || undefined });
  });
  ipcMain.handle('kontor:neustart', () => { DARF_SCHLIESSEN = true; app.relaunch(); app.exit(0); });
  menue();
  START = datenStarten();
  fenster();
  await START;
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) fenster(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
let BEENDET = false;
app.on('before-quit', async (e) => {
  if (!DARF_SCHLIESSEN && FENSTER && !FENSTER.isDestroyed() && DATENSTATUS.bereit && !process.env.KONTOR_TESTAUSGABE) { e.preventDefault(); FENSTER.close(); return; }   // erst sichern (über das Fenster)
  if (BEENDET || !DB) return;
  e.preventDefault(); BEENDET = true;
  try { await DB.schliessen(); } catch (x) {}
  app.quit();
});
