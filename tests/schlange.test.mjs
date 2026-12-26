import test from 'node:test'; import assert from 'node:assert/strict';
import { wegpunkte, kurve, sichtAn } from '../src/renderer/kern/schlange.js';
const kn = [300, 740, 820, 900, 1045].map((left, i) => ({ left, top: 4, width: i ? 70 : 400, height: 32 }));
test('Schlange: geschlossener, gleichmäßiger Weg oben an allen Knöpfen vorbei und bis nach unten, immer im Fenster', () => {
  for (const [b, h, l, r] of [[1500, 900, 264, 1105], [960, 700, 72, 960]]) {
    const w = kurve(wegpunkte(kn.filter(k => k.left + k.width < b), { left: l, right: r }, b, h));
    for (let i = 0; i < w.length; i++) { const a = w[i], c = w[(i + 1) % w.length]; assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1]) <= 9.5); assert.ok(a[0] > -30 && a[0] < b + 30 && a[1] > -20 && a[1] < h + 20); }
    assert.ok(w.some(p => p[1] < 40 && Math.abs(p[0] - 855) < 60)); assert.ok(w.some(p => p[1] > h * .82));
  }
});
test('Schlange: in der Lücke hell, hinter Glas nur Schimmer, nie so hell, dass sie das Lesen stört', () => {
  assert.equal(sichtAn(false, 0), 1); let hell = 0; for (let s = 0; s < 4000; s += 10) { const v = sichtAn(true, s); assert.ok(v >= .13 && v <= .45); hell = Math.max(hell, v); } assert.ok(hell > .4);
});
