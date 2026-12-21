/* Baut ein signiertes Kontor-3-Update aus der aktuellen Oberfläche (dist/renderer).
   Aufruf: node tools/update-bauen.cjs <Pfad zum privaten Schlüssel> [Version] [Hinweis]
   Der Schlüssel wird nur gelesen – nie kopiert, ausgegeben oder im Projekt abgelegt. */
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const U = require('../src/main/updates.js');
const ROOT = path.resolve(__dirname, '..');
const [, , SCHLUESSEL, VERSION_ARG, HINWEIS] = process.argv;
if (!SCHLUESSEL) { console.error('Bitte den Pfad zum privaten Schlüssel angeben.'); process.exit(2); }
if (path.resolve(SCHLUESSEL).startsWith(ROOT)) { console.error('Der Schlüssel darf nicht im Projektordner liegen.'); process.exit(2); }
const version = VERSION_ARG || require(path.join(ROOT, 'package.json')).version.replace(/-dev\.\d+$/, '');
execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'build'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
const privat = crypto.createPrivateKey(fs.readFileSync(SCHLUESSEL));
const gz = U.paketBauen({ quelle: path.join(ROOT, 'dist', 'renderer'), version, hinweis: HINWEIS, privat });
const out = path.join(ROOT, 'release', 'updates', 'Kontor-Update-' + version + '.kontorupdate');
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, gz);
console.log('Update:', out, Math.round(gz.length / 1024) + ' KB', 'SHA-256', crypto.createHash('sha256').update(gz).digest('hex'));
