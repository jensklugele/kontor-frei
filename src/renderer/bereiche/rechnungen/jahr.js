// Jahresrechnung: Umschalten der Rechnungsart setzt alles Nötige in einem Zug, Zurückschalten stellt den vorigen Stand wieder her.
// Rein rechnend, ohne Oberfläche. Der Rechenkern teilt Abschläge immer durch 12, daran ändert sich hier nichts.
const de = iso => String(iso || '').split('-').reverse().join('.');
export const monatsZeile = p => p && p.typ !== 'kommentar' && !p.prozent && /^monate?$/i.test(String(p.einheit || '').trim());

/* Monate im Zeitraum. ganz = beginnt am Ersten und endet am Monatsletzten */
export function monate(von, bis) {
  if (!/^\d{4}-\d\d-\d\d$/.test(von || '') || !/^\d{4}-\d\d-\d\d$/.test(bis || '') || bis < von) return { anzahl: 0, ganz: false };
  const [vj, vm, vt] = von.split('-').map(Number), [bj, bm, bt] = bis.split('-').map(Number);
  return { anzahl: (bj - vj) * 12 + bm - vm + 1, ganz: vt === 1 && bt === new Date(bj, bm, 0).getDate() };
}
/* Betreff und Einleitung einer Jahresrechnung. Sie ziehen mit Zeitraum und Abschlägen mit, solange sie niemand selbst ändert. */
export const jahrBetreff = E => `Jahresrechnung für Hausbetreuung${E.abschlag ? ' auf Abschlagsbasis' : ''}, Leistungszeitraum ${de(E.von)} bis ${de(E.bis)}`;
export function jahrEinleitung(E) {
  const m = monate(E.von, E.bis);
  return `für den Leistungszeitraum vom ${de(E.von)} bis ${de(E.bis)} berechnen wir Ihnen die vereinbarten Leistungen${m.ganz ? ` für ${m.anzahl} Monat${m.anzahl === 1 ? '' : 'e'}` : ''}. Die Einzelpreise gelten je Monat.${E.abschlag ? ' Der Jahresbetrag wird in 12 monatlichen Abschlägen gezahlt.' : ''}`;
}
const TAG = '\\d\\d\\.\\d\\d\\.\\d{4}';
const AUTO = {
  betreff: new RegExp(`^Jahresrechnung für Hausbetreuung( auf Abschlagsbasis)?, Leistungszeitraum ${TAG} bis ${TAG}$`),
  einleitung: new RegExp(`^für den Leistungszeitraum vom ${TAG} bis ${TAG} berechnen wir Ihnen die vereinbarten Leistungen( für \\d+ Monate?)?\\. Die Einzelpreise gelten je Monat\\.( Der Jahresbetrag wird in 12 monatlichen Abschlägen gezahlt\\.)?$`)
};
const automatisch = (E, f) => AUTO[f].test(String(E[f] || '').trim());

/* Welche Texte hat der Benutzer selbst geschrieben? (leer, Vorgaben aus den Einstellungen und unsere eigenen Texte zählen nicht) */
export function eigeneTexte(E, firma) {
  const vorgabe = { betreff: (firma || {}).titelJahresrechnung, einleitung: (firma || {}).einleitung };
  return ['betreff', 'einleitung'].filter(f => { const t = String(E[f] || '').trim(); return t && !automatisch(E, f) && t !== String(vorgabe[f] || '').trim(); });
}
/* Zeitraum: ganzes Jahr, außer es steht schon ein eigener späterer Beginn da. Der Vorschlag einer neuen Rechnung (von = bis = Rechnungsdatum) zählt nicht als eigener Beginn. */
export function jahrZeitraum(E) {
  const vorschlag = !E.von || (E.von === E.datum && (!E.bis || E.bis === E.datum));
  const j = Math.max(Number(String(E.datum || '').slice(0, 4)) || 0, vorschlag ? 0 : Number(String(E.von).slice(0, 4)) || 0);
  return { von: !vorschlag && E.von > `${j}-01-01` ? E.von : `${j}-01-01`, bis: `${j}-12-31` };
}

