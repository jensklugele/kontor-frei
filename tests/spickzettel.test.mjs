// Spickzettel: Stichwort-Erkennung im Diktat, Material aus dem Text, Tabelle mit Abhaken beim Festschreiben.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { stichwort, materialAus } from '../src/renderer/kern/spickzettel-daten.js';

const require = createRequire(import.meta.url);
const { oeffne, migrieren } = require('../src/main/daten/index.js');
const ORDNER = path.resolve(import.meta.dirname, '../db/migrations');

test('Stichwort: Spickzettel, Entwurf, beides, ohne', () => {
  const t = 'Pflegestraße 22, heute bei Frau Schmidt, Armatur getauscht, Material 38 Euro';
  assert.deepEqual(stichwort('Spickzettel ' + t), { spick: true, entwurf: false, rest: t });
  assert.deepEqual(stichwort('Spickzettel: ' + t), { spick: true, entwurf: false, rest: t });
  assert.deepEqual(stichwort('Spick Zettel ' + t), { spick: true, entwurf: false, rest: t });
  assert.deepEqual(stichwort('Spickzettel und Entwurf, ' + t), { spick: true, entwurf: true, rest: t });
  assert.deepEqual(stichwort('Entwurf und Spickzettel ' + t), { spick: true, entwurf: true, rest: t });
  assert.deepEqual(stichwort('Entwurf ' + t), { spick: false, entwurf: true, rest: t });
  assert.deepEqual(stichwort(t), { spick: false, entwurf: true, rest: t });
  assert.deepEqual(stichwort(t, 'spick'), { spick: true, entwurf: false, rest: t });
  // „Rechnung an …“ bleibt Teil des Textes (die Diktat-Erkennung braucht es)
  assert.equal(stichwort('Rechnung an Muster, Steckdose 25 Euro').rest, 'Rechnung an Muster, Steckdose 25 Euro');
});

test('Material aus dem Text', () => {
  assert.equal(materialAus('Armatur getauscht, Materialkosten 38,50 Euro'), 38.5);
  assert.equal(materialAus('Material 12 €'), 12);
  assert.equal(materialAus('Steckdose 25 Euro'), null);
});

test('Tabelle spickzettel: anlegen, mit Entwurf verbinden, beim Festschreiben erledigt', async () => {
  const db = await oeffne({ art: 'lokal' });
  const b = await migrieren(db, { ordner: ORDNER, version: 'test' });
  assert.equal(b.fehler, null);
  const id = (await db.abfrage("insert into rechnung.spickzettel (text, kunde, material) values ('Armatur getauscht', 'Frau Schmidt', 38) returning id"))[0].id;
  await db.abfrage('update rechnung.spickzettel set rechnung_nr = $2 where id = any($1::bigint[]) and erledigt_am is null', [[Number(id)], 'E-123']);
  await db.abfrage(`update rechnung.spickzettel set erledigt_am = now(), rechnung_nr = $3
      where erledigt_am is null and (id = any($1::bigint[]) or (rechnung_nr is not null and rechnung_nr in ($2, $3)))`, [[], 'E-123', '2026-0815']);
  const z = (await db.abfrage('select rechnung_nr, erledigt_am from rechnung.spickzettel where id = $1', [id]))[0];
  assert.equal(z.rechnung_nr, '2026-0815'); assert.ok(z.erledigt_am);
  await db.abfrage('update rechnung.spickzettel set erledigt_am = case when $2::boolean then now() else null end where id = $1', [id, false]);
  assert.equal((await db.abfrage('select erledigt_am from rechnung.spickzettel where id = $1', [id]))[0].erledigt_am, null);
  await db.schliessen();
});
