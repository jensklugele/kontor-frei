// Lichtschlange der Startseite: ein Bündel feiner, verdrillter Lichtfäden zieht langsam durchs ganze Bild.
// Oben schlängelt sie sich um Suche, Netto, Brutto, Neue Rechnung und Kundenkonto, dann läuft sie hinter den Tafeln hinunter und wieder hoch.
// In den Lücken leuchtet sie, hinter Glas ist sie nur ein Schimmer, ab und zu kommt sie kurz nach vorn. Klicks gehen durch sie hindurch.
const TEMPO = 70, LAENGE = 460, SCHRITT = 9, FAEDEN = 9;   // Bildpunkte je Sekunde, Länge, Stützpunkte, Fäden
const FARBEN = ['167,139,250', '196,165,255', '139,92,246', '255,214,140', '183,148,255', '232,220,255', '139,92,246', '255,196,110', '196,165,255'];

/* Weg als geschlossener Rundgang. knoepfe: Kästen der Kopfzeile von links nach rechts, mitte: { left, right } der Spalte, b/h: Fenster. Ohne DOM, damit es sich prüfen lässt. */
export function wegpunkte(knoepfe, mitte, b, h) {
  const l = Math.max(10, mitte.left + 6), r = Math.min(b - 10, mitte.right - 6), w = r - l, p = [[l, 34]];
  knoepfe.forEach((k, i) => { p.push([k.left - 3, k.top + k.height / 2]); p.push([k.left + k.width / 2, i % 2 ? k.top + k.height + 3 : Math.max(3, k.top - 1)]); });
  return p.concat([[r, 60], [r + 4, h * .22], [l + w * .72, h * .33], [l + w * .34, h * .27], [l, h * .42], [l + w * .28, h * .56], [l + w * .7, h * .5], [r + 4, h * .64],
    [l + w * .74, h * .8], [l + w * .4, h * .72], [l + w * .1, h * .88], [l - 4, h * .7], [l - 4, h * .46], [l + 4, h * .2]]);
}
/* Weiche Kurve durch alle Punkte (Catmull-Rom), danach in gleiche Schritte geteilt */
export function kurve(p, schritt = SCHRITT) {
  const fein = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    for (let k = 0; k < 24; k++) { const t = k / 24, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); fein.push([f(0), f(1)]); }
  }
  const aus = [fein[0]]; let rest = schritt;
  for (let i = 1; i <= fein.length; i++) {
    let [x, y] = fein[i - 1]; const z = fein[i % fein.length]; let l = Math.hypot(z[0] - x, z[1] - y);
    while (l >= rest) { const f = rest / l; x += (z[0] - x) * f; y += (z[1] - y) * f; aus.push([x, y]); l -= rest; rest = schritt; }
    rest -= l;
  }
  return aus;
}
/* Helligkeit an einer Stelle: frei = voll, hinter Glas = Schimmer, dazwischen taucht sie auf langen Strecken weich nach vorn */
export const sichtAn = (verdeckt, lauf) => { if (!verdeckt) return 1; const v = Math.max(0, Math.min(1, (Math.sin(lauf / 210) - .55) / .35)); return .14 + .3 * v * v * (3 - 2 * v); };

const KOPF = '.fensterleiste :is(.kopf-suche, .sicht-knopf, #kopf-neu, .kopf-knoepfe > button)', GLAS = '.fensterleiste :is(.brotkrumen, .kopf-suche, .sicht-knopf, .kopf-knoepfe > button), #ansicht :is(.karte, .werkbank, .st-kopf), .seitenleiste, .st-monatsblick';
let L = null;
export function schlangeStarten(erlaubt) {
  if (L) return; const c = document.createElement('canvas'); c.id = 'hz-schlange'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  L = { c, g: c.getContext('2d'), erlaubt, weg: null, mass: '', glas: [], geprueft: 0, lauf: 0, letzt: 0, sicht: 0, flaeche: null, takt: 0, dauer: 2, faeden: FAEDEN };
  L.takt = requestAnimationFrame(takt);
}
export function schlangeBeenden() { if (!L) return; cancelAnimationFrame(L.takt); clearTimeout(L.warten); L.c.remove(); L = null; }
const kasten = e => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };

