import test from 'node:test'; import assert from 'node:assert/strict';
const klasse = { toggle() {} };
globalThis.document = { documentElement: { classList: klasse }, querySelectorAll: () => [], getElementById: () => null, dispatchEvent() {}, addEventListener() {} };
globalThis.CustomEvent ||= class { constructor(n) { this.type = n; } };
const S = await import('../src/renderer/kern/sicht.js');
test('Brutto erst nach Rückfrage, Netto sofort', async () => {
  let n = 0; const nein = async () => { n++; return false; }, ja = async () => { n++; return true; };
  S.sichtSetzen('netto'); await S.umschalten('brutto', nein); assert.equal(S.sicht(), 'netto', 'Abbrechen lässt Netto stehen');
  await S.umschalten('brutto', ja); assert.equal(S.sicht(), 'brutto'); assert.equal(n, 2);
  await S.umschalten('brutto', nein); assert.equal(S.sicht(), 'brutto'); assert.equal(n, 2, 'schon in Brutto: keine Frage');
  await S.umschalten('netto', nein); assert.equal(S.sicht(), 'netto'); assert.equal(n, 2, 'zurück auf Netto ohne Frage');
});
test('Doppelklick öffnet nur eine Frage', async () => {
  let n = 0, los; const warte = () => { n++; return new Promise(r => { los = r; }); };
  const a = S.umschalten('brutto', warte), b = S.umschalten('brutto', warte); await b; los(true); await a; assert.equal(n, 1); assert.equal(S.sicht(), 'brutto');
});
