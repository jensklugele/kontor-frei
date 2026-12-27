import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { steuern, stufe, lochGroesse } from '../src/renderer/kern/schlange.js';
const q = p => fs.readFileSync(new URL('../src/renderer/kern/' + p, import.meta.url), 'utf8');
test('Schlange: findet jedes Ziel auf dem ganzen Bildschirm und bewegt sich dabei weich', () => {
  for (const [zx, zy] of [[60, 40], [1600, 900], [800, 20], [40, 860], [830, 470]]) { let k = { x: 840, y: 475, r: 1 }, nah = 1e9;
    for (let t = 0; t < 30 && nah > 85; t += .033) { const n = steuern(k, { x: zx, y: zy }, .033, t); assert.ok(Math.hypot(n.x - k.x, n.y - k.y) < 4); assert.ok(Math.abs(n.r - k.r) < .09); k = n; nah = Math.hypot(k.x - zx, k.y - zy); } assert.ok(nah <= 85, zx + ',' + zy); }
});
test('Schlange: Schrift leuchtet auf und beruhigt sich wieder, das Loch geht auf und zu', () => {
  assert.equal(stufe(.8), 2); assert.equal(stufe(3), -1); assert.equal(stufe(-1), -1); assert.equal(lochGroesse(0, 6), 0); assert.equal(lochGroesse(3, 6), 1); assert.equal(lochGroesse(6, 6), 0);
  let v = 0; for (let t = 0; t <= 6; t += .033) { const n = lochGroesse(t, 6); assert.ok(n >= 0 && n <= 1 && Math.abs(n - v) < .08); v = n; }
});
test('Schlange: nur als Bildschirmschoner, nie beim Arbeiten, und verwischte Beträge bleiben verwischt', () => {
  assert.match(q('horizont.js'), /const darf = \(\) => [^\n]*B\.w\.schlange && schonerZeit\(\)/); const s = q('schlange.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(s, /filter:|classList|\.innerHTML|\.textContent = (?!regeln)|style\./);
});
test('Schlange: Vorgabe aus, lässt sich ein- und ausschalten und bleibt gemerkt', () => {
  const quelle = q('horizont.js'), speicher = {}; const block = quelle.slice(quelle.indexOf('export function wahl()'), quelle.indexOf('/* ---------- WebGL')).replaceAll('export ', '');
  const { wahl, wahlSetzen } = new Function('localStorage', "const KEY='k', FARBWELTEN={lila:0,mitternacht:3}; let B=null; const los=()=>{};" + block + 'return { wahl, wahlSetzen };')({ getItem: k => speicher[k] ?? null, setItem: (k, v) => { speicher[k] = v; } });
  assert.equal(wahl().schlange, false); wahlSetzen({ schlange: true }); wahlSetzen({ laser: 0 }); assert.equal(wahl().schlange, true); wahlSetzen({ schlange: false }); assert.equal(wahl().schlange, false);
});
test('Kreislauf: jedes Wesen führt zum nächsten, und nach sechs Schritten beginnt es von vorn', async () => {
  const { KREIS, LEBEN, entstehen, zeichnen, atem } = await import('../src/renderer/kern/schoner-wesen.js'); let a = 'frost'; const s = new Set(); while (!s.has(a)) { s.add(a); a = KREIS[a]; } assert.equal(s.size, 6); assert.equal(a, 'frost');
  let schlecht = 0; const g = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? (...x) => { if (x.some(v => !Number.isFinite(v))) schlecht++; return { addColorStop() {} }; } : (...x) => { if (x.some(v => typeof v === 'number' && !Number.isFinite(v))) schlecht++; if (k === 'arc' && x[2] < 0) schlecht++; }), set: (_, k, v) => { if (/NaN|undefined/.test(String(v))) schlecht++; return true; } });
  for (const art of [...s, 'sonne']) { const o = entstehen(art, 300, 200, 90, 0); for (let t = 0; t < LEBEN[art]; t += .05) assert.equal(zeichnen(g, o, t), true); assert.equal(zeichnen(g, o, LEBEN[art]), false); } assert.equal(schlecht, 0); assert.equal(atem(0), 0); assert.equal(atem(1), 0); assert.equal(atem(.5), 1);
});
test('Bildschirmschoner: Startzeit einstellbar, Vorgabe mit dem Verschwimmen', async () => { const { SCHONER, schonerStart } = await import('../src/renderer/kern/privat.js'); assert.equal(schonerStart(), 'mit'); assert.ok(SCHONER.some(([w]) => w === '300')); });
test('Bildschirmschoner: alle Wesen lassen sich fehlerfrei zeichnen, jedes hat seinen Schalter', async () => {
  const { WECKBAR, LEBEN, entstehen, zeichnen } = await import('../src/renderer/kern/schoner-wesen.js'); const { SCHALTER } = await import('../src/renderer/kern/schoner-wahl.js'); let schlecht = [];
  for (const art of [...WECKBAR, 'urknall']) { const g = new Proxy({}, { get: (_, k) => (...x) => { if (x.some(v => typeof v === 'number' && !Number.isFinite(v)) || ((k === 'arc' || k === 'createRadialGradient') && (x[2] < 0 || x[5] < 0))) schlecht.push(art + ' ' + k); return { addColorStop() {} }; }, set: (_, k, v) => { if (/NaN|undefined/.test(String(v))) schlecht.push(art + ' ' + k); return true; } });
    const o = entstehen(art, 500, 300, 90, 0); for (let t = 0; t < LEBEN[art]; t += .05) assert.equal(zeichnen(g, o, t), true); assert.equal(zeichnen(g, o, LEBEN[art]), false); }
  assert.deepEqual([...new Set(schlecht)], []); for (const k of WECKBAR) assert.ok(SCHALTER.some(([e]) => e === k), k); assert.equal(new Set(SCHALTER.map(([k]) => k)).size, SCHALTER.length);
});
test('Ruhebild: kommt mit Bildschirmschoner immer erst fünf Minuten nach dessen Beginn, sonst wie eingestellt', async () => {
  const alt = { ls: globalThis.localStorage, mm: globalThis.matchMedia }, S = {}; Object.defineProperty(globalThis, 'localStorage', { value: { getItem: k => S[k] ?? null, setItem: (k, v) => { S[k] = String(v); } }, configurable: true, writable: true }); globalThis.matchMedia = () => ({ matches: false });
  const { ruhebildAb } = await import('../src/renderer/kern/privat.js'); const { extra, extraSetzen, staerke, alleSetzen, SCHALTER, NEUE } = await import('../src/renderer/kern/schoner-wahl.js');
  assert.equal(ruhebildAb(), 60); S['kontor-oberflaeche'] = 'horizont'; S['kontor-horizont'] = '{"schlange":true}'; assert.equal(ruhebildAb(), 305); S['kontor-schoner-start'] = '600'; assert.equal(ruhebildAb(), 900); S['kontor-privat-betraege'] = 'aus'; S['kontor-schoner-start'] = 'mit'; assert.equal(ruhebildAb(), 60);
  assert.equal(staerke(), 2); extraSetzen('konfetti', false); assert.equal(extra('konfetti'), false); extraSetzen('konfetti', true); assert.equal(extra('konfetti'), true);
  assert.ok(NEUE.length && NEUE.every(k => !extra(k)), 'Neues bleibt aus, bis es zugeschaltet wird'); extraSetzen('schiff', true); assert.equal(extra('schiff'), true); assert.equal(extra('sonde'), false); extraSetzen('schiff', false); assert.equal(extra('schiff'), false);
  S['kontor-schoner-ohne'] = '["tiere"]'; assert.equal(extra('biene'), false); assert.equal(extra('wal'), true); extraSetzen('biene', true); assert.equal(extra('biene'), true); assert.equal(extra('spinne'), false);
  alleSetzen('alles'); assert.ok(SCHALTER.every(([k]) => extra(k))); alleSetzen('nichts'); assert.ok(SCHALTER.every(([k]) => !extra(k))); alleSetzen('gewohnt'); assert.ok(SCHALTER.every(([k, , neu]) => extra(k) === !neu));
  Object.defineProperty(globalThis, 'localStorage', { value: alt.ls, configurable: true, writable: true }); globalThis.matchMedia = alt.mm;
});
test('Expansion: der Raum wächst immer und wird nie kleiner', async () => { const { raum, FORMELN } = await import('../src/renderer/kern/schoner-kosmos.js'); let v = 0; for (let w = 0; w <= 1; w += .01) { const n = raum(w); assert.ok(n >= v - 1e-9, String(w)); v = n; } assert.equal(raum(0), 0); assert.equal(new Set(FORMELN).size, FORMELN.length); });
test('Atome: 118 Elemente, Schalen stimmen', async () => { const { ELEMENTE, schalen, kelvin, kelvinText } = await import('../src/renderer/kern/schoner-stoff.js'); assert.equal(ELEMENTE.length, 118); assert.equal(new Set(ELEMENTE.map(e => e[0])).size, 118);
  for (let n = 1; n <= 118; n++) { const s = schalen(n); assert.equal(s.reduce((a, b) => a + b, 0), n); assert.ok(s.every((e, i) => e > 0 && e <= 2 * (i + 1) ** 2), String(n)); }
  for (const [n, s] of [[1, '1'], [8, '2,6'], [26, '2,8,14,2'], [29, '2,8,18,1'], [46, '2,8,18,18'], [47, '2,8,18,18,1'], [79, '2,8,18,32,18,1'], [82, '2,8,18,32,18,4'], [92, '2,8,18,32,21,9,2'], [118, '2,8,18,32,32,18,8']]) assert.equal(String(schalen(n)), s); assert.equal(ELEMENTE[78][1], 'Gold'); assert.equal(ELEMENTE[91][1], 'Uran');
  let v = Infinity; for (let w = 0; w <= 1; w += .02) { const k = kelvin(w); assert.ok(k <= v && k > 0); v = k; } assert.equal(kelvinText(293), '293 K'); });
