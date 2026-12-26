// Lichtschlange als Bildschirmschoner: Solange gearbeitet wird, gibt es sie nicht. Verschwimmen die Beträge (Klasse „privat“, siehe privat.js),
// zieht sie frei über den ganzen Bildschirm. Schrift, die sie berührt, färbt sich Buchstabe für Buchstabe bunt und beruhigt sich wieder, feine Nervenbahnen
// tragen den Impuls zu den Nachbarn, Zahlen und Buchstaben spielen verrückt, Tiere und Wesen erwachen, und ein schwarzes Loch bringt alles durcheinander. Die Schlange lässt sich davon nicht beeindrucken.
// Am Inhalt wird nichts verändert: Farben laufen über CSS-Highlights, Bewegungen über die Web-Animations-Schnittstelle. Beim Aufwachen ist alles sofort weg.
// Verwischte Beträge bleiben verwischt (hier wird nie „filter“ angefasst).
import { KREIS, WECKBAR, entstehen, zeichnen } from './schoner-wesen.js';
import { PAAR } from './schoner-kosmos.js';
import { staerke, extra, verhexen, SCHALTER, NEUE } from './schoner-wahl.js';
import { glasAn, glasAus, glasWerden, glasTakt, glasZahl } from './schoner-glas.js';
/* Zart, Lebendig, Verhext: Wesen gleichzeitig und Abstand dazwischen, Funken, Loch (Pause, Reichweite, Dinge, Größe), verhexte Zeichen, Gläser */
const KRAFT = { 1: { wesen: 4, pause: [3, 5.5], funken: [6, 12], loch: [16, 28], weit: 210, dinge: 14, gross: 30, zeichen: 60, glas: 1, hex: 1 }, 2: { wesen: 9, pause: [1.1, 2.4], funken: [3, 6], loch: [11, 19], weit: 330, dinge: 28, gross: 40, zeichen: 160, glas: 2, hex: 2 }, 3: { wesen: 16, pause: [.45, 1.1], funken: [1.4, 3.2], loch: [8, 13], weit: 520, dinge: 48, gross: 54, zeichen: 340, glas: 4, hex: 4 } };
const TEMPO = 95, LAENGE = 460, SCHRITT = 9, FAEDEN = 9, REICHWEITE = 25, BLEIBT = 2.4;   // Bildpunkte je Sekunde, Länge, Stützpunkte, Fäden, Berührung in Bildpunkten, Nachleuchten in Sekunden
const FARBEN = ['167,139,250', '196,165,255', '139,92,246', '255,214,140', '183,148,255', '232,220,255', '139,92,246', '255,196,110', '196,165,255'];
const TOENE = 12, STUFEN = [[30, 3], [62, 6], [92, 9]];   // Farbtöne, je Stufe Farbanteil in Prozent und Schein in Bildpunkten

/* ---------- Reine Rechnung (ohne DOM, damit es sich prüfen lässt) ---------- */
/* Kopf bewegt sich vorwärts und dreht weich zum Ziel, dazu ein leichtes Schlängeln */
export function steuern(k, ziel, dt, zeit, tempo = TEMPO) {
  let d = Math.atan2(ziel.y - k.y, ziel.x - k.x) - k.r; d = Math.atan2(Math.sin(d), Math.cos(d));
  const r = k.r + Math.max(-1.5 * dt, Math.min(1.5 * dt, d)) + Math.sin(zeit * 1.9) * .75 * dt;
  return { x: k.x + Math.cos(r) * tempo * dt, y: k.y + Math.sin(r) * tempo * dt, r };
}
/* Nachleuchten einer berührten Stelle: Stufe 0 bis 2, danach -1 (wieder ruhig) */
export const stufe = alter => (alter < 0 || alter > BLEIBT ? -1 : alter < .2 ? 0 : alter < .4 ? 1 : alter < 1.2 ? 2 : alter < 1.8 ? 1 : 0);
/* Schwarzes Loch: Größe 0 bis 1 über seine Lebenszeit */
export const lochGroesse = (alter, dauer) => { const w = alter / dauer; return w <= 0 || w >= 1 ? 0 : Math.min(1, w / .16, (1 - w) / .16) ** 2 * (3 - 2 * Math.min(1, w / .16, (1 - w) / .16)); };

const RAEUME = '#ansicht, .seitenleiste, .fensterleiste, .st-monatsblick', DINGE = 'button, .knopf, .pille, svg, img, .kachel-w, .preismarke, h2, h3, li, small, b';
const zufall = (a, b) => a + Math.random() * (b - a);
let L = null;

export function schlangeStarten(erlaubt) {
  if (L) return; const c = document.createElement('canvas'); c.id = 'hz-schlange'; c.setAttribute('aria-hidden', 'true'); c.hidden = true; document.body.append(c);
  L = { c, g: c.getContext('2d'), erlaubt, an: false, dauer: 2, faeden: FAEDEN, takt: 0, warten: 0 }; ruhen();
}
export function schlangeBeenden() { if (!L) return; cancelAnimationFrame(L.takt); clearTimeout(L.warten); aufraeumen(); L.c.remove(); L = null; }
function ruhen() { L.warten = setTimeout(() => { if (!L) return; if (L.erlaubt()) erwachen(); else ruhen(); }, 400); }   // ruht, ohne Rechenzeit zu brauchen

