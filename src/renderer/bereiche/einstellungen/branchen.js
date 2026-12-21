// Branchen-Baukasten: Branchen nach Gruppen, Rechtsformen, Mitarbeiterzahl, Startpakete (Produkte + Konditionen)
// und ein Layout-Katalog für Rechnungen. Startpakete haben bewusst keine Preise – jeder trägt seine eigenen ein.

export const GRUPPEN = [
  { id: 'handwerk', name: 'Handwerk', branchen: ['Hausmeisterdienst', 'Elektrotechnik', 'Sanitärinstallation', 'Heiztechnik', 'Kältetechnik', 'Kfz-Reparatur', 'Schreiner/Tischler', 'Zimmerer', 'Glaser & Fensterbau', 'Bodengestaltung', 'Lackiererei', 'Montage', 'Floristik', 'Garten- & Landschaftsbau', 'Friseur', 'Ingenieurwesen', 'Bauplanung', 'Architektur', 'Sonstiges'] },
  { id: 'wohnen', name: 'Wohnen & Baugewerbe', branchen: ['Raumausstattung', 'Reinigungsservice', 'Bauplanung', 'Architektur', 'Immobilienvertrieb', 'Immobilienvermietung', 'Haustechnik', 'Smart-Home-Technik', 'Sonstiges'] },
  { id: 'kreativ', name: 'Kreativwirtschaft & Medien', branchen: ['Videoproduktion', 'Grafikdesign', 'Webdesign', 'Fotografie', 'Werbeagentur', 'SEO-Marketing', 'SEA-Marketing', 'Social-Media-Marketing', 'Journalismus & Redaktion', 'Sonstiges'] },
  { id: 'kunst', name: 'Kunst & Unterhaltung', branchen: ['Fotografie', 'Musiker', 'DJ', 'Künstler', 'Veranstaltungstechnik', 'Sonstiges'] },
  { id: 'handel', name: 'Handel & Vertrieb', branchen: ['Konsumgütervertrieb', 'Außendienst', 'Einzelhandel', 'Fachhandel', 'E-Commerce / Online-Shop', 'Vertriebspartner', 'Hersteller / Erzeuger', 'Sonstiges'] },
  { id: 'it', name: 'IT & Telekommunikation', branchen: ['Softwareentwicklung', 'IT-Beratung', 'IT-Sicherheit', 'Smartphone-Service', 'Cloud-Service', 'Hosting & Providing', 'Computertechnik', 'Telekommunikation', 'Machine Learning', 'Sonstiges'] },
  { id: 'gesundheit', name: 'Sport & Gesundheit', branchen: ['Fitness', 'Pflegedienst', 'Pflegeheim', 'Arztpraxis Allgemeinmedizin', 'Zahnarztpraxis', 'Medizin', 'Pharmazie', 'Ernährung', 'Rehabilitation', 'Heilkunde', 'Massagepraxis', 'Krankengymnastik', 'Coaching & Seminare', 'Vereine', 'Sonstiges'] },
  { id: 'bildung', name: 'Erziehung, Bildung & Wissenschaft', branchen: ['Bildung', 'Weiterbildung', 'Organisation', 'Coaching & Seminare', 'Vereine', 'Sonstiges'] },
  { id: 'energie', name: 'Energieversorgung & Umwelt', branchen: ['Solartechnik & Photovoltaik', 'Wassertechnik', 'Heiztechnik', 'Klimatechnik', 'Kältetechnik', 'Recycling', 'Landwirtschaft', 'Sonstiges'] },
  { id: 'industrie', name: 'Industrie & Maschinenbau', branchen: ['Kfz', 'Logistik / Transport', 'Stahl / Metall', 'Technik', 'Hydraulik', 'Sonstiges'] },
  { id: 'gastro', name: 'Gastronomie', branchen: ['Restaurant', 'Gasthof', 'Café', 'Bar', 'Catering', 'Lieferdienst', 'Bäckerei', 'Konditorei', 'Sonstiges'] },
  { id: 'tourismus', name: 'Tourismus', branchen: ['Reiseveranstalter', 'Hotel / Unterkünfte', 'Autovermietung', 'Erlebnisse', 'Sonstiges'] },
  { id: 'beratung', name: 'Beratung & Dienstleistung', branchen: ['Consulting', 'Coaching & Seminare', 'Personaldienstleistung', 'Werbeagentur', 'Sicherheitsdienst', 'Personenschutz', 'Sonstiges'] },
  { id: 'recht', name: 'Wirtschaftsprüfung, Steuern & Recht', branchen: ['Rechtsberatung', 'Steuerberatung', 'Wirtschaftsprüfung', 'Sonstiges'] },
  { id: 'verlag', name: 'Verlagswesen & Druck', branchen: ['Druckerei', 'Zeitungsdruck', 'Druck- & Medienvorstufe', 'Buchverlag', 'Zeitungsverlag', 'Sonstiges'] }
];

