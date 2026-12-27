// Erfundene Firma für den Vorführmodus. Namen, Adressen und Beträge gibt es nicht, die Beträge sind mit Absicht maßlos.
export const HEXENFIRMA = {
  name: 'Besen & Kessel Hausbetreuung', inhaber: 'Walpurga Nebel', strasse: 'Hexentanzplatz 13', plz: '00000', ort: 'Blocksberg', tel: '0000 131313', email: 'post@beispiel.de', web: 'www.beispiel.de',
  steuernr: '000/000/00000', ustid: '', bank: 'Drachenhort-Bank', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', tage: 14, einleitung: 'für die ausgeführten Arbeiten berechne ich Ihnen wie folgt:', demo: true
};
const K = [
  ['Hausverwaltung Rabenstein GmbH', ['Krähenwinkel 7', 'Eulenstieg 12']], ['WEG Mondscheingasse 13', ['Mondscheingasse 13']], ['Grafschaft Nebelburg KG', ['Burgweg 1', 'Zugbrücke 2']], ['Frau Erna Zapfenstreich', ['Kürbisfeld 4']],
  ['Drachenzahn Immobilien AG', ['Schwefelallee 66', 'Feuergasse 9']], ['WEG Alte Mühle', ['Mühlengrund 3']], ['Herr Balduin Moosbart', ['Farnweg 21']], ['Kesselflicker Verwaltung GbR', ['Am Kupferkessel 5', 'Zunderplatz 8']],
  ['Stiftung Silberfaden', ['Spinnrad 10']], ['WEG Wolfsschlucht 2 bis 6', ['Wolfsschlucht 2']], ['Frau Kunigunde Krähenfuß', ['Hollerbusch 1']], ['Nachtigall & Uhu Hausverwaltung', ['Uhuhorst 17', 'Lerchenruh 3']]
];
const A = [['Hausmeisterdienst mit Eulenaufsicht', 'Std.', 1850], ['Treppenhaus fegen, fliegender Besen', 'Etage', 2400], ['Kesselwartung bei Vollmond', 'Einsatz', 7900], ['Spinnweben entfernen, denkmalgerecht', 'm²', 640],
  ['Winterdienst mit Drachenfeuer', 'Einsatz', 5200], ['Grünpflege Zaubergarten', 'Std.', 2150], ['Zugbrücke ölen', 'Stk.', 3300], ['Gespenster umsiedeln', 'Etage', 9800], ['An- und Abfahrt mit dem Besen', 'Stk.', 1313]];