/* ---------- Beginn und Ende ---------- */
const AUFTAKT = 3.6;   // Sekunden, in denen zuerst alle Konturen aufleuchten
function erwachen() {
  L.ausklang?.cancel();
  const b = innerWidth, h = innerHeight, links = Math.random() < .5;
  Object.assign(L, { an: true, b, h, s: 0, zeit: 0, letzt: 0, sicht: 0, kopf: { x: links ? -20 : b + 20, y: zufall(h * .25, h * .75), r: links ? 0 : Math.PI }, spur: [], ziel: null, zielAb: 0, zielNr: 0,
    texte: [], dinge: [], gelesen: -9, warm: new Map(), nerven: [], funken: [], wesen: [], wesenAb: 1.5, beutel: [], zauber: [], hexAb: 1, schriften: new Map(), entrueckt: new Set(), lesenAb: 0, glasAb: 4, loecher: 0, K: { ...KRAFT[staerke()] }, bildzeit: 34, bremseAb: 6, mit: Object.fromEntries(SCHALTER.map(([k]) => [k, extra(k)])), loch: null, gezogen: false, nervAb: 0, funkeAb: 6, lochAb: 12, bewegt: new Map(), laufend: new Set(), gemalt: -1 });
  konturenLesen(); toeneAnlegen(); if (L.mit.glas) glasAn(); if (L.mit.zauber) verhexen(true); L.c.hidden = false; L.takt = requestAnimationFrame(takt);
}
function aufraeumen() {
  if (!L.an) return; L.an = false; verhexen(false); glasAus();
  for (const a of L.laufend) a.cancel(); L.laufend.clear();
  if (L.hl) for (const [n] of L.hl) CSS.highlights.delete(n); if (globalThis.CSS?.highlights) CSS.highlights.delete('sl-weg');
  if (L.stil) document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== L.stil); L.stil = L.hl = null; L.texte = L.dinge = L.konturen = []; L.warm = new Map();
  const c = L.c; L.ausklang = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' }); L.ausklang.onfinish = () => { if (L && !L.an) c.hidden = true; };   // das Bild verklingt weich, die Seite selbst ist sofort wieder da
}
function toeneAnlegen() {
  L.hl = null; if (!globalThis.CSS?.highlights || typeof Highlight !== 'function') return;
  const regeln = []; L.hl = [];
  for (let s = 0; s < STUFEN.length; s++) for (let t = 0; t < TOENE; t++) { const n = `sl-${t}-${s}`, f = `hsl(${t * 360 / TOENE} 96% 70%)`, H = new Highlight(); H.priority = 5; CSS.highlights.set(n, H); L.hl.push([n, H]);
    regeln.push(`::highlight(${n}) { color: color-mix(in srgb, ${f} ${STUFEN[s][0]}%, #e9e4f4); text-shadow: 0 0 ${STUFEN[s][1]}px ${f}; }`); }
  const weg = L.weg = new Highlight(); weg.priority = 10; CSS.highlights.set('sl-weg', weg); regeln.push('::highlight(sl-weg) { color: transparent; -webkit-text-fill-color: transparent; text-shadow: none; }');   // Original unsichtbar, solange sein verhextes Abbild auf der Leinwand tanzt
  L.stil = new CSSStyleSheet(); L.stil.replaceSync(regeln.join('\n')); document.adoptedStyleSheets = [...document.adoptedStyleSheets, L.stil];   // die Sicherheitsregel der Seite erlaubt keine eingefügten style-Elemente
}

/* ---------- Auftakt: ein Lichtlauf zieht um jede Kontur, von der Mitte nach außen, dann verlischt er und die Schlange kommt ---------- */
function konturenLesen() {
  L.konturen = [...document.querySelectorAll('.karte, .kachel, .st-kopf, .werkbank, .seitenleiste, .st-monatsblick, .st-monatsblick .karte, #ansicht button, .fensterleiste button, .kopf-suche, .netz, .seitenleiste nav a, .uhr, .mb-ring')].slice(0, 260).map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, b: r.width, h: r.height, rund: e.matches('.uhr, .mb-ring') ? r.width / 2 : Math.min(r.height / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 6), ab: Math.hypot(r.left + r.width / 2 - L.b / 2, r.top + r.height / 2 - L.h / 2) / Math.hypot(L.b, L.h) * 2 }; }).filter(k => k.b > 8 && k.h > 8 && k.y < L.h && k.y + k.h > 0);
}
function konturenMalen() {
  const { g, zeit } = L; for (const k of L.konturen) { const w = (zeit - k.ab) / (AUFTAKT - 1.1); if (w <= 0 || w >= 1) continue; const h = Math.sin(Math.PI * w) ** 1.4, u = 2 * (k.b + k.h), v = g.createLinearGradient(k.x, k.y, k.x + k.b, k.y + k.h); v.addColorStop(0, `rgba(255,220,160,${.75 * h})`); v.addColorStop(.35, `rgba(196,165,255,${.85 * h})`); v.addColorStop(1, `rgba(139,92,246,${.7 * h})`);
    g.beginPath(); g.roundRect(k.x + .5, k.y + .5, k.b - 1, k.h - 1, k.rund); g.strokeStyle = v; g.globalAlpha = .14; g.lineWidth = 7; g.stroke(); g.globalAlpha = .8; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; g.setLineDash([u * .14, u]); g.lineDashOffset = -u * w; g.strokeStyle = `rgba(255,248,232,${.9 * h})`; g.lineWidth = 1.3; g.stroke(); g.setLineDash([]); }
  if (zeit > AUFTAKT + 1) L.konturen = [];
}

