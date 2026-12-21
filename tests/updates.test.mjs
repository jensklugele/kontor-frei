// Kontor-3-Updates: bauen, prüfen, einspielen, laden, Versionsschutz – mit eigenem Testschlüssel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const U = require('../src/main/updates.js');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const PUB = publicKey.export({ type: 'spki', format: 'pem' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-upd-'));
function oberflaeche(text) { const d = tmp(); fs.mkdirSync(path.join(d, 'assets')); fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html><title>' + text + '</title>'); fs.writeFileSync(path.join(d, 'assets', 'a.js'), 'console.log(1)'); return d; }

test('Update bauen, einspielen und als neueste Oberfläche laden', () => {
  const gz = U.paketBauen({ quelle: oberflaeche('3.0.1'), version: '3.0.1', privat: privateKey, hinweis: 'Testupdate' });
  const ordner = tmp(); const grund = oberflaeche('3.0.0');
  const r = U.einspielen(gz, { ordner, grundVersion: '3.0.0', schluessel: PUB });
  assert.deepEqual(r, { version: '3.0.1', hinweis: 'Testupdate' });
  const q = U.quelleWaehlen({ ordner, grundDir: grund, grundVersion: '3.0.0', schluessel: PUB });
  assert.equal(q.version, '3.0.1'); assert.equal(q.art, 'Update'); assert.ok(fs.readFileSync(path.join(q.dir, 'index.html'), 'utf8').includes('3.0.1'));
});
test('Abgelehnt: falscher Schlüssel, älter, andere Basis, verändert, 2.x-Paket, Pfadtricks', () => {
  const fremd = crypto.generateKeyPairSync('ed25519').privateKey; const ordner = tmp();
  assert.throws(() => U.einspielen(U.paketBauen({ quelle: oberflaeche('x'), version: '3.0.1', privat: fremd }), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /Signatur ist ungültig/);
  assert.throws(() => U.einspielen(U.paketBauen({ quelle: oberflaeche('x'), version: '3.0.0', privat: privateKey }), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /nicht neuer/);
  assert.throws(() => U.einspielen(U.paketBauen({ quelle: oberflaeche('x'), version: '3.1.0', privat: privateKey }), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /für Kontor 3.1/);
  const p = JSON.parse(zlib.gunzipSync(U.paketBauen({ quelle: oberflaeche('x'), version: '3.0.2', privat: privateKey })).toString()); p.files['index.html'] = Buffer.from('böse').toString('base64');
  assert.throws(() => U.einspielen(zlib.gzipSync(Buffer.from(JSON.stringify(p))), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /beschädigt/);
  assert.throws(() => U.einspielen(zlib.gzipSync(Buffer.from(JSON.stringify({ manifest: { version: '2.2.5', files: {} }, signatur: '', files: {} }))), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /kein Update für Kontor 3/);
  const m = { format: 'kontor-3', version: '3.0.3', basis: '3.0', files: { '../boese.js': crypto.createHash('sha256').update('x').digest('hex') } };
  const sig = crypto.sign(null, Buffer.from(U.kanon(m)), privateKey).toString('base64');
  assert.throws(() => U.einspielen(zlib.gzipSync(Buffer.from(JSON.stringify({ format: 'kontor-3', manifest: m, signatur: sig, files: { '../boese.js': Buffer.from('x').toString('base64') } }))), { ordner, grundVersion: '3.0.0', schluessel: PUB }), /Ungültiger Dateiname/);
  assert.ok(!fs.existsSync(path.join(ordner, 'boese.js')));
});
test('nachträglich veränderte Datei → Grundinstallation; Versionsschutz meldet Rückschritt', () => {
  const ordner = tmp(); const grund = oberflaeche('3.0.0');
  U.einspielen(U.paketBauen({ quelle: oberflaeche('3.0.4'), version: '3.0.4', privat: privateKey }), { ordner, grundVersion: '3.0.0', schluessel: PUB });
  assert.equal(U.quelleWaehlen({ ordner, grundDir: grund, grundVersion: '3.0.0', schluessel: PUB }).version, '3.0.4');
  fs.appendFileSync(path.join(ordner, 'updates3', '3.0.4', 'assets', 'a.js'), '//x');
  const q = U.quelleWaehlen({ ordner, grundDir: grund, grundVersion: '3.0.0', schluessel: PUB });
  assert.equal(q.art, 'Grundinstallation'); assert.match(q.warnung, /schon Version 3.0.4/);
});
test('Updates für Kontor 3 werden von Kontor 1.8.0/2.2.4 nicht akzeptiert (anderes Signaturformat)', () => {
  const p = JSON.parse(zlib.gunzipSync(U.paketBauen({ quelle: oberflaeche('x'), version: '3.0.5', privat: privateKey })).toString());
  const alt = m => { const f = {}; Object.keys(m.files).sort().forEach(k => { f[k] = m.files[k]; }); return JSON.stringify({ version: m.version, files: f }); };
  assert.equal(crypto.verify(null, Buffer.from(alt(p.manifest)), publicKey, Buffer.from(p.signatur, 'base64')), false);
});

test('Paket nur lesen: Angaben für das Veröffentlichen, Fälschung fliegt auf', () => {
  const gz = U.paketBauen({ quelle: oberflaeche('3.2.1'), version: '3.2.1', basis: '3.2', privat: privateKey, hinweis: 'Zwei Rechner, ein Stand' });
  const k = U.paketLesen(gz, { schluessel: PUB });
  assert.equal(k.version, '3.2.1'); assert.equal(k.basis, '3.2'); assert.equal(k.hinweis, 'Zwei Rechner, ein Stand');
  assert.equal(k.groesse, gz.length); assert.match(k.sha256, /^[0-9a-f]{64}$/); assert.equal(k.dateien, 2);
  assert.equal(U.paketLesen(gz, { schluessel: PUB }).sha256, crypto.createHash('sha256').update(gz).digest('hex'));
  // fremd signiert
  const fremd = crypto.generateKeyPairSync('ed25519').privateKey;
  assert.throws(() => U.paketLesen(U.paketBauen({ quelle: oberflaeche('x'), version: '3.2.2', basis: '3.2', privat: fremd }), { schluessel: PUB }), /Signatur ist ungültig/);
  // nachträglich veränderte Datei im Paket
  const p = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
  p.files['assets/a.js'] = Buffer.from('console.log(2)').toString('base64');
  assert.throws(() => U.paketLesen(zlib.gzipSync(Buffer.from(JSON.stringify(p))), { schluessel: PUB }), /beschädigt/);
  // gar kein Paket
  assert.throws(() => U.paketLesen(Buffer.from('nur Text')), /Keine Kontor-Update-Datei/);
});
