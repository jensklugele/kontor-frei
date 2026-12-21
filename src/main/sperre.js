/* Kontor – Bildschirmsperre („Tresor“): 4-stellige PIN und – auf dem Mac – Fingerabdruck (Touch ID).
   Gilt je Rechner. Die PIN liegt nur als PBKDF2-Prüfwert vor. Nach 5 Fehlversuchen hilft nur noch das Kontor-Passwort. */
'use strict';
const fs = require('fs');
const crypto = require('crypto');

const RUNDEN = 120000;
const MAX_FEHL = 5;
const pinPruefen = pin => { if (!/^\d{4}$/.test(String(pin))) throw new Error('Die PIN hat genau 4 Ziffern.'); };
const hash = (pin, salz) => crypto.pbkdf2Sync(String(pin), Buffer.from(salz, 'hex'), RUNDEN, 32, 'sha256').toString('hex');
const gleich = (a, b) => { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };

function sperre(datei, { touchIdMoeglich = () => false } = {}) {
  const lies = () => { try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch (e) { return {}; } };
  const schreib = s => fs.writeFileSync(datei, JSON.stringify(s, null, 1), { mode: 0o600 });
  return {
    status() {
      const s = lies();
      return { pin: !!s.hash, touchId: !!(s.hash && s.touchId && touchIdMoeglich()), touchIdMoeglich: !!touchIdMoeglich(),
        minuten: Number.isInteger(s.minuten) ? s.minuten : 10, nurPasswort: (s.fehl || 0) >= MAX_FEHL };
    },
    setzen(pin, { touchId } = {}) {
      pinPruefen(pin); const s = lies(); const salz = crypto.randomBytes(16).toString('hex');
      schreib({ ...s, salz, hash: hash(pin, salz), fehl: 0, touchId: touchId === undefined ? (s.touchId !== false) : !!touchId, gesetzt: new Date().toISOString() });
      return this.status();
    },
    pruefen(pin) {
      const s = lies(); if (!s.hash) return { ok: true };
      if ((s.fehl || 0) >= MAX_FEHL) return { ok: false, nurPasswort: true, rest: 0 };
      if (/^\d{4}$/.test(String(pin)) && gleich(hash(pin, s.salz), s.hash)) { if (s.fehl) { s.fehl = 0; schreib(s); } return { ok: true }; }
      s.fehl = (s.fehl || 0) + 1; schreib(s);
      return { ok: false, rest: Math.max(0, MAX_FEHL - s.fehl), nurPasswort: s.fehl >= MAX_FEHL };
    },
    /* nach Touch ID oder Kontor-Passwort */
    zuruecksetzen() { const s = lies(); if (s.fehl) { s.fehl = 0; schreib(s); } return true; },
    touchId(an) { const s = lies(); s.touchId = !!an; schreib(s); return this.status(); },
    minuten(n) { const s = lies(); const m = Number(n); s.minuten = [0, 2, 5, 10, 15, 30, 60].includes(m) ? m : 10; schreib(s); return this.status(); },
    entfernen() { const s = lies(); delete s.hash; delete s.salz; s.fehl = 0; schreib(s); return this.status(); }
  };
}
module.exports = { sperre, MAX_FEHL };
