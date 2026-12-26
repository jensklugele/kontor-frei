// Kontor – Oberfläche „Horizont“: schmales Banner mit Seide, ruhiger Hintergrund, Glas-Leisten mit Laserkanten.
// Beim Programmstart zieht das schwarze Loch das räumliche K hinein, danach wandert es nach oben links und bleibt dort (reise()).
// Das Loch im Banner verblasst danach. Beim Sichern von Hand wächst es groß aus dem Knopf und wird wieder zum Knopf (singularitaet()).
// Große Bewegung nur zu besonderen Momenten (Start, Speichern, Sichern), sonst ruhig. Beschreibung: docs/GRAFIK.md
// Grundsatz: Das hier ist Schmuck. Geht etwas schief, schaltet es sich ab, und Kontor läuft klassisch weiter.
import { GEMEINSAM, GRUND, LICHT, AB, MIX, HELD, ZEICHEN } from './horizont-bilder.js';
import { ruhig } from './effekte.js';

const WURZEL = document.documentElement;
const KEY = 'kontor-horizont';
const FARBWELTEN = { lila: 0, mitternacht: 3 };
const reduziert = () => ruhig() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const weich = w => (w < .5 ? 4 * w * w * w : 1 - Math.pow(2 - 2 * w, 3) / 2);

/* ---------- Einstellungen (nur dieser Rechner) ---------- */
export function wahl() {
  let w = {}; try { w = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* Vorgabe */ }
  return { farbe: w.farbe in FARBWELTEN ? w.farbe : 'lila', laser: [0, .75, 1].includes(w.laser) ? w.laser : .75 };
}
export function wahlSetzen(neu) {
  const w = { ...wahl(), ...neu };
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) { /* ohne Speicher */ }
  if (B) { B.w = w; B.faellig = true; los(); }
}

/* ---------- WebGL ---------- */
const ECKEN = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';
function verbinden(gl, fs) {
  const teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Bildprogramm'); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, teil(gl.VERTEX_SHADER, ECKEN)); gl.attachShader(pr, teil(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'Bildprogramm');
  const orte = {}; return { pr, u: n => (n in orte ? orte[n] : (orte[n] = gl.getUniformLocation(pr, n))) };
}
function flaeche(cv, alpha) {
  const gl = cv.getContext('webgl2', { alpha, antialias: false, premultipliedAlpha: true, powerPreference: WURZEL.classList.contains('os-mac') ? 'low-power' : 'high-performance' });
  if (!gl) throw new Error('WebGL2 fehlt');
  cv.addEventListener('webglcontextlost', () => ausschalten());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return gl;
}
function einfach(cv, fs, alpha) { const gl = flaeche(cv, alpha); const p = verbinden(gl, GEMEINSAM + fs); gl.useProgram(p.pr); return { cv, gl, u: p.u }; }