export const RECHTSFORMEN = [
  ['Einzelunternehmen', 'Einzelunternehmen / Selbstständig'], ['Freiberufler', 'Freiberufler'], ['e.K.', 'Eingetragener Kaufmann (e.K.)'],
  ['GbR', 'Personengesellschaft: GbR'], ['OHG', 'Personengesellschaft: OHG'], ['KG', 'Personengesellschaft: KG'], ['GmbH & Co. KG', 'GmbH & Co. KG'], ['PartG', 'Partnerschaftsgesellschaft (PartG)'],
  ['GmbH', 'Kapitalgesellschaft: GmbH'], ['UG (haftungsbeschränkt)', 'Kapitalgesellschaft: UG (haftungsbeschränkt)'], ['AG', 'Aktiengesellschaft (AG)'], ['Ltd.', 'Limited (Ltd.)'],
  ['gGmbH', 'Gemeinnützige GmbH (gGmbH)'], ['e.V.', 'Eingetragener Verein (e.V.)'], ['gemeinnütziger e.V.', 'Gemeinnütziger Verein'], ['eG', 'Genossenschaft (eG)'], ['Stiftung', 'Stiftung'], ['Sonstige', 'Sonstige']
];
export const MITARBEITER_STUFEN = ['nur ich', '2–5', '6–10', '11–49', '50 und mehr'];

/* Startpakete je Gruppe: Produkte (Text, Einheit, Art) und Konditionen (ohne Preise) */
const P = (text, einheit, art = '') => ({ text, einheit, art });
const S = (art, text, einheit, extra = {}) => ({ art, text, einheit, wert: art === 'zuschlag' ? 25 : art === 'rabatt' ? 5 : 0, ...extra });
const HANDWERK = { produkte: [P('Arbeitsstunde Meister', 'Std.', 'arbeit'), P('Arbeitsstunde Geselle', 'Std.', 'arbeit'), P('Kleinmaterial (Dübel, Schrauben, Kleinteile)', 'pauschal', 'material'), P('Entsorgung Altmaterial', 'pauschal'), P('Fahrzeugkosten – An- und Abfahrt', 'Stk.', 'fahrt')],
  konditionen: [S('stunde', 'Arbeitsstunde', 'Std.'), S('pauschale', 'Anfahrtspauschale', 'pauschal', { fahrt: true }), S('zuschlag', 'Wochenendzuschlag', '%', { basis: 'arbeit' }), S('zuschlag', 'Notdienstzuschlag', '%', { basis: 'arbeit', wert: 50 })] };
