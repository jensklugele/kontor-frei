// Räumliches Kontor-Zeichen: Schmuck, der nie stört.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lies = p => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
const q = lies('kern/zeichen3d.js');

test('Drehung: „dreh“ läuft rund ohne Sprung, „sanft“ und „start“ enden wieder vorn', async () => {
  const code = q.slice(q.indexOf('const weich'), q.indexOf('let G = null')).replace('export ', '');
  const winkel = new Function(code + 'return winkel;')();
  const rund = a => Math.hypot(Math.sin(a), Math.cos(a) - 1);
  for (const art of ['dreh', 'sanft', 'start']) for (let s = 0; s < 60; s += 1 / 30) {
    const d = winkel(art, s + 1 / 30) - winkel(art, s); assert.ok(Math.hypot(Math.sin(d), 1 - Math.cos(d)) < .3, art + ' springt bei ' + s.toFixed(2));
  }
  assert.ok(rund(winkel('start', 2.4)) < .01); assert.ok(rund(winkel('dreh', 9)) < .01);
});
test('Das gewohnte Bild bleibt als Ersatz, geladen wird nur nebenbei', () => {
  assert.match(q, /k3d-ersatz/); assert.match(q, /KHR_parallel_shader_compile/);
  for (const f of ['kern/app.js', 'kern/effekte.js', 'bereiche/einstellungen/index.js']) { assert.doesNotMatch(lies(f), /^import .*zeichen3d/m, f); assert.match(lies(f), /import\('[./]*(kern\/)?zeichen3d\.js'\)/, f); }
});
test('Fläche ist immer quadratisch (neue Leinwände sind 300 × 150)', () => { assert.match(q, /p\.cv\.width !== n \|\| p\.cv\.height !== n/); });
