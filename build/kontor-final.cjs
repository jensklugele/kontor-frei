/* Kontor – Paketierung der installierbaren Fassung (nicht Entwicklung).
   Gleicher Programmname, gleiche EXE und gleicher Benutzerordner wie Kontor 1.8.0/2.2.4,
   damit der Installer die alte Fassung ersetzt und alle Einstellungen weiter gelten. */
'use strict';
const basis = require('../package.json').build;
/* Mac-Signatur: Ohne Apple-Entwicklerzertifikat (CSC_LINK oder CSC_NAME) wird wie bisher unsigniert gebaut.
   Mit Zertifikat wird signiert, mit APPLE_API_KEY oder APPLE_ID zusätzlich bei Apple beglaubigt. Nichts davon steht im Code. */
const SIGNIEREN = !!(process.env.CSC_LINK || process.env.CSC_NAME);
const BEGLAUBIGEN = SIGNIEREN && !!(process.env.APPLE_API_KEY || process.env.APPLE_ID);
module.exports = {
  ...basis,
  appId: 'de.kontor.rechnung',
  productName: 'Kontor',
  executableName: 'Kontor',
  copyright: '© 2026 JK Soft · Jens Kutzscher',
  directories: { output: 'release/final', buildResources: 'build' },
  win: { target: [{ target: 'dir', arch: ['x64'] }], icon: 'build/icon.ico', signAndEditExecutable: true },
  mac: { target: [{ target: process.platform === 'darwin' ? 'dmg' : 'zip', arch: ['x64', 'arm64'] }], icon: 'build/icon.icns', category: 'public.app-category.business', ...(SIGNIEREN ? { hardenedRuntime: true, notarize: BEGLAUBIGEN } : { identity: null }), artifactName: 'Kontor-${version}-${arch}.${ext}' },
  dmg: { title: 'Kontor ${version}' },
  linux: { target: [{ target: 'AppImage', arch: ['x64'] }], icon: 'build/icon.png', category: 'Office', executableName: 'kontor', artifactName: 'Kontor-${version}.${ext}' }
};
