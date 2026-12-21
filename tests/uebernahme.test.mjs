// Übernahme einer bestehenden Kontor-Installation (1.8.0 + Updates bis 2.2.4) – nur mit erfundenen Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const U = require('../src/main/uebernahme.js');

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const PUB = publicKey.export({ type: 'spki', format: 'pem' });
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const LOGO = 'data:image/jpeg;base64,/9j/AAAA', STEMPEL = 'data:image/png;base64,iVBORw0KGgo=';
const HTML = `<script>const SRV='https://beispiel.example';const TOKEN='abcdef0123456789abcdef';IMG={logo:'${LOGO}',stempel:'${STEMPEL}'};</script>`;

function altInstallation({ verbindung, html = HTML, version = '2.2.4', faelschen = false } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-alt-'));
  if (verbindung) fs.writeFileSync(path.join(d, 'verbindung.json'), JSON.stringify(verbindung));
  const u = path.join(d, 'updates', version); fs.mkdirSync(u, { recursive: true });
  fs.writeFileSync(path.join(u, 'index.html'), html);
  const m = { version, files: { 'index.html': sha(Buffer.from(html)) } };
  fs.writeFileSync(path.join(u, 'manifest.json'), JSON.stringify(m));
  fs.writeFileSync(path.join(u, 'manifest.sig'), crypto.sign(null, Buffer.from(U.kanon(m)), privateKey).toString('base64'));
  if (faelschen) fs.writeFileSync(path.join(u, 'index.html'), html + '<!-- verändert -->');
  return d;
}
const hilfen = { verschluesseln: t => 'VERSCHL:' + Buffer.from(t).toString('base64') };

test('alte Verbindung (Projekt) wird zur Server-Verbindung, Passwort bleibt verschlüsselt', () => {
  assert.deepEqual(U.verbindungUmstellen({ pw: 'xx', projekt: 'abcdefghijklmnopqrst', region: 'eu-central-1', ordner: 'D:\\Kontor' }), { art: 'server', pw: 'xx', aus: '2.2.4', projekt: 'abcdefghijklmnopqrst', region: 'eu-central-1' });
  assert.deepEqual(U.verbindungUmstellen({ pw: 'xx', eigene: 'postgresql://u:[YOUR-PASSWORD]@h/db' }), { art: 'server', pw: 'xx', aus: '2.2.4', adresse: 'postgresql://u:[YOUR-PASSWORD]@h/db' });
  assert.equal(U.verbindungUmstellen({ art: 'lokal' }), null, 'neues Format bleibt');
  assert.equal(U.verbindungUmstellen({ projekt: 'x' }), null, 'ohne Passwort nichts');
});

test('Server, Logo und Stempel aus der geprüften alten Fassung lesen', () => {
  const a = U.ausAltemProgramm(HTML);
  assert.equal(a.adresse, 'https://beispiel.example'); assert.equal(a.token, 'abcdef0123456789abcdef'); assert.equal(a.logo, LOGO); assert.equal(a.stempel, STEMPEL);
});

test('komplette Übernahme: einmalig, mit Sicherungskopie, Schlüssel verschlüsselt, Bilder nur vorgemerkt', () => {
  const d = altInstallation({ verbindung: { pw: 'enc', projekt: 'abcdefghijklmnopqrst', region: 'eu-central-1', ordner: 'D:\\Kontor' } });
  const r = U.uebernehmen({ ordner: d, hilfen, schluessel: PUB });
  assert.equal(r.ausVersion, '2.2.4'); assert.equal(r.schritte.length, 3);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'verbindung.json'), 'utf8')).art, 'server');
  assert.ok(fs.existsSync(path.join(d, 'verbindung-2.2.4.json')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'einstellungen.json'), 'utf8')).ablage, 'D:\\Kontor');
  const s = JSON.parse(fs.readFileSync(path.join(d, 'kontorserver.json'), 'utf8'));
  assert.equal(s.adresse, 'https://beispiel.example'); assert.ok(s.token.startsWith('VERSCHL:'), 'Schlüssel nie im Klartext');
  const merker = fs.readFileSync(path.join(d, 'uebernahme.json'), 'utf8');
  assert.ok(!merker.includes('base64,'), 'Bilder stehen nicht in der Merkdatei'); assert.ok(!merker.includes('abcdef0123'), 'Schlüssel nicht in der Merkdatei');
  assert.deepEqual(U.bilderHolen(d, PUB), { logo: LOGO, stempel: STEMPEL });
  U.bilderErledigt(d); assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'uebernahme.json'), 'utf8')).bilder.offen, false);
  const zweite = U.uebernehmen({ ordner: d, hilfen, schluessel: PUB }); assert.equal(zweite.fertig, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'verbindung.json'), 'utf8')).aus, '2.2.4', 'zweiter Lauf ändert nichts');
});

test('veränderte oder fremd signierte alte Fassung wird nicht gelesen', () => {
  const d = altInstallation({ faelschen: true });
  const r = U.uebernehmen({ ordner: d, hilfen, schluessel: PUB });
  assert.equal(r.ausVersion, null); assert.ok(!fs.existsSync(path.join(d, 'kontorserver.json')));
  const d2 = altInstallation(); assert.equal(U.altfassung(d2), null, 'mit dem echten JK-Soft-Schlüssel ist die Testsignatur ungültig');
});

test('ohne alte Installation passiert nichts (neutrale Neuinstallation)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-neu-'));
  const r = U.uebernehmen({ ordner: d, hilfen, schluessel: PUB });
  assert.deepEqual(r.schritte, []); assert.equal(r.bilder, null);
  assert.ok(!fs.existsSync(path.join(d, 'kontorserver.json')) && !fs.existsSync(path.join(d, 'verbindung.json')));
});

test('echte 2.2.4-Fassung (falls vorhanden) besteht die Signaturprüfung', { skip: !process.env.KONTOR_ALT_FASSUNG }, () => {
  const r = U.geprueft(process.env.KONTOR_ALT_FASSUNG); assert.ok(r, 'Signatur gültig'); assert.equal(r.version, '2.2.4');
  const a = U.ausAltemProgramm(r.html); assert.ok(a.adresse.startsWith('https://')); assert.ok(a.token.length >= 16); assert.ok(a.logo.startsWith('data:image/')); assert.ok(a.stempel.startsWith('data:image/'));
});
