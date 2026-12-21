/* Kontor – Übernahme einer bestehenden Installation (1.8.0 mit Updates bis 2.2.4) beim ersten Start.
   Liest nur. Ändert an der alten Fassung nichts. Alles, was übernommen wird, landet verschlüsselt
   bzw. in den eigenen Einstellungsdateien dieser Installation – nie im Programmordner. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

/* Öffentlicher Schlüssel der JK-Soft-Updates (nur zum Prüfen, nicht geheim) */
const OEFFENTLICH = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA/lWCZ5P3hVkFApsnkFEBqiO7tZgjF5uvp5pZD04wEoM=
-----END PUBLIC KEY-----`;

const vgl = (a, b) => { a = String(a).split('.').map(Number); b = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function kanon(m) { const f = {}; Object.keys(m.files).sort().forEach(k => { f[k] = m.files[k]; }); return JSON.stringify({ version: m.version, files: f }); }
const lesen = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };

/* Ein Programmverzeichnis der alten Fassung prüfen: Signatur + index.html unverändert */
function geprueft(dir, schluessel = OEFFENTLICH) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const sig = fs.readFileSync(path.join(dir, 'manifest.sig'), 'utf8').trim();
    if (!crypto.verify(null, Buffer.from(kanon(m)), crypto.createPublicKey(schluessel), Buffer.from(sig, 'base64'))) return null;
    const html = fs.readFileSync(path.join(dir, 'index.html'));
    if (!m.files || sha(html) !== m.files['index.html']) return null;
    return { version: m.version, html: html.toString('utf8') };
  } catch (e) { return null; }
}

/* Neueste geprüfte alte Programmfassung im Ordner „updates“ */
function altfassung(altOrdner, schluessel) {
  let beste = null;
  try {
    for (const v of fs.readdirSync(path.join(altOrdner, 'updates'))) {
      const r = geprueft(path.join(altOrdner, 'updates', v), schluessel);
      if (r && r.version === v && (!beste || vgl(r.version, beste.version) > 0)) beste = r;
    }
  } catch (e) { /* kein Update-Ordner */ }
  return beste;
}

/* Was die alte Fassung fest eingebaut hatte: Kontor-Server (Adresse, Schlüssel), Logo, Stempel */
function ausAltemProgramm(html) {
  const s = String(html || '');
  const g = re => { const m = re.exec(s); return m ? m[1] : ''; };
  const adresse = g(/const SRV\s*=\s*'(https:\/\/[^']{4,200})'/);
  const token = g(/const TOKEN\s*=\s*'([A-Za-z0-9_\-]{16,200})'/);
  const logo = g(/IMG\s*=\s*\{\s*logo\s*:\s*'(data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+)'/);
  const stempel = g(/stempel\s*:\s*'(data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+)'/);
  return { adresse, token, logo, stempel };
}

/* Alte verbindung.json (ohne „art“) → neues Format. Gibt null zurück, wenn nichts umzustellen ist. */
function verbindungUmstellen(alt) {
  if (!alt || typeof alt !== 'object' || alt.art) return null;
  if (!alt.pw) return null;
  const neu = { art: 'server', pw: alt.pw, aus: '2.2.4' };
  if (alt.eigene) neu.adresse = String(alt.eigene);
  else if (alt.projekt) { neu.projekt = String(alt.projekt); neu.region = String(alt.region || 'eu-central-1'); }
  else return null;
  return neu;
}

/* Gesamte Übernahme. Wird einmal pro Installation ausgeführt (Merker „uebernahme.json“).
   hilfen: { verschluesseln(text) → base64|null } */
function uebernehmen({ ordner, hilfen, schluessel, altStandardOrdner = null }) {
  const merker = path.join(ordner, 'uebernahme.json');
  const schon = lesen(merker, null); if (schon && schon.fertig) return schon;
  const bericht = { fertig: true, am: new Date().toISOString(), schritte: [], bilder: null };
  /* 1. Datenbankverbindung */
  const vDatei = path.join(ordner, 'verbindung.json'); const alt = lesen(vDatei, null); const neu = verbindungUmstellen(alt);
  if (neu) {
    try { fs.copyFileSync(vDatei, path.join(ordner, 'verbindung-2.2.4.json')); } catch (e) { /* Kopie nur zur Sicherheit */ }
    fs.writeFileSync(vDatei, JSON.stringify(neu, null, 1));
    bericht.schritte.push('Datenbankverbindung aus dem bisherigen Kontor übernommen');
  }
  /* 2. Ablage-Ordner */
  const eDatei = path.join(ordner, 'einstellungen.json'); const e = lesen(eDatei, {});
  const altAblage = alt && (alt.ordner || (alt.pw ? altStandardOrdner : null));   /* 1.8.0 nahm ohne Angabe D:\Kontor, falls vorhanden */
  if (altAblage && !e.ablage) { e.ablage = String(altAblage); fs.writeFileSync(eDatei, JSON.stringify(e, null, 1)); bericht.schritte.push('Ablage-Ordner übernommen: ' + e.ablage); }
  /* 3. Kontor-Server und Bilder aus der geprüften alten Fassung */
  const fass = altfassung(ordner, schluessel);
  if (fass) {
    const a = ausAltemProgramm(fass.html);
    const sDatei = path.join(ordner, 'kontorserver.json'); const s = lesen(sDatei, {});
    if (a.adresse && a.token && !s.adresse) {
      const t = hilfen && hilfen.verschluesseln ? hilfen.verschluesseln(a.token) : null;
      if (t) { fs.writeFileSync(sDatei, JSON.stringify({ adresse: a.adresse, token: t }, null, 1)); bericht.schritte.push('Kontor-Server übernommen (Schlüssel verschlüsselt gespeichert)'); }
    }
    if (a.logo || a.stempel) bericht.bilder = { logo: a.logo || null, stempel: a.stempel || null, version: fass.version };
  }
  bericht.ausVersion = fass ? fass.version : null;
  fs.writeFileSync(merker, JSON.stringify({ ...bericht, bilder: bericht.bilder ? { offen: true, version: bericht.bilder.version } : null }, null, 1));
  return bericht;
}

/* Bilder erst auf Nachfrage holen (sie bleiben nicht in der Merkdatei) */
function bilderHolen(ordner, schluessel) { const f = altfassung(ordner, schluessel); if (!f) return null; const a = ausAltemProgramm(f.html); return (a.logo || a.stempel) ? { logo: a.logo || null, stempel: a.stempel || null } : null; }
function bilderErledigt(ordner) { const m = path.join(ordner, 'uebernahme.json'); const v = lesen(m, {}); if (v.bilder) v.bilder.offen = false; fs.writeFileSync(m, JSON.stringify(v, null, 1)); }

module.exports = { uebernehmen, verbindungUmstellen, ausAltemProgramm, altfassung, geprueft, bilderHolen, bilderErledigt, kanon };