/* Licht wird mit großem Umfang (16 Bit) gerechnet, in sechs Stufen verkleinert und weich wieder aufaddiert – so strahlt es wie in einer Kamera. */
function lichtflaeche(cv) {
  const gl = flaeche(cv, true);
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('16-Bit-Licht fehlt');
  gl.getExtension('OES_texture_float_linear');
  const A = verbinden(gl, GEMEINSAM.replace('out vec4 aus;', 'layout(location=0) out vec4 aus;layout(location=1) out vec4 licht;') + LICHT);
  const K = verbinden(gl, GEMEINSAM + AB), M = verbinden(gl, GEMEINSAM + MIX);
  let b = 0, h = 0, alt = [], koerper, licht, ziel0, stufen = [];
  const tex = (w, hh, hdr) => {
    const t = gl.createTexture(); alt.push(() => gl.deleteTexture(t)); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, w, hh);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const ziel = (...ts) => {
    const f = gl.createFramebuffer(); alt.push(() => gl.deleteFramebuffer(f)); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Lichtziel unvollständig');
    return f;
  };
  const malen = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  return {
    cv, gl, u: A.u,
    beginn() {
      if (cv.width !== b || cv.height !== h) {
        b = cv.width; h = cv.height; alt.forEach(f => f()); alt = []; stufen = [];
        koerper = tex(b, h, false); licht = tex(b, h, true); ziel0 = ziel(koerper, licht);
        for (let i = 1; i <= 6; i++) { const w = Math.max(2, b >> i), hh = Math.max(2, h >> i), t = tex(w, hh, true); stufen.push({ w, h: hh, t, f: ziel(t) }); }
      }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, ziel0); gl.useProgram(A.pr);
    },
    ende(mode, loch) {
      gl.useProgram(K.pr); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(K.u('q'), 0); gl.uniform1f(K.u('auf'), 0);
      let v = { t: licht, w: b, h };
      const stufe = (z, q, px, py) => { gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.viewport(0, 0, z.w, z.h); gl.uniform2f(K.u('res'), z.w, z.h); gl.uniform2f(K.u('px'), px, py); gl.bindTexture(gl.TEXTURE_2D, q.t); malen(); };
      for (const s of stufen) { stufe(s, v, 1 / v.w, 1 / v.h); v = s; }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(K.u('auf'), 1);
      for (let i = 4; i >= 0; i--) stufe(stufen[i], stufen[i + 1], .5 / stufen[i + 1].w, .5 / stufen[i + 1].h);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, b, h); gl.useProgram(M.pr);
      gl.uniform2f(M.u('res'), b, h); gl.uniform1f(M.u('mode'), mode); gl.uniform1f(M.u('loch'), loch);
      [['q', koerper], ['b', stufen[0].t], ['l', licht]].forEach(([n, t], i) => { gl.uniform1i(M.u(n), i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      malen(); gl.activeTexture(gl.TEXTURE0);
    }
  };
}

/* ---------- Bühne: alles, was gerade läuft. null = Horizont ist aus ---------- */
let B = null;
const leinwand = (id, klasse) => { const c = document.createElement('canvas'); if (id) c.id = id; if (klasse) c.className = klasse; c.setAttribute('aria-hidden', 'true'); return c; };

export function einschalten() {
  if (B) return true;
  const cG = leinwand('hz-grund'), cL = leinwand('hz-licht'), cH = leinwand('', 'hz-loch'), cW = leinwand('', 'hz-wellen'), cK = leinwand('', 'hz-k');
  try {
    document.body.prepend(cG); document.body.append(cL);
    B = {
      G: einfach(cG, GRUND, false), K: einfach(cK, ZEICHEN, true), H: null, L: null, cH, cL, cK, cW, fadenAb: 0, reise: null, gereist: false, sog: 0, nah: 0, leer: true,
      w: wahl(), sk: Math.min(devicePixelRatio || 1, 2), faellig: true, zeit: 14, zeitG: 14, zeitL: 14, startAb: 0, startet: false, wende: 0, wendeAb: 0, glanz: 0,
      zugAb: 0, loch: null, letzt: 0, wach: false, scroll: 0, ohneLaser: false, lang: 0, zahl: 0, m: { x: .5, y: .4, zx: .5, zy: .4 }, ab: new AbortController()
    };
    ohren(); datenHoeren(); WURZEL.classList.add('horizont');
    dunkelMerken(true); malenG(); los();
    return true;
  } catch (e) { console.warn('Horizont nicht möglich:', e.message); ausschalten(); return false; }
}
export function ausschalten() {
  const b = B; B = null;
  WURZEL.classList.remove('horizont', 'hz-start', 'hz-vorn', 'hz-unterwegs');
  document.querySelectorAll('#hz-grund, #hz-licht, .hz-loch, .hz-wellen, .hz-k').forEach(c => c.remove());
  document.querySelectorAll('.hz-held').forEach(e => e.classList.remove('hz-held'));
  if (b) { if (b.loch) lochWeg(b, b.loch, false); b.ab.abort(); for (const x of [b.G, b.K, b.H, b.L]) if (x) { const v = x.gl.getExtension('WEBGL_lose_context'); if (v) v.loseContext(); } dunkelMerken(false); }
}
/* Horizont ist immer dunkel. Die vorherige Wahl (Automatisch/Hell/Dunkel) kommt beim Zurückwechseln wieder. */
const DUNKEL = 'kontor-horizont-vorher';
async function dunkelMerken(an) {
  const f = window.kontor && window.kontor.darstellung; if (!f) return;
  try {
    const vorher = localStorage.getItem(DUNKEL);
    if (an) { const jetzt = await f(); if (vorher === null) localStorage.setItem(DUNKEL, jetzt || 'system'); if (jetzt !== 'dark') await f('dark'); }
    else if (vorher !== null) { await f(vorher); localStorage.removeItem(DUNKEL); }
  } catch (e) { /* nur Anzeige */ }
}

function ohren() {
  const o = { signal: B.ab.signal, passive: true };
  addEventListener('resize', () => { B.faellig = true; los(); }, o);
  addEventListener('scroll', () => { if (WURZEL.classList.contains('wechselt')) return; B.scroll = performance.now(); B.cL.classList.add('fort'); los(); }, { ...o, capture: true });
  addEventListener('pointermove', e => { B.m.zx = e.clientX / innerWidth; B.m.zy = e.clientY / innerHeight; }, o);
  addEventListener('focus', () => { B.scroll = performance.now(); los(); }, o);
  addEventListener('blur', () => B.cL.classList.add('fort'), o);
  addEventListener('kontor:gespeichert', faedenZiehen, o);
  document.addEventListener('visibilitychange', los, o);
}

/* ---------- Malen ---------- */
const KARTEN = '.st-kopf.hz-held', LEISTEN = '.seitenleiste, .st-monatsblick';
function groesse(c, s) { const b = Math.max(1, Math.round(c.clientWidth * s)), h = Math.max(1, Math.round(c.clientHeight * s)); if (c.width !== b || c.height !== h) { c.width = b; c.height = h; } }
function allgemein(X, zeit, mx, my) { const g = X.gl; g.viewport(0, 0, X.cv.width, X.cv.height); g.uniform1f(X.u('t'), zeit); g.uniform2f(X.u('res'), X.cv.width, X.cv.height); g.uniform2f(X.u('maus'), mx, my); g.uniform1f(X.u('mode'), FARBWELTEN[B.w.farbe]); }
const sichtbar = r => r.width > 0 && r.bottom > 0 && r.top < innerHeight;

function malenG() {
  B.faellig = false; const X = B.G, g = X.gl; groesse(X.cv, B.sk); allgemein(X, B.zeitG, .4, .35);
  const k = B.startet ? B.cK.getBoundingClientRect() : null;
  g.uniform1f(X.u('sk'), X.cv.width / Math.max(1, X.cv.clientWidth)); g.uniform1i(X.u('nR'), 0); g.uniform1i(X.u('nO'), 0);
  if (k) g.uniform4f(X.u('wurf'), k.left + k.width / 2, k.top + k.height / 2, k.width, B.wende); else g.uniform4f(X.u('wurf'), 0, 0, 0, 0);
  g.drawArrays(g.TRIANGLES, 0, 3); wellen();
}
/* Im Banner liegt ein Ausschnitt derselben Seide in voller Stärke, der übrige Hintergrund ist stark zurückgenommen (horizont.css). */
function wellen() {
  const c = B.cW, q = B.G.cv; if (!c.isConnected || !c.clientWidth) return;
  const f = q.width / Math.max(1, q.clientWidth), b = Math.round(c.clientWidth * f), h = Math.round(c.clientHeight * f); if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
  const qb = Math.min(q.width, b * 1.25), qh = Math.min(q.height, h * 1.9); c.getContext('2d').drawImage(q, 0, q.height * .52 - qh / 2, qb, qh, 0, 0, b, h);
}
function malenK() {
  if (!B.cK.isConnected || !sichtbar(B.cK.getBoundingClientRect())) return;
  const X = B.K, g = X.gl; groesse(X.cv, Math.min(B.sk * 1.25, 2)); allgemein(X, B.zeit, B.m.x, B.m.y); g.uniform1f(X.u('glanz'), B.glanz);
  g.uniform2f(X.u('dreh'), .15 * Math.sin(B.zeit * .26) + B.wende + (B.m.x - .5) * .5, -.10 + .05 * Math.sin(B.zeit * .23) + (B.m.y - .5) * .3);
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
}
const LOCH_X = .74;   // Platz des schwarzen Lochs im Banner: zwischen den Knöpfen und den beiden Systemknöpfen
function malenH() {
  const c = B.cH; if (!c.isConnected) return; const r = c.getBoundingClientRect(); if (!sichtbar(r)) return;
  if (!B.nah && !B.fadenAb) { if (!B.leer) { const g = B.H.gl; g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); B.leer = true; } return; }   // in Ruhe ist das Banner frei, es wird nichts gemalt
  if (!B.H) B.H = einfach(c, HELD, true);
  B.leer = false;
  const f = B.sk, X = B.H, g = X.gl; groesse(c, f); allgemein(X, B.zeit, .4, .35);
  g.uniform2f(X.u('ort'), r.width * LOCH_X * f, r.height * .5 * f); g.uniform1f(X.u('gross'), r.height * 1.3 * (1 + .22 * B.sog) * f);
  let faden = 0; if (B.fadenAb) { faden = (performance.now() - B.fadenAb) / FADEN_MS; if (faden >= 1) faden = B.fadenAb = 0; else faden = Math.max(.001, faden); }
  g.uniform1f(X.u('faden'), faden); g.uniform1f(X.u('nah'), weich(B.nah)); g.uniform1f(X.u('sk'), f);
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
}
const kacheln = () => document.querySelectorAll('#ansicht :is(' + KARTEN + '), .seitenleiste, .rahmen > .st-monatsblick:not([hidden])');
function lichtNoetig(n) {
  if (B.loch || B.zugAb) return (B.nachlauf = true);
  if (B.nachlauf) { B.nachlauf = false; return true; }
  if (n - (B.geprueft || 0) < 200) return false; B.geprueft = n;
  let s = B.cL.clientWidth + '|' + B.w.laser + B.w.farbe + B.ohneLaser + !!document.querySelector('.ebene') + B.sk;
  for (const k of kacheln()) { const r = k.getBoundingClientRect(); s += '|' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + ',' + Math.round(r.height); }
  if (s === B.lage) return false; B.lage = s; return true;
}
function malenL(dt, jetzt) {
  if (!B.L) B.L = lichtflaeche(B.cL);
  const X = B.L, g = X.gl, R = [], F = []; let z = 0, zug = 0;
  if (B.loch) {
    const l = B.loch; dt = Math.min(.25, (jetzt - (l.letzt || jetzt)) / 1000); l.letzt = jetzt;   // echte Zeit, damit der Ablauf auch auf langsamen Rechnern gleich lang dauert
    // wächst, wartet auf das Ende der Sicherung, zieht sich dann zusammen und blitzt
    if (l.zurueck) l.z -= dt / 2.4;                     // nicht alles gesichert: still zurück in den Knopf, ohne Blitz
    else l.z = l.ende ? l.z + dt / 3.9 : Math.min(.5, l.z + dt / 5.2);
    z = Math.max(0, l.z); worteFliegen(l, dt);
    if (l.ende && z >= .8) gesichertZeigen(l);
    if (z >= 1 || z <= 0) { const gut = z >= 1; z = 0; if (gut && B.cK.isConnected && !B.reise) B.wendeAb = jetzt; if (gut) { B.loch = null; vorn(false); } else lochWeg(B, l, false); }
  }
  if (B.zugAb) { zug = (jetzt - B.zugAb) / 1900; if (zug >= 1) { zug = 0; B.zugAb = 0; if (!B.loch) vorn(false); } }
  const laser = B.ohneLaser || document.querySelector('.ebene') ? 0 : B.w.laser;
  if (laser) for (const e of kacheln()) {
    const r = e.getBoundingClientRect();
    if (R.length >= 64 || !sichtbar(r)) continue;
    if (r.top < 48 && !e.matches(LEISTEN)) continue;   // nicht über die Kopfzeile zeichnen
    R.push(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2);
    F.push(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 12, 0, 1, 0);
  }
  B.zeitL += dt * (B.loch || B.w.laser > .9 ? 1 : .5);
  groesse(X.cv, B.loch ? Math.min(B.sk, 1) : Math.min(B.sk, 1.5)); X.beginn(); allgemein(X, B.zeitL, .4, .35);
  g.uniform1f(X.u('sk'), X.cv.width / Math.max(1, X.cv.clientWidth)); g.uniform1f(X.u('laser'), laser);
  g.uniform1i(X.u('nR'), R.length / 4); g.uniform1i(X.u('nL'), 0); g.uniform1i(X.u('nS'), 0);
  if (R.length) { g.uniform4fv(X.u('R'), R); g.uniform4fv(X.u('F'), F); }
  g.uniform1f(X.u('zug'), zug); const o = B.loch ? lochOrt(B.loch.von, z, B.loch.zurueck) : mitte(); g.uniform4f(X.u('loch'), o.x, o.y, z, 0);
  g.drawArrays(g.TRIANGLES, 0, 3); X.ende(FARBWELTEN[B.w.farbe], z);
}