const FELDER = ['von', 'bis', 'abschlag', 'betreff', 'betreffFmt', 'einleitung', 'einleitungFmt'];
const stand = E => Object.fromEntries(FELDER.map(f => [f, E[f]]));
const gleich = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const merken = E => { E._vorJahr.gesetzt = stand(E); E._vorJahr.monate = monate(E.von, E.bis); };
/* behalten: Texte, die stehen bleiben sollen */
export function alsJahresrechnung(E, firma, { behalten = [], ganzesJahr = false } = {}) {
  if (E.art === 'storno' || (E.status && E.status !== 'entwurf')) return false;
  const vor = E._vorJahr || { felder: stand(E), mengen: E.positionen.filter(monatsZeile).map(p => ({ p, menge: p.menge })) };
  const j = String(E.von || E.datum).slice(0, 4), z = ganzesJahr ? { von: `${j}-01-01`, bis: `${j}-12-31` } : jahrZeitraum(E);
  E.art = 'jahresrechnung'; E.von = z.von; E.bis = z.bis;
  const m = monate(E.von, E.bis); E.abschlag = m.ganz && m.anzahl === 12;
  if (!behalten.includes('betreff')) { E.betreff = jahrBetreff(E); delete E.betreffFmt; }
  if (!behalten.includes('einleitung')) { E.einleitung = jahrEinleitung(E); delete E.einleitungFmt; }
  if (m.ganz) for (const p of E.positionen) if (monatsZeile(p)) p.menge = m.anzahl;
  E._vorJahr = vor; merken(E); return true;
}
/* Zeitraum oder Abschläge von Hand geändert: unsere Texte und die Monatsmengen ziehen mit, Eigenes bleibt */
export function jahrNachfuehren(E, vorher) {
  if (E.art !== 'jahresrechnung') return false;
  const alt = monate(vorher.von, vorher.bis), neu = monate(E.von, E.bis); if (!neu.anzahl) return false;
  if ((vorher.von !== E.von || vorher.bis !== E.bis) && E.abschlag && !(neu.ganz && neu.anzahl === 12)) E.abschlag = false;
  if (automatisch(E, 'betreff')) E.betreff = jahrBetreff(E);
  if (automatisch(E, 'einleitung')) E.einleitung = jahrEinleitung(E);
  if (neu.ganz) for (const p of E.positionen) if (monatsZeile(p) && Number(p.menge) === alt.anzahl) p.menge = neu.anzahl;
  return true;
}
/* Zurück zur Einzelrechnung: voriger Stand. Was seitdem von Hand geschrieben wurde, bleibt. */
export function alsEinzelrechnung(E) {
  if (E.art === 'storno') return false;
  E.art = 'einzelrechnung'; const v = E._vorJahr; if (!v) return true;
  const anzahl = monate(E.von, E.bis).anzahl;
  for (const f of FELDER) if (!/^(betreff|einleitung)/.test(f) || gleich(E[f], v.gesetzt[f]) || (AUTO[f] && automatisch(E, f))) { if (v.felder[f] === undefined) delete E[f]; else E[f] = v.felder[f]; }
  for (const { p, menge } of v.mengen) if (E.positionen.includes(p) && Number(p.menge) === anzahl) p.menge = menge;
  delete E._vorJahr; return true;
}
/* Hinweis unter der Auswahl. warnung = bitte wirklich hinsehen */
export function jahrHinweis(E) {
  if (E.art !== 'jahresrechnung') return null;
  const m = monate(E.von, E.bis); if (!m.anzahl) return { warnung: true, text: 'Bitte den Leistungszeitraum eintragen.' };
  const zeit = `${de(E.von)} bis ${de(E.bis)}`;
  if (m.ganz && m.anzahl === 12) return { warnung: false, text: `Jahresrechnung vom ${zeit}, 12 Monate${E.abschlag ? ', zahlbar in 12 monatlichen Abschlägen' : ''}.` };
  if (!m.ganz) return { warnung: true, teil: true, text: `Jahresrechnung vom ${zeit}. Das sind keine ganzen Monate: Bitte die Mengen selbst prüfen.${E.abschlag ? ' Kontor teilt Abschläge immer durch 12, der Abschlag auf der Rechnung wäre falsch.' : ''}` };
  return { warnung: true, teil: true, text: `Jahresrechnung vom ${zeit}, ${m.anzahl} Monat${m.anzahl === 1 ? '' : 'e'}. ` + (E.abschlag
    ? `Achtung: Kontor teilt Abschläge immer durch 12, hier wären es ${m.anzahl}. Der Abschlag auf der Rechnung wäre falsch.` : 'Monatliche Abschläge sind ausgeschaltet, weil Kontor sie immer durch 12 teilt.') };
}
