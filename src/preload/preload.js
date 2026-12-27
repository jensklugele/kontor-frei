/* Kontor – Brücke zwischen Oberfläche und Hauptprozess. Nur fest benannte, geprüfte Funktionen. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const rufe = (k, ...a) => ipcRenderer.invoke(k, ...a);
/* Datenbankaktivität für Lade-Balken und Lebenszeichen (nur Zähler, keine Inhalte) */
let AKTIV = 0; const HOERER = [];
const melde = ok => { for (const f of HOERER) { try { f(AKTIV, ok); } catch (e) { /* Anzeige */ } } };
const dbRufe = (k, ...a) => { AKTIV++; melde(null); return ipcRenderer.invoke(k, ...a).then(r => { AKTIV--; melde(true); return r; }, e => { AKTIV--; melde(false); throw e; }); };
contextBridge.exposeInMainWorld('kontor', Object.freeze({
  /* Rechtsklick-Menü → Formatierung des markierten Texts (nur Positionen) */
  beiZeigen: fn => { if (typeof fn === 'function') ipcRenderer.on('kontor:zeigen', (_e, bereich) => fn(String(bereich || ''))); },
  beiFormat: fn => { if (typeof fn === 'function') ipcRenderer.on('kontor:format', (_e, art, wert) => fn(String(art), wert == null ? null : String(wert))); },
  beiDatenbank: fn => { if (typeof fn === 'function' && HOERER.length < 4) HOERER.push(fn); },
  info: () => rufe('kontor:info'),
  update: Object.freeze({ status: () => rufe('kontor:update-status'), einspielen: () => rufe('kontor:update-einspielen'), neustart: () => rufe('kontor:neustart'),
    veroeffentlichen: () => rufe('kontor:update-veroeffentlichen'), einspielenBytes: (bytes) => rufe('kontor:update-einspielen-bytes', bytes),
    vomNetz: (adresse) => rufe('kontor:update-vom-netz', adresse), serverSuchen: () => rufe('kontor:update-server-suchen'), serverEinspielen: (datei) => rufe('kontor:update-server-einspielen', datei) }),
  uebernahme: Object.freeze({ status: () => rufe('kontor:uebernahme'), bilder: () => rufe('kontor:uebernahme-bilder'), bilderErledigt: () => rufe('kontor:uebernahme-bilder-erledigt') }),
  daten: Object.freeze({
    status: () => rufe('kontor:daten-status'),
    abfrage: (sql, werte) => dbRufe('kontor:abfrage', sql, werte),
    ping: () => rufe('kontor:ping'),
    rueckfragen: () => rufe('kontor:rueckfragen'),
    rueckfrageLoesen: (op, wahl) => rufe('kontor:rueckfrage-loesen', String(op), wahl)
  }),
  verbindung: Object.freeze({
    lesen: () => rufe('kontor:verbindung'),
    testen: c => rufe('kontor:verbindung-testen', c),
    speichern: c => rufe('kontor:verbindung-speichern', c)
  }),
  einrichtung: Object.freeze({
    neuAnfangen: firma => rufe('kontor:neu-anfangen', firma),
    sicherungWaehlen: () => rufe('kontor:sicherung-waehlen'),
    sicherungUebernehmen: () => rufe('kontor:sicherung-uebernehmen'),
    installwahl: () => rufe('kontor:installwahl')
  }),
  geraete: Object.freeze({ status: () => rufe('kontor:geraet-status'), eintragen: name => rufe('kontor:geraet-eintragen', String(name || '')) }),
  umzug: Object.freeze({
    exportieren: kennwort => rufe('kontor:umzug-export', String(kennwort || '')),
    suchen: () => rufe('kontor:umzug-suchen'),
    importieren: (datei, kennwort) => rufe('kontor:umzug-import', datei ? String(datei) : null, String(kennwort || ''))
  }),
  stimme: Object.freeze({
    status: () => rufe('kontor:stimme-status'),
    laden: id => rufe('kontor:stimme-laden', String(id || 'kerstin')),
    sprechen: (text, id, tempo) => rufe('kontor:stimme-sprechen', String(text || ''), String(id || 'kerstin'), Number(tempo) || 1),
    beiFortschritt: f => { const h = (_e, x) => f(Number(x) || 0); ipcRenderer.on('kontor:stimme-fortschritt', h); return () => ipcRenderer.removeListener('kontor:stimme-fortschritt', h); }
  }),
  medien: Object.freeze({
    videos: q => rufe('kontor:medien-videos', String(q || '')),
    podcasts: q => rufe('kontor:medien-podcasts', String(q || '')),
    folgen: feed => rufe('kontor:medien-folgen', String(feed || ''))
  }),
  datei: Object.freeze({
    speichern: (name, inhalt) => rufe('kontor:datei-speichern', name, inhalt),
    pdfOeffnen: (name, inhalt) => rufe('kontor:pdf-oeffnen', name, inhalt),
    scannen: () => rufe('kontor:scannen')
  }),
  darstellung: d => rufe('kontor:darstellung', d),
  wetter: ort => rufe('kontor:wetter', ort),
  server: Object.freeze({
    ping: () => rufe('kontor:server-ping'),
    kalender: (art, daten) => rufe('kontor:server-kalender', art, daten),
    status: () => rufe('kontor:server-status'),
    speichern: (adresse, token) => rufe('kontor:server-speichern', adresse, token),
    sichern: () => rufe('kontor:server-sichern')
  }),
  beenden: () => rufe('kontor:beenden'),
  vorSchliessen: fn => { if (typeof fn === 'function') ipcRenderer.on('kontor:vor-schliessen', () => fn()); },
  zugang: Object.freeze({
    status: () => rufe('kontor:zugang-status'),
    registrieren: (name, pw) => rufe('kontor:zugang-registrieren', name, pw),
    anmelden: pw => rufe('kontor:zugang-anmelden', pw),
    abmelden: () => rufe('kontor:zugang-abmelden'),
    mitSchluessel: (s, pw) => rufe('kontor:zugang-schluessel', s, pw),
    aendern: (a, n) => rufe('kontor:zugang-aendern', a, n)
  }),
  tresor: Object.freeze({
    status: () => rufe('kontor:tresor-status'),
    einrichten: kennwort => rufe('kontor:tresor-einrichten', String(kennwort || '')),
    entfernen: () => rufe('kontor:tresor-entfernen'),
    anmelden: (kennung, kennwort, name) => rufe('kontor:tresor-anmelden', String(kennung || ''), String(kennwort || ''), String(name || '')),
    warten: () => rufe('kontor:tresor-warten'),
    abbrechen: () => rufe('kontor:tresor-abbrechen')
  }),
  sperre: Object.freeze({
    status: () => rufe('kontor:sperre-status'),
    setzen: (pin, altPin, optionen) => rufe('kontor:sperre-setzen', String(pin || ''), String(altPin || ''), { touchId: !!(optionen && optionen.touchId) }),
    entfernen: pin => rufe('kontor:sperre-entfernen', String(pin || '')),
    pruefen: pin => rufe('kontor:sperre-pruefen', String(pin || '')),
    touchId: () => rufe('kontor:sperre-touchid'),
    touchIdSetzen: an => rufe('kontor:sperre-touchid-setzen', !!an),
    minuten: n => rufe('kontor:sperre-minuten', Number(n)),
    mitPasswort: pw => rufe('kontor:sperre-passwort', String(pw || '')),
    beiSperren: fn => { if (typeof fn === 'function') ipcRenderer.on('kontor:sperren', (_e, grund) => fn(String(grund || ''))); }
  }),
  mail: Object.freeze({
    status: () => rufe('kontor:smtp-status'),
    passwort: pw => rufe('kontor:smtp-passwort', pw),
    senden: (m, zugang) => rufe('kontor:mail-senden', m, zugang)
  }),
  bank: Object.freeze({ neueste: () => rufe('kontor:bank-neueste') }),
  ablage: Object.freeze({
    ordner: () => rufe('kontor:ablage'),
    waehlen: () => rufe('kontor:ablage-waehlen'),
    schreiben: (rel, inhalt) => rufe('kontor:ablage-schreiben', rel, inhalt),
    oeffnen: () => rufe('kontor:ablage-oeffnen'),
    lokalOrdner: () => rufe('kontor:lokal-ordner'),
    lokalWaehlen: () => rufe('kontor:lokal-ordner-waehlen')
  })
}));