const M = [['Kerzenleuchter, Bienenwachs', 'Stk.', 890], ['Kupferrohr für Hexenkessel', 'm', 415], ['Türschloss, sprechend', 'Stk.', 6700]];
const BETREFF = ['Kesselreparatur Dachgeschoss', 'Treppenhausreinigung', 'Zugbrücke klemmt', 'Hofbeleuchtung flackert', 'Grünpflege', 'Wartung vor Vollmond', 'Türschloss antwortet nicht', 'Spinnweben im Festsaal'];
/* Immer dieselbe Zahlenfolge, damit die Vorführung bei jedem Zauber gleich aussieht */
const wuerfel = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const tage = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export const hexenKunden = () => K.map(([name, objekte], i) => ({ kdnr: 'H-' + (101 + i), name, verwaltung: /GmbH|AG|KG|GbR|&/.test(name) ? name : '', strasse: objekte[0], plz: '00000', ort: 'Blocksberg', email: 'kunde' + (i + 1) + '@beispiel.de', telefon: '0000 13' + (100 + i), privat: /^(Frau|Herr)/.test(name), objekte, demo: true }));
export const hexenProdukte = () => [...A, ...M].map(([text, einheit, ep], i) => ({ id: 'h-' + i, text, einheit, ep, art: i < A.length ? 'arbeit' : 'material', demo: true }));
export function hexenRechnungen(heute = new Date()) {
  const z = wuerfel(1313), kunden = hexenKunden(), L = [], start = new Date(heute.getFullYear() - 1, 0, 9, 12), n = {}; let i = 0;
  const bau = (nr, d, status, betreff) => {
    const k = kunden[Math.floor(z() * kunden.length)], pos = [];
    for (let p = 0, m = 2 + Math.floor(z() * 3); p < m; p++) { const mat = z() > .72, q = mat ? M[Math.floor(z() * M.length)] : A[Math.floor(z() * A.length)]; pos.push({ text: q[0], menge: 1 + Math.floor(z() * 24), einheit: q[1], ep: q[2], material: mat, ...(mat ? {} : { art: 'arbeit' }), kategorie: mat ? 'Material' : 'Arbeit' }); }
    return { nr, jahr: d.getFullYear(), datum: iso(d), von: iso(tage(d, -2)), bis: iso(tage(d, -1)), kdnr: k.kdnr, empfaenger: [k.name, k.strasse, k.plz + ' ' + k.ort], email: k.email, objekt: k.objekte[Math.floor(z() * k.objekte.length)], objektadresse: '',
      betreff: betreff || BETREFF[Math.floor(z() * BETREFF.length)], positionen: pos, status, art: 'einzelrechnung', abschlag: false, ustSatz: 19, tage: 14, einleitung: HEXENFIRMA.einleitung, hinweis: '', privatkunde: k.privat, demo: true,
      ...(status === 'bezahlt' || status === 'archiv' ? { bezahltAm: iso(tage(d, 4 + Math.floor(z() * 9))) } : {}) };
  };
  for (let d = start; d <= tage(heute, -1); d = tage(d, 4 + Math.floor(z() * 5)), i++) {
    const j = d.getFullYear(), alter = (heute - d) / 864e5; n[j] = (n[j] || 1300) + 1;
    L.push(bau(j + '-' + n[j], d, j < heute.getFullYear() ? 'archiv' : alter > 40 ? 'bezahlt' : alter > 16 ? (i % 3 ? 'bezahlt' : 'versendet') : 'versendet'));
  }
  ['Kronleuchter schwankt', 'Drachen im Heizungskeller', 'Besenparkplatz neu markieren'].forEach((b, k) => L.push(bau('E-HEXE-' + (k + 1), tage(heute, -k), 'entwurf', b)));
  return L;
}
/* Häuser fürs Kundenkonto. Die Punkte liegen rund um den Brocken im Wald, dort steht nichts davon. */
export function hexenHaeuser(heute = new Date()) {
  const j = heute.getFullYear() + 1, kunden = hexenKunden();
  return [[0, 'Krähenwinkel 7', 51.8042, 10.6121, 41000, 23500], [1, 'Mondscheingasse 13', 51.7951, 10.6248, 66600, 13130], [4, 'Schwefelallee 66', 51.8003, 10.6402, 98000, 45000], [7, 'Zunderplatz 8', 51.8101, 10.6305, 27500, 8800], [9, 'Wolfsschlucht 2', 51.7899, 10.6087, 73000, 31000]].map(([ki, titel, lat, lon, a, b], i) => {
    const k = kunden[ki], monat = a + b, grund = { kdnr: k.kdnr, objekt: titel, demo: true };
    return { akte: { id: 'hexe-' + (i + 1), kdnr: k.kdnr, doc: { titel, adresse: titel + ', 00000 Blocksberg', lat, lon, ansprechpartner: 'Gevatter Specht', telefon: '0000 1313', demo: true, punkte: [], vertrag: { vorhanden: true, mit: k.name, beginn: (j - 2) + '-05-01', laufzeit: 'unbefristet', monatNetto: monat, abrechnung: 'Jahresrechnung mit monatlichen Abschlägen', unterschrift: 'beide', winter: 'pauschal', winterText: 'im Preis enthalten', preisanpassung: 'ja', kuendigungMonate: 13, kuendigungText: '13 Monate zur Walpurgisnacht' } } },
      rechnung: { ...grund, nr: j + '-' + (1301 + i), jahr: j, datum: j + '-01-02', von: j + '-01-01', bis: j + '-12-31', empfaenger: [k.name, k.strasse, k.plz + ' ' + k.ort], email: k.email, objektadresse: '', betreff: 'Jahresrechnung für Hausbetreuung', positionen: [{ text: 'Hausmeisterdienst', menge: 12, einheit: 'Monat', ep: a }, { text: 'Treppenhausreinigung', menge: 12, einheit: 'Monat', ep: b }], status: 'entwurf', art: 'jahresrechnung', abschlag: true, ustSatz: 19, tage: 14, einleitung: HEXENFIRMA.einleitung, hinweis: '', privatkunde: false } };
  });
}
