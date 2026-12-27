// Lesespeicher für große Listen (Rechnungen, Kunden): Beim Seitenwechsel steht das Bild sofort, im Hintergrund wird frisch nachgeladen.
// Grundsätze: Aus dem Speicher kommt nur, was angezeigt wird, und nur während eines Seitenwechsels. Einzelne Belege, Bearbeiten, Bankabgleich
// und Nummern fragen immer direkt die Datenbank. Jede Änderung leert den Speicher sofort.
import { zeichnen } from './geraet.js';
const roh = (sql, werte) => window.kontor.daten.abfrage(sql, werte);
export const LISTEN = Object.freeze({
  rechnungen: 'select nr, status, art, doc, festgeschrieben_am from rechnung.rechnungen',
  kunden: 'select kdnr, doc from rechnung.kunden'
});
const HARMLOS = /^(az|pruefen|protokollieren|backup_merken|mail_status|mail_liste|sicherung)$/;
export const aendert = sql => /^\s*(insert|update|delete|truncate|alter|create|drop)\b/i.test(sql) || [...String(sql).matchAll(/rechnung\.(\w+)\s*\(/g)].some(m => !HARMLOS.test(m[1]) && !/^\s*insert/i.test(sql));

const HAT = new Map(), LAEUFT = new Map(); let stand = 0, offen = 0;
export const offeneAbfragen = () => offen;
export function leeren() { stand++; HAT.clear(); LAEUFT.clear(); }
const zaehlen = p => { offen++; const f = () => { offen--; window.dispatchEvent(new Event('kontor:geladen')); }; p.then(f, f); return p; };

/* Schreiben mit Gerätesignatur (kern/geraet.js) */
const istOffline = async () => { try { const s = await window.kontor.daten.status(); return !!(s && s.offline); } catch (e) { return false; } };
const gezeichnet = async (sql, werte) => roh(sql, await zeichnen(sql, werte, { lesen: roh, offline: istOffline }));
/* Normale Abfrage, immer direkt. Ändert sie etwas, gilt der Speicher vorher und nachher nicht mehr. */
export function abfrage(sql, werte) {
  if (!aendert(sql)) return zaehlen(/rechnung\.protokollieren\(/i.test(sql) ? gezeichnet(sql, werte) : roh(sql, werte));
  leeren(); return zaehlen(gezeichnet(sql, werte).finally(() => { leeren(); window.dispatchEvent(new Event('kontor:geaendert')); }));
}
function holen(name) {
  if (LAEUFT.has(name)) return LAEUFT.get(name);
  const s = stand, p = roh(LISTEN[name]).then(z => { if (s === stand) HAT.set(name, z); return z; }).finally(() => { if (LAEUFT.get(name) === p) LAEUFT.delete(name); });
  LAEUFT.set(name, p); return p;
}
/* Ganze Liste zum Anzeigen. Gleichzeitige Anfragen teilen sich einen Abruf. */
export async function liste(name) {
  const alt = HAT.get(name);
  if (alt && document.documentElement.classList.contains('wechselt')) { frischNachsehen(name, alt); return structuredClone(alt); }
  return structuredClone(await zaehlen(holen(name)));
}
/* Hat sich inzwischen etwas geändert (anderer Rechner, Handy)? Dann meldet das Fenster „kontor:frisch“. */
function frischNachsehen(name, alt) {
  const s = stand;
  setTimeout(() => holen(name).then(neu => { if (s === stand && neu !== alt && JSON.stringify(neu) !== JSON.stringify(alt)) window.dispatchEvent(new CustomEvent('kontor:frisch', { detail: name })); }).catch(() => { /* beim nächsten Mal */ }), 200);
}
export function vorwaermen() { for (const n of Object.keys(LISTEN)) if (!HAT.has(n)) holen(n).catch(() => {}); }