/* ---------- Was gerade auf dem Bildschirm steht ---------- */
const imBild = r => r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < L.h && r.left < L.b;
function lesen() {
  L.gelesen = L.zeit; const alt = new Map(L.texte.map(t => [t.n, t])), T = [], D = [];
  for (const raum of document.querySelectorAll(RAEUME)) {
    const gang = document.createTreeWalker(raum, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeValue.trim() && n.parentElement && !n.parentElement.closest('script, style, option, textarea, [hidden]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    for (let n; (n = gang.nextNode()) && T.length < 900;) { const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (!imBild(r)) continue;
      const v = alt.get(n), gleich = v && v.text === n.nodeValue && Math.abs(v.r.left - r.left) < 1 && Math.abs(v.r.top - r.top) < 1; T.push({ n, r, text: n.nodeValue, z: gleich ? v.z : null }); }
    for (const e of raum.querySelectorAll(DINGE)) { const r = e.getBoundingClientRect(); if (imBild(r) && r.width < 420 && r.height < 120 && !e.closest('[hidden]') && getComputedStyle(e).display !== 'inline') D.push({ e, r, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }
  }
  L.texte = T; L.dinge = D; const u = document.getElementById('jahresuhr'); L.uhr = u && !u.hidden ? u.getBoundingClientRect() : null;
}
/* Buchstaben eines Textes erst dann einzeln vermessen, wenn die Schlange nahe ist */
function buchstaben(t) {
  if (t.z) return t.z; t.z = [];
  for (let i = 0; i < Math.min(t.text.length, 400); i++) { if (!t.text[i].trim()) continue; const g = new Range(); try { g.setStart(t.n, i); g.setEnd(t.n, i + 1); } catch (e) { break; } const r = g.getBoundingClientRect(); if (r.width) t.z.push({ g, n: t.n, i, c: t.text[i], x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }); }
  return t.z;
}
const abstand = (r, p) => Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));

/* ---------- Berühren ---------- */
function bewegen(d, bilder, wahl) { try { const a = d.e.animate(bilder, wahl); L.laufend.add(a); a.onfinish = a.oncancel = () => L && L.laufend && L.laufend.delete(a); } catch (e) { /* nur Schmuck */ } }
function beruehren() {
  const p = L.spur.filter((_, i) => i % 3 === 0); if (!p.length) return; const kopf = p[p.length - 1];
  for (const t of L.texte) { if (!p.some(q => abstand(t.r, q) < REICHWEITE)) continue;
    let neu = null; for (const z of buchstaben(t)) if (p.some(q => Math.hypot(z.x - q.x, z.y - q.y) < REICHWEITE)) { const w = L.warm.get(z); if (!w) neu = neu || z; L.warm.set(z, { ab: w && L.zeit - w.ab < BLEIBT ? Math.max(w.ab, L.zeit - .4) : L.zeit }); }
    if (neu && L.zeit > L.nervAb) { L.nervAb = L.zeit + .32; nervZiehen(kopf, neu, t); }
    if (neu && L.zeit > L.wesenAb && L.wesen.length < L.K.wesen) { const a = ziehen(); L.wesenAb = L.zeit + zufall(...L.K.pause); if (a) werden(a, neu.x, neu.y, t.r.width); }
    if (neu && L.mit.zauber && L.zeit > L.hexAb) { L.hexAb = L.zeit + .12; verzaubern(t, neu); }
    if (neu && L.mit.glas && L.zeit > L.glasAb && glasZahl() < L.K.glas) { L.glasAb = L.zeit + zufall(2, 5); glasWerden(Math.random() < .55 ? 'tropfen' : 'wasser', neu.x, neu.y, L.zeit); }
    if (neu && L.mit.konfetti && L.zeit > L.funkeAb) { L.funkeAb = L.zeit + zufall(...L.K.funken); funkeln(neu); } }
  for (const d of L.dinge) if (abstand(d.r, kopf) < 12 && L.zeit - (L.bewegt.get(d.e) ?? -9) > 3.5) { L.bewegt.set(d.e, L.zeit); zittern(d); }
  if (L.uhr && p.some(q => abstand(L.uhr, q) < 14)) dispatchEvent(new CustomEvent('kontor:schlange-uhr'));
}
/* Werden und Vergehen: endet ein Wesen, entsteht an seiner Stelle meist das nächste im Kreislauf */
/* Aus einem gemischten Beutel, damit alles einmal drankommt, bevor sich etwas wiederholt */
function ziehen() { if (!L.beutel.length) L.beutel = WECKBAR.filter(k => L.mit[k]).sort(() => Math.random() - .5); if (!L.gezogen) { L.gezogen = true; L.beutel.sort((a, b) => NEUE.includes(a) - NEUE.includes(b)); } return L.beutel.pop(); }   // beim ersten Beutel kommt zuerst, was eigens zugeschaltet wurde
const erlaubt = art => !!L.mit[art];
function werden(art, x, y, breit) { if ((art === 'feuer' || art === 'hitze') && L.mit.glas && glasZahl() < L.K.glas + 1) glasWerden('hitze', x, y - 26, L.zeit); if (art === 'paar') { verschraenken(x, y); return; } L.wesen.push(entstehen(art, Math.max(30, Math.min(L.b - 30, x)), Math.max(30, Math.min(L.h - 30, y)), breit, L.zeit)); }
/* Zwei weit entfernte Wörter werden ein Paar. Im Augenblick der Messung leuchten beide zugleich auf, in entgegengesetzten Farben */
function verschraenken(x, y) {
  if (L.wesen.some(o => o.art === 'paar')) return;
  const fern = L.texte.filter(t => !t.n.parentElement?.closest('.priv-geld') && t.text.trim().length > 3), mitte = t => [Math.max(40, Math.min(L.b - 40, t.r.left + t.r.width / 2)), Math.max(30, Math.min(L.h - 30, t.r.top + t.r.height / 2))]; if (fern.length < 2) return;
  const A = fern.reduce((a, b) => (abstand(b.r, { x, y }) < abstand(a.r, { x, y }) ? b : a)), weit = fern.filter(t => { const l = Math.hypot(t.r.left - A.r.left, t.r.top - A.r.top); return l > 260 && l < 900; }), B = weit[Math.floor(Math.random() * weit.length)]; if (!B) return;
  const o = entstehen('paar', x, y, 0, L.zeit), a = mitte(A), b = mitte(B); o.a = [a[0], a[1] - 26]; o.b = [b[0], b[1] - 26]; o.woerter = [A, B]; L.wesen.push(o);
}
/* Gemessen wird erst, wenn die Schlange eines der beiden Teilchen berührt. Darum zieht es sie dorthin, sobald sie weit genug auseinander sind */
const paarOffen = o => o.art === 'paar' && o.mess === undefined && L.zeit - o.ab > PAAR.weg && L.zeit - o.ab < o.dauer - 2;
function offenesPaar() { const o = L.wesen.find(paarOffen); if (!o) return null; const [x, y] = Math.hypot(o.a[0] - L.kopf.x, o.a[1] - L.kopf.y) <= Math.hypot(o.b[0] - L.kopf.x, o.b[1] - L.kopf.y) ? o.a : o.b; return { x, y }; }
function messen() { for (const o of L.wesen) if (paarOffen(o) && [...L.spur, L.kopf].some(q => Math.hypot(q.x - o.a[0], q.y - o.a[1]) < 34 || Math.hypot(q.x - o.b[0], q.y - o.b[1]) < 34)) { o.mess = L.zeit; o.dauer = L.zeit - o.ab + PAAR.danach; o.woerter.forEach((t, i) => buchstaben(t).slice(0, 60).forEach(q => L.warm.set(q, { ab: L.zeit, ton: (i === 0) === o.oben ? 10 : 6 }))); } }
/* Singularität, Urknall, Expansion: erst rückt alles zum Punkt hin, dann trägt der Raum die Dinge auseinander, je weiter weg, desto mehr, und am Ende kehrt Ruhe ein */
function urknallen(x, y) {
  const o = entstehen('urknall', x, y, 0, L.zeit); o.R = Math.min(L.b, L.h) * .62; L.wesen.push(o); let n = 0;
  for (const d of L.dinge) { if (n >= L.K.dinge * 2) break; if (d.r.width > 300 || d.r.height > 90 || L.dinge.some(e => e !== d && e.e.contains(d.e))) continue; const dx = d.x - x, dy = d.y - y, l = Math.hypot(dx, dy); if (l > o.R * 1.7) continue; n++; const v = f => ({ translate: `${(dx * f).toFixed(1)}px ${(dy * f).toFixed(1)}px` });
    try { const a = d.e.animate([v(0), { ...v(-.1), offset: .165, easing: 'cubic-bezier(.1,.8,.3,1)' }, { ...v(.13), offset: .34, easing: 'ease-in-out' }, { ...v(.2), offset: .74, easing: 'cubic-bezier(.4,0,.2,1)' }, v(0)], { duration: o.dauer * 1000, composite: 'add' }); L.laufend.add(a); a.onfinish = a.oncancel = () => L && L.laufend && L.laufend.delete(a); } catch (e) { /* nur Schmuck */ } }
  L.lesenAb = Math.max(L.lesenAb, L.zeit + o.dauer);
}
/* Loch und Urknall wechseln sich ab: nach jedem dritten Loch, beginnend mit dem ersten, folgt ein Urknall. Ohne Loch kommt der Urknall allein */
function naechstesLoch() {
  const knall = (x, y) => { urknallen(x, y); L.lochAb = L.zeit + 20 + (L.mit.loch ? 0 : 25); };
  if (L.loch) { const { x, y } = L.loch; L.loch = null; L.loecher++; if (L.mit.urknall && L.loecher % 3 === 1) knall(x, y); else L.lochAb = L.zeit + zufall(...L.K.loch); }
  else if (L.mit.loch) lochOeffnen(); else if (L.mit.urknall) knall(L.b * zufall(.35, .65), L.h * zufall(.4, .6)); else L.lochAb = 1e9;
}
function vergehen(o) { if (KREIS[o.art] && erlaubt(KREIS[o.art]) && L.wesen.length < L.K.wesen && Math.random() < .65) werden(KREIS[o.art], o.ex ?? o.x, o.ey ?? o.y, o.breit); }
function zittern(d) {
  if (d.e.closest('.mb-saeule') && d.e.tagName === 'svg') { bewegen(d, [{ scale: '1 1' }, { scale: `1 ${zufall(.35, .7)}` }, { scale: '1 1.12' }, { scale: '1 .94' }, { scale: '1 1' }], { duration: 1900, easing: 'ease-in-out' }); return; }   // Säulen federn wie Wasserstände
  if (L.K.wesen > 4 && d.e.matches('.mb-ring')) { bewegen(d, [{ rotate: '0deg' }, { rotate: '-360deg' }], { duration: 6500, easing: 'ease-in-out' }); return; }
  const w = (a, b, c) => ({ translate: `${a}px ${b}px`, rotate: `${c}deg` }); bewegen(d, [w(0, 0, 0), w(.9, -.6, .25), w(-.8, .5, -.25), w(.6, .6, .18), w(-.4, -.4, -.1), w(0, 0, 0)], { duration: 720, easing: 'ease-in-out' }); }
/* Nervenbahn: vom Leib zum berührten Buchstaben und weiter zu den nächsten Nachbarn, die beim Eintreffen kurz aufleuchten */
function nervZiehen(von, z, t) {
  const bahn = (a, b, ab, dauer, fertig) => { const l = Math.hypot(b.x - a.x, b.y - a.y); L.nerven.push({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, c: { x: (a.x + b.x) / 2 + zufall(-.25, .25) * l, y: (a.y + b.y) / 2 + zufall(-.25, .25) * l }, ab, dauer, ton: Math.random() * 360, fertig }); };
  bahn(von, z, L.zeit, .3);
  L.texte.filter(x => x !== t).map(x => ({ x, l: abstand(x.r, z) })).filter(o => o.l > 20 && o.l < 240).sort((a, b) => a.l - b.l).slice(0, 3).forEach(({ x }) => { const Z = buchstaben(x); if (!Z.length) return; const i = Math.floor(Math.random() * Z.length);
    bahn(z, Z[i], L.zeit + .25, zufall(.5, .9), () => Z.slice(Math.max(0, i - 2), i + 3).forEach(q => { if (!L.warm.has(q)) L.warm.set(q, { ab: L.zeit }); })); });
}
function funkeln(z) { const ton = Math.random() * 360; L.funken.push({ x: z.x, y: z.y, ab: L.zeit, ton, teile: Array.from({ length: 26 }, () => ({ w: Math.random() * 6.283, v: zufall(18, 62), t: ton + zufall(-60, 60) })) }); }
/* Das Loch zieht alles im Umkreis hinein, spuckt es an vertauschten Plätzen wieder aus, und erst nach und nach findet jedes Ding heim */
function lochOeffnen() {
  const k = L.kopf, x = Math.max(150, Math.min(L.b - 150, k.x + Math.cos(k.r) * 170)), y = Math.max(130, Math.min(L.h - 130, k.y + Math.sin(k.r) * 170)), dauer = 6.4, lang = 9.5;
  L.loch = { x, y, ab: L.zeit, dauer }; L.lesenAb = L.zeit + lang + 2; for (let i = 0; i < 2 + L.K.hex; i++) L.wesen.push(entstehen('sonne', x, y, 0, L.zeit + .3 + i * .45));
  const nah = L.dinge.map(d => ({ ...d, l: Math.hypot(d.x - x, d.y - y) })).filter(d => d.l < L.K.weit && d.r.width < 280 && d.r.height < 80).sort((a, b) => a.l - b.l), W = [];
  for (const d of nah) if (W.length < L.K.dinge && !W.some(w => w.e.contains(d.e) || d.e.contains(w.e))) W.push(d);
  const px = v => `${v[0].toFixed(1)}px ${v[1].toFixed(1)}px`, ruhe = { translate: '0px 0px', rotate: '0deg', scale: '1', opacity: 1 };
  W.forEach((d, i) => { const f = W[(i + 1 + Math.floor(W.length / 3)) % W.length], drin = { translate: px([x - d.x, y - d.y]), rotate: `${d.x < x ? 170 : -170}deg`, scale: '.03', opacity: 0 }, fremd = [f.x - d.x, f.y - d.y], v = zufall(-13, 13);
    bewegen(d, [{ ...ruhe, easing: 'cubic-bezier(.6,0,.9,.5)' }, { ...drin, offset: .24 }, { ...drin, offset: .36, easing: 'cubic-bezier(.1,.7,.2,1)' }, { translate: px(fremd), rotate: `${v}deg`, scale: '.94', opacity: 1, offset: .52, easing: 'ease-in-out' }, { translate: px([fremd[0] + zufall(-9, 9), fremd[1] + zufall(-9, 9)]), rotate: `${-v * .6}deg`, scale: '.94', opacity: 1, offset: .74, easing: 'cubic-bezier(.5,0,.2,1)' }, ruhe], { duration: lang * 1000 - 700, delay: 300 + Math.min(700, d.l * 2) }); L.bewegt.set(d.e, L.zeit + lang); L.entrueckt.add(d.e); });
}
/* Zerplatzt ein Glastropfen, bleiben Wasserringe */
function funkelnGlas(o) { if (L.mit.wasser && L.wesen.length < L.K.wesen + 2) werden('wasser', o.nx, o.ny, o.g); if (L.mit.konfetti) funkeln({ x: o.nx, y: o.ny }); }

/* ---------- Verhexte Zeichen: Ziffern rollen wie im Zählwerk, Buchstaben tanzen oder tauschen die Plätze. Gemalt wird ein Abbild, der echte Text bleibt unberührt ---------- */
function schrift(e) {
  let s = L.schriften.get(e); if (s) return s; const c = getComputedStyle(e), m = L.g; m.save(); m.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const v = m.measureText('0'); m.restore();
  s = { font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, farbe: c.color, gross: c.textTransform === 'uppercase', auf: v.fontBoundingBoxAscent, ab: v.fontBoundingBoxDescent, ok: !/, 0\)$/.test(c.color) && c.visibility !== 'hidden' }; L.schriften.set(e, s); return s;
}
function verzaubern(t, neu) {
  const e = t.n.parentElement; if (!L.weg || !e || L.zauber.length >= L.K.zeichen || e.namespaceURI !== 'http://www.w3.org/1999/xhtml' || e.closest('.priv-geld, .uhr-dig') || [...L.entrueckt].some(x => x.contains(e))) return;
  const vorn = document.elementFromPoint(neu.x, neu.y); if (!vorn || !(vorn.contains(e) || e.contains(vorn))) return;   // Verdecktes bleibt verdeckt
  const s = schrift(e), Z = buchstaben(t).filter(q => Math.hypot(q.x - neu.x, q.y - neu.y) < 130 && !q.hex); if (!s.ok || !Z.length) return; const los = (q, o) => { q.hex = true; L.zauber.push({ q, s, ...o }); };
  const Q = Z.filter(q => /\d/.test(q.c)); Q.forEach((q, i) => los(q, { art: 'zahl', ab: L.zeit + i * .09, dauer: zufall(3, 5), schritte: 9 + Math.floor(Math.random() * 14) }));
  const B = Z.filter(q => /\p{L}/u.test(q.c)); if (B.length < 3 || Math.random() > .22 * L.K.hex) return; const zeile = B.filter(q => Math.abs(q.y - neu.y) < 4).slice(0, 16), tausch = Math.random() < .5, P = zeile.map((_, i) => i).sort(() => Math.random() - .5);
  zeile.forEach((q, i) => los(q, tausch ? { art: 'tausch', ab: L.zeit, dauer: 4.6, dx: zeile[P[i]].x - q.x, bogen: zufall(-16, 16) } : { art: 'tanz', ab: L.zeit + i * .07, dauer: 4, p: i }));
}
function zauberMalen() {
  if (!L.weg) return; if (L.weg.size) L.weg.clear(); const { g, zeit } = L; g.save(); g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  L.zauber = L.zauber.filter(o => { const { q, s } = o, w = (zeit - o.ab) / o.dauer; if (w >= 1 || !q.n.isConnected || q.n.nodeValue[q.i] !== q.c) { q.hex = false; return false; } if (w <= 0) return true; L.weg.add(q.g);
    const y = q.y - (s.auf + s.ab) / 2 + s.auf, b = Math.min(1, w / .18, (1 - w) / .18), h = b * b * (3 - 2 * b), ton = (q.x * .7 + zeit * 60) % 360, c = s.gross ? q.c.toUpperCase() : q.c; g.font = s.font; g.fillStyle = `color-mix(in srgb, hsl(${ton.toFixed(0)} 95% 74%) ${(85 * h).toFixed(0)}%, ${s.farbe})`;
    if (o.art === 'zahl') { const p = o.schritte * (1 - (1 - w) ** 3), n = Math.floor(p), f = p - n, z = k => ((Number(q.c) - o.schritte + k) % 10 + 10) % 10; g.globalAlpha = 1 - f; g.fillText(z(n), q.x, y - f * q.h * .55); g.globalAlpha = f; g.fillText(z(n + 1), q.x, y + (1 - f) * q.h * .55); g.globalAlpha = 1; }
    else { const dx = o.art === 'tausch' ? o.dx * h : Math.sin(zeit * 1.9 + o.p * .6) * 2.5 * h, dy = o.art === 'tausch' ? Math.sin(h * Math.PI) * o.bogen : (Math.sin(zeit * 3 + o.p * .75) * 7 - 4) * h, r = o.art === 'tausch' ? 0 : Math.sin(zeit * 2.2 + o.p) * .45 * h; g.save(); g.translate(q.x + dx, q.y + dy); g.rotate(r); g.fillText(c, 0, y - q.y); g.restore(); } return true; });
  g.restore(); g.globalCompositeOperation = 'lighter';
}
function faerben() {
  if (!L.hl) return; const T = L.hl.map(() => []);
  for (const [z, w] of L.warm) { const s = stufe(L.zeit - w.ab); if (s < 0 || !z.n.isConnected) { L.warm.delete(z); continue; } T[s * TOENE + (w.ton ?? Math.floor(z.x / 16 + z.y / 40 + L.zeit * 5) % TOENE)].push(z.g); }
  L.hl.forEach(([, H], i) => { if (H.size) H.clear(); for (const g of T[i]) H.add(g); });
}

