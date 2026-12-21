/* Kontor 3 – signierte Updates der Oberfläche (Nachfolger von .hmsupdate).
   Das installierte Grundprogramm ändert sich nie von selbst. Ein Update enthält nur die Oberfläche
   (dist/renderer), ist mit dem JK-Soft-Schlüssel (Ed25519) signiert und wird erst nach Prüfung jeder
   Datei verwendet. Kontor 1.8.0/2.2.4 lehnt diese Pakete ab (anderes Signaturformat) – und umgekehrt. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');

const OEFFENTLICH = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA/lWCZ5P3hVkFApsnkFEBqiO7tZgjF5uvp5pZD04wEoM=
-----END PUBLIC KEY-----`;
const FORMAT = 'kontor-3';
const vgl = (a, b) => { a = String(a).split(/[.-]/).map(x => parseInt(x, 10) || 0); b = String(b).split(/[.-]/).map(x => parseInt(x, 10) || 0); for (let i = 0; i < 3; i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const basisVon = v => String(v).split('.').slice(0, 2).join('.');
function kanon(m) { const f = {}; Object.keys(m.files).sort().forEach(k => { f[k] = m.files[k]; }); return JSON.stringify({ format: FORMAT, version: m.version, basis: m.basis, files: f }); }
const sicher = rel => { const r = String(rel).replace(/\\/g, '/'); if (!r || r.startsWith('/') || r.split('/').some(t => t === '..' || t === '') || /[<>:"|?*\x00-\x1f]/.test(r)) throw new Error('Ungültiger Dateiname im Update: ' + rel); return r; };

function signaturOk(m, sig, schluessel = OEFFENTLICH) {
  try { return m && m.format === FORMAT && crypto.verify(null, Buffer.from(kanon(m)), crypto.createPublicKey(schluessel), Buffer.from(String(sig), 'base64')); } catch (e) { return false; }
}

/* Paket bauen (nur im Bauwerkzeug; der private Schlüssel wird nur gelesen, nie kopiert) */
function paketBauen({ quelle, version, basis, hinweis, privat }) {
  const files = {}, inhalt = {};
  (function lauf(d, rel) { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f), r = rel ? rel + '/' + f : f; if (fs.statSync(p).isDirectory()) lauf(p, r); else { const b = fs.readFileSync(p); files[r] = sha(b); inhalt[r] = b.toString('base64'); } } })(quelle, '');
  if (!files['index.html']) throw new Error('index.html fehlt in ' + quelle);
  const manifest = { format: FORMAT, version, basis: basis || basisVon(version), files };
  const signatur = crypto.sign(null, Buffer.from(kanon(manifest)), privat).toString('base64');
  return zlib.gzipSync(Buffer.from(JSON.stringify({ format: FORMAT, manifest, signatur, hinweis: hinweis || ('Version ' + version), files: inhalt })), { level: 9 });
}

/* Paket nur prüfen (Signatur + jede Datei), ohne es abzulegen – für Veröffentlichen und Herunterladen */
function paketLesen(bytes, { schluessel } = {}) {
  let p; try { p = JSON.parse(zlib.gunzipSync(bytes).toString('utf8')); } catch (e) { throw new Error('Keine Kontor-Update-Datei.'); }
  if (!p || p.format !== FORMAT || !p.manifest) throw new Error('Diese Datei ist kein Update für Kontor 3.');
  const m = p.manifest;
  if (!signaturOk(m, p.signatur, schluessel)) throw new Error('Die Signatur ist ungültig – das Update wird nicht verwendet.');
  for (const [rel, h] of Object.entries(m.files)) { sicher(rel); if (typeof p.files[rel] !== 'string' || sha(Buffer.from(p.files[rel], 'base64')) !== h) throw new Error('Datei im Update beschädigt: ' + rel); }
  return { version: m.version, basis: m.basis, hinweis: p.hinweis || '', sha256: sha(bytes), groesse: bytes.length, dateien: Object.keys(m.files).length };
}

