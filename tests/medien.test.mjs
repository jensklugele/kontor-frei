import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { folgenAus, videosAus } = createRequire(import.meta.url)('../src/main/medien.js');
test('Podcast-Feed: Folgen mit https-Datei, Entitäten aufgelöst, http verworfen', () => {
  const xml = `<rss><channel><title>Mein &amp; Podcast</title><itunes:image href="https://bild.example/k.jpg"/>
    <item><title><![CDATA[Folge 2 – Neu]]></title><pubDate>Tue, 15 Dec 2026 06:00:00 GMT</pubDate><enclosure url="https://cdn.example/2.mp3?a=1&amp;b=2" type="audio/mpeg"/></item>
    <item><title>Alt</title><enclosure url="http://unsicher.example/1.mp3"/></item></channel></rss>`;
  const r = folgenAus(xml);
  assert.equal(r.name, 'Mein & Podcast'); assert.equal(r.folgen.length, 1); assert.equal(r.folgen[0].url, 'https://cdn.example/2.mp3?a=1&b=2'); assert.equal(r.folgen[0].bild, 'https://bild.example/k.jpg');
});
test('YouTube-Ergebnisse: nur gültige IDs, keine Doppelten', () => {
  const d = { a: [{ videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'Titel' }] }, lengthText: { simpleText: '1:00' } } }, { videoRenderer: { videoId: 'abcdefghijk' } }, { videoRenderer: { videoId: 'kaputt"<x' } }] };
  const v = videosAus(`<script>var ytInitialData = ${JSON.stringify(d)};</script>`);
  assert.equal(v.length, 1); assert.equal(v[0].titel, 'Titel'); assert.match(v[0].bild, /^https:\/\/i\.ytimg\.com\/vi\/abcdefghijk\//);
});
