/* Kontor – Umzugspaket: Zugangsdaten (Datenbank-Server + Kontor-Server) sicher auf einen anderen Rechner mitnehmen, z. B. vom Windows-PC auf den Mac.
   Die Zugangsdaten liegen je Rechner verschlüsselt (Windows/macOS-Schlüsselbund) und lassen sich nicht einfach kopieren.
   Deshalb: Datei mit eigenem Kennwort verschlüsselt (scrypt + AES-256-GCM). Ohne Kennwort ist sie wertlos. Rechnungsdaten sind NICHT darin – die liegen auf dem Server. */
'use strict';
const crypto = require('node:crypto');
const FORMAT = 'kontor-umzug-1';

function verpacken(inhalt, kennwort) {
  if (String(kennwort || '').length < 6) throw new Error('Bitte ein Kennwort mit mindestens 6 Zeichen wählen.');
  const salz = crypto.randomBytes(16); const iv = crypto.randomBytes(12);
  const schl = crypto.scryptSync(String(kennwort), salz, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv('aes-256-gcm', schl, iv); c.setAAD(Buffer.from(FORMAT));
  const daten = Buffer.concat([c.update(JSON.stringify(inhalt), 'utf8'), c.final()]);
  return JSON.stringify({ format: FORMAT, salz: salz.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), daten: daten.toString('base64'), erstellt: new Date().toISOString() });
}
function auspacken(text, kennwort) {
  let h; try { h = JSON.parse(String(text)); } catch (e) { throw new Error('Das ist keine Kontor-Umzugsdatei.'); }
  if (!h || h.format !== FORMAT) throw new Error('Das ist keine Kontor-Umzugsdatei.');
  const schl = crypto.scryptSync(String(kennwort || ''), Buffer.from(h.salz, 'base64'), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', schl, Buffer.from(h.iv, 'base64')); d.setAAD(Buffer.from(FORMAT)); d.setAuthTag(Buffer.from(h.tag, 'base64'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(h.daten, 'base64')), d.final()]).toString('utf8'));
  } catch (e) { throw new Error('Kennwort falsch oder Datei beschädigt.'); }
}
/* nur die Felder, die ein anderer Rechner braucht */
function inhaltBauen({ verbindung, dbPasswort, server, serverToken }) {
  const v = verbindung && verbindung.art === 'server' ? { art: 'server', projekt: verbindung.projekt || '', region: verbindung.region || '', adresse: verbindung.adresse || '', passwort: dbPasswort || '' } : { art: 'lokal' };
  const s = server && server.adresse ? { adresse: server.adresse, token: serverToken || '' } : null;
  return { verbindung: v, server: s };
}
module.exports = { verpacken, auspacken, inhaltBauen, FORMAT };
