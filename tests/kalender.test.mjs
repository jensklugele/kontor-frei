// Kalender: Ostern, Feiertage Sachsen, Buß- und Bettag, Advent; Wetter-Zusammenfassung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ostern, besondereTage } from '../src/renderer/bereiche/start/kalender.js';
const require = createRequire(import.meta.url);
const { zusammenfassen } = require('../src/main/wetter.js');
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

test('Feiertage', () => {
  assert.equal(iso(ostern(2026)), '2026-04-05'); assert.equal(iso(ostern(2027)), '2027-03-28');
  const B = besondereTage(2026); const frei = Object.entries(B).filter(([, v]) => v.some(x => x.frei)).map(([d]) => d).sort();
  assert.deepEqual(frei, ['2026-01-01', '2026-04-03', '2026-04-06', '2026-05-01', '2026-05-14', '2026-05-25', '2026-10-03', '2026-10-31', '2026-11-18', '2026-12-25', '2026-12-26']);
  assert.equal(B['2026-11-29'][0].n, '1. Advent'); assert.equal(B['2026-12-20'][0].n, '4. Advent');
  assert.equal(besondereTage(2022)['2022-11-27'][0].n, '1. Advent');
});
test('Wetter je Tag', () => {
  const T = zusammenfassen([{ timestamp: '2026-12-18T09:00:00+01:00', temperature: 2.4, precipitation: 0.2, icon: 'cloudy' }, { timestamp: '2026-12-18T13:00:00+01:00', temperature: 5.6, precipitation: 0.5, icon: 'rain' }, { timestamp: '2026-12-18T15:00:00+01:00', temperature: 4, icon: 'rain' }]);
  assert.deepEqual(T, [{ tag: '2026-12-18', min: 2, max: 6, regen: 0.7, symbol: 'rain' }]);
});

test('Termine je Tag: Feiertage nicht doppelt, gleiche Termine aus zwei Kalendern nur einmal, nach Uhrzeit', async () => {
  const { termineJeTag, besondereTage } = await import('../src/renderer/bereiche/start/kalender.js');
  const B = besondereTage(2026);
  const T = termineJeTag([
    { d: '2026-12-25', t: '1. Weihnachtsfeiertag', g: true }, { d: '2026-12-25', t: 'Essen bei Familie', z: '18:00' },
    { d: '2026-12-18', t: 'Zahnarzt', z: '10:30' }, { d: '2026-12-18', t: 'Zahnarzt', z: '10:30' }, { d: '2026-12-18', t: 'Objektbegehung', z: '08:00' }
  ], B);
  assert.deepEqual(T['2026-12-25'].map(t => t.t), ['Essen bei Familie']);
  assert.deepEqual(T['2026-12-18'].map(t => t.z + ' ' + t.t), ['08:00 Objektbegehung', '10:30 Zahnarzt']);
});
