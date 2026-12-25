import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import fs from 'node:fs';
import { tasten, istMac } from '../src/renderer/kern/mac.js';
test('Mac zeigt Cmd statt Strg, Windows bleibt', () => { assert.equal(tasten('Suchen (Strg+K)', true), 'Suchen (Cmd+K)'); assert.equal(tasten('Zur Startseite (Alt + Pos1)', true), 'Zur Startseite (Cmd + Shift + H)'); assert.equal(tasten('Strg + N', false), 'Strg + N'); assert.ok(istMac('MacIntel') && !istMac('Win32')); });
test('Mac-Menü hat Einstellungen und Fenster', () => { const m = fs.readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8'); assert.match(m, /Cmd\+,/); assert.match(m, /role: 'windowMenu'/); });
test('Ohne Apple-Zertifikat unsigniert, mit Zertifikat signiert', () => { const r = createRequire(import.meta.url), p = r.resolve('../build/kontor-final.cjs'); const alt = { ...process.env };
  delete process.env.CSC_LINK; delete process.env.CSC_NAME; require_(r, p); assert.equal(r(p).mac.identity, null);
  process.env.CSC_NAME = 'Test'; require_(r, p); const c = r(p); assert.ok(!('identity' in c.mac) || c.mac.identity === undefined || c.mac.identity !== null); process.env = alt; });
function require_(r, p) { delete r.cache[p]; return { x: 1 }; }
