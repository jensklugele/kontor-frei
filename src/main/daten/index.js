'use strict';
/* Datenzugriff – EINE Schnittstelle für alle Bereiche von Kontor.
   Jede Datenquelle liefert:
     art            'lokal' | 'server'
     nurLesen       true, wenn Schreiben gesperrt ist
     abfrage(sql, werte)  → Zeilen
     ausfuehren(skript)   mehrere Befehle ohne Werte
     transaktion(fn)      fn bekommt dieselbe Schnittstelle, alles oder nichts
     schliessen()  */
const { oeffneLokal } = require('./lokal');
const { oeffneServer } = require('./server');
const { migrieren } = require('./migrationen');
const einrichtung = require('./einrichtung');

async function oeffne(einstellung = {}) {
  if (einstellung.art === 'server') return oeffneServer(einstellung);
  return oeffneLokal(einstellung);
}
module.exports = { oeffne, migrieren, einrichtung };
