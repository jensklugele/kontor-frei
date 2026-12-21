/* Stellt die neutrale Weitergabe-Fassung zusammen: Installer, Prüfsumme, Lizenz, NOTICE, Anleitung.
   Prüft vorher den Programminhalt auf persönliche Daten. Die Sperrliste liegt bewusst AUSSERHALB des Projekts
   (Standard: ../weitergabe-sperrliste.txt, sonst Umgebungsvariable KONTOR_SPERRLISTE), weil sie selbst persönliche Angaben enthält.
   Aufruf: node tools/weitergabe-bauen.cjs <version> */
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const { execFileSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..'); const version = process.argv[2]; if (!version) throw new Error('Version angeben');
const setup = path.join(ROOT, 'release', 'final', 'Kontor-Setup-' + version + '.exe');
if (!fs.existsSync(setup)) throw new Error('Erst den Installer bauen: node tools/installer-bauen.cjs win ' + version);
/* Inhaltsprüfung des gepackten Programms */
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'kontor-weitergabe-'));
execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['asar', 'extract', path.join(ROOT, 'release', 'final', 'win-unpacked', 'resources', 'app.asar'), tmp], { cwd: ROOT, shell: process.platform === 'win32' });
const sperr = process.env.KONTOR_SPERRLISTE || path.join(ROOT, '..', 'weitergabe-sperrliste.txt');
if (!fs.existsSync(sperr)) throw new Error('Sperrliste fehlt: ' + sperr + ' – ohne Prüfung keine Weitergabe.');
const muster = fs.readFileSync(sperr, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const funde = [];
(function lauf(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (f === 'node_modules') continue; if (fs.statSync(p).isDirectory()) lauf(p); else if (/\.(js|html|json|css|sql|txt|md)$/.test(f)) { const t = fs.readFileSync(p, 'utf8'); for (const m of muster) if (t.includes(m)) funde.push(path.relative(tmp, p) + ': ' + m); } } })(tmp);
fs.rmSync(tmp, { recursive: true, force: true });
if (funde.length) { console.error('Persönliche Angaben gefunden – Weitergabe abgebrochen:\n' + funde.join('\n')); process.exit(1); }
const ziel = path.join(ROOT, 'release', 'weitergabe', 'Kontor-' + version);
fs.rmSync(ziel, { recursive: true, force: true }); fs.mkdirSync(ziel, { recursive: true });
for (const f of [setup, setup + '.sha256', path.join(ROOT, 'LICENSE'), path.join(ROOT, 'NOTICE')]) fs.copyFileSync(f, path.join(ziel, path.basename(f)));
fs.copyFileSync(path.join(ROOT, 'docs', 'WEITERGABE-ANLEITUNG.md'), path.join(ziel, 'ANLEITUNG.md'));
fs.copyFileSync(path.join(ROOT, 'docs', 'ANLEITUNG-SERVER-EINBINDEN.md'), path.join(ziel, 'ANLEITUNG-Server-einbinden.md'));
fs.writeFileSync(path.join(ziel, 'ANLEITUNG.txt'), fs.readFileSync(path.join(ROOT, 'docs', 'WEITERGABE-ANLEITUNG.md'), 'utf8').replace(/\n/g, '\r\n'));
console.log('Weitergabe bereit:', ziel, '· geprüft gegen', muster.length, 'Sperrbegriffe');