/* ---------- Takt ---------- */
/* Schwächerer Rechner: kommen die Bilder zu langsam, fallen erst die Gläser weg, dann werden es weniger Wesen und Zeichen */
function bremsen(ms) {
  L.bildzeit = L.bildzeit * .97 + Math.min(400, ms) * .03; if (L.bildzeit < 62 || L.zeit < L.bremseAb) return; L.bremseAb = L.zeit + 5;
  if (L.K.glas > 0) { L.K.glas = 0; L.mit.glas = false; glasAus(); } else { L.K.wesen = Math.max(3, Math.round(L.K.wesen * .6)); L.K.zeichen = Math.round(L.K.zeichen * .6); L.faeden = Math.max(4, L.faeden - 2); }
}
function neuesZiel() {
  L.zielAb = L.zeit; L.zielNr++; if (L.uhr && L.zielNr % 5 === 2) return { x: L.uhr.left + L.uhr.width / 2, y: L.uhr.top + L.uhr.height / 2 };
  const t = Math.random() < .75 && L.texte[Math.floor(Math.random() * L.texte.length)]; return t ? { x: Math.max(20, Math.min(L.b - 20, t.r.left + t.r.width / 2)), y: Math.max(16, Math.min(L.h - 20, t.r.top + t.r.height / 2)) } : { x: zufall(60, L.b - 60), y: zufall(40, L.h - 60) };
}
function takt(n) {
  if (!L || !L.an) return; if (!L.erlaubt()) { aufraeumen(); ruhen(); return; }
  L.takt = requestAnimationFrame(takt); if (n - L.letzt < 31) return;
  if (L.letzt) bremsen(n - L.letzt);
  const dt = L.letzt ? Math.min(.06, (n - L.letzt) / 1000) : 0; L.letzt = n; L.zeit += dt; if (L.zeit > AUFTAKT - 1.4) L.sicht = Math.min(1, L.sicht + dt / 2);
  if (L.b !== innerWidth || L.h !== innerHeight || !L.s) { L.b = innerWidth; L.h = innerHeight; L.s = Math.min(devicePixelRatio || 1, 1.5); L.c.width = Math.round(L.b * L.s); L.c.height = Math.round(L.h * L.s); L.gelesen = -9; }
  if (L.zeit - L.gelesen > 2.5 && L.zeit > L.lesenAb) { L.entrueckt.clear(); lesen(); }
  const offen = offenesPaar(); if (offen) L.ziel = offen; else if (!L.ziel || Math.hypot(L.ziel.x - L.kopf.x, L.ziel.y - L.kopf.y) < 85 || L.zeit - L.zielAb > 14) L.ziel = neuesZiel();
  if (L.zeit > AUFTAKT - 1.6) L.kopf = steuern(L.kopf, L.ziel, dt, L.zeit); const e = L.spur[L.spur.length - 1]; if (!e || Math.hypot(e.x - L.kopf.x, e.y - L.kopf.y) >= SCHRITT) { L.spur.push({ x: L.kopf.x, y: L.kopf.y }); if (L.spur.length > LAENGE / SCHRITT) L.spur.shift(); }
  if (L.zeit - L.gemalt > .06) { L.gemalt = L.zeit; if (L.zeit > AUFTAKT - .8) beruehren(); messen(); faerben(); }   // auch neben dem schwarzen Loch zieht sie unbeirrt weiter
  if (L.loch ? L.zeit - L.loch.ab > L.loch.dauer : L.zeit > L.lochAb) naechstesLoch();
  for (const o of glasTakt(L.zeit)) { funkelnGlas(o); }
  const ab = performance.now(); malen(); L.dauer = L.dauer * .95 + (performance.now() - ab) * .05; if (L.dauer > 9 && L.faeden > 4) { L.faeden--; L.dauer = 4; }   // langsamer Rechner: weniger Fäden
}

