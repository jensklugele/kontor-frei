/* Kontor – Medien-Kachel: YouTube-Suche (ohne Konto, ohne API-Schlüssel) und Podcasts (Suche + RSS-Feed).
   Läuft im Hauptprozess, damit die Oberfläche keine fremden Seiten direkt abfragen muss. Nur Lesen, nichts wird gesendet außer dem Suchbegriff. */
'use strict';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36';
const ID = /^[A-Za-z0-9_-]{11}$/;

async function holen(url, { json = false, timeout = 12000 } = {}) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ac.signal, redirect: 'follow', headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE,de;q=0.9', Cookie: 'CONSENT=YES+1; SOCS=CAI' } });
    if (!r.ok) throw new Error('Antwort ' + r.status);
    return json ? r.json() : r.text();
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'Keine Antwort – Internet prüfen.' : 'Abruf nicht möglich: ' + e.message); }
  finally { clearTimeout(t); }
}

/* aus dem ytInitialData-Block alle videoRenderer einsammeln */
function videosAus(html) {
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s); if (!m) return [];
  const aus = [];
  JSON.parse(m[1], (k, v) => {
    if (k === 'videoRenderer' && v && ID.test(v.videoId || '')) {
      aus.push({ id: v.videoId, titel: (v.title && v.title.runs && v.title.runs.map(x => x.text).join('')) || '', kanal: (v.ownerText && v.ownerText.runs && v.ownerText.runs[0].text) || '',
        dauer: (v.lengthText && v.lengthText.simpleText) || 'Live', bild: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg` });
    }
    return v;
  });
  const ges = new Set(); return aus.filter(x => !ges.has(x.id) && ges.add(x.id)).slice(0, 18);
}

async function videoSuche(begriff) {
  const q = String(begriff || '').trim().slice(0, 200); if (!q) return [];
  const link = q.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/); if (link) return [{ id: link[1], titel: 'Video aus Link', kanal: '', dauer: '', bild: `https://i.ytimg.com/vi/${link[1]}/mqdefault.jpg` }];
  return videosAus(await holen('https://www.youtube.com/results?hl=de&gl=DE&search_query=' + encodeURIComponent(q)));
}

async function podcastSuche(begriff) {
  const q = String(begriff || '').trim().slice(0, 200); if (!q) return [];
  if (/^https:\/\//i.test(q)) return [{ name: 'Eigener Feed', autor: q.replace(/^https:\/\//, '').split('/')[0], feed: q, bild: '' }];
  const j = await holen('https://itunes.apple.com/search?media=podcast&country=DE&limit=15&term=' + encodeURIComponent(q), { json: true });
  return (j.results || []).filter(r => /^https:\/\//.test(r.feedUrl || '')).map(r => ({ name: r.collectionName, autor: r.artistName, feed: r.feedUrl, bild: /^https:/.test(r.artworkUrl100 || '') ? r.artworkUrl100 : '' }));
}

const entit = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, '').trim();
function folgenAus(xml) {
  const bildKanal = (xml.match(/<itunes:image[^>]*href="(https:[^"]+)"/) || [])[1] || '';
  const name = entit((xml.match(/<channel>[\s\S]*?<title>([\s\S]*?)<\/title>/) || [])[1]);
  const folgen = [];
  for (const it of xml.split(/<item[\s>]/).slice(1, 41)) {
    const url = (it.match(/<enclosure[^>]*url="(https:[^"]+)"/) || [])[1]; if (!url) continue;
    folgen.push({ titel: entit((it.match(/<title>([\s\S]*?)<\/title>/) || [])[1]), datum: entit((it.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]),
      dauer: entit((it.match(/<itunes:duration>([\s\S]*?)<\/itunes:duration>/) || [])[1]), url: url.replace(/&amp;/g, '&'), bild: (it.match(/<itunes:image[^>]*href="(https:[^"]+)"/) || [])[1] || bildKanal });
  }
  return { name, bild: bildKanal, folgen };
}
async function podcastFolgen(feed) {
  if (!/^https:\/\//i.test(String(feed || ''))) throw new Error('Nur https-Feeds.');
  return folgenAus(await holen(feed, { timeout: 15000 }));
}

module.exports = { videoSuche, podcastSuche, podcastFolgen, videosAus, folgenAus };
