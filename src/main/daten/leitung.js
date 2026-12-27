'use strict';
/* Eine tote Leitung ist kein fehlendes Internet (Kontor 3.2.66) – JK Soft · Jens Kutzscher
   Klappt der Laptop zu oder wechselt er das WLAN, ist die alte Verbindung zur Datenbank tot, das Internet aber oft sofort wieder da.
   Früher schaltete Kontor dann auf die lokale Kopie um. Jetzt baut es zuerst eine frische Leitung auf; erst wenn auch die nicht zustande kommt, ist es wirklich ohne Verbindung. */
const os = require('os');
const { SCHREIBEND } = require('./offline.js');

/* Nur reines Lesen darf nach einem Abbruch still wiederholt werden. Alles, was eine Funktion der Datenbank aufruft, könnte schon gespeichert haben. */
const istLesen = sql => /^\s*(select|with)\b/i.test(String(sql || '')) && !SCHREIBEND.test(sql) && !/\brechnung\.\w+\s*\(/i.test(sql);

/* Netzadressen dieses Rechners. Fehlt später eine davon, ist jede Leitung tot, die über sie lief */
const adressen = (netze = os.networkInterfaces()) => Object.values(netze).flat().filter(n => n && !n.internal && (n.family === 'IPv4' || n.family === 4)).map(n => n.address).sort();
const verloren = (vorher, jetzt) => vorher.some(a => !jetzt.includes(a));

/* Hält die Verbindung: erneuern(alt) liefert true, wenn danach wieder eine Leitung zum Server steht. Mehrere Abfragen, die zugleich scheitern, teilen sich einen Versuch. */
function leitung({ aktuell, setzen, oeffnen, pause = 1500, versuche = 2 }) {
  let lauf = null;
  const versuch = async alt => {
    for (let i = 0; i < versuche; i++) {
      if (aktuell() !== alt) return stehtServer();
      let neu = null;
      try { neu = await oeffnen(); } catch (e) { if (i + 1 < versuche) await new Promise(r => setTimeout(r, pause)); continue; }
      if (aktuell() !== alt) { Promise.resolve(neu.schliessen()).catch(() => {}); return stehtServer(); }   // inzwischen hat jemand anderes umgeschaltet
      setzen(neu, alt); return true;
    }
    return false;
  };
  const stehtServer = () => { const d = aktuell(); return !!(d && d.art === 'server' && !d.offline); };
  return { erneuern: alt => { if (!alt || alt.offline || alt.art !== 'server') return Promise.resolve(false); if (aktuell() !== alt) return Promise.resolve(stehtServer()); lauf = lauf || versuch(alt).finally(() => { lauf = null; }); return lauf; } };
}
module.exports = { istLesen, adressen, verloren, leitung };
