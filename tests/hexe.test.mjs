import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const R = path.resolve(import.meta.dirname, '../src/renderer'), lies = p => fs.readFileSync(path.join(R, p), 'utf8');
const { hexenbruecke, ERLAUBT, SPERRTEXT } = await import(R + '/kern/hexenbruecke.js'), D = await import(R + '/kern/hexendaten.js');
const preload = fs.readFileSync(path.resolve(R, '../preload/preload.js'), 'utf8');

/* Nachbau der echten Brücke: jeder Aufruf wird gezählt */
function echteBruecke(gerufen) {
  const f = n => (...a) => { gerufen.push(n); return Promise.resolve('ECHT'); }, b = {}; let teil = null;
  for (const z of preload.slice(preload.indexOf('exposeInMainWorld')).split('\n')) {
    const g = z.match(/^ {2}(\w+): Object\.freeze\(\{(.*)/), ein = z.match(/^ {2}(\w+): (?!Object)/);
    if (g) { teil = b[g[1]] = {}; for (const m of g[2].matchAll(/(\w+): (?=\(|\w+ =>)/g)) teil[m[1]] = f(g[1] + '.' + m[1]); if (/\}\),?\s*$/.test(z)) teil = null; }
    else if (/^ {2}\}\)/.test(z)) teil = null; else if (ein) b[ein[1]] = f(ein[1]);
    else if (teil) for (const m of z.matchAll(/(\w+): (?=\(|\w+ =>)/g)) teil[m[1]] = f(Object.keys(b).find(k => b[k] === teil) + '.' + m[1]);
  }
  return b;
}
test('Verhext erreicht nichts die echten Daten, außer was ausdrücklich erlaubt ist', async () => {
  const gerufen = [], echt = echteBruecke(gerufen), welt = { abfrage: async () => [{ n: 1 }] }, h = hexenbruecke(echt, async () => welt);
  assert.ok(Object.keys(echt).length > 18 && echt.daten.abfrage && echt.mail.senden && echt.bank.neueste, 'Brücke vollständig nachgebaut');
  const alle = []; for (const [k, v] of Object.entries(h)) if (typeof v === 'function') alle.push([k, v]); else for (const [m, f] of Object.entries(v)) alle.push([k + '.' + m, f]);
  for (const [, f] of alle) { try { await f(() => {}); } catch (e) { assert.equal(e.message, SPERRTEXT); } }
  const erlaubt = new Set(Object.entries(ERLAUBT).flatMap(([k, l]) => l.map(m => (k ? k + '.' : '') + m))); erlaubt.add('vorSchliessen');
  assert.deepEqual(gerufen.filter(x => !erlaubt.has(x)), []);
  for (const n of ['daten.abfrage', 'mail.senden', 'bank.neueste', 'ablage.schreiben', 'server.sichern', 'verbindung.speichern', 'umzug.exportieren', 'daten.rueckfrageLoesen']) assert.ok(!gerufen.includes(n), n);
});
test('Startet die Hexenwelt nicht, bleibt Kontor leer statt echt', async () => {
  const h = hexenbruecke({ daten: { status() {}, abfrage() { return 'ECHT'; } } }, async () => { throw new Error('kaputt'); });
  assert.equal((await h.daten.status()).bereit, false); await assert.rejects(h.daten.abfrage('select 1'), /kaputt/);
});
test('Die Brücke kommt als Erstes, und kein Bereich geht an ihr vorbei', async () => {
  assert.match(lies('kern/app.js').split('\n').find(z => z.startsWith('import')), /bruecke\.js/);
  const vite = fs.readFileSync(path.resolve(R, '../../vite.config.mjs'), 'utf8'); assert.match(vite, /plugins: \[bruecke\]/);
  const gang = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? gang(path.join(d, x.name)) : [path.join(d, x.name)]));
  for (const f of ['kern', 'bereiche'].flatMap(d => gang(path.join(R, d))).filter(f => f.endsWith('.js') && !/bruecke\.js$/.test(f))) { const s = fs.readFileSync(f, 'utf8'); assert.doesNotMatch(s, /(globalThis|self|window)(\.|\[['"])kontor(?=['"]?\]?\.(daten|mail|bank|ablage|server))(?<!window\.kontor)/, f); assert.doesNotMatch(s, /\{\s*kontor\s*\}\s*=/, f); }
  assert.doesNotMatch(lies('kern/hexenwelt.js'), /window\.|kontorBruecke|globalThis/);
});
test('Hexendaten: alles erfunden, immer gleich, Nummern einmalig', () => {
  const t = new Date(2026, 11, 27, 12), a = D.hexenRechnungen(t), k = new Set(D.hexenKunden().map(x => x.kdnr)); assert.deepEqual(a, D.hexenRechnungen(t)); assert.ok(a.length > 90);
  assert.equal(new Set(a.map(r => r.nr)).size, a.length); assert.ok(a.every(r => k.has(r.kdnr) && r.demo && r.datum <= '2026-12-27' && r.empfaenger[2] === '00000 Blocksberg'));
  for (const s of ['bezahlt', 'versendet', 'entwurf', 'archiv']) assert.ok(a.some(r => r.status === s), s);
  assert.ok(D.hexenKunden().every(x => x.email.endsWith('@beispiel.de'))); assert.equal(D.hexenHaeuser(t).length, 5);
});
test('Kontorhexe: der Knopf behält seine Größe, auch wenn das K darunter geschrumpft ist', () => {
  const s = fs.readFileSync(new URL('../src/renderer/kern/hexe.js', import.meta.url), 'utf8'), lage = s.slice(s.indexOf('const lage'), s.indexOf('lage();'));
  assert.match(lage, /offsetWidth/); assert.doesNotMatch(lage, /style\.width = \(r\.width/);
});
