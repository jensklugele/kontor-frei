// E-Mail-Versand direkt über SMTP (Betrieb „Lokal auf diesem Rechner“), z. B. IONOS: smtp.ionos.de, Port 465 (SSL) oder 587 (STARTTLS).
// Das SMTP-Passwort liegt nur verschlüsselt (Windows-Benutzerkonto / Schlüsselbund) auf diesem Rechner und wird nie an die Oberfläche zurückgegeben.
// Entwicklungsfassung: es wird NIE wirklich gesendet – die Mail wird als .eml-Datei gespeichert.
'use strict';
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

function mailPruefen(m) {
  const ok = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
  if (!m || !Array.isArray(m.an) || !m.an.length || !m.an.every(ok)) throw new Error('Ungültige Empfängeradresse');
  if (!ok(String(m.von || ''))) throw new Error('Unter Einstellungen → E-Mail-Versand ist keine gültige Absender-Adresse eingetragen.');
  if (m.bcc && !String(m.bcc).split(/\s*[,;]\s*/).filter(Boolean).every(ok)) throw new Error('Ungültige BCC-Adresse');
  if (!m.betreff) throw new Error('Betreff fehlt');
}

function nachricht(m) {
  return {
    from: m.name ? { name: m.name, address: m.von } : m.von, to: m.an.join(', '), bcc: m.bcc || undefined, subject: m.betreff, text: m.text || '', html: m.html || undefined,
    attachments: (m.anhaenge || []).map(a => ({ filename: path.basename(String(a.name)), contentType: a.mime || 'application/octet-stream', content: Buffer.from(String(a.b64 || ''), 'base64') }))
  };
}

/* zugang: { host, port, user, passwort }. testOrdner gesetzt → nur .eml schreiben (Entwicklung). */
async function senden(m, zugang, { testOrdner = null } = {}) {
  mailPruefen(m);
  if (testOrdner) {
    const t = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
    const r = await t.sendMail(nachricht(m)); fs.mkdirSync(testOrdner, { recursive: true });
    const datei = path.join(testOrdner, 'Testmail_' + new Date().toISOString().replace(/[:.]/g, '-') + '.eml'); fs.writeFileSync(datei, r.message);
    return { status: 'test', datei };
  }
  if (!zugang || !zugang.host) throw new Error('Unter Einstellungen → E-Mail-Versand ist kein Postausgangsserver eingetragen.');
  if (!zugang.passwort) throw new Error('Für den Postausgangsserver ist auf diesem Rechner noch kein Passwort gespeichert (Einstellungen → E-Mail-Versand).');
  const port = Number(zugang.port) || 465;
  const t = nodemailer.createTransport({ host: zugang.host, port, secure: port === 465, requireTLS: port !== 465, auth: { user: zugang.user || m.von, pass: zugang.passwort }, tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' } });
  const r = await t.sendMail(nachricht(m));
  return { status: 'gesendet', id: r.messageId, angenommen: r.accepted, abgelehnt: r.rejected };
}

module.exports = { senden, mailPruefen, nachricht };
