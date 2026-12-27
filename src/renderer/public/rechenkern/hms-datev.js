/* Übernommen unverändert aus Kontor 2.2.4 (index.html), JK Soft · Jens Kutzscher, Leipzig · Apache 2.0.
   Nicht von Hand ändern ohne Vergleichstest (tests/rechnungskern.test.mjs). */
/* HMS – DATEV-Export (Buchungsstapel, EXTF Version 700, Formatversion 13). Läuft im Browser und in Node. */
(function (root) {
  const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  const COLS = ['Umsatz (ohne Soll/Haben-Kz)','Soll/Haben-Kennzeichen','WKZ Umsatz','Kurs','Basis-Umsatz','WKZ Basis-Umsatz','Konto','Gegenkonto (ohne BU-Schlüssel)','BU-Schlüssel','Belegdatum','Belegfeld 1','Belegfeld 2','Skonto','Buchungstext','Postensperre','Diverse Adressnummer','Geschäftspartnerbank','Sachverhalt','Zinssperre','Beleglink'];
  for (let i = 1; i <= 8; i++) COLS.push('Beleginfo - Art ' + i, 'Beleginfo - Inhalt ' + i);
  COLS.push('KOST1 - Kostenstelle','KOST2 - Kostenstelle','Kost-Menge','EU-Land u. UStID (Bestimmung)','EU-Steuersatz (Bestimmung)','Abw. Versteuerungsart','Sachverhalt L+L','Funktionsergänzung L+L','BU 49 Hauptfunktionstyp','BU 49 Hauptfunktionsnummer','BU 49 Funktionsergänzung');
  for (let i = 1; i <= 20; i++) COLS.push('Zusatzinformation - Art ' + i, 'Zusatzinformation- Inhalt ' + i);
  COLS.push('Stück','Gewicht','Zahlweise','Forderungsart','Veranlagungsjahr','Zugeordnete Fälligkeit','Skontotyp','Auftragsnummer','Buchungstyp','USt-Schlüssel (Anzahlungen)','EU-Land (Anzahlungen)','Sachverhalt L+L (Anzahlungen)','EU-Steuersatz (Anzahlungen)','Erlöskonto (Anzahlungen)','Herkunft-Kz','Buchungs GUID','KOST-Datum','SEPA-Mandatsreferenz','Skontosperre','Gesellschaftername','Beteiligtennummer','Identifikationsnummer','Zeichnernummer','Postensperre bis','Bezeichnung SoBil-Sachverhalt','Kennzeichen SoBil-Buchung','Festschreibung','Leistungsdatum','Datum Zuord. Steuerperiode','Fälligkeit','Generalumkehr (GU)','Steuersatz','Land','Abrechnungsreferenz','BVV-Position','EU-Land u. UStID (Ursprung)','EU-Steuersatz (Ursprung)','Abw. Skontokonto');
  const IX = Object.fromEntries(COLS.map((c, i) => [c, i]));

  const DEFAULTS = { berater: '', mandant: '', skr: '03', kontenlaenge: 4, erloes19: '', debitorBasis: 10000, monatlich: false, versteuerung: 'ist' };
  /* Erlöskonto nach Steuersatz und Leistungsjahr. 19 %: eigenes Konto oder 8400/4400. 7 %: 8300/4300.
     0 % = Kleinunternehmer: seit 2026 steuerfrei nach § 19 UStG 8192/4184, davor 8195/4185. Andere Sätze: 8200/4200 (ohne Automatik). */
  const erloesKonto = (o, satz = 19, jahr = 2026) => { const v4 = String(o.skr) === '04'; const s = Number(satz);
    if (s === 19) return o.erloes19 || (v4 ? '4400' : '8400');
    if (s === 7) return v4 ? '4300' : '8300';
    if (s === 0) return Number(jahr) >= 2026 ? (v4 ? '4184' : '8192') : (v4 ? '4185' : '8195');
    return v4 ? '4200' : '8200'; };
  const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
  const num = (v) => r2(Math.abs(v)).toFixed(2).replace('.', ',');
  const ymd = (iso) => String(iso).slice(0, 10).replace(/-/g, '');
  const ddmm = (iso) => String(iso).slice(8, 10) + String(iso).slice(5, 7);
  const ddmmyyyy = (iso) => String(iso).slice(8, 10) + String(iso).slice(5, 7) + String(iso).slice(0, 4);
  const clip = (s, n) => String(s || '').replace(/[\r\n;]+/g, ' ').trim().slice(0, n);
  const beleg = (nr) => String(nr || '').replace(/[^A-Za-z0-9$&%*+\-/]/g, '').slice(0, 36);

  function debitor(kdnr, o) {
    const fest = o.debitoren && o.debitoren[String(kdnr)]; if (fest) return String(fest);
    const n = parseInt(String(kdnr || '').replace(/\D/g, ''), 10);
    return String(Number(o.debitorBasis || 10000) + (isNaN(n) ? 0 : n));
  }
  function monate(von, bis) {
    const out = []; let y = +von.slice(0, 4), m = +von.slice(5, 7); const ey = +bis.slice(0, 4), em = +bis.slice(5, 7);
    while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + String(m).padStart(2, '0') + '-01'); m++; if (m > 12) { m = 1; y++; } }
    return out;
  }

  /* Buchungstag: Jahresrechnung mit Abschlägen, die vor dem Leistungsbeginn geschrieben wurde, zählt im ersten Leistungsmonat (z. B. Januar 2027) */
  const buchungstag = (inv) => ((inv.abschlag && inv.von && String(inv.datum) < String(inv.von)) ? inv.von : inv.datum);

  /* Buchungszeilen für eine Rechnung. calc = HMS.calc. o.originale: Map Nr. → Rechnung, damit ein Storno im selben Zeitraum gebucht wird wie das Original */
  function zeilen(inv, calc, o) {
    const c = calc(inv); const storno = inv.art === 'storno';
    const brutto = r2(c.brutto); const sh = storno ? 'H' : 'S';
    const deb = debitor(inv.kdnr, o), erl = erloesKonto(o, c.satz, String(inv.bis || inv.von || inv.datum).slice(0, 4));
    const weg = inv.status === 'storniert';
    const text = clip((storno ? 'Storno zu ' + (inv.bezug && inv.bezug.nr || '') + ' ' : (weg ? 'STORNIERT ' : '')) + (inv.objekt || inv.betreff || ''), 60);
    const basis = { deb, erl, sh, nr: beleg(inv.nr), bezug: beleg(storno ? (inv.bezug && inv.bezug.nr) : (weg ? inv.storniertDurch : '')) };
    const orig = storno && inv.bezug && o.originale ? o.originale.get(String(inv.bezug.nr)) : null;
    const spaeter = (tag) => (storno && String(tag) < String(inv.datum) ? inv.datum : tag);   // ein Storno wird nie vor seinem eigenen Datum gebucht
    const abschlag = inv.abschlag || !!(orig && orig.abschlag);
    const mon = (inv.von && inv.bis) ? monate(inv.von, inv.bis) : [];
    if (o.monatlich && abschlag && mon.length > 1) {
      const teil = r2(brutto / mon.length); let rest = r2(brutto - teil * (mon.length - 1));
      return mon.map((m, i) => ({ ...basis, betrag: i === mon.length - 1 ? rest : teil, datum: spaeter(m),
        text: clip(text + ' ' + m.slice(5, 7) + '/' + m.slice(0, 4), 60), leistung: m }));
    }
    /* Bilanzierung: Jahresrechnung als Forderung in einer Summe, gebucht im ersten Leistungsmonat (z. B. Januar 2027) */
    const dat = orig ? spaeter(buchungstag(orig)) : buchungstag(inv);
    return [{ ...basis, betrag: brutto, datum: dat, text, leistung: inv.von || inv.datum }];
  }

  /* list: Rechnungen; jahr: Wirtschaftsjahr; probe: true = Entwürfe zulassen, Kennzeichnung im Namen */
  function csv(list, calc, opt) {
    const o = { ...DEFAULTS, ...(opt || {}) }; const jahr = String(o.jahr);
    o.originale = new Map(list.filter((i) => i.art !== 'storno').map((i) => [String(i.nr), i]));
    const rows = [];
    for (const inv of list) {
      if (!o.probe && (inv.status === 'entwurf' || !inv.status)) continue;
      for (const z of zeilen(inv, calc, o)) { if (String(z.datum).slice(0, 4) === jahr) rows.push({ z, inv }); }
    }
    rows.sort((a, b) => (a.z.datum + a.z.nr).localeCompare(b.z.datum + b.z.nr));
    const d = new Date(); const pad = (n, l = 2) => String(n).padStart(l, '0');
    const erzeugt = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + pad(d.getMilliseconds(), 3);
    const bez = (o.probe ? 'PROBE ' : '') + 'Kontor Rechnungen ' + jahr;
    const head = ['"EXTF"', 700, 21, '"Buchungsstapel"', 13, erzeugt, '', '"RE"', q('Kontor'), '', o.berater || '', o.mandant || '',
      jahr + '0101', o.kontenlaenge || 4, jahr + '0101', jahr + '1231', q(bez.slice(0, 30)), '', 1, 0, 0, '"EUR"', '', '', '', '', q(o.skr || '03'), '', '', '', ''];
    const out = [head.join(';'), COLS.join(';')];
    for (const { z, inv } of rows) {
      const r = new Array(COLS.length).fill('');
      r[IX['Umsatz (ohne Soll/Haben-Kz)']] = num(z.betrag);
      r[IX['Soll/Haben-Kennzeichen']] = q(z.sh);
      r[IX['WKZ Umsatz']] = q('EUR');
      r[IX['Konto']] = z.deb;
      r[IX['Gegenkonto (ohne BU-Schlüssel)']] = z.erl;
      r[IX['Belegdatum']] = ddmm(z.datum);
      r[IX['Belegfeld 1']] = q(z.nr);
      if (z.bezug) r[IX['Belegfeld 2']] = q(z.bezug);
      r[IX['Buchungstext']] = q(z.text);
      r[IX['Beleginfo - Art 1']] = q('Kunde');
      r[IX['Beleginfo - Inhalt 1']] = q(clip((inv.empfaenger || [])[0], 210));
      r[IX['Beleginfo - Art 2']] = q('Objekt');
      r[IX['Beleginfo - Inhalt 2']] = q(clip(inv.objektadresse || inv.objekt, 210));
      const zt = (v) => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
      if (inv.status === 'storniert') { r[IX['Beleginfo - Art 3']] = q('Storno'); r[IX['Beleginfo - Inhalt 3']] = q(clip('Rechnung storniert' + (inv.storniertDurch ? ' durch Stornorechnung ' + inv.storniertDurch : '') + (inv.storniertAm ? ' am ' + zt(inv.storniertAm) : ''), 210)); }
      if (inv.art === 'storno' && inv.bezug) { r[IX['Beleginfo - Art 3']] = q('Storno zu'); r[IX['Beleginfo - Inhalt 3']] = q(clip('Rechnung ' + (inv.bezug.nr || '') + (inv.grund ? ' - Grund: ' + inv.grund : ''), 210)); }
      r[IX['Leistungsdatum']] = ddmmyyyy(z.leistung);
      r[IX['Festschreibung']] = 0;
      out.push(r.join(';'));
    }
    return { text: out.join('\r\n') + '\r\n', zeilen: rows.length, name: 'EXTF_Buchungsstapel_Kontor_' + jahr + (o.probe ? '_PROBE' : '') + '.csv' };
  }

  /* Windows-1252, wie DATEV es erwartet */
  const W = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8A, '‹': 0x8B, 'Œ': 0x8C, 'Ž': 0x8E, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9A, '›': 0x9B, 'œ': 0x9C, 'ž': 0x9E, 'Ÿ': 0x9F };
  function cp1252(s) {
    const b = new Uint8Array(s.length); let i = 0;
    for (const ch of s) { const c = ch.codePointAt(0); b[i++] = (c < 0x80 || (c >= 0xA0 && c <= 0xFF)) ? c : (W[ch] || 0x3F); }
    return b.slice(0, i);
  }
  root.HMS_DATEV = { csv, cp1252, zeilen, DEFAULTS, erloesKonto };
})(typeof window !== 'undefined' ? window : globalThis);
