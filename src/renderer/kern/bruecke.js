// Die Brücke zum Hauptprogramm. Alles in der Oberfläche spricht über sie mit der Datenbank, dem Mailversand und den Dateien.
// Im Vorführmodus („verhext“) steht hier eine zweite Brücke, hinter der nur erfundene Daten liegen (kern/hexenbruecke.js).
// Beim Bauen ersetzt vite.config.mjs jede Stelle, die sonst direkt zum Hauptprogramm ginge. So kann kein Bereich vergessen werden.
// Diese Datei muss in app.js als allererste geladen werden.
import { hexenbruecke } from './hexenbruecke.js';
const MERKER = 'kontor-verhext', echt = globalThis['kontor'];
/* Der Zauber gilt nur, solange das Programm offen ist. Nach einem Neustart ist alles wieder echt. */
const gemerkt = () => { try { return sessionStorage.getItem(MERKER) === '1'; } catch (e) { return false; } };
export const VERHEXT = !!echt && gemerkt();
export function umschalten(an) { if (an) sessionStorage.setItem(MERKER, '1'); else sessionStorage.removeItem(MERKER); location.reload(); }
globalThis.kontorBruecke = VERHEXT ? hexenbruecke(echt, () => import('./hexenwelt.js').then(m => m.welt())) : echt;
if (VERHEXT) document.documentElement.classList.add('verhext');
