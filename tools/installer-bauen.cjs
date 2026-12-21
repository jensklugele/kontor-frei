/* Baut die installierbare Fassung.
   Aufruf: node tools/installer-bauen.cjs [win|linux|mac] [version]
   Version ohne Angabe: die aus package.json ohne „-dev.N“ (z. B. 3.0.0). Ein Schlüssel wird hier nicht gebraucht. */
'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const ziel = process.argv[2] || 'win';
const version = process.argv[3] || require(path.join(ROOT, 'package.json')).version.replace(/-dev\.\d+$/, '');
if (/-dev/.test(version)) throw new Error('Die installierbare Fassung darf keine Entwicklungsnummer tragen: ' + version);
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
/* Node 20+ startet .cmd-Dateien unter Windows nur noch über die Shell (sonst EINVAL) */
const lauf = (cmd, args, env = {}) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env }, shell: /\.cmd$/i.test(cmd) });

lauf(npx, ['vite', 'build']);
const zielArg = { win: ['--win', 'dir'], linux: ['--linux'], mac: ['--mac'] }[ziel];
lauf(npx, ['electron-builder', ...zielArg, '--config', 'build/kontor-final.cjs', '-c.extraMetadata.version=' + version]);

if (ziel === 'win') {
  const src = path.join(ROOT, 'release', 'final', 'win-unpacked');
  if (!fs.existsSync(path.join(src, 'Kontor.exe'))) throw new Error('Kontor.exe fehlt in ' + src);
  const out = path.join(ROOT, 'release', 'final', 'Kontor-Setup-' + version + '.exe');
  const makensis = process.env.MAKENSIS || 'makensis';
  const v4 = (version.split('.').concat(['0', '0', '0'])).slice(0, 4).join('.');
  lauf(makensis, ['-V2', '-DVERSION=' + version, '-DVERSION4=' + v4, '-DSRC=' + src, '-DOUT=' + out, '-DICON=' + path.join(ROOT, 'build', 'icon.ico'), path.join(ROOT, 'build', 'installer.nsi')]);
  const sha = require('node:crypto').createHash('sha256').update(fs.readFileSync(out)).digest('hex');
  fs.writeFileSync(out + '.sha256', sha + '  ' + path.basename(out) + '\n');
  console.log('Installer:', out, '\nSHA-256:', sha);
}
