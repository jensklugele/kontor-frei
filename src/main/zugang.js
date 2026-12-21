// Zugang zu Kontor auf diesem Rechner (Format kompatibel zu Kontor 1.9.4–2.2.4, Salz als Text wie dort): einmal registrieren (Anmeldename + Passwort + Wiederherstellungsschlüssel),
// danach bleibt man angemeldet, bis man sich abmeldet. Passwort und Schlüssel liegen nur als PBKDF2-Hash (SHA-256, 210 000 Runden) vor.
'use strict';
const fs = require('fs');
const crypto = require('crypto');

const RUNDEN = 210000;
const ableiten = (geheim, salz, runden = RUNDEN) => new Promise((ok, nein) => crypto.pbkdf2(String(geheim), Buffer.from(String(salz), 'utf8'), runden, 32, 'sha256', (e, k) => (e ? nein(e) : ok(k.toString('hex')))));
const gleich = (a, b) => { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const zufall = n => crypto.randomBytes(n).toString('hex');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const schluesselNeu = () => Array.from(crypto.randomBytes(20), b => ALPHA[b % ALPHA.length]).join('').match(/.{4}/g).join('-');
const schluesselNorm = s => String(s || '').replace(/[\s-]/g, '').toUpperCase();
const pwPruefen = pw => { if (typeof pw !== 'string' || pw.length < 8) throw new Error('Das Passwort braucht mindestens 8 Zeichen.'); };

/* altDatei: speicher.json der bisherigen Installation (Schlüssel „kontor-zugang“) – wird beim ersten Lesen einmalig übernommen */
function zugang(datei, { altDatei = null } = {}) {
  const lies = () => {
    try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch (e) { /* weiter mit Übernahme */ }
    try {
      const alt = altDatei && JSON.parse(fs.readFileSync(altDatei, 'utf8'))['kontor-zugang'];
      if (alt && alt.name && alt.salz && alt.hash && alt.wsalz && alt.whash && alt.runden) { const z = { v: 1, name: alt.name, runden: alt.runden, salz: alt.salz, hash: alt.hash, wsalz: alt.wsalz, whash: alt.whash, angelegt: alt.angelegt || new Date().toISOString(), uebernommen: new Date().toISOString(), angemeldet: true }; fs.writeFileSync(datei, JSON.stringify(z, null, 1)); return z; }
    } catch (e) { /* keine alte Anmeldung */ }
    return null;
  };
  const schreib = z => fs.writeFileSync(datei, JSON.stringify(z, null, 1));
  let fehlversuche = 0;
  return {
    status() { const z = lies(); return { registriert: !!z, angemeldet: !!(z && z.angemeldet), name: z ? z.name : '' }; },
    async registrieren(name, pw) {
      if (lies()) throw new Error('Kontor ist auf diesem Rechner bereits eingerichtet.');
      name = String(name || '').trim(); if (!name) throw new Error('Bitte einen Anmeldenamen angeben.'); pwPruefen(pw);
      const schluessel = schluesselNeu(); const salz = zufall(16), wsalz = zufall(16);
      schreib({ v: 1, name, runden: RUNDEN, salz, hash: await ableiten(pw, salz), wsalz, whash: await ableiten(schluesselNorm(schluessel), wsalz), angelegt: new Date().toISOString(), angemeldet: true });
      return { schluessel };
    },
    async anmelden(pw) {
      const z = lies(); if (!z) throw new Error('Noch nicht eingerichtet.');
      if (!gleich(await ableiten(pw, z.salz, z.runden), z.hash)) { fehlversuche++; await new Promise(r => setTimeout(r, Math.min(4000, 400 * fehlversuche * fehlversuche))); return false; }
      fehlversuche = 0; z.angemeldet = true; schreib(z); return true;
    },
    abmelden() { const z = lies(); if (z) { z.angemeldet = false; schreib(z); } return true; },
    async mitSchluessel(schluessel, neuPw) {
      const z = lies(); if (!z) throw new Error('Noch nicht eingerichtet.'); pwPruefen(neuPw);
      if (!gleich(await ableiten(schluesselNorm(schluessel), z.wsalz, z.runden), z.whash)) { await new Promise(r => setTimeout(r, 1500)); return false; }
      z.salz = zufall(16); z.hash = await ableiten(neuPw, z.salz, z.runden); z.angemeldet = true; schreib(z); return true;
    },
    async aendern(altPw, neuPw) {
      const z = lies(); if (!z) throw new Error('Noch nicht eingerichtet.'); pwPruefen(neuPw);
      if (!gleich(await ableiten(altPw, z.salz, z.runden), z.hash)) return false;
      z.salz = zufall(16); z.hash = await ableiten(neuPw, z.salz, z.runden); schreib(z); return true;
    }
  };
}
module.exports = { zugang, schluesselNorm };
