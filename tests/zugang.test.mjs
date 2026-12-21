// Zugang: einmal registrieren, angemeldet bleiben, abmelden/anmelden, Schlüssel, Passwort ändern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { zugang } = require('../src/main/zugang.js');

test('Ablauf', async () => {
  const datei = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-zugang-')), 'zugang.json'); const Z = zugang(datei);
  assert.deepEqual(Z.status(), { registriert: false, angemeldet: false, name: '' });
  await assert.rejects(Z.registrieren('a@b.de', 'kurz'), /8 Zeichen/);
  const { schluessel } = await Z.registrieren('a@b.de', 'geheim123'); assert.match(schluessel, /^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  assert.deepEqual(Z.status(), { registriert: true, angemeldet: true, name: 'a@b.de' });
  const roh = fs.readFileSync(datei, 'utf8'); assert.ok(!roh.includes('geheim123') && !roh.includes(schluessel), 'nichts im Klartext');
  await assert.rejects(Z.registrieren('x', 'geheim123'), /bereits/);
  Z.abmelden(); assert.equal(Z.status().angemeldet, false);
  assert.equal(await Z.anmelden('falsch!!'), false); assert.equal(await Z.anmelden('geheim123'), true); assert.equal(Z.status().angemeldet, true);
  assert.equal(await Z.mitSchluessel('AAAA-AAAA', 'neuesPw1'), false);
  assert.equal(await Z.mitSchluessel(schluessel.toLowerCase().replace(/-/g, ' '), 'neuesPw1'), true);
  assert.equal(await Z.aendern('geheim123', 'x12345678'), false); assert.equal(await Z.aendern('neuesPw1', 'x12345678'), true);
  Z.abmelden(); assert.equal(await Z.anmelden('x12345678'), true);
});

import crypto from 'node:crypto';
test('Übernahme der Anmeldung aus Kontor 2.2.4 (gleiches Verfahren)', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kontor-alt-')); const salz = crypto.randomBytes(16).toString('hex'), wsalz = crypto.randomBytes(16).toString('hex');
  const abl = (pw, s) => crypto.pbkdf2Sync(pw, Buffer.from(s, 'utf8'), 1000, 32, 'sha256').toString('hex');   // wie WebCrypto in 2.2.4: Salz als Text
  fs.writeFileSync(path.join(d, 'speicher.json'), JSON.stringify({ 'kontor-zugang': { v: 1, name: 'jens@x.de', salz, runden: 1000, hash: abl('altesPasswort', salz), wsalz, whash: abl('ABCD1234EFGH5678IJKL', wsalz) } }));
  const Z = zugang(path.join(d, 'zugang.json'), { altDatei: path.join(d, 'speicher.json') });
  assert.deepEqual(Z.status(), { registriert: true, angemeldet: true, name: 'jens@x.de' });
  Z.abmelden(); assert.equal(await Z.anmelden('altesPasswort'), true, 'altes Passwort gilt weiter');
  assert.equal(await Z.mitSchluessel('ABCD-1234-EFGH-5678-IJKL', 'neuesPw99'), true, 'alter Wiederherstellungsschlüssel gilt weiter');
});