test('Verschränkung: ohne Berührung bleibt das Paar offen, danach stehen beide entgegengesetzt', async () => { const { entstehen, zeichnen } = await import('../src/renderer/kern/schoner-wesen.js'); const lauf = mess => { const dreh = [], g = new Proxy({}, { get: (_, k) => (k === 'rotate' ? r => dreh.push(r) : () => ({ addColorStop() {} })), set: () => true }); const o = entstehen('paar', 300, 200, 0, 0); o.mess = mess; zeichnen(g, o, 8); return dreh.filter(r => r !== .4); }; assert.equal(lauf(undefined).length, 14); assert.deepEqual(lauf(7).sort(), [0, Math.PI]); });

test('Datenreise: elf Kapitel, die Kamera fährt ohne Sprung und der Text ist an den Übergängen weg', async () => {
  const { KAPITEL, kamera } = await import('../src/renderer/kern/datenreise.js'); assert.equal(KAPITEL.length, 11); assert.ok(KAPITEL.every(k => k[0] >= 1 && k[0] <= 6 && k[4].length < 170));
  let v = kamera(0); for (let t = .05; t < 13 * 23; t += .05) { const k = kamera(t); assert.ok(Math.hypot(k.x - v.x, k.y - v.y) < 14 && Math.abs(k.b - v.b) < 45, 'Sprung bei ' + t.toFixed(2)); v = k; }
  assert.ok(kamera(12.99).text < .01 && kamera(13.01).text < .01 && kamera(7).text > .99);
});
