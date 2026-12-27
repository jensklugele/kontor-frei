// Tabellen für Excel und DATEV schreiben: eine Stelle für alle. Semikolon, UTF-8 mit Kennung, Dezimalkomma kommt fertig herein.
/* Texte, die mit = + @ (oder einem Minus ohne Zahl) beginnen, würde Excel als Formel ausführen. Namen und Verwendungszwecke stammen aber von
   Fremden. Sie bekommen deshalb einen Apostroph davor. Zahlen wie -50,00 bleiben Zahlen. */
export const sicher = v => { const s = String(v ?? ''); return /^[=+@\t\r]/.test(s) || (/^-/.test(s) && !/^-\d{1,3}(\.?\d{3})*(,\d+)?$/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) ? "'" + s : s; };
export const feld = (v, immer = false) => { const s = sicher(v); return immer || /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const tabelle = (zeilen, { immer = false } = {}) => '\uFEFF' + zeilen.map(z => z.map(v => feld(v, immer)).join(';')).join('\r\n');
