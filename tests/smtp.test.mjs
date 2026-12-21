// SMTP-Versand im Betrieb „Lokal“: Prüfungen und Testmodus (schreibt nur .eml, sendet nie).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { senden, mailPruefen } = require('../src/main/mail/smtp.js');

test('Prüfungen', async () => {
  assert.throws(() => mailPruefen({ an: ['x'], von: 'a@b.de', betreff: 'x' }), /Empfänger/);
  assert.throws(() => mailPruefen({ an: ['k@b.de'], von: '', betreff: 'x' }), /Absender/);
  await assert.rejects(senden({ an: ['k@b.de'], von: 'a@b.de', betreff: 'x' }, { host: 'smtp.ionos.de' }), /Passwort/);
  await assert.rejects(senden({ an: ['k@b.de'], von: 'a@b.de', betreff: 'x' }, {}), /Postausgangsserver/);
});
test('Testmodus schreibt .eml mit Anhang', async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-mail-'));
  const r = await senden({ an: ['kunde@example.org'], von: 'rechnung@example.org', name: 'Muster', bcc: 'kopie@example.org', betreff: 'Rechnung 2026-1', text: 'Hallo', html: '<p>Hallo</p>', anhaenge: [{ name: '../Rechnung.pdf', mime: 'application/pdf', b64: Buffer.from('%PDF-1.7').toString('base64') }] }, { host: 'smtp.ionos.de', passwort: 'x' }, { testOrdner: ordner });
  assert.equal(r.status, 'test'); const eml = fs.readFileSync(r.datei, 'utf8');
  assert.match(eml, /Subject: Rechnung 2026-1/); assert.match(eml, /To: kunde@example\.org/); assert.match(eml, /filename=Rechnung\.pdf/);
});