export const STARTPAKETE = {
  handwerk: HANDWERK, wohnen: HANDWERK, energie: HANDWERK,
  kreativ: { produkte: [P('Konzept & Kreation', 'Std.', 'arbeit'), P('Tagessatz Produktion', 'Tag', 'arbeit'), P('Nutzungsrechte (Lizenz)', 'pauschal'), P('Korrekturschleife', 'Stk.', 'arbeit'), P('Fremdkosten (Druck, Stock, Lizenzen)', 'pauschal', 'material')],
    konditionen: [S('stunde', 'Stundensatz', 'Std.'), S('pauschale', 'Tagessatz', 'Tag'), S('zuschlag', 'Express-Zuschlag', '%', { basis: 'arbeit' }), S('rabatt', 'Rabatt', '%', { basis: 'alle' })] },
  kunst: { produkte: [P('Auftritt / Gage', 'pauschal', 'arbeit'), P('Technik & Aufbau', 'pauschal'), P('Probe', 'Std.', 'arbeit'), P('Reisekosten', 'pauschal', 'fahrt')], konditionen: [S('pauschale', 'Gage', 'pauschal'), S('pauschale', 'Anfahrt', 'pauschal', { fahrt: true }), S('zuschlag', 'Feiertagszuschlag', '%', { basis: 'arbeit', wert: 50 })] },
  handel: { produkte: [P('Artikel', 'Stk.', 'material'), P('Versandkosten', 'pauschal'), P('Verpackung', 'pauschal'), P('Montage / Lieferung', 'pauschal', 'arbeit')], konditionen: [S('pauschale', 'Versandpauschale', 'pauschal'), S('rabatt', 'Mengenrabatt', '%', { basis: 'alle' }), S('rabatt', 'Skonto', '%', { basis: 'alle', wert: 2 })] },
  it: { produkte: [P('Softwareentwicklung', 'Std.', 'arbeit'), P('Beratung / Konzeption', 'Std.', 'arbeit'), P('Wartungsvertrag', 'Monat', 'arbeit'), P('Hosting', 'Monat'), P('Lizenz', 'Stk.'), P('Hardware', 'Stk.', 'material')], konditionen: [S('stunde', 'Stundensatz', 'Std.'), S('pauschale', 'Tagessatz', 'Tag'), S('pauschale', 'Anfahrt Vor-Ort-Termin', 'pauschal', { fahrt: true }), S('zuschlag', 'Bereitschaftszuschlag', '%', { basis: 'arbeit' })] },
  gesundheit: { produkte: [P('Behandlung / Einheit', 'Stk.', 'arbeit'), P('Kurs / Training', 'Std.', 'arbeit'), P('Hausbesuch', 'Stk.', 'arbeit'), P('Mitgliedsbeitrag', 'Monat')], konditionen: [S('pauschale', 'Hausbesuchspauschale', 'pauschal', { fahrt: true }), S('rabatt', 'Rabatt', '%', { basis: 'alle' })] },
  bildung: { produkte: [P('Unterrichtseinheit', 'Std.', 'arbeit'), P('Seminar (Tag)', 'Tag', 'arbeit'), P('Teilnahmegebühr', 'Person'), P('Kursmaterial', 'Stk.', 'material')], konditionen: [S('stunde', 'Honorar je Stunde', 'Std.'), S('pauschale', 'Tagessatz', 'Tag'), S('rabatt', 'Frühbucherrabatt', '%', { basis: 'alle', wert: 10 })] },
  industrie: { produkte: [P('Fertigung', 'Std.', 'arbeit'), P('Maschinenstunde', 'Std.'), P('Material', 'kg', 'material'), P('Transport', 'pauschal', 'fahrt')], konditionen: [S('stunde', 'Stundensatz', 'Std.'), S('pauschale', 'Rüstkosten', 'pauschal'), S('zuschlag', 'Eilzuschlag', '%', { basis: 'arbeit' })] },
  gastro: { produkte: [P('Menü pro Person', 'Person'), P('Getränkepauschale', 'Person'), P('Servicepersonal', 'Std.', 'arbeit'), P('Lieferung', 'pauschal', 'fahrt'), P('Geschirr & Ausstattung', 'pauschal')], konditionen: [S('pauschale', 'Lieferpauschale', 'pauschal', { fahrt: true }), S('stunde', 'Servicekraft', 'Std.'), S('zuschlag', 'Feiertagszuschlag', '%', { basis: 'arbeit' })] },
  tourismus: { produkte: [P('Übernachtung', 'Nacht'), P('Frühstück', 'Person'), P('Reisepaket', 'Person'), P('Mietwagen', 'Tag'), P('Kurtaxe', 'Person')], konditionen: [S('pauschale', 'Endreinigung', 'pauschal'), S('rabatt', 'Rabatt', '%', { basis: 'alle' })] },
  beratung: { produkte: [P('Beratung', 'Std.', 'arbeit'), P('Workshop (Tag)', 'Tag', 'arbeit'), P('Reisekosten', 'pauschal', 'fahrt'), P('Auswertung / Bericht', 'pauschal', 'arbeit')], konditionen: [S('stunde', 'Stundensatz', 'Std.'), S('pauschale', 'Tagessatz', 'Tag'), S('pauschale', 'Reisekostenpauschale', 'pauschal', { fahrt: true })] },
  recht: { produkte: [P('Beratung', 'Std.', 'arbeit'), P('Auslagen', 'pauschal'), P('Jahresabschluss', 'pauschal', 'arbeit')], konditionen: [S('stunde', 'Stundensatz', 'Std.'), S('pauschale', 'Auslagenpauschale', 'pauschal')] },
  verlag: { produkte: [P('Druck', 'Stk.', 'material'), P('Satz & Layout', 'Std.', 'arbeit'), P('Papier', 'Blatt', 'material'), P('Weiterverarbeitung', 'pauschal', 'arbeit'), P('Versand', 'pauschal')], konditionen: [S('pauschale', 'Einrichtekosten', 'pauschal'), S('zuschlag', 'Express-Zuschlag', '%', { basis: 'alle' }), S('rabatt', 'Auflagenrabatt', '%', { basis: 'alle' })] }
};

