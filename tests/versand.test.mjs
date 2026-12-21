// Versand: Vorprüfung, Texte, Mailausgang-Ablauf (gegen die echte Datenbank-Logik in PGlite; der Server wird simuliert).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { empfaengerVon, versandPruefen, mailTexte, mailHtml, einreihenUndWarten, b64, schonVersendet } from '../src/renderer/bereiche/rechnungen/versand.js';
const require = createRequire(import.meta.url);
const P = path.resolve(import.meta.dirname, '../src/renderer/public');
globalThis.qrcode = require(path.join(P, 'rechenkern/qrcode.js')); vm.runInThisContext(fs.readFileSync(path.join(P, 'rechenkern/hms-kern.js'), 'utf8'));
const { oeffne, migrieren } = require('../src/main/daten/index.js');

test('Empfänger, Vorprüfung, Doppelversand-Erkennung', () => {
  assert.deepEqual(empfaengerVon({ email: 'a@b.de; c@d.de' }), ['a@b.de', 'c@d.de']);
  assert.deepEqual(empfaengerVon({}, { email: 'k@b.de' }), ['k@b.de']);
  assert.match(versandPruefen({}, [], { versandVon: 'x@y.de' }), /keine gültige E-Mail/);
  assert.match(versandPruefen({ status: 'storniert' }, ['a@b.de'], { versandVon: 'x@y.de' }), /Stornierte/);
  assert.match(versandPruefen({ status: 'offen' }, ['a@b.de'], {}), /Absender-Adresse/);
  assert.equal(versandPruefen({ status: 'offen' }, ['a@b.de'], { versandVon: 'x@y.de' }), null);
  assert.equal(schonVersendet({ status: 'versendet' }), true); assert.equal(schonVersendet({ status: 'offen' }), false);
});

test('Betreff und Text aus den Firmendaten, HTML mit Signatur und maskiert', () => {
  const t = mailTexte(globalThis.HMS, { name: 'Muster GmbH', mailBetreff: 'Rechnung {NR}', mailText: 'Rechnung {NR}, zahlbar in {TAGE} Tagen.' }, { nr: '2026-1', objekt: 'Lindenallee 12', positionen: [] });
  assert.equal(t.betreff, 'Rechnung 2026-1 – Lindenallee 12'); assert.match(t.text, /14 Tagen/);
  assert.equal(mailHtml('a<b\nc', { mailSignaturHtml: '<p>Sig</p>' }).includes('a&lt;b<br>c'), true);
  assert.equal(b64(new Uint8Array([72, 105])), 'SGk=');
});

test('Mailausgang: einreihen, Server meldet „gesendet“, Doppelversand wird von der Datenbank verhindert', async () => {
  const db = await oeffne({ art: 'lokal' }); await migrieren(db, { ordner: path.resolve(import.meta.dirname, '../db/migrations'), version: 'test' });
  let runde = 0;
  const dienste = { abfrage: db.abfrage, warte: async () => { if (++runde === 2) await db.abfrage("update rechnung.mailausgang set status='gesendet', gesendet=now()"); } };
  const r = await einreihenUndWarten(dienste, { nr: '2026-1', an: ['k@b.de'], betreff: 'B', text: 'T', html: '<p>T</p>', anhaenge: [{ name: 'r.pdf', mime: 'application/pdf', b64: 'SGk=' }] });
  assert.equal(r.status, 'gesendet');
  await assert.rejects(einreihenUndWarten(dienste, { nr: '2026-1', an: ['k@b.de'], betreff: 'B', text: 'T', html: '', anhaenge: [] }), /Doppelversand verhindert/);
  const prot = await db.abfrage("select aktion from rechnung.protokoll where nr = '2026-1'");
  assert.equal(prot[0].aktion, 'Versand angestoßen');
  await db.schliessen();
});
