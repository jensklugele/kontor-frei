import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const lies = p => fs.readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
test('Drucken: gedruckt gilt erst nach dem Ja, Stornos zählen mit, nach dem Senden geht das PDF von selbst auf', () => {
  const q = lies('bereiche/rechnungen/index.js');
  assert.match(q, /druckFehlt && await frage\('Ist sie ausgedruckt\?'/); assert.match(q, /const druckFehlt = !!inv\.versendetAm && inv\.status !== 'storniert'/);
  assert.doesNotMatch(q.slice(q.indexOf('export function sammelOffen'), q.indexOf('export async function sammelDruckStart')), /storno'/);
  assert.match(q, /perEmail\(\{ nr, k \}\)\) \{ await einzeln\(el, await laden\(\), nr\); gleichDrucken\(el\)/); assert.match(lies('bereiche/rechnungen/editor.js'), /perEmail\(\{ E, k \}\)\) oeffnen\(E\.nr, true\)/);
});
test('Verwischen: auch Beträge ohne Eurozeichen und nachträglich gezeichnete', () => {
  const q = lies('kern/privat.js'); const G = eval(q.match(/const GELD = (\/.*\/);/)[1]);
  for (const t of ['155,50', '1.234,56 €', ' -12,00 ', '510 €']) assert.ok(G.test(t), t); for (const t of ['26.12.2026', '2027-1060', 'Zimmer 26']) assert.ok(!G.test(t), t);
  assert.match(q, /else if \(verwischt\) betraegeMarkieren\(true\)/);
});
