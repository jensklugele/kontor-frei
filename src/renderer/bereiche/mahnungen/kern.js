// Mahnwesen – Rechenteil (ohne Oberfläche), 1:1 aus Kontor 2.2.4 übernommen.
// Drei Stufen: Zahlungserinnerung → 1. Mahnung → Letzte Mahnung. Nichts wird automatisch verschickt.
export const STUFEN = [null, { t: 'Zahlungserinnerung', k: 'Erinnerung' }, { t: '1. Mahnung', k: '1. Mahnung' }, { t: 'Letzte Mahnung', k: 'Letzte Mahnung' }];

const r2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
export const eur = v => (v == null || isNaN(v) ? '' : r2(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €');
export const dmy = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}.${m}.${y}`; };
export const heute = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const plusTage = (iso, n) => { const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };
export const tageZwischen = (a, b) => Math.round((new Date(String(b).slice(0, 10) + 'T12:00:00Z') - new Date(String(a).slice(0, 10) + 'T12:00:00Z')) / 864e5);

export const einstellungen = (firma = {}) => ({ frist: Number(firma.mahnFrist || 7), geb2: Number(firma.mahnGeb2 || 0), geb3: Number(firma.mahnGeb3 || 0) });
export const gebuehrFuer = (st, m) => (st === 2 ? m.geb2 : st === 3 ? m.geb3 : 0);
const zielTage = (I, firma) => Number(I.tage || (firma && firma.zahlungszielTage) || 14);
export const faelligAm = (I, firma) => I.faellig || plusTage(I.datum, zielTage(I, firma));
export const mahnungen = I => (Array.isArray(I.mahnungen) ? I.mahnungen : []);
export const offenFaehig = I => !!I && ['offen', 'versendet'].includes(I.status) && I.art !== 'storno' && !!I.datum;
export const naechsteStufe = I => Math.min(3, mahnungen(I).length + 1);
export const istUeberfaellig = (I, firma, h = heute()) => offenFaehig(I) && faelligAm(I, firma) < h;

/* Abschlagsrechnung: fällig sind nur die Monatsraten bis heute, nicht der Jahresbetrag. c = Ergebnis des Rechenkerns (brutto, abschlag).
   schon = gebuchte Abschläge und Teilzahlungen. Die Summe bleibt ein Vorschlag, den man im Mahndialog anpassen kann. */
const plusMonate = (iso, n) => { const [j, m, t] = String(iso).slice(0, 10).split('-').map(Number); const e = new Date(Date.UTC(j, m - 1 + n + 1, 0, 12)); e.setUTCDate(Math.min(t, e.getUTCDate())); return e.toISOString().slice(0, 10); };
export function raten(I, firma, c, h = heute(), schon = 0) {
  const erste = faelligAm(I, firma), rate = Number(c.abschlag) || r2(c.brutto / 12); let n = 0;
  while (n < 12 && plusMonate(erste, n) < h) n++;
  return { anzahl: n, rate, erste, summe: Math.max(0, r2((n >= 12 ? c.brutto : rate * n) - schon)) };
}

/* A: überfällige Rechnungen, B: Jahres-/Abschlagsrechnungen (Zahlungen selbst prüfen) – nach Fälligkeit sortiert */
export function ueberfaellig(liste, firma, h = heute()) {
  const A = [], B = [];
  for (const I of liste) { if (!offenFaehig(I)) continue; if (faelligAm(I, firma) >= h) continue; (I.abschlag ? B : A).push(I); }
  const s = (a, b) => (faelligAm(a, firma) < faelligAm(b, firma) ? -1 : 1);
  return { A: A.sort(s), B: B.sort(s) };
}
export function gebuehren(I, dazu) { let g = 0; mahnungen(I).forEach(m => { g += Number(m.gebuehr || 0); }); if (dazu) g += Number(dazu || 0); return g; }
export const anrede = kunde => (kunde && kunde.anrede) || 'Sehr geehrte Damen und Herren,';
export const mahnName = (I, st) => (st === 1 ? 'Zahlungserinnerung_' : st === 2 ? 'Mahnung_' : 'Letzte_Mahnung_') + I.nr + '.pdf';

/* Texte für Schreiben und E-Mail. brutto = Rechnungsbetrag (aus dem Rechenkern) */
export function texte(I, st, frist, geb, { firma = {}, kunde = {}, brutto, rate = null, schon = 0 }) {
  const f = firma; const gesamt = brutto + gebuehren(I) + geb; const vorher = mahnungen(I); const letzte = vorher[vorher.length - 1];
  const iban = f.iban ? (' (IBAN ' + f.iban + (f.bank ? ', ' + f.bank : '') + ')') : '';
  const ref = 'Rechnung Nr. ' + I.nr + ' vom ' + dmy(I.datum) + (I.objekt ? ' – ' + I.objekt : '');
  const gebT = geb > 0 ? ' Für diese Mahnung berechnen wir eine Mahngebühr von ' + eur(geb) + '.' : '';
  const fa = faelligAm(I, f);
  let b, p;
  if (st === 1) {
    b = 'Zahlungserinnerung zu Rechnung ' + I.nr;
    p = ['sicher ist es Ihrer Aufmerksamkeit entgangen: Für unsere ' + ref + ' über ' + eur(brutto) + ' konnten wir bis heute keinen Zahlungseingang feststellen. Die Rechnung war am ' + dmy(fa) + ' fällig.',
      'Wir bitten Sie, den Betrag bis zum ' + dmy(frist) + ' auf unser Konto' + iban + ' zu überweisen. Bitte geben Sie als Verwendungszweck die Rechnungsnummer ' + I.nr + ' an.',
      'Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.'];
  } else if (st === 2) {
    b = 'Mahnung zu Rechnung ' + I.nr;
    p = ['leider ist der Betrag aus unserer ' + ref + ' über ' + eur(brutto) + ' trotz ' + (letzte ? 'unserer Zahlungserinnerung vom ' + dmy(letzte.am) : 'Fälligkeit am ' + dmy(fa)) + ' bisher nicht bei uns eingegangen.',
      'Wir fordern Sie auf, den offenen Betrag von ' + eur(gesamt) + ' bis spätestens ' + dmy(frist) + ' auf unser Konto' + iban + ' zu überweisen.' + gebT,
      'Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.'];
  } else {
    b = 'Letzte Mahnung zu Rechnung ' + I.nr;
    p = ['trotz ' + (vorher.length ? 'unserer Schreiben vom ' + vorher.map(m => dmy(m.am)).join(' und ') : 'Fälligkeit am ' + dmy(fa)) + ' ist der Betrag aus unserer ' + ref + ' weiterhin offen.',
      'Wir fordern Sie letztmalig auf, den offenen Betrag von ' + eur(gesamt) + ' bis spätestens ' + dmy(frist) + ' auf unser Konto' + iban + ' zu überweisen.' + gebT,
      'Sollte der Betrag bis zu diesem Datum nicht bei uns eingegangen sein, werden wir ohne weitere Ankündigung das gerichtliche Mahnverfahren einleiten. Die dadurch entstehenden Kosten gehen zu Ihren Lasten.'];
  }
  if (rate) {   // Abschlagsrechnung: es geht um offene Monatsraten (brutto = offene Summe)
    const summe = 'monatliche Abschläge von zusammen ' + eur(brutto);
    p[0] = st === 1 ? 'zu unserer ' + ref + ' sind monatliche Abschläge von je ' + eur(rate) + ' vereinbart. Davon konnten wir bis heute ' + eur(brutto) + ' nicht als Zahlungseingang feststellen.'
      : st === 2 ? 'zu unserer ' + ref + ' sind ' + summe + ' trotz ' + (letzte ? 'unserer Zahlungserinnerung vom ' + dmy(letzte.am) : 'Fälligkeit') + ' bisher nicht bei uns eingegangen.'
      : 'zu unserer ' + ref + ' sind ' + summe + ' trotz ' + (vorher.length ? 'unserer Schreiben vom ' + vorher.map(m => dmy(m.am)).join(' und ') : 'Fälligkeit') + ' weiterhin offen.';
  }
  if (schon > 0 && !rate) p[0] += ' Ihre Teilzahlung von ' + eur(schon) + ' ist dabei schon abgezogen.';
  return {
    betreff: b + (f.name ? ' – ' + f.name : ''), absaetze: p, gesamt,
    mail: anrede(kunde) + '\n\n' + p.join('\n\n') + '\n\nDie Rechnung und das Schreiben finden Sie im Anhang.\n\nMit freundlichen Grüßen\n' + (f.inhaber || f.name || '')
  };
}

/* Neuer Eintrag für doc.mahnungen */
export const eintrag = (st, frist, geb, versand, an, am = heute(), betrag = null) => ({ stufe: st, am, frist, gebuehr: geb, versand, an: an || '', ...(betrag != null ? { betrag } : {}) });
