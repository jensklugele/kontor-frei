// Sprechrechnen: gesprochene oder getippte Rechenaufgaben in Worten → Rechenausdruck. Ohne Internet, ohne KI-Dienst, feste Regeln.
// Beispiele: „zwölf mal fünfundfünfzig plus neunzehn Prozent“, „19 Prozent von 1.250“, „brutto von 840“, „3 Stunden à 55 Euro plus Anfahrt 45,50“.

const EINER = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };
const ZEHNER = { zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
const BESONDERS = { zehn: 10, elf: 11, zwoelf: 12, dreizehn: 13, vierzehn: 14, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, hundert: 100, tausend: 1000, halb: 0.5, halbe: 0.5, anderthalb: 1.5, eineinhalb: 1.5 };
const n = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

/* Zahlwort bis unter 1000 */
function unter1000(w) {
  if (w === '') return 0;
  if (w in BESONDERS && w !== 'tausend') return BESONDERS[w];
  if (w in EINER) return EINER[w];
  if (w in ZEHNER) return ZEHNER[w];
  const h = w.indexOf('hundert');
  if (h >= 0) { const vor = w.slice(0, h); const a = vor === '' ? 1 : EINER[vor]; const rest = unter1000(w.slice(h + 7)); return a == null || rest == null ? null : a * 100 + rest; }
  const u = w.indexOf('und');
  if (u > 0) { const e = EINER[w.slice(0, u)]; const z = ZEHNER[w.slice(u + 3)]; return e == null || z == null ? null : e + z; }
  return null;
}
/* ganzes Zahlwort, z. B. „zweitausenddreihundertfünfundvierzig“ */
export function zahlwort(wort) {
  const w = n(wort).replace(/[^a-z]/g, ''); if (!w) return null;
  if (w in BESONDERS && !['hundert', 'tausend'].includes(w)) return BESONDERS[w];
  const mio = w.match(/^(.*?)million(en)?(.*)$/);
  if (mio) { const a = mio[1] === '' || mio[1] === 'eine' ? 1 : zahlwort(mio[1]); const r = mio[3] ? zahlwort(mio[3]) : 0; return a == null || r == null ? null : a * 1e6 + r; }
  const t = w.indexOf('tausend');
  if (t >= 0) { const vor = w.slice(0, t); const a = vor === '' ? 1 : unter1000(vor); const r = unter1000(w.slice(t + 7)); return a == null || r == null ? null : a * 1000 + r; }
  return unter1000(w);
}

/* Satz → Rechenausdruck (mit × ÷ − und Komma, wie im Rechner) */
export function satzZuAusdruck(satz) {
  let s = ' ' + n(satz).replace(/€/g, ' ').replace(/(\d)\s*%/g, '$1 prozent ') + ' ';
  // feste Wendungen zuerst
  s = s.replace(/\b(plus|mit|zuzueglich|zzgl\.?)\s+(der\s+)?(mehrwertsteuer|mwst|umsatzsteuer|ust)\b/g, ' mwstplus ')
    .replace(/\b(ohne|abzueglich|minus|abzgl\.?)\s+(die\s+)?(mehrwertsteuer|mwst|umsatzsteuer|ust)\b/g, ' mwstminus ')
    .replace(/\bbrutto\s+(von|aus|zu)\b/g, ' bruttovon ').replace(/\bnetto\s+(von|aus|zu)\b/g, ' nettovon ')
    .replace(/\bprozent\s+(von|aus)\b/g, ' prozentvon ')
    .replace(/\b(geteilt|dividiert)\s+durch\b/g, ' ÷ ').replace(/\bmultipliziert\s+mit\b/g, ' × ').replace(/\bklammer\s+auf\b/g, ' ( ').replace(/\bklammer\s+zu\b/g, ' ) ')
    .replace(/\bkomma\b/g, ' komma ');
  const roh = s.split(/\s+/).filter(Boolean);
  const aus = []; let i = 0;
  const istZahl = t => /^\d[\d.]*(,\d+)?$/.test(t) || zahlwort(t) != null;
  const zahlLesen = () => { // Zahl inkl. „komma fünf“ / „12,50“ / „1.250“
    let t = roh[i++]; let v = /^\d/.test(t) ? t.replace(/\.(?=\d{3}(\D|$))/g, '') : String(zahlwort(t)).replace('.', ',');
    if (roh[i] === 'komma' && roh[i + 1] && istZahl(roh[i + 1])) { i++; const d = roh[i++]; v += ',' + (/^\d/.test(d) ? d : String(zahlwort(d))); }
    if (roh[i] === 'euro' && roh[i + 1] && istZahl(roh[i + 1]) && !/^(und|plus)$/.test(roh[i + 1])) { i++; const c = roh[i++]; const cv = /^\d/.test(c) ? c : String(zahlwort(c)); if (!v.includes(',')) v += ',' + cv.padStart(2, '0'); }
    return v;
  };
  while (i < roh.length) {
    const t = roh[i];
    if (istZahl(t)) { const z = zahlLesen(); if (aus.length && /[\d)]$/.test(aus[aus.length - 1])) aus.push('×'); aus.push(z); continue; }
    i++;
    if (['plus', 'und', '+', 'dazu'].includes(t)) aus.push('+');
    else if (['minus', 'weniger', '-', '−', 'abzueglich'].includes(t)) aus.push('−');
    else if (['mal', 'x', '*', '×', 'a', 'je', 'zu'].includes(t)) aus.push('×');
    else if (['durch', '/', '÷'].includes(t)) aus.push('÷');
    else if (t === '(' || t === ')') aus.push(t);
    else if (t === 'prozent') { // „… plus 19 Prozent“ gilt für alles davor
      if (aus.length >= 3 && /^[+−]$/.test(aus[aus.length - 2])) { const p = aus.pop(); const op = aus.pop(); const vor = aus.splice(0); aus.push('(', ...vor, ')', '×', `(1${op === '+' ? '+' : '−'}${p}%)`); } else aus.push('%'); }
    else if (t === 'prozentvon') aus.push('%', '×');
    else if (t === 'mwstplus' || t === 'mwstminus') {   // gilt für alles davor: „100 plus 50 plus Mehrwertsteuer“
      if (aus.some(x => /^[+−]$/.test(x)) && !aus.__netto) aus.unshift('('), aus.push(')'); aus.push(t === 'mwstplus' ? '×' : '÷', '1,19'); }
    else if (t === 'bruttovon') aus.push('1,19', '×');
    else if (t === 'nettovon') { aus.push('('); aus.__netto = (aus.__netto || 0) + 1; }
    // Füllwörter (was ist, rechne, bitte, euro, stunden …) werden übergangen
  }
  let a = aus.join(' ').replace(/\s+/g, ' ').trim();
  if (aus.__netto) a += ')'.repeat(aus.__netto) + ' ÷ 1,19';
  // „×“ am Ende oder doppelte Operatoren aufräumen
  return a.replace(/^[×÷+]\s*/, '').replace(/\s*[×÷+−]\s*$/, '').replace(/([×÷+−])\s+([×÷+])/g, '$2');
}

/* Übernahme-Ziel aus dem Satz: „übernimm das als Preis / in die Rechnung / Menge“ */
export function uebernahmeZiel(satz) {
  const s = n(satz); if (!/\b(uebernimm|uebernehmen|eintragen|trag(e)?\s.*\bein|setz(e)?)\b/.test(s)) return null;
  /* Es zählt, was hinter „als / in / bei“ steht, nicht die Stunden aus der Rechenaufgabe davor */
  const nach = [...s.matchAll(/\b(?:als|in|ins|bei)\s+([a-z ]+)/g)].map(m => m[1]).join(' '); const ort = /menge|anzahl|stueck|stunden|preis/.test(nach) ? nach : s;
  if (/\b(einzelpreis|preis|ep)\b/.test(ort)) return 'ep';
  if (/\b(menge|anzahl|stueck|stunden)\b/.test(ort)) return 'menge';
  return 'feld';
}