/* ---------- Takt: höchstens 30 Bilder je Sekunde, nur solange das Fenster vorn ist ---------- */
const moment = () => B.startet || B.loch || B.zugAb || B.wendeAb || B.reise || B.nah > 0;
const lebt = () => !!B && !document.hidden && (moment() || B.faellig || (!reduziert() && document.hasFocus()));
function los() { if (!lebt()) { if (B && !document.hidden) requestAnimationFrame(() => { if (B) stand(); }); return; } if (B.wach) return; B.wach = true; B.letzt = performance.now(); requestAnimationFrame(takt); }
function stand() { try { if (B.faellig) malenG(); malenK(); malenH(); } catch (e) { console.warn('Horizont:', e.message); ausschalten(); } }
function takt(n) {
  if (!B) return;
  if (!lebt()) { B.wach = false; stand(); return; }
  requestAnimationFrame(takt); const d = n - B.letzt; if (d < 31) return; B.letzt = n; const dt = Math.min(d, 60) / 1000;
  try {
    if (B.startet) {
      const s = (n - B.startAb) / 1000; B.wende = Math.PI * 2 * weich(Math.min(1, s / 3.4)); B.glanz = (1.7 - (s % 1.4) / 1.4 * 3.4) || .001;
      if (!reduziert()) { B.zeitG += dt * 2.2; B.faellig = true; } else { B.wende = 0; B.glanz = 0; }
    } else if (B.wendeAb) { const w = Math.min(1, (n - B.wendeAb) / 2600); B.wende = w < 1 ? Math.PI * 2 * weich(w) : 0; B.glanz = w < 1 ? (1.7 - w * 3.4) || .001 : 0; if (w >= 1) B.wendeAb = 0; }
    if (B.reise) reisen(n);
    B.nah = naehe(B.nah, dt, !!B.reise);
    if (B.faellig) malenG();
    if (!B.startet) {
      const ruht = n - B.scroll > 160, zeigen = B.loch || B.zugAb || (ruht && document.hasFocus() && !reduziert());
      /* In Ruhe steht das Lichtbild. Neu gemalt wird nur, wenn sich wirklich etwas tut: Effekt oder andere Aufteilung. */
      if (zeigen && lichtNoetig(n)) malenL(dt, n);
      B.cL.classList.toggle('fort', !zeigen);
    }
    if (!reduziert()) B.zeit += dt;
    B.m.x += (B.m.zx - B.m.x) * .09; B.m.y += (B.m.zy - B.m.y) * .09;
    malenK(); if (!B.startet) malenH();
    /* zu langsam? Erst weniger Schärfe, dann ohne Laser – Arbeiten geht immer vor. */
    if (d < 400) { B.lang += d; B.zahl++; }
    if (B.zahl >= 30) { if (B.lang / B.zahl > 46) { if (B.sk > .75) { B.sk = Math.max(.75, B.sk * .8); B.faellig = true; } else if (!moment()) B.ohneLaser = true; } B.lang = B.zahl = 0; }
  } catch (e) { console.warn('Horizont:', e.message); ausschalten(); }
}
/* Das Loch im Banner kommt mit der Reise des Zeichens und verblasst danach ruhig. */
export const naehe = (w, dt, da) => Math.max(0, Math.min(1, w + (da ? dt / .5 : -dt / 1.8)));
function vorn(an) { WURZEL.classList.toggle('hz-vorn', an); }

