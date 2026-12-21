import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rechne, zeige } from '../src/renderer/kern/rechner.js';
test('Rechner: Punkt vor Strich, Komma, Klammern, Prozent, Fehler', () => {
  assert.equal(rechne('2+3×4'), 14); assert.equal(rechne('12,5÷2'), 6.25); assert.equal(rechne('(2+3)*4'), 20);
  assert.equal(rechne('200×19%'), 38); assert.equal(rechne('1.000,50+1'), 1001.5); assert.equal(rechne('−5+2'), -3);
  assert.equal(rechne('0,1+0,2'), 0.3);
  assert.throws(() => rechne('5÷0')); assert.throws(() => rechne('2+'));  assert.throws(() => rechne('alert(1)'));
  assert.equal(zeige(1234.5), '1.234,5');
});