/* Paket prüfen und in updates/<version>/ ablegen */
function einspielen(bytes, { ordner, grundVersion, schluessel }) {
  let p; try { p = JSON.parse(zlib.gunzipSync(bytes).toString('utf8')); } catch (e) { throw new Error('Keine Kontor-Update-Datei.'); }
  if (!p || p.format !== FORMAT || !p.manifest) throw new Error('Diese Datei ist kein Update für Kontor 3 (Updates für Kontor 2.x passen nicht).');
  const m = p.manifest;
  if (!signaturOk(m, p.signatur, schluessel)) throw new Error('Die Signatur ist ungültig – das Update wird nicht verwendet.');
  if (basisVon(grundVersion) !== m.basis) throw new Error(`Das Update ist für Kontor ${m.basis}.x, installiert ist ${grundVersion}. Bitte den passenden Installer verwenden.`);
  if (vgl(m.version, grundVersion) <= 0) throw new Error(`Das Update (${m.version}) ist nicht neuer als das installierte Programm (${grundVersion}).`);
  for (const [rel, h] of Object.entries(m.files)) { sicher(rel); if (typeof p.files[rel] !== 'string' || sha(Buffer.from(p.files[rel], 'base64')) !== h) throw new Error('Datei im Update beschädigt: ' + rel); }
  const ziel = path.join(ordner, 'updates3', m.version); const tmp = ziel + '.neu';
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const rel of Object.keys(m.files)) { const z = path.join(tmp, ...sicher(rel).split('/')); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, Buffer.from(p.files[rel], 'base64')); }
  fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify(m)); fs.writeFileSync(path.join(tmp, 'manifest.sig'), p.signatur);
  fs.rmSync(ziel, { recursive: true, force: true }); fs.renameSync(tmp, ziel);
  return { version: m.version, hinweis: p.hinweis || '' };
}

/* Abgelegtes Update vollständig prüfen (Signatur + jede Datei) */
function pruefeOrdner(dir, schluessel) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); const sig = fs.readFileSync(path.join(dir, 'manifest.sig'), 'utf8').trim();
    if (!signaturOk(m, sig, schluessel)) return { ok: false, grund: 'Signatur ungültig' };
    for (const [rel, h] of Object.entries(m.files)) { const f = path.join(dir, ...sicher(rel).split('/')); if (!fs.existsSync(f) || sha(fs.readFileSync(f)) !== h) return { ok: false, grund: 'Datei verändert oder fehlt: ' + rel }; }
    return { ok: true, version: m.version, basis: m.basis };
  } catch (e) { return { ok: false, grund: 'Manifest fehlt oder beschädigt' }; }
}

/* Welche Oberfläche wird geladen? Grundinstallation oder das neueste geprüfte Update (gleiche Basis, neuer). */
function quelleWaehlen({ ordner, grundDir, grundVersion, schluessel, log = () => {} }) {
  let best = { dir: grundDir, version: grundVersion, art: 'Grundinstallation' };
  const u = path.join(ordner, 'updates3');
  try {
    for (const v of fs.readdirSync(u)) {
      if (v.endsWith('.neu')) continue;
      const r = pruefeOrdner(path.join(u, v), schluessel);
      if (!r.ok || r.version !== v) { log('Update ' + v + ' abgelehnt: ' + (r.grund || 'Version passt nicht')); continue; }
      if (r.basis !== basisVon(grundVersion) || vgl(v, grundVersion) <= 0) continue;
      if (vgl(v, best.version) > 0) best = { dir: path.join(u, v), version: v, art: 'Update' };
    }
  } catch (e) { /* keine Updates */ }
  /* Versionsschutz: merkt sich die höchste je geladene Version */
  const sf = path.join(ordner, 'versionsschutz3.json'); let s = { hoechste: '0.0.0' }; try { s = JSON.parse(fs.readFileSync(sf, 'utf8')); } catch (e) { /* neu */ }
  let warnung = '';
  if (vgl(best.version, s.hoechste) < 0) warnung = `Auf diesem Rechner lief schon Version ${s.hoechste}, gefunden wurde nur ${best.version}. Bitte das Update erneut einspielen.`;
  else if (vgl(best.version, s.hoechste) > 0) { try { fs.writeFileSync(sf, JSON.stringify({ hoechste: best.version, seit: new Date().toISOString() })); } catch (e) { /* nur Hinweis */ } }
  return { ...best, warnung };
}

module.exports = { paketBauen, paketLesen, einspielen, pruefeOrdner, quelleWaehlen, signaturOk, kanon, FORMAT, vgl };