/* ---------- Die besonderen Momente ---------- */
export function startZeigen(platz) { if (!B || !platz) return; platz.append(B.cK); B.startet = true; B.startAb = performance.now(); if (!reduziert()) WURZEL.classList.add('hz-unterwegs'); los(); }
export function startBeenden() {
  if (!B) return; B.startet = false; B.wende = 0; B.glanz = 0; B.faellig = true; B.cK.remove(); los();
  if (!B.gereist && !reduziert()) { WURZEL.classList.add('hz-unterwegs'); reiseVorbereiten(); } else WURZEL.classList.remove('hz-unterwegs');
}
export function heldAnbringen(kopf) { if (!B || !kopf) return; kopf.classList.add('hz-held'); kopf.prepend(B.cW, B.cH); B.scroll = 0; B.faellig = true; los(); }

/* Die Reise des Zeichens: vor dem Loch erscheinen, hineingezogen werden, oben links herauskommen und dort bleiben. Einmal je Programmstart. */
const ZIEL = '.marke .k3d, .marke .logo:not(.k3d-ersatz)', GROSS = 200;
function reiseVorbereiten() {
  const b = B, seit = performance.now();
  const frei = () => !document.querySelector('.ebene, .sperrbild, dialog[open], #splash') && !document.hidden;
  const warten = () => {
    if (B !== b || b.gereist) return;
    if (reduziert() || performance.now() - seit > 90000 || ((location.hash || '#start') !== '#start' && frei())) { b.gereist = true; WURZEL.classList.remove('hz-unterwegs'); return; }
    if (frei() && b.cH.isConnected && b.cH.clientWidth && document.querySelector(ZIEL)) return reise();
    setTimeout(warten, 250);
  };
  setTimeout(warten, 500);
}
export function reise() {
  if (!B || B.reise || reduziert() || !B.cH.isConnected) return false;
  B.gereist = true; WURZEL.classList.add('hz-unterwegs'); B.cK.classList.add('hz-reist'); B.cK.style.opacity = 0; document.body.append(B.cK); B.reise = { ab: performance.now() }; los(); return true;
}
/* Ort, Größe, Drehung zu jedem Zeitpunkt (Sekunden). Ohne DOM, damit es sich prüfen lässt. loch und ziel: { x, y, g } in Bildpunkten. */
export function bahn(s, loch, ziel) {
  const an = Math.min(1, s / .6), zug = Math.max(0, Math.min(1, (s - .9) / 1.5)), flug = Math.max(0, Math.min(1, (s - 2.65) / 1.7));
  if (s < 2.65) {
    const w = zug * zug * zug, a = w * 7.5, r = loch.g * .55 * Math.sin(Math.PI * Math.min(1, zug * 1.02)) * (1 - w);
    return { x: loch.x + Math.cos(a) * r, y: loch.y - Math.sin(a) * r * .35, g: loch.g * (.8 + .2 * weich(an)) * Math.max(0, 1 - w), dreh: a * 1.7, sicht: zug >= 1 ? 0 : an, sog: Math.sin(Math.PI * Math.min(1, zug)) , fertig: false };
  }
  const w = weich(flug), mx = (loch.x + ziel.x) / 2, my = Math.min(loch.y, ziel.y) + Math.abs(loch.x - ziel.x) * .10, u = 1 - w;
  return { x: u * u * loch.x + 2 * u * w * mx + w * w * ziel.x, y: u * u * loch.y + 2 * u * w * my + w * w * ziel.y, g: ziel.g * (.12 + .88 * w) + loch.g * .22 * Math.sin(Math.PI * w), dreh: Math.PI * 2 * w, sicht: Math.min(1, flug * 6), sog: Math.max(0, 1 - flug * 4) * .6, fertig: flug >= 1 };
}
function reisen(jetzt) {
  const z = document.querySelector(ZIEL), h = B.cH.isConnected ? B.cH.getBoundingClientRect() : null, k = B.cK;
  const weg = () => { B.reise = null; B.sog = 0; B.wende = 0; k.remove(); k.classList.remove('hz-reist'); k.style.cssText = ''; WURZEL.classList.remove('hz-unterwegs'); };
  if (!z || !h || !h.width) return weg();
  const r = z.getBoundingClientRect(), p = bahn((jetzt - B.reise.ab) / 1000, { x: h.left + h.width * LOCH_X, y: h.top + h.height / 2, g: h.height * .95 }, { x: r.left + r.width / 2, y: r.top + r.height / 2, g: r.width });
  if (p.fertig) return weg();
  B.wende = p.dreh; B.sog = p.sog; k.style.opacity = p.sicht; k.style.transform = `translate(${(p.x - GROSS / 2).toFixed(1)}px, ${(p.y - GROSS / 2).toFixed(1)}px) scale(${Math.max(.004, p.g / GROSS).toFixed(4)})`;
}
/* Server-Animation: Spricht Kontor mit Datenbank oder Server, ziehen Lichtfäden einmal langsam durchs Banner. Läuft schon ein Zug, kommt kein zweiter dazu. */
const FADEN_MS = 5200;
export function serverFaeden() { if (B && !B.fadenAb && !reduziert() && B.cH.isConnected && !document.hidden) { B.fadenAb = performance.now(); los(); } }
let gehoert = false;
function datenHoeren() {
  if (gehoert) return; gehoert = true; window.addEventListener('kontor:server', serverFaeden);
  if (window.kontor && window.kontor.beiDatenbank) window.kontor.beiDatenbank(n => { if (n > 0) serverFaeden(); });
}
export function faedenZiehen() { if (!B || reduziert() || B.loch || document.hidden) return; B.zugAb = performance.now(); vorn(true); los(); }
/* Sichern von Hand: Das Loch wächst aus dem Knopf, die beteiligten Ziele und das Fadengewebe werden hineingezogen, solange gesichert wird.
   Ist wirklich alles gesichert, bleibt ein Lichtpunkt mit dem Wort „Gesichert“, der wieder zum Knopf wird. */