/* Layout-Katalog: Thema + Farbe, mit Empfehlung je Gruppe */
export const LAYOUTS = [
  { id: 'lila', name: 'Kontor Lila', theme: 'modern', farbe: '#7c3aed', fuer: [] },
  { id: 'handwerk-klassisch', name: 'Handwerk klassisch', theme: 'klassisch', farbe: '#1f4e79', fuer: ['handwerk', 'wohnen', 'industrie'] },
  { id: 'handwerk-kraft', name: 'Handwerk kraftvoll', theme: 'modern', farbe: '#b45309', fuer: ['handwerk', 'industrie'] },
  { id: 'natur', name: 'Natur & Energie', theme: 'klassisch', farbe: '#1e8449', fuer: ['energie', 'wohnen'] },
  { id: 'kreativ', name: 'Kreativ modern', theme: 'modern', farbe: '#c2185b', fuer: ['kreativ', 'kunst'] },
  { id: 'minimal', name: 'Minimal schwarz', theme: 'kompakt', farbe: '#1d1b20', fuer: ['kreativ', 'it', 'kunst'] },
  { id: 'technik', name: 'Technik & IT', theme: 'kompakt', farbe: '#1f5fa8', fuer: ['it', 'industrie'] },
  { id: 'gesundheit', name: 'Gesundheit frisch', theme: 'modern', farbe: '#0e7c86', fuer: ['gesundheit', 'bildung'] },
  { id: 'kanzlei', name: 'Kanzlei elegant', theme: 'elegant', farbe: '#1a237e', fuer: ['recht', 'beratung'] },
  { id: 'gastro', name: 'Gastro warm', theme: 'elegant', farbe: '#8d4a2b', fuer: ['gastro', 'tourismus'] },
  { id: 'handel', name: 'Handel klar', theme: 'klassisch', farbe: '#c0392b', fuer: ['handel', 'verlag'] },
  { id: 'gold', name: 'Edel gold', theme: 'elegant', farbe: '#b7950b', fuer: ['tourismus', 'beratung'] }
];
export const layoutFuer = gruppe => LAYOUTS.find(l => l.fuer.includes(gruppe)) || LAYOUTS[0];
export const gruppeVon = id => GRUPPEN.find(g => g.id === id) || null;

/* Startpaket anwenden: nur ergänzen, was es (nach Text) noch nicht gibt. Liefert neue Produkte und die neue Konditionsliste. */
export function startpaket(gruppe, vorhanden = { produkte: [], konditionen: [] }, jetzt = Date.now()) {
  const p = STARTPAKETE[gruppe]; if (!p) return { produkte: [], konditionen: vorhanden.konditionen || [] };
  const norm = t => String(t || '').trim().toLowerCase();
  const hatP = new Set((vorhanden.produkte || []).map(x => norm(x.text))); const hatK = new Set((vorhanden.konditionen || []).map(x => norm(x.text)));
  const produkte = p.produkte.filter(x => !hatP.has(norm(x.text))).map((x, i) => ({ id: 'b' + (jetzt + i).toString(36), text: x.text, einheit: x.einheit, ep: 0, ...(x.art ? { art: x.art } : {}) }));
  let n = Math.max(0, ...(vorhanden.konditionen || []).map(s => Number(String(s.id || '').slice(1)) || 0));
  const neu = p.konditionen.filter(x => !hatK.has(norm(x.text))).map(x => ({ id: 's' + (++n), ...x }));
  return { produkte, konditionen: [...(vorhanden.konditionen || []), ...neu] };
}

/* Angaben übernehmen: Betrieb in die Firmendaten, gewähltes Layout für das Jahr, Startpaket ergänzen (vorhandenes bleibt) */
export function betriebAnwenden(firma, w, { jahr, produkte = [], jetzt = Date.now() } = {}) {
  const f = { ...firma, branche: w.branche || null, rechtsform: w.rechtsform || '', mitarbeiterAnzahl: w.mitarbeiterAnzahl || '', mitarbeiter: w.mitarbeiter || [] };
  const L = LAYOUTS.find(l => l.id === w.layoutId);
  if (L) { f.layouts = { ...(f.layouts || {}), [String(jahr)]: { ...((f.layouts || {})[String(jahr)] || {}), theme: L.theme, farbe: L.farbe } }; f.layoutId = L.id; }
  let neueProdukte = [];
  if (w.startpaket && w.branche) { const r = startpaket(w.branche.gruppe, { produkte, konditionen: Array.isArray(f.saetze) ? f.saetze : [] }, jetzt); f.saetze = r.konditionen; neueProdukte = r.produkte; }
  return { firma: f, produkte: neueProdukte };
}
