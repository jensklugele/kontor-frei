import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {} }; globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
const { lage, klartext, bildEine } = await import('../src/renderer/kern/verbindungen.js');
const app = fs.readFileSync(new URL('../src/renderer/kern/app.js', import.meta.url), 'utf8');
test('Ohne Internet ist die lokale Kopie trotzdem da: grün, nicht offline', () => {
  const status = { art: 'server', offline: true, bereit: true, grund: 'Kein Netz (ENETUNREACH)', lokal: { zustand: 'offline', ausstehend: 2, stand: '2026-12-27T10:00:00Z' } };
  const l = lage('lokal', { status, ordner: { ordner: '/Volumes/Platte/Lokal' }, online: false }); assert.equal(l.st, 'ok'); assert.match(l.text, /Kopie ist da/); assert.ok(l.fakten.some(f => f[1] === '2 Änderungen')); assert.ok(l.fakten.some(f => f[1] === '/Volumes/Platte/Lokal'));
  const s = lage('supabase', { status, ping: { ok: false, offline: true, meldung: 'Offline – lokaler Spiegel' }, online: false }); assert.equal(s.st, 'fehler'); assert.match(s.text, /keinen Weg ins Internet/);
  assert.doesNotMatch(app, /Offline · Lokal/); assert.match(app, /z === 'offline' \? 'ok'/);
});
test('Internet da, Datenbank gesperrt: Kontor sagt nicht „kein Internet“', () => {
  const s = lage('supabase', { status: { art: 'server', offline: true, grund: 'connect ETIMEDOUT 1.2.3.4:5432', lokal: {} }, ping: { ok: false, offline: true }, online: true });
  assert.match(s.text, /Firewall/); assert.doesNotMatch(s.text, /kein Internet/); assert.match(klartext('password authentication failed'), /Passwort/); assert.match(klartext("ENOENT: no such file, mkdir '/Volumes/X'"), /Festplatte/);
});
test('Jedes Fenster zeigt nur seine eigene Verbindung', () => {
  assert.doesNotMatch(bildEine('ionos'), /Supabase|Festplatte/); assert.doesNotMatch(bildEine('supabase'), /IONOS|Festplatte/); assert.doesNotMatch(bildEine('lokal'), /IONOS|Supabase/);
  assert.doesNotMatch(bildEine('lokal', '<b>'), /<b>/);
  assert.equal(lage('ionos', { server: { eingerichtet: true, ok: true, ms: 20, host: 'x' } }).st, 'ok'); assert.equal(lage('ionos', { server: { eingerichtet: true, ok: false } }).st, 'fehler'); assert.equal(lage('ionos', { server: { eingerichtet: false } }).st, 'aus');
  assert.equal(lage('lokal', { status: { art: 'lokal', bereit: true } }).st, 'ok');
});