const mitte = () => ({ x: innerWidth / 2, y: innerHeight * .4 });
function lochOrt(knopf, z, zurueck) {
  const m = mitte(), r = knopf && knopf.isConnected ? knopf.getBoundingClientRect() : null; if (!r || !r.width) return m;
  const w = weich(Math.min(1, z / (zurueck ? .4 : .3))), a = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  return { x: a.x + (m.x - a.x) * w, y: a.y + (m.y - a.y) * w };
}
/* Weg eines Schriftzugs ins Loch, w von 0 bis 1: Abstand (in Anteilen der Fensterhöhe), Winkel, Größe, Sichtbarkeit. Ohne DOM, damit es sich prüfen lässt. */
export function strudel(w, start) {
  const k = 1 - w * w * w; return { r: .62 * k, winkel: start + w * w * 5.2, gross: .12 + .88 * k, sicht: w <= 0 || w >= 1 ? 0 : Math.min(1, w * 5, (1 - w) * 8) };
}
const FLUG = 3.1, ABSTAND = .75;
function worteFliegen(l, dt) {
  l.s += dt; const m = mitte();
  l.worte.forEach((e, i) => {
    const p = strudel(Math.max(0, Math.min(1, (l.s - .7 - i * ABSTAND) / FLUG)), i % 2 ? -.35 : Math.PI + .35);
    e.style.opacity = l.zurueck ? 0 : p.sicht; e.style.transform = `translate(-50%, -50%) translate(${(m.x + Math.cos(p.winkel) * p.r * innerHeight).toFixed(1)}px, ${(m.y + Math.sin(p.winkel) * p.r * innerHeight * .55).toFixed(1)}px) scale(${p.gross.toFixed(3)})`;
  });
}
const schmuck = (klasse, text = '') => { const e = document.createElement('div'); e.className = klasse; e.setAttribute('aria-hidden', 'true'); const s = document.createElement('span'); s.textContent = text; e.append(s); document.body.append(e); return e; };
/* Wird erst nach geglückter Sicherung aufgerufen */
function gesichertZeigen(l) {
  if (l.punkt) return; const m = mitte(), e = l.punkt = schmuck('hz-gesichert', 'Gesichert'); e.style.left = m.x + 'px'; e.style.top = m.y + 'px';
  setTimeout(() => {
    const r = l.von && l.von.isConnected ? l.von.getBoundingClientRect() : null;
    e.classList.add('heim'); if (r && r.width) e.style.transform = `translate(${r.left + r.width / 2 - m.x}px, ${r.top + r.height / 2 - m.y}px)`;
    setTimeout(() => lochWeg(B, l, true), 700);
  }, 1700);
}
function lochWeg(b, l, gut) {
  if (l.fertig) return; l.fertig = true;
  if (b && b.loch === l) { b.loch = null; vorn(false); }
  l.worte.forEach(e => e.remove()); if (l.punkt) l.punkt.remove();
  if (l.von) { l.von.classList.remove('hz-verschluckt'); if (gut) { l.von.classList.add('hz-zurueck'); setTimeout(() => l.von.classList.remove('hz-zurueck'), 1200); } }
  l.melden(gut);
}
/* Liefert die Funktion, die das Loch beendet (es bleibt mindestens so lange, bis alle Schriftzüge verschwunden sind).
   Mit false (es gab Fehler) zieht es sich nur zurück: kein Blitz, kein „Gesichert“. Sie liefert ein Versprechen: true, sobald „Gesichert“ gezeigt wurde. */
