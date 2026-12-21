// Jensi: Fragen finden die passenden Themen, Stimme wird sinnvoll gewählt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { themen, finde, stimmeWaehlen, sauber } from '../src/renderer/bereiche/jensi/wissen.js';
const T = themen({ geh: () => {}, neu: () => {} });

test('Fragen → Themen', () => {
  assert.equal(finde(T, 'Wie verschicke ich eine Rechnung per Post?')[0].id, 'post');
  assert.equal(finde(T, 'Kontoauszug von der Sparkasse einlesen')[0].id, 'bank');
  assert.equal(finde(T, 'Wo stelle ich meinen Stundensatz ein?')[0].id, 'saetze');
  assert.equal(finde(T, 'Kunde zahlt nicht, Mahnung')[0].id, 'mahnung');
  assert.equal(finde(T, 'Unterlagen für den Steuerberater')[0].id, 'stb');
  assert.deepEqual(finde(T, ''), []);
  assert.ok(T.every(t => t.schritte.length && t.antwort && t.keys.length));
});
test('Stimme und Text', () => {
  const V = [{ name: 'Microsoft Hedda', lang: 'de-DE' }, { name: 'Microsoft Katja Online (Natural)', lang: 'de-DE' }, { name: 'Microsoft Zira', lang: 'en-US' }];
  assert.equal(stimmeWaehlen(V).name, 'Microsoft Katja Online (Natural)');
  assert.equal(stimmeWaehlen(V, 'Microsoft Hedda').name, 'Microsoft Hedda');
  assert.equal(stimmeWaehlen([{ name: 'X', lang: 'en' }]), null);
  assert.equal(sauber('<b>Hallo</b> → du 👋'), 'Hallo du');
});
test('Jensi kennt die neuen Funktionen', () => {
  assert.equal(finde(T, 'Wo stelle ich meine Branche und Rechtsform ein?')[0].id, 'betrieb');
  assert.equal(finde(T, 'Wie scanne ich einen Beleg?')[0].id, 'scannen');
  assert.equal(finde(T, 'Kann ich einen Podcast hören?')[0].id, 'medien');
  assert.equal(finde(T, 'Andere Vorlage für das Layout')[0].id, 'layoutkatalog');
});
test('Jensi kennt den Rechner', () => { assert.equal(finde(T, 'Wo ist der Taschenrechner?')[0].id, 'rechner'); });
test('Jensi kennt die Stimme', () => { assert.equal(finde(T, 'Jensi klingt blechern, andere Stimme')[0].id, 'stimme'); });
test('Jensi kennt die Privatsphäre', () => { assert.equal(finde(T, 'Warum verschwimmen die Beträge?')[0].id, 'privat'); });
test('Jensi kennt den Umzug', () => { assert.equal(finde(T, 'Wie bekomme ich Kontor auf meinen Mac?')[0].id, 'umzug'); });