function lage(n) {
  if (n - L.geprueft < 160) return; L.geprueft = n;
  const a = document.getElementById('ansicht'); if (!a) return; const m = kasten(a), b = innerWidth, h = innerHeight;
  L.glas = [...document.querySelectorAll(GLAS)].map(kasten).filter(r => r.width && r.bottom > 0 && r.top < h);
  const rechts = document.querySelector('.st-monatsblick:not([hidden])'), sp = { left: m.left, right: rechts && rechts.clientWidth ? rechts.getBoundingClientRect().left : m.right };
  const k = [...document.querySelectorAll(KOPF)].map(kasten).filter(r => r.width && r.top < 60).sort((x, y) => x.left - y.left);
  const mass = JSON.stringify([b, h, Math.round(sp.left), Math.round(sp.right), k.map(r => Math.round(r.left))]); if (mass === L.mass) return; L.mass = mass;
  const anteil = L.weg ? L.lauf / (L.weg.length * SCHRITT) : 0; L.weg = kurve(wegpunkte(k, sp, b, h)); L.lauf = anteil * L.weg.length * SCHRITT;
  const s = Math.min(devicePixelRatio || 1, 1.5); L.c.width = Math.round(b * s); L.c.height = Math.round(h * s); L.s = s; L.flaeche = null;
}
function wischen() { const f = L.flaeche; if (f) { L.g.setTransform(L.s, 0, 0, L.s, 0, 0); L.g.clearRect(f[0], f[1], f[2] - f[0], f[3] - f[1]); L.flaeche = null; } }
function takt(n) {
  if (!L) return;
  if (!L.erlaubt()) { wischen(); L.letzt = 0; L.sicht = 0; L.warten = setTimeout(() => { if (L) L.takt = requestAnimationFrame(takt); }, 400); return; }   // ruht, ohne Rechenzeit zu brauchen
  L.takt = requestAnimationFrame(takt); if (n - L.letzt < 31) return;
  const dt = L.letzt ? Math.min(.06, (n - L.letzt) / 1000) : 0; L.letzt = n; lage(n); if (!L.weg) return;
  L.lauf += TEMPO * dt; L.sicht = Math.min(1, L.sicht + dt / 1.6);
  const ab = performance.now(); malen(n / 1000); L.dauer = L.dauer * .95 + (performance.now() - ab) * .05; if (L.dauer > 9 && L.faeden > 4) { L.faeden--; L.dauer = 4; }   // langsamer Rechner: weniger Fäden
}
function malen(zeit) {
  const { g, weg, glas } = L, z = Math.round(LAENGE / SCHRITT), anf = L.lauf / SCHRITT, ganz = Math.floor(anf), rest = anf - ganz, p = [];
  wischen(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i <= z; i++) {
    const a = weg[(ganz + i) % weg.length], b = weg[(ganz + i + 1) % weg.length], x = a[0] + (b[0] - a[0]) * rest, y = a[1] + (b[1] - a[1]) * rest, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (i - rest) / z;
    const form = Math.sin(Math.PI * Math.max(0, Math.min(1, w))) ** .6, zu = glas.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
    p.push({ x, y, nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, weit: 11 * form, hell: form * sichtAn(zu, L.lauf + i * SCHRITT) * L.sicht, w });
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  for (let i = 1; i < p.length; i++) p[i].hell = p[i].hell * .4 + p[i - 1].hell * .6;   // weicher Übergang an den Kanten der Tafeln
  g.setTransform(L.s, 0, 0, L.s, 0, 0); g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
  for (let f = 0; f < L.faeden; f++) {
    const ph = f / FAEDEN * Math.PI * 2, ort = q => { const v = Math.sin(q.w * 9 - zeit * .7 + ph) * q.weit; return [q.x + q.nx * v, q.y + q.ny * v]; };
    for (const [breite, staerke] of [[5, .07], [1.1, .7]]) {
      g.lineWidth = breite;
      for (let i = 0; i < p.length - 1; i++) { const h = p[i].hell * staerke * (.65 + .35 * Math.sin(p[i].w * 9 - zeit * .7 + ph + 1.4)); if (h < .012) continue; const a = ort(p[i]), b = ort(p[i + 1]); g.strokeStyle = `rgba(${FARBEN[f]},${h.toFixed(3)})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    }
  }
  g.globalCompositeOperation = 'source-over'; L.flaeche = [x0 - 22, y0 - 22, x1 + 22, y1 + 22];
}