export function singularitaet({ von = null, ziele = [] } = {}) {
  if (!B || reduziert()) return () => Promise.resolve(false);
  if (B.loch) lochWeg(B, B.loch, false);
  let melden; const danach = new Promise(r => { melden = r; });
  const l = B.loch = { z: .001, s: 0, ende: false, zurueck: false, von, punkt: null, fertig: false, melden, worte: ziele.map(t => schmuck('hz-ziel', t)) }, ab = performance.now();
  if (von) von.classList.add('hz-verschluckt'); vorn(true); los();
  const dauer = ziele.length ? (.7 + (ziele.length - 1) * ABSTAND + FLUG) * 1000 : 2200;
  return (gut = true) => { setTimeout(() => { if (gut) l.ende = true; else l.zurueck = true; setTimeout(() => lochWeg(B, l, false), 9000); }, gut ? Math.max(0, dauer - (performance.now() - ab)) : 0); return danach; };
}
/* Nur für Prüfungen */
export const pruefen = () => B && { sk: B.sk, faellig: B.faellig, ohneLaser: B.ohneLaser, startet: B.startet, wach: B.wach, loch: B.loch && B.loch.z, zug: !!B.zugAb,
  messen(n = 20) { const px = new Uint8Array(4), aus = {}; for (const [k, X, f] of [['grund', B.G, malenG], ['k', B.K, malenK], ['loch', B.H, malenH], ['licht', B.L, () => malenL(.01, performance.now())]]) { if (!X) continue; const a = performance.now(); for (let i = 0; i < n; i++) { f(); X.gl.readPixels(0, 0, 1, 1, X.gl.RGBA, X.gl.UNSIGNED_BYTE, px); } aus[k] = +((performance.now() - a) / n).toFixed(1); } return aus; } };
