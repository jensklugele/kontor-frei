// Seitenwechsel: altes Bild steht, bis die neue Seite fertig ist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
const code = lies('kern/wechsel.js'); const a = code.indexOf('export function gesetzt'), e = code.indexOf('export function wechseln');
const gesetzt = new Function('const LAENGSTENS=700,RUHE=50;' + code.slice(a, e).replace('export ', '') + 'return gesetzt;')();
const pause = ms => new Promise(r => setTimeout(r, ms));
class Mo { constructor(f) { Mo.melden = f; } observe() {} disconnect() {} }

test('Gewechselt wird erst, wenn geladen ist und nichts mehr nachkommt', async () => {
  let da = false; const p = gesetzt({}, pause(60), { ruhe: 60, Beobachter: Mo }).then(() => { da = true; });
  await pause(90); assert.equal(da, false); Mo.melden(); await pause(35); assert.equal(da, false); await p; assert.equal(da, true);
});
test('Langsames Netz hält nicht auf', async () => { const t = Date.now(); await gesetzt({}, new Promise(() => {}), { laengstens: 80, Beobachter: Mo }); assert.ok(Date.now() - t < 400); });
test('Keine Karte gleitet oder springt mehr herein', () => {
  for (const f of ['styles/effekte.css', 'styles/rahmen.css', 'bereiche/start/start.css']) assert.doesNotMatch(lies(f), /\.ansicht[^{,]*\{[^}]*(animation|transform|transition):(?! none)/, f);
});
