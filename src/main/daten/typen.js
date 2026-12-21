'use strict';
/* Gleiche Datentypen wie im bisherigen Kontor: Zahlen als Zahl, Zeitangaben als Text (keine Zeitzonen-Umrechnung). */
const NUMERIC = 1700, INT8 = 20, TIMESTAMPTZ = 1184, TIMESTAMP = 1114, DATE = 1082;
const zahl = v => (v === null ? null : parseFloat(v));
const ganz = v => (v === null ? null : Number(v));
const text = v => v;
module.exports = { NUMERIC, INT8, TIMESTAMPTZ, TIMESTAMP, DATE, PARSER: { [NUMERIC]: zahl, [INT8]: ganz, [TIMESTAMPTZ]: text, [TIMESTAMP]: text, [DATE]: text } };
