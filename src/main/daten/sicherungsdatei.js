'use strict';
/* Kontor-Sicherungsdatei lesen (.json oder .json.gz, mit Hülle {kontor, daten} oder nur dem Datenteil). */
const zlib = require('zlib');
function sicherungLesen(buf) {
  let text;
  try { text = (buf[0] === 0x1f && buf[1] === 0x8b) ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8'); }
  catch (e) { throw new Error('Die Datei lässt sich nicht entpacken.'); }
  let j; try { j = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error('Die Datei ist keine Kontor-Sicherung (kein gültiges JSON).'); }
  const d = j && j.daten && j.daten.format ? j.daten : j;
  if (!d || d.format !== 'hms-rechnung-backup') throw new Error('Die Datei ist keine Kontor-Sicherung.');
  for (const t of ['kunden', 'bausteine', 'rechnungen', 'protokoll']) if (!Array.isArray(d[t])) throw new Error('In der Sicherung fehlt der Teil „' + t + '“.');
  return { daten: d, uebersicht: { erstellt: d.erstellt || j.erstellt || null, kunden: d.kunden.length, bausteine: d.bausteine.length, rechnungen: d.rechnungen.length, protokoll: d.protokoll.length } };
}
module.exports = { sicherungLesen };