/* ---------- Malen ---------- */
function malen() {
  const { g, zeit } = L; g.setTransform(L.s, 0, 0, L.s, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L.b, L.h); if (L.loch) lochMalen();
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
  if (L.konturen.length) konturenMalen(); zauberMalen();
  const S = [...L.spur, L.kopf], z = S.length - 1, p = S.map((q, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(z, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = z ? i / z : 0, form = Math.sin(Math.PI * w) ** .6; return { x: q.x, y: q.y, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, weit: 11 * form, hell: form * L.sicht, w }; });
  for (let f = 0; f < L.faeden; f++) { const ph = f / FAEDEN * Math.PI * 2, ort = q => { const v = Math.sin(q.w * 9 - zeit * .7 + ph) * q.weit; return [q.x + q.nx * v, q.y + q.ny * v]; };
    for (const [breite, staerke] of [[5, .06], [1, .62]]) { g.lineWidth = breite;
      for (let i = 0; i < z; i++) { const h = p[i].hell * staerke * (.65 + .35 * Math.sin(p[i].w * 9 - zeit * .7 + ph + 1.4)); if (h < .012) continue; const a = ort(p[i]), b = ort(p[i + 1]); g.strokeStyle = `rgba(${FARBEN[f]},${h.toFixed(3)})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } } }
  const fertig = []; L.wesen = L.wesen.filter(o => zeichnen(g, o, zeit) || (fertig.push(o), false)); fertig.forEach(vergehen);
  L.nerven = L.nerven.filter(n => { const w = (zeit - n.ab) / n.dauer; if (w < 0) return true; if (w >= 1 && n.fertig) { n.fertig(); n.fertig = null; } const rest = 1 - Math.max(0, (zeit - n.ab - n.dauer) / .9); if (rest <= 0) return false;
    const q = t => [(1 - t) ** 2 * n.a.x + 2 * t * (1 - t) * n.c.x + t * t * n.b.x, (1 - t) ** 2 * n.a.y + 2 * t * (1 - t) * n.c.y + t * t * n.b.y], bis = Math.min(1, w);
    g.lineWidth = .7; g.strokeStyle = `hsla(${n.ton},90%,78%,${(.42 * rest).toFixed(3)})`; g.beginPath(); for (let i = 0; i <= 14; i++) { const [x, y] = q(bis * i / 14), v = Math.sin(i * 2.3 + n.ton) * 1.3; i ? g.lineTo(x + v, y - v) : g.moveTo(x, y); } g.stroke();
    if (w < 1) { const [x, y] = q(bis); g.fillStyle = `hsla(${n.ton},95%,85%,.9)`; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.fillStyle = `hsla(${n.ton},95%,75%,.18)`; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } return true; });
  L.funken = L.funken.filter(f => { const w = (zeit - f.ab) / 1.5; if (w >= 1) return false; const aus = 1 - (1 - w) ** 3, h = (1 - w) ** 1.5; g.lineWidth = .8;
    for (const t of f.teile) { const r = t.v * aus, x = Math.cos(t.w), y = Math.sin(t.w); g.strokeStyle = `hsla(${t.t},95%,76%,${(.85 * h).toFixed(3)})`; g.beginPath(); g.moveTo(f.x + x * r * .8, f.y + y * r * .8 + 10 * w * w); g.lineTo(f.x + x * r, f.y + y * r + 12 * w * w); g.stroke(); }
    g.strokeStyle = `hsla(${f.ton},90%,80%,${(.3 * h).toFixed(3)})`; g.beginPath(); g.arc(f.x, f.y, 46 * aus, 0, 7); g.stroke(); return true; });
}
function lochMalen() {
  const { g, loch: o, zeit } = L, w = lochGroesse(zeit - o.ab, o.dauer); if (!w) return; const r = L.K.gross * w;
  const s = g.createRadialGradient(o.x, o.y, r * .8, o.x, o.y, r * 4.2); s.addColorStop(0, `rgba(6,3,12,${.85 * w})`); s.addColorStop(.35, `rgba(40,16,86,${.4 * w})`); s.addColorStop(1, 'rgba(40,16,86,0)'); g.fillStyle = s; g.beginPath(); g.arc(o.x, o.y, r * 4.2, 0, 7); g.fill();
  g.save(); g.translate(o.x, o.y); g.rotate(-.35); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 15; i++) { const q = r * (1.35 + i * .1), a = zeit * (1.5 - i * .06) + i * 2.1; g.lineWidth = .9; g.strokeStyle = `rgba(${i % 3 ? '183,148,255' : '255,214,140'},${(.5 * w * (1 - i / 17)).toFixed(3)})`; g.beginPath(); g.ellipse(0, 0, q, q * .34, 0, a, a + 3.6); g.stroke(); }
  g.restore(); g.fillStyle = '#030106'; g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.fill(); g.lineWidth = 1.4; g.strokeStyle = `rgba(255,226,170,${.85 * w})`; g.beginPath(); g.arc(o.x, o.y, r * 1.04, 0, 7); g.stroke();
}
