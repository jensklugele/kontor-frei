// Bildschirmschoner „Datenreise“: dieselbe Zeichnung wie hinter der Verbindungsanzeige, erzählt als kleine Geschichte. Die Kamera fährt langsam mit.
// Deckt den ganzen Bildschirm ab, Beträge sind also nicht zu sehen. Es kommen keine echten Daten darin vor.
import { bild } from './datenfluss.js';
const DAUER = 13;   // Sekunden je Kapitel
/* [Zustand der Zeichnung 1 bis 6, Kamera Mitte x, Mitte y, Breite, Text] */
export const KAPITEL = [
  [1, 210, 440, 420, 'Es ist spät im Büro. Auf dem PC wird eine Notiz gespeichert. Ein kleines Datenpaket macht sich auf den Weg.'],
  [1, 440, 480, 560, 'Es springt in die Glasfaser und wird zu Licht. Rund 200.000 Kilometer in der Sekunde, da lohnt sich kein Koffer.'],
  [1, 770, 410, 380, 'In Frankfurt wartet der Schiedsrichter. Er schaut sich jedes Paket an und lässt immer nur eins durch.'],
  [1, 500, 400, 420, 'Zur selben Zeit, weit weg: ein Laptop auf Reisen. Sein Paket nimmt den Funkmast. Ist keiner da, kann es auch ein Satellit sein.'],
  [1, 610, 160, 520, 'Hier oben ist es still. Ein Satellit fängt das Paket auf und wirft es zurück zur Erde.'],
  [2, 450, 390, 420, 'Dann reißt die Verbindung ab. Der Laptop zuckt mit den Schultern und schreibt alles in sein Merkbuch.'],
  [3, 480, 420, 900, 'Zu Hause geht das Leben weiter. Eine Rechnung wird fertig, und der Schiedsrichter gibt ihr eine Nummer. Die gibt es nur ein einziges Mal.'],
  [4, 570, 400, 620, 'Das Netz ist wieder da. Zeile für Zeile wandert das Merkbuch nach Frankfurt. Keiner drängelt, die Schranke passt auf.'],
  [5, 560, 330, 760, 'Zwei haben dasselbe geändert. Der Schiedsrichter rät nicht. Er fragt den Menschen, denn der weiß, wo der Schlüssel hängt.'],
  [6, 940, 400, 560, 'Noch ein letzter Blick, dann geht die Rechnung über IONOS auf die Reise zum Kunden.'],
  [1, 600, 300, 1200, 'Und unser kleines Paket? Es liegt jetzt dreimal da: in Frankfurt, zu Hause und auf dem Laptop. Gute Nacht, Paket.']
];
const weich = w => (w <= 0 ? 0 : w >= 1 ? 1 : w * w * w * (w * (w * 6 - 15) + 10));
/* Wo steht die Kamera nach t Sekunden? Die ersten fünf Sekunden eines Kapitels fährt sie hin, danach treibt sie kaum merklich weiter */
export function kamera(t) {
  const lauf = t / DAUER, i = Math.floor(lauf) % KAPITEL.length, v = KAPITEL[(i + KAPITEL.length - 1) % KAPITEL.length], z = KAPITEL[i], s = t % DAUER, w = t < DAUER && i === 0 ? 1 : weich(s / 5), m = k => v[k] + (z[k] - v[k]) * w;
  return { nr: i, x: m(1) + Math.sin(t * .11) * 6, y: m(2) + Math.cos(t * .09) * 4, b: m(3) * (1 - .03 * weich(s / DAUER)), text: weich((s - 1.6) / 1.6) * weich((DAUER - s) / 1.2) };
}
let R = null;
export function reiseStarten(erlaubt) { if (!R) { R = { erlaubt, el: null, takt: 0, warten: 0 }; ruhen(); } }
export function reiseBeenden() { if (!R) return; clearTimeout(R.warten); weg(); R = null; }
function ruhen() { R.warten = setTimeout(() => { if (!R) return; if (R.erlaubt()) los(); else ruhen(); }, 400); }
function weg() { cancelAnimationFrame(R.takt); const e = R.el; R.el = null; if (e) { const a = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350 }); a.onfinish = () => e.remove(); } }
function los() {
  const e = R.el = document.createElement('div'); e.className = 'datenreise'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = bild('de') + '<p></p><small>Maus bewegen zum Aufwecken</small>'; document.body.append(e); e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1600, easing: 'ease-out' });
  const svg = e.querySelector('svg'), p = e.querySelector('p'), ab = performance.now(); let nr = -1, letzt = 0; svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  const takt = n => {
    if (!R || !R.el) return; if (!R.erlaubt()) { weg(); ruhen(); return; }
    R.takt = requestAnimationFrame(takt); if (n - letzt < 31) return; letzt = n; const k = kamera(Math.max(0, n - ab) / 1000);
    if (k.nr !== nr) { nr = k.nr; svg.dataset.s = KAPITEL[nr][0]; p.textContent = KAPITEL[nr][4]; }
    p.style.opacity = k.text.toFixed(3); svg.style.setProperty('--k', (k.b / 1200).toFixed(4)); svg.setAttribute('viewBox', `${(k.x - k.b / 2).toFixed(2)} ${(k.y - k.b / 4).toFixed(2)} ${k.b.toFixed(2)} ${(k.b / 2).toFixed(2)}`);
  };
  R.takt = requestAnimationFrame(takt);
}
