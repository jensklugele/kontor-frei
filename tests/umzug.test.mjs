import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const U = createRequire(import.meta.url)('../src/main/umzug.js');
test('Umzugsdatei: nur mit Kennwort lesbar, enthält nur Zugänge', () => {
  const inhalt = U.inhaltBauen({ verbindung: { art: 'server', projekt: 'abc', region: 'eu-central-1', pw: 'verschluesselt', nurLesen: false }, dbPasswort: 'DB-geheim', server: { adresse: 'https://srv.example', token: 'x' }, serverToken: 'T-geheim' });
  assert.deepEqual(inhalt, { verbindung: { art: 'server', projekt: 'abc', region: 'eu-central-1', adresse: '', passwort: 'DB-geheim' }, server: { adresse: 'https://srv.example', token: 'T-geheim' } });
  const datei = U.verpacken(inhalt, 'Sommer2026');
  assert.ok(!datei.includes('DB-geheim') && !datei.includes('T-geheim') && !datei.includes('abc'));
  assert.deepEqual(U.auspacken(datei, 'Sommer2026'), inhalt);
  assert.throws(() => U.auspacken(datei, 'Winter2026'), /Kennwort falsch/);
  assert.throws(() => U.verpacken(inhalt, 'kurz'), /mindestens 6/);
  const kaputt = JSON.parse(datei); kaputt.daten = Buffer.from('manipuliert').toString('base64');
  assert.throws(() => U.auspacken(JSON.stringify(kaputt), 'Sommer2026'), /Kennwort falsch oder Datei beschädigt/);
  assert.throws(() => U.auspacken('{"format":"anders"}', 'x'), /keine Kontor-Umzugsdatei/);
});
