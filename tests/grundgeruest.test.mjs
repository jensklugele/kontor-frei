// Grundprüfungen für das Gerüst: Namensnennung, Lizenz, keine Schlüssel, alle Bereiche vorhanden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const wurzel = path.resolve(import.meta.dirname, '..');
const lies = p => fs.readFileSync(path.join(wurzel, p), 'utf8');
function alleDateien(d, out = []) {
  for (const f of fs.readdirSync(path.join(wurzel, d), { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) alleDateien(p, out); else out.push(p);
  }
  return out;
}

test('Lizenz und Namensnennung sind vorhanden', () => {
  const pkg = JSON.parse(lies('package.json'));
  assert.equal(pkg.license, 'Apache-2.0');
  assert.match(lies('NOTICE'), /Jens Kutzscher/);
  assert.match(lies('NOTICE'), /JK Soft/);
  assert.match(lies('src/renderer/index.html'), /JK Soft · Jens Kutzscher/);
  assert.match(lies('src/shared/marke.js'), /JK Soft · Jens Kutzscher/);
});

test('Keine privaten Schlüssel oder Zugangsdaten im Projekt', () => {
  for (const f of alleDateien('src')) {
    if (/\.(woff2|svg)$/.test(f)) continue;
    assert.doesNotMatch(lies(f), /PRIVATE KEY|sb_secret_|service_role/, f);
  }
});

test('Jeder Menüpunkt hat ein eigenes Modul', () => {
  const liste = lies('src/renderer/bereiche/liste.js');
  const ids = [...liste.matchAll(/from '\.\/([a-z]+)\/index\.js'/g)].map(m => m[1]);
  assert.equal(ids.length, 16);
  for (const id of ids) assert.match(lies(`src/renderer/bereiche/${id}/index.js`), new RegExp(`id: '${id}'`));
});

test('Entwicklungsfassung nutzt eigenen Datenordner', () => {
  assert.match(lies('src/main/main.js'), /Kontor-Entwicklung/);
  // Nur eine Version mit „-dev“ nimmt den eigenen Ordner; ausgelieferte Versionen (3.2.x) nutzen „Kontor“
  assert.match(lies('src/main/main.js'), /ENTWICKLUNG = \/-dev\/\.test\(app\.getVersion\(\)\)/);
  assert.match(JSON.parse(lies('package.json')).version, /^\d+\.\d+\.\d+(-dev(\.\d+)?)?$/);
});

test('Keine Serveradressen oder Zugangsschlüssel von Jens im Programmtext', () => {
  for (const f of alleDateien('src')) {
    if (/\.(woff2|svg)$/.test(f)) continue;
    const t = lies(f);
    assert.doesNotMatch(t, /sslip\.io|217-154-251-135|217\.154\.251\.135/, f);
    assert.doesNotMatch(t, /TOKEN\s*=\s*'[0-9a-f]{32,}'/, f);
  }
});

test('Keine Gestaltung direkt im HTML (wird von der Sicherheitsregel blockiert)', () => {
  for (const f of alleDateien('src/renderer')) {
    if (!/\.(js|html)$/.test(f) || f.includes(path.join('renderer', 'public'))) continue;   // übernommene Bibliotheken ausgenommen
    if (f.endsWith(path.join('rechnungen', 'versand.js'))) continue;   // E-Mail-HTML braucht eingebettete Stile (wird nie im Programmfenster angezeigt)
    assert.doesNotMatch(lies(f), /\sstyle="/, f);
  }
});

test('Keine doppelt belegten Klassennamen zwischen gemeinsamen Stilen und Bereichs-Stilen', () => {
  const klassen = f => new Set([...lies(f).matchAll(/^\.([a-z][\w-]*)\s*[{,]/gm)].map(m => m[1]));
  const gemeinsam = new Set([...klassen('src/renderer/styles/elemente.css'), ...klassen('src/renderer/styles/rahmen.css'), ...klassen('src/renderer/styles/grundlagen.css')]);
  for (const f of alleDateien('src/renderer/bereiche').filter(f => f.endsWith('.css'))) {
    for (const k of klassen(f)) assert.ok(!gemeinsam.has(k), `Klasse .${k} aus ${f} ist auch global vergeben`);
  }
});
