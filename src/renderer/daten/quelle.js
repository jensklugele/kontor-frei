// Gemeinsame Datenquelle für Startseite und Monatsblick: die echte Datenbank, sobald sie Rechnungen enthält, vorher Beispieldaten.
import { kontorQuelle } from './kontor-quelle.js';
import { beispielQuelle } from './beispiel.js';
let QUELLE = null, HOLT = null;
export async function quelle() {
  if (QUELLE && QUELLE.art !== 'beispiel') return QUELLE;
  HOLT = HOLT || kontorQuelle().finally(() => { HOLT = null; });
  return (QUELLE = (await HOLT) || QUELLE || beispielQuelle());
}
