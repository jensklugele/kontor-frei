// Gerätesignatur: was entsteht wo, was bleibt beim Umbenennen, was steht im Protokoll – gegen die echte Datenbank im Programm
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as G from '../src/renderer/kern/geraet.js';
const rq = createRequire(import.meta.url), { oeffneLokal } = rq('../src/main/daten/lokal.js'), { migrieren } = rq('../src/main/daten/migrationen.js');
const MIG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

test('Signatur: Windows angelegt, am Mac ohne Internet bearbeitet; Altes bekommt kein „erstellt“', async () => {
  const d = await oeffneLokal(); await migrieren(d, { ordner: MIG, version: 'test' });
  let netz = true; const q = async (sql, w) => d.abfrage(sql, await G.zeichnen(sql, w, { lesen: d.abfrage, offline: async () => !netz }));
  const SP = "select rechnung.speichern('rechnungen', $1, $2::jsonb)", doc = async nr => (await d.abfrage('select doc from rechnung.rechnungen where nr=$1', [nr]))[0].doc;
  await d.abfrage(SP, ['ALT', JSON.stringify({ nr: 'ALT', status: 'entwurf' })]);
  G.plattformSetzen(''); const w = ['X', '{}']; assert.equal(await G.zeichnen(SP, w, {}), w, 'unbekannter Rechner: keine geratene Signatur');
  G.plattformSetzen('win32');
  await q(SP, ['E-1', JSON.stringify({ nr: 'E-1', status: 'entwurf' })]); let g = (await doc('E-1')).geraet; assert.equal(g.erstellt.name, 'Windows-PC'); assert.equal(g.zuletzt, undefined);
  G.plattformSetzen('darwin'); netz = false;
  await q(SP, ['E-1', JSON.stringify({ nr: 'E-1', status: 'entwurf', betreff: 'neu' })]); g = (await doc('E-1')).geraet;
  assert.equal(g.erstellt.name, 'Windows-PC'); assert.equal(g.zuletzt.name, 'Mac'); assert.equal(g.zuletzt.offline, true);
  await q(SP, ['ALT', JSON.stringify({ nr: 'ALT', status: 'entwurf' })]); g = (await doc('ALT')).geraet; assert.equal(g.erstellt, undefined); assert.equal(g.zuletzt.art, 'mac');
  assert.doesNotMatch(G.zeilen({ geraet: g }), /Erstellt/);
  await q("select rechnung.speichern('kunden', $1, $2::jsonb)", ['7', JSON.stringify({ kdnr: '7', name: 'Muster' })]); assert.equal((await d.abfrage("select doc from rechnung.kunden where kdnr='7'"))[0].doc.geraet.erstellt.art, 'mac');
  await q('insert into rechnung.spickzettel (text, kdnr, kunde, objekt, material, quelle) values ($1,$2,$3,$4,$5,$6) returning id', ['T', null, '', '', null, 'diktat']);
  assert.equal((await d.abfrage('select quelle from rechnung.spickzettel'))[0].quelle, 'diktat · Mac (ohne Internet)');
  await q('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Test', 'E-1', '{"a":1}']); assert.deepEqual((await d.abfrage("select details from rechnung.protokoll where aktion='Test'"))[0].details, { a: 1, geraet: 'Mac' });
  await d.schliessen();
});
test('Signatur stört das Speichern nie und Fremdes wird entschärft', async () => {
  G.plattformSetzen('win32'); const w = ['1', 'kein json'];
  assert.equal(await G.zeichnen("select rechnung.speichern('kunden', $1, $2::jsonb)", w, { lesen: async () => { throw new Error('weg'); } }), w);
  assert.doesNotMatch(G.siegel({ art: 'win', name: '<img src=x>' }), /<img/); assert.equal(G.siegel(null), '');
});
