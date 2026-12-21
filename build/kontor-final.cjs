/* Kontor – Paketierung der installierbaren Fassung (nicht Entwicklung).
   Gleicher Programmname, gleiche EXE und gleicher Benutzerordner wie Kontor 1.8.0/2.2.4,
   damit der Installer die alte Fassung ersetzt und alle Einstellungen weiter gelten. */
'use strict';
const basis = require('../package.json').build;
module.exports = {
  ...basis,
  appId: 'de.kontor.rechnung',
  productName: 'Kontor',
  executableName: 'Kontor',
  copyright: '© 2026 JK Soft · Jens Kutzscher',
  directories: { output: 'release/final', buildResources: 'build' },
  win: { target: [{ target: 'dir', arch: ['x64'] }], icon: 'build/icon.ico', signAndEditExecutable: true },
  mac: { target: [{ target: process.platform === 'darwin' ? 'dmg' : 'zip', arch: ['x64', 'arm64'] }], icon: 'build/icon.icns', category: 'public.app-category.business', identity: null, artifactName: 'Kontor-${version}-${arch}.${ext}' },
  dmg: { title: 'Kontor ${version}' },
  linux: { target: [{ target: 'AppImage', arch: ['x64'] }], icon: 'build/icon.png', category: 'Office', executableName: 'kontor', artifactName: 'Kontor-${version}.${ext}' }
};
