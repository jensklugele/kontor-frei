/* Übernommen unverändert aus Kontor 2.2.4 (index.html), JK Soft · Jens Kutzscher, Leipzig · Apache 2.0.
   Nicht von Hand ändern ohne Vergleichstest. Geändert in 3.2.60: Steuerzeichen im XML, Preise und Mengen mit mehr als zwei Nachkommastellen. */
/* HMS Rechnungsprogramm – Kern: Rechnen, PDF, E-Rechnung (XRechnung CII). Läuft im Browser und in Node. */
(function (root) {
  /* Kaufmännisch auf Cent runden. r2 rechnet ohne Gleitkomma-Rest (Fall 0,29 × 7,5 = 2,175 → 2,18) und symmetrisch für Minusbeträge.
     r2alt ist die frühere Rundung – sie gilt weiter für Rechnungen, die vor dieser Korrektur festgeschrieben wurden (unverändert wie im gespeicherten XML). */
  const r2alt = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  const r2 = (v) => { const x = Number(v) || 0; const s = x < 0 ? -1 : 1; return s * Math.round(Number((Math.abs(x) * 100).toPrecision(15))) / 100; };
  const rundungFuer = (inv) => (inv && (inv.altRundung || (inv.festgeschrieben && !inv.rundung)) ? r2alt : r2);   // altRundung: Storno einer sehr alten Rechnung, auf den Cent wie das Original
  const eur = (v) => (v == null || isNaN(v) ? '' : r2(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €');
  const num = (v, d = 2) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const stellen = (v) => Math.min(4, Math.max(2, (String(Number(Number(v || 0).toFixed(6))).split('.')[1] || '').length));   // so viele Nachkommastellen, wie da sind
  const dmy = (iso) => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}.${m}.${y}`; };

  function calc(inv) {
    const R = rundungFuer(inv);
    const alle = (inv.positionen || []).map((p) => ({ ...p, gp: p.typ === 'kommentar' ? 0 : R(Number(p.ep || 0) * Number(p.menge || 0)) })); const pos = alle.filter((p) => p.typ !== 'kommentar');
    const netto = R(pos.reduce((s, p) => s + p.gp, 0));
    const satz = inv.ustSatz == null ? 19 : Number(inv.ustSatz);
    const ust = R(netto * satz / 100);
    const brutto = R(netto + ust);
    const abschlag = inv.abschlag ? R(brutto / 12) : null;
    return { pos, alle, netto, satz, ust, brutto, abschlag };
  }

  const MAT_RE = /(^|\b)(material|kleinmaterial|ersatzteil|verbrauchsmaterial lt|materialkosten)/i;
  const istMaterial = (p) => p.material === true || (p.material !== false && (p.kategorie === 'Material' || MAT_RE.test(String(p.text || ''))));
  /* Ein Rabatt auf alle Positionen mindert Arbeit und Material anteilig – nur der Arbeitsanteil zählt für § 35a */
  function rabattAnteil(p, pos) {
    if (!p.prozent || !(Number(p.prozent.wert) < 0) || p.prozent.basis !== 'alle') return 1;
    const b = pos.filter((q) => !q.prozent), alle = b.reduce((s, q) => s + q.gp, 0); return alle ? b.filter((q) => !istMaterial(q)).reduce((s, q) => s + q.gp, 0) / alle : 1;
  }
  function arbeitskosten(inv) { const R = rundungFuer(inv); const c = calc(inv); const n = R(c.pos.filter((p) => !istMaterial(p)).reduce((s, p) => s + p.gp * rabattAnteil(p, c.pos), 0)); const u = R(n * c.satz / 100); return { netto: n, ust: u, brutto: R(n + u), material: R(c.netto - n) }; }
  function fillText(t, inv, c, firma) {
    return String(t || '')
      .replace(/\{FAELLIG\}/g, inv.faellig ? dmy(inv.faellig) : '')
      .replace(/\{TAGE\}/g, String(inv.tage || (firma && firma.zahlungszielTage) || 14))
      .replace(/\{ABSCHLAG\}/g, c.abschlag != null ? eur(c.abschlag) : '')
      .replace(/\{NR\}/g, inv.nr || '')
      .replace(/\{OBJEKT\}/g, inv.objekt || '')
      .replace(/\{ZEITRAUM\}/g, inv.von ? dmy(inv.von) + ' bis ' + dmy(inv.bis || inv.von) : (inv.leistung ? dmy(inv.leistung) : dmy(inv.datum)))
      .replace(/\{BRUTTO\}/g, eur(c.brutto))
      .replace(/\{ZAHLUNG\}/g, inv.abschlag && c.abschlag != null ? 'zahlbar in monatlichen Abschlägen zu je ' + eur(c.abschlag) : (inv.faellig ? 'zahlbar bis ' + dmy(inv.faellig) : 'zahlbar innerhalb von ' + String(inv.tage || (firma && firma.zahlungszielTage) || 14) + ' Tagen'))
      .replace(/\{FREISTELLUNG_BIS\}/g, dmy(firma.freistellungBis))
      .replace(/\{JAHR\}/g, String(inv.jahr || ''))
      .replace(/\{BEZUG\}/g, (inv.bezug && inv.bezug.nr) || '')
      .replace(/\{BEZUGDATUM\}/g, inv.bezug ? dmy(inv.bezug.datum) : '');
  }


  /* 2.2.0: Formatierter Text (Fett/Kursiv/Unterstrichen/Farbe).
     Datenmodell: p.text bleibt immer reiner Text (E-Rechnung, Suche, Summen).
     p.fmt = [{a:start, z:ende, b:1, i:1, u:1, c:'#rrggbb'}] – Zeichenbereiche im reinen Text (UTF-16-Indizes, ende exklusiv). */
  const FMT_G = { k: 0.85, g: 1.2, xg: 1.4 };   /* Schriftgröße je Bereich (Faktor); ohne Angabe bleibt alles wie bisher */
  const fmtFaktor = (s) => (s && FMT_G[s.g]) || 1;
  function fmtStile(text, fmt) {
    const n = text.length, st = new Array(n).fill(null);
    (Array.isArray(fmt) ? fmt : []).forEach((r) => { const a = Math.max(0, r.a | 0), z = Math.min(n, r.z | 0);
      for (let k = a; k < z; k++) { const o = st[k] || {}; st[k] = { b: !!(r.b || o.b), i: !!(r.i || o.i), u: !!(r.u || o.u), c: (/^#[0-9a-f]{6}$/i.test(r.c || '') ? r.c : '') || o.c || '', g: (FMT_G[r.g] ? r.g : '') || o.g || '', f: (r.f === 'serif' || r.f === 'mono' ? r.f : '') || o.f || '' }; } });
    return st;
  }
  function fmtSegmente(text, st, a, z) { const key = (s) => s ? (s.b ? 'b' : '') + (s.i ? 'i' : '') + (s.u ? 'u' : '') + (s.c || '') + '|' + (s.g || '') + '|' + (s.f || '') : ''; const out = []; let k = a;
    while (k < z) { let j = k + 1; while (j < z && key(st[j]) === key(st[k])) j++; out.push({ t: text.slice(k, j), s: st[k] || {} }); k = j; } return out; }
  function richWrap(doc, text, fmt, maxW, setSt) {
    text = String(text || ''); const st = fmtStile(text, fmt); const basis = doc.getFontSize();
    const breite = (segs) => segs.reduce((acc, g) => { setSt(g.s); doc.setFontSize(basis * fmtFaktor(g.s)); const w = doc.getTextWidth(g.t); doc.setFontSize(basis); return acc + w; }, 0);
    const lines = []; let pos = 0;
    for (const para of text.split('\n')) {
      let line = [], lw = 0; const re = /\S+|\s+/g; let m;
      while ((m = re.exec(para))) { const a = pos + m.index, z = a + m[0].length; const tok = fmtSegmente(text, st, a, z); const tw = breite(tok); const ws = /^\s/.test(m[0]);
        if (ws && !line.length) continue;
        if (!ws && line.length && lw + tw > maxW) { while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop(); lines.push(line); line = []; lw = 0; }
        line.push(...tok); lw += tw; }
      while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop(); lines.push(line); pos += para.length + 1;
    }
    setSt({}); lines.forEach((l) => { l.f = l.reduce((m, g) => Math.max(m, fmtFaktor(g.s)), 1); }); return lines;
  }
  /* Summe der Zeilenhöhen in „Zeilen“ (1 = normale Zeile); ohne Größenangaben = Anzahl der Zeilen */
  const zeilenSumme = (lines) => lines.reduce((s, l) => s + (l.f || 1), 0);
  function richDraw(doc, lines, x, y, lh, setSt, grundfarbe) {
    const basis = doc.getFontSize(); let kum = 0;   /* kum = Summe der Zeilenfaktoren; ohne Größen genau n → gleiche Lage wie bisher */
    lines.forEach((line, n) => { let cx = x; if (n > 0) kum += (line.f || 1); const yy = y + kum * lh;
      line.forEach((g) => { setSt(g.s); doc.setFontSize(basis * fmtFaktor(g.s)); const fc = g.s.c ? hexToRgb(g.s.c) : grundfarbe; doc.setTextColor(...fc); doc.text(g.t, cx, yy); const gw = doc.getTextWidth(g.t); doc.setFontSize(basis);
        if (g.s.u && g.t.trim()) { doc.setDrawColor(...fc); doc.setLineWidth(0.2); doc.line(cx, yy + 0.9, cx + gw, yy + 0.9); } cx += gw; }); });
    setSt({}); doc.setTextColor(0);
  }
  function hexToRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0x1f4e79; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

  /* ---------- PDF ---------- */
  function addDays(iso, n) { const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); }
  function epc(inv, firma, c) {
    const betrag = inv.abschlag ? c.abschlag : c.brutto;
    const zweck = ('Rechnung ' + inv.nr + (inv.kdnr ? ' Kd ' + inv.kdnr : '')).slice(0, 140);
    return ['BCD', '002', '1', 'SCT', String(firma.bic || '').replace(/\s/g, ''), String(firma.name).slice(0, 70), String(firma.iban || '').replace(/\s/g, ''),
      'EUR' + r2(betrag).toFixed(2), '', '', zweck].join('\n');
  }
  function drawQR(doc, text, x, y, size) {
    const Q = (typeof qrcode !== 'undefined') ? qrcode : null; if (!Q) return false;
    const q = Q(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); const m = size / n;
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) doc.rect(x + k * m, y + r * m, m + 0.02, m + 0.02, 'F');
    return true;
  }
  const TEXT_STORNO = 'Mit dieser Stornorechnung wird die Rechnung Nr. {BEZUG} vom {BEZUGDATUM} vollständig aufgehoben. Bereits gezahlte Beträge werden erstattet bzw. verrechnet.';
  /* Pflichthinweis bei Leistungen im Zusammenhang mit einem Grundstück an Privatpersonen (§ 14 Abs. 4 Satz 1 Nr. 9, § 14b Abs. 1 Satz 5 UStG) */
  /* Persönliche Anrede nur bei Privatkunden (neue Rechnungen): „Frau/Herr Name“ aus der ersten Anschriftzeile */
  const anredeText = (inv) => { const z = String(((inv && inv.empfaenger) || [])[0] || '').trim(); const m = /^(Frau|Herrn?)\s+(?:(?:Dr\.|Prof\.)\s+)*(?:\S+\s+)*?(\S+)$/.exec(z);
    if (inv && inv.privatkunde && m) return (m[1] === 'Frau' ? 'Sehr geehrte Frau ' : 'Sehr geehrter Herr ') + m[2] + ','; return 'Sehr geehrte Damen und Herren,'; };
  /* Umsatzsteuer 0 % heißt in Kontor Kleinunternehmer: Hinweis auf die Steuerbefreiung ist Pflicht (§ 34a UStDV). Bereits festgeschriebene Belege bleiben, wie sie sind. */
  const TEXT_19 = 'Steuerfreie Leistung eines Kleinunternehmers nach § 19 UStG. Es wird keine Umsatzsteuer berechnet.';
  const kleinunternehmer = (inv, c) => c.satz === 0 && (!inv.festgeschrieben || inv.steuerfrei === 19);
  const TEXT_14B = 'Hinweis gemäß § 14 Abs. 4 Satz 1 Nr. 9 UStG: Sie sind verpflichtet, diese Rechnung, einen Zahlungsbeleg oder eine andere beweiskräftige Unterlage zwei Jahre lang aufzubewahren. Die Frist beginnt mit dem Schluss des Kalenderjahres, in dem die Rechnung ausgestellt wurde.';
  const TEXT_DSGVO = 'Datenschutz: Ihre Daten verarbeiten wir ausschließlich zur Durchführung des Vertrags und zur Erfüllung gesetzlicher Aufbewahrungspflichten (Art. 6 Abs. 1 lit. b und c DSGVO). Die Speicherung erfolgt auf Servern in der EU; mit unseren Dienstleistern bestehen Verträge zur Auftragsverarbeitung (Art. 28 DSGVO). Ausführliche Informationen erhalten Sie auf Anfrage.';
  function pdf(jsPDF, inv, firma, img) {
    let d = null;
    /* 2.1.2: nicht mehr quetschen – immer normale Schriftgröße; passt es nicht auf eine Seite, folgt sauber eine zweite Seite */ d = pdf1(jsPDF, inv, firma, img, 1, false);
    return d;
  }
  function pdf1(jsPDF, inv, firma, img, Z, SIDE) {
    const FL = SIDE ? 0.76 : 0.86;
    const c = calc(inv);
    const ST = inv.art === 'storno'; const sg = ST ? -1 : 1; const ENTW = inv.status === 'entwurf';
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let FN = 'helvetica';
    if (img && img.fontR && img.fontB) { try { doc.addFileToVFS('LibSans-R.ttf', img.fontR); doc.addFont('LibSans-R.ttf', 'LibSans', 'normal'); doc.addFileToVFS('LibSans-B.ttf', img.fontB); doc.addFont('LibSans-B.ttf', 'LibSans', 'bold'); FN = 'LibSans'; } catch (e) { FN = 'helvetica'; } }
    const _sf = doc.setFont.bind(doc); doc.setFont = (f, st) => _sf(FN, st || 'normal');
    const setSt = (s) => { s = s || {}; const art = s.b && s.i ? 'bolditalic' : s.i ? 'italic' : s.b ? 'bold' : 'normal'; if (s.f === 'serif') _sf('times', art); else if (s.f === 'mono') _sf('courier', art); else if (s.i) _sf('helvetica', s.b ? 'bolditalic' : 'italic'); else _sf(FN, s.b ? 'bold' : 'normal'); };
    const LHmm = (fs) => fs * 1.15 * 0.3528;
    doc.setProperties({ title: 'Rechnung ' + inv.nr, subject: (inv.objektadresse || ''), author: firma.name, creator: 'Kontor' });
    const LY = (firma.layouts || {})[String(inv.jahr)] || {}; const TH = LY.theme || firma.theme || 'klassisch';
    const col = hexToRgb(LY.farbe || (firma.farben || {})[String(inv.jahr)] || firma.farbe || '#1f4e79');
    const tint = (a) => col.map((v) => Math.round(v + (255 - v) * a));
    const L = 25, R = 190, W = R - L, BOTTOM = 263;
    const tage = Number(firma.zahlungszielTage || 14);
    const faellig = addDays(inv.datum, tage);
    const ctx = { ...inv, faellig, tage };
    let page = 1;
    const header = (first) => {
      if (ENTW) { doc.setFont('helvetica', 'bold'); doc.setTextColor(232); doc.setFontSize(72); doc.text('ENTWURF', 45, 215, { angle: 35 }); doc.setTextColor(0); }
      if (TH === 'kompakt') { doc.setFillColor(...col); doc.rect(0, 0, 7, 297, 'F'); }
      if (TH === 'modern') { doc.setFillColor(...col); doc.rect(0, 0, 210, first ? 41 : 30, 'F'); if (img && img.logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(first ? 147.5 : 162.5, first ? 5 : 4.5, first ? 45 : 30, first ? 33.2 : 22, 2, 2, 'F'); } }
      if (img && img.logo) { try { doc.addImage(img.logo, 'JPEG', first ? 150 : 165, first ? 7.2 : 6.5, first ? 40 : 25, first ? 28.7 : 18); } catch (e) {} }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(first ? (TH === 'elegant' ? 13 : 15) : 12); if (TH === 'modern') doc.setTextColor(255); else doc.setTextColor(...col);
      doc.text(TH === 'elegant' ? String(firma.name).toUpperCase() : firma.name, L, first ? 18 : 15, TH === 'elegant' ? { charSpace: first ? 0.35 : 0.25 } : {});
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); if (TH === 'modern') doc.setTextColor(...tint(0.82)); else doc.setTextColor(80);
      /* 3.2.30: Kontaktzeile nie ins Logo laufen lassen – Telefon/Fax und E-Mail/Web in eigenen Zeilen, Breite bis vor das Logo begrenzt */
      const telFax = [firma.tel ? 'Tel. ' + firma.tel : '', firma.fax ? 'Fax ' + firma.fax : ''].filter(Boolean).join(' · ');
      const mailWeb = [firma.email || '', firma.web || ''].filter(Boolean).join(' · ');
      const maxB = (img && img.logo) ? (first ? 150 : 165) - L - 4 : W;
      let z = [firma.strasse + ' · ' + firma.plz + ' ' + firma.ort, telFax, mailWeb].filter(Boolean);
      if (first && firma.slogan) z.unshift(firma.slogan);
      z = z.reduce((a, t) => a.concat(doc.splitTextToSize(String(t), maxB)), []);
      if (!first) z = z.slice(0, 3);
      doc.text(z, L, first ? 23.5 : 18.5);
      if (TH !== 'modern') { doc.setDrawColor(...col); doc.setLineWidth(TH === 'elegant' ? 0.25 : 0.6); doc.line(L, first ? 38 : 29, R, first ? 38 : 29); }
      if (!first) { doc.setFontSize(8.5); doc.setTextColor(80); doc.text('Rechnung Nr. ' + inv.nr + ' vom ' + dmy(inv.datum), L, 34); }
      doc.setTextColor(0);
    };
    const footer = () => {
      if (TH === 'modern') { doc.setFillColor(...tint(0.9)); doc.rect(0, 264.5, 210, 32.5, 'F'); }
      else { doc.setDrawColor(...col); doc.setLineWidth(TH === 'elegant' ? 0.25 : 0.6); doc.line(L, 266, R, 266); }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(60);
      const hwk = String(firma.hwk || ''); const hw = hwk.includes(' der ') ? [hwk.split(' der ')[0] + ' der', hwk.split(' der ')[1]] : [hwk];
      const cols = [
        [[firma.name, 'Inhaber: ' + firma.inhaber, firma.strasse, firma.plz + ' ' + firma.ort], L, 38],
        [[firma.tel ? 'Tel. ' + firma.tel : '', firma.fax ? 'Fax ' + firma.fax : '', firma.email || '', firma.web || ''], L + 40, 50],
        [['Bankverbindung', firma.bank, 'IBAN ' + firma.iban, 'BIC ' + firma.bic], L + 92, 38],
        [[firma.ustid ? 'USt-IdNr. ' + firma.ustid : '', 'Steuer-Nr. ' + firma.steuernr, firma.finanzamt || ''].concat(hw), L + 132, R - L - 132]];
      /* 3.2.30: keine Spalte läuft in die nächste – zu lange Einträge werden für sich etwas kleiner gesetzt */
      cols.forEach(([a, x, breite]) => a.filter(Boolean).forEach((s, i) => { if (s === 'Bankverbindung') doc.setFont('helvetica', 'bold');
        const t = String(s); doc.setFontSize(7); const w = doc.getTextWidth(t); if (w > breite) doc.setFontSize(Math.max(5.5, 7 * breite / w));
        doc.text(t, x, 270 + i * 3.1); doc.setFontSize(7); doc.setFont('helvetica', 'normal'); }));
      doc.setTextColor(120); doc.text('Seite ' + page, R, 291, { align: 'right' }); doc.text((ST ? 'Stornorechnung ' : 'Rechnung ') + (/^E-\d{8}-/.test(String(inv.nr || '')) ? 'Entwurf' : inv.nr), L, 291);
      if (inv.festgeschrieben && inv.festgeschrieben.hash) doc.text('festgeschrieben am ' + dmy(inv.festgeschrieben.am) + ' · Prüfsumme ' + String(inv.festgeschrieben.hash).slice(0, 16), 107.5, 291, { align: 'center' });
      doc.setTextColor(0);
    };
    const newPage = () => { footer(); doc.addPage(); page++; header(false); return 42; };
    doc.setFont('helvetica', 'normal');
    header(true);
    // Absenderzeile + Anschrift (DIN 5008, Fenster)
    doc.setFontSize(7); doc.setTextColor(90);
    doc.text(firma.name + ' · ' + firma.strasse + ' · ' + firma.plz + ' ' + firma.ort, L, 48);
    doc.setDrawColor(160); doc.setLineWidth(0.2); doc.line(L, 49, L + 85, 49);
    doc.setFontSize(10.5); doc.setTextColor(0);
    (inv.empfaenger || []).slice(0, 6).forEach((s, i) => doc.text(String(s), L, 55 + i * 4.8));
    // Entwürfe haben noch keine Rechnungsnummer: statt der langen vorläufigen Kennung steht „Entwurf“
    const nrText = /^E-\d{8}-/.test(String(inv.nr || '')) ? 'Entwurf' : String(inv.nr);
    // Infoblock
    const info = ST ? [['Storno-Nr.', nrText], ['Datum', dmy(inv.datum)], ['zu Rechnung', inv.bezug ? inv.bezug.nr : ''], ['vom', inv.bezug ? dmy(inv.bezug.datum) : ''], ['Leistungszeitraum', inv.von ? dmy(inv.von) + ' – ' + dmy(inv.bis) : ''], ['Kundennummer', inv.kdnr || ''], ['Ansprechpartner', firma.inhaber]]
      : [['Rechnungs-Nr.', nrText], ['Rechnungsdatum', dmy(inv.datum)], ['Leistungszeitraum', inv.von ? dmy(inv.von) + ' – ' + dmy(inv.bis) : ''], ['Kundennummer', inv.kdnr || ''],
      ['Zahlungsziel', tage + ' Tage'], [inv.abschlag ? '1. Abschlag fällig' : 'Fällig am', dmy(faellig)], ['Ansprechpartner', firma.inhaber]];
    doc.setFontSize(9);
    let iy = 50; info.forEach(([k, v], i) => { if (!v) return; doc.setTextColor(90); doc.text(k, 125, iy); doc.setTextColor(0); if (i === 0 || k === 'Leistungszeitraum') doc.setFont('helvetica', 'bold'); doc.text(String(v), R, iy, { align: 'right' }); doc.setFont('helvetica', 'normal'); iy += 4.8; });
    // Überschrift
    let y = 93 - (1 - Z) * 8;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...col);
    const titel = ST ? 'Stornorechnung' : inv.art === 'jahresrechnung' ? (/^Jahresrechnung/.test(inv.betreff || '') ? inv.betreff : firma.titelJahresrechnung || 'Jahresrechnung für Hausmeistertätigkeiten') : (inv.betreff || 'Rechnung');
    if (!ST && inv.art !== 'jahresrechnung' && inv.betreff && Array.isArray(inv.betreffFmt) && inv.betreffFmt.length) { const sB = (s) => setSt({ ...(s || {}), b: 1 }); const ls = richWrap(doc, inv.betreff, inv.betreffFmt, W, sB); richDraw(doc, ls, L, y, 5.6, sB, col); y += zeilenSumme(ls) * 5.6; }
    else { const tl = doc.splitTextToSize(titel, W); doc.text(tl, L, y, TH === 'elegant' ? { charSpace: 0.25 } : {}); y += tl.length * 5.6; }
    doc.setTextColor(0); doc.setFontSize(10);
    // Hervorgehobene Leiste: Rechnungsnummer, Leistungszeitraum, Objekt – auf einen Blick
    {
      const by = y - 1.5, bh = 17.5 - (1 - Z) * 6;
      doc.setFillColor(...tint(0.9)); doc.roundedRect(L, by, W, bh, 2.2, 2.2, 'F');
      doc.setFillColor(...col); doc.rect(L, by, 1.6, bh, 'F');
      const ganzJahr = inv.von && inv.bis && String(inv.von).slice(5) === '01-01' && String(inv.bis).slice(5) === '12-31' && String(inv.von).slice(0, 4) === String(inv.bis).slice(0, 4);
      const zeitraum = inv.von ? dmy(inv.von) + ' – ' + dmy(inv.bis || inv.von) : '';
      const zusatz = ganzJahr ? 'Januar bis Dezember ' + String(inv.von).slice(0, 4) : (ST && inv.bezug ? 'zu Rechnung ' + inv.bezug.nr : '');
      const obj = inv.objektadresse || inv.objekt || '';
      const c1 = L + 5, c2 = L + 58, c3 = L + 118;
      /* Keine Spalte läuft in die nächste: zu breite Einträge werden kleiner gesetzt */
      const passt = (t, gr, breite) => { doc.setFontSize(gr); const w = Math.max(...[].concat(t).map(z => doc.getTextWidth(String(z)))); if (w > breite) doc.setFontSize(Math.max(5.5, gr * breite / w)); };
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
      doc.text(ST ? 'STORNO-NR.' : 'RECHNUNGS-NR.', c1, by + 5); doc.text('LEISTUNGSZEITRAUM', c2, by + 5); if (obj) doc.text('OBJEKT', c3, by + 5);
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...col); passt(nrText, 15, c2 - c1 - 3); doc.text(nrText, c1, by + 12 - (1 - Z) * 3);
      doc.setTextColor(0); passt(zeitraum, zeitraum.length > 24 ? 11 : 12.5, (obj ? c3 : R) - c2 - 3); if (zeitraum) doc.text(zeitraum, c2, by + 11.5 - (1 - Z) * 3);
      if (zusatz) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...col); doc.text(zusatz, c2, by + 15.6 - (1 - Z) * 5); }
      if (obj) { doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(0); const op = String(obj).split(/,\s*(?=\d{5}\s)/); const ol = (op.length > 1 ? op : doc.splitTextToSize(String(obj), R - c3 - 3)).slice(0, 2); passt(ol, 9.5, R - c3 - 2); doc.text(ol, c3, by + 10.5 - (1 - Z) * 3); }
      doc.setTextColor(0); doc.setFontSize(10); y = by + bh + 5 * Z;
    }
    doc.setFont('helvetica', 'normal');
    if (inv.anrede !== false) { y += 2 * Z; doc.text(anredeText(inv), L, y); y += 5 * Math.max(Z, FL); const einlText = ST ? 'hiermit stornieren wir die oben genannte Rechnung vollständig.' + (inv.grund ? ' Grund: ' + inv.grund : '') : fillText(inv.einleitung || firma.einleitung || '', ctx, c, firma); if (!ST && inv.einleitung && Array.isArray(inv.einleitungFmt) && inv.einleitungFmt.length && einlText === inv.einleitung) { const lhE = 4.6 * Math.max(Z, FL); const ls = richWrap(doc, einlText, inv.einleitungFmt, W, setSt); richDraw(doc, ls, L, y, lhE, setSt, [0, 0, 0]); y += zeilenSumme(ls) * lhE + 2 * Z; } else { const t = doc.splitTextToSize(einlText, W); doc.text(t, L, y); y += t.length * 4.6 * Math.max(Z, FL) + 2 * Z; } }
    // Tabelle
    const X = { pos: L, txt: L + 9, mg: 128, ein: 131, ep: 160, gp: R };
    const head = () => {
      if (TH === 'elegant') { doc.setDrawColor(...col); doc.setLineWidth(0.3); doc.line(L, y - 4.4, R, y - 4.4); doc.line(L, y + 1.9, R, y + 1.9); }
      else { doc.setFillColor(...col); doc.rect(L, y - 4.2, W, 6.2, 'F'); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.8); if (TH === 'elegant') doc.setTextColor(...col); else doc.setTextColor(255);
      doc.text('Pos.', X.pos + 1, y); doc.text('Beschreibung', X.txt, y); doc.text('Menge', X.mg, y, { align: 'right' }); doc.text('Einheit', X.ein, y);
      doc.text('Einzelpreis', X.ep + 8, y, { align: 'right' }); doc.text('Gesamt', X.gp - 1, y, { align: 'right' });
      doc.setTextColor(0); doc.setFont('helvetica', 'normal'); y += 6.5;
    };
    if (Z < 1) y += 1.5;
    head(); doc.setFontSize(Z < 0.8 ? 8.6 : 9.2);
    let lauf = 0; /* 2.1.2: laufende Summe für den Übertrag */
    const uebertragZeile = (t, yy) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(9.2); doc.setDrawColor(...col); doc.setLineWidth(0.3); doc.line(X.ep - 30, yy - 3.6, R, yy - 3.6); doc.text(t, X.ep - 30, yy); doc.text(eur(sg * lauf), X.gp - 1, yy, { align: 'right' }); doc.setFont('helvetica', 'normal'); };
    let nr = 0; (c.alle || c.pos).forEach((p) => {
      const K = p.typ === 'kommentar'; if (K && !String(p.text || '').trim()) return; const i = K ? -1 : nr++;
      const RICH = Array.isArray(p.fmt) && p.fmt.length > 0; if (K) doc.setFontSize(9.4); const lines = RICH ? richWrap(doc, p.text, p.fmt, K ? W - 10 : X.mg - X.txt - 14, setSt) : K ? doc.splitTextToSize(String(p.text || ''), W - 10) : doc.splitTextToSize(String(p.text || ''), X.mg - X.txt - 14);
      const nz = RICH ? zeilenSumme(lines) : lines.length; const h = K ? nz * 4.4 + 4.2 : nz * 4.1 * Math.max(Z, FL) + 2.2 * Z; if (K) doc.setFontSize(9.2);
      if (y + h > BOTTOM - 7) { const seite = page; uebertragZeile('Übertrag', y + 1); y = newPage(); doc.setFontSize(9.2); uebertragZeile('Übertrag von Seite ' + seite, y); y += 7; head(); doc.setFontSize(9.2); }
      if (K) { doc.setFillColor(...tint(0.92)); doc.rect(L, y - 3.9, W, h - 1, 'F'); doc.setFillColor(...col); doc.rect(L, y - 3.9, 1.2, h - 1, 'F'); doc.setFontSize(9.4); if (RICH) richDraw(doc, lines, L + 4.5, y, LHmm(9.4), setSt, col); else { doc.setTextColor(...col); doc.text(lines, L + 4.5, y); } doc.setTextColor(0); doc.setFontSize(9.2); y += h; return; }
      if (TH === 'modern' && i % 2 === 1) { doc.setFillColor(...tint(0.92)); doc.rect(L, y - 3.2, W, h, 'F'); }
      doc.text(String(i + 1) + '.', X.pos + 1, y); if (RICH) richDraw(doc, lines, X.txt, y, LHmm(9.2), setSt, [0, 0, 0]); else doc.text(lines, X.txt, y);
      doc.text(num(p.menge, Number(p.menge) % 1 ? stellen(p.menge) : 0), X.mg, y, { align: 'right' }); doc.text(String(p.einheit || ''), X.ein, y);
      doc.text(stellen(p.ep) > 2 ? num(sg * p.ep, stellen(p.ep)) + ' €' : eur(sg * p.ep), X.ep + 8, y, { align: 'right' }); doc.text(eur(sg * p.gp), X.gp - 1, y, { align: 'right' });
      lauf += p.gp; y += h; if (TH !== 'modern') { doc.setDrawColor(TH === 'elegant' ? 232 : 220); doc.setLineWidth(TH === 'elegant' ? 0.1 : 0.15); doc.line(L, y - 3.2, R, y - 3.2); }
    });
    // Summen
    if (y + 34 > BOTTOM) y = newPage();
    y += 1.5;
    let qrEnd = 0;
    if (!ST && firma.iban) {
      const qs = 16; qrEnd = y - 3 + qs + 2;
      if (drawQR(doc, epc(inv, firma, c), L, y - 3, qs)) {
        doc.setFontSize(6.8); doc.setTextColor(120);
        doc.text(['GiroCode', 'Mit der Banking-App scannen', (inv.abschlag ? '1 Abschlag: ' : 'Betrag: ') + eur(inv.abschlag ? c.abschlag : c.brutto)], L + qs + 2.5, y + 0.5);
        doc.setTextColor(0);
      }
    }
    const sum = (k, v, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.text(k, 130, y); doc.text(v, R - 1, y, { align: 'right' }); y += 5; };
    doc.setFontSize(9.5);
    if (TH === 'modern') { doc.setFillColor(...tint(0.9)); doc.roundedRect(126, y - 4.6, R - 126 + 1.5, (!ST && c.abschlag != null) ? 22.5 : 17.5, 1.5, 1.5, 'F'); }
    sum('Gesamtbetrag netto', eur(sg * c.netto));
    sum('Umsatzsteuer ' + c.satz + ' %', eur(sg * c.ust));
    doc.setDrawColor(...col); doc.setLineWidth(TH === 'elegant' ? 0.2 : 0.4); doc.line(128, y - 3.6, R, y - 3.6); if (TH === 'elegant') doc.line(128, y - 3.0, R, y - 3.0);
    doc.setFontSize(10.5); sum(ST ? 'Stornobetrag brutto' : 'Gesamtbetrag brutto', eur(sg * c.brutto), true);
    if (!ST && c.abschlag != null) { doc.setFontSize(9.5); sum('monatlicher Abschlag (brutto)', eur(c.abschlag)); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); y += 3; y = Math.max(y, qrEnd);
    const yText = y;
    if (!ST) { const ak = arbeitskosten(inv); if (ak.netto > 0) { const t = 'Im Rechnungsbetrag enthaltene Arbeits-, Maschinen- und Fahrtkosten (§ 35a EStG): ' + eur(ak.netto) + ' netto zzgl. ' + eur(ak.ust) + ' USt = ' + eur(ak.brutto) + ' brutto' + (ak.material > 0 ? '; Materialkosten (nicht begünstigt): ' + eur(ak.material) + ' netto.' : '.'); const f35 = 8.8 * Math.max(Z, FL), l35 = 3.9 * Math.max(Z, FL); doc.setFontSize(f35); const ln = doc.splitTextToSize(t, SIDE ? W - 58 : W); if (y + ln.length * l35 > BOTTOM) y = newPage(); doc.setFontSize(f35); doc.text(ln, L, y); y += ln.length * l35 + 1.6 * Z; } }
    // Texte
    const para = (t, fs0, lh0) => { if (!t) return; const fs = fs0 * Math.max(Z, FL), lh = lh0 * Math.max(Z, FL); doc.setFontSize(fs); const ln = doc.splitTextToSize(t, SIDE ? W - 58 : W); if (y + ln.length * lh > BOTTOM) y = newPage(); doc.setFontSize(fs); doc.text(ln, L, y); y += ln.length * lh + 1.6 * Z; };
    para(fillText(ST ? (firma.textStorno || TEXT_STORNO) : inv.abschlag ? firma.textAbschlag : firma.textZahlung, ctx, c, firma), 8.8, 3.9);
    if (inv.hinweis) { const hT = fillText(inv.hinweis, ctx, c, firma);
      if (Array.isArray(inv.hinweisFmt) && inv.hinweisFmt.length && hT === inv.hinweis) { const fs = 8.8 * Math.max(Z, FL), lh = 3.9 * Math.max(Z, FL); doc.setFontSize(fs); const ls = richWrap(doc, hT, inv.hinweisFmt, SIDE ? W - 58 : W, setSt); if (y + zeilenSumme(ls) * lh > BOTTOM) y = newPage(); doc.setFontSize(fs); richDraw(doc, ls, L, y, lh, setSt, [0, 0, 0]); y += zeilenSumme(ls) * lh + 1.6 * Z; }
      else para(hT, 8.8, 3.9); }
    if (kleinunternehmer(inv, c) && ![firma.textZahlung, firma.textAbschlag, inv.hinweis, inv.fussnote].concat(firma.textFuss || []).some((t) => /§\s*19\b/.test(String(t || '')))) para(TEXT_19, 8.8, 3.9);
    if (!ST && inv.privatkunde) { doc.setTextColor(40); para(TEXT_14B, 8.2, 3.6); }
    doc.setTextColor(70); (firma.textFuss || []).forEach((t) => para(fillText(t, ctx, c, firma), 7.6, 3.3));
    if (inv.fussnote) { doc.setTextColor(110); const fT = fillText(inv.fussnote, ctx, c, firma);
      if (Array.isArray(inv.fussnoteFmt) && inv.fussnoteFmt.length && fT === inv.fussnote) { const fs = 7.2 * Math.max(Z, FL), lh = 3.1 * Math.max(Z, FL); doc.setFontSize(fs); const ls = richWrap(doc, fT, inv.fussnoteFmt, SIDE ? W - 58 : W, setSt); if (y + zeilenSumme(ls) * lh > BOTTOM) y = newPage(); doc.setFontSize(fs); richDraw(doc, ls, L, y, lh, setSt, [110, 110, 110]); y += zeilenSumme(ls) * lh + 1.6 * Z; }
      else para(fT, 7.2, 3.1); }
    if (!ENTW) { doc.setTextColor(110); para('Diese Rechnung ist eine elektronische Rechnung (E-Rechnung) im Format ZUGFeRD 2.3, Profil XRECHNUNG 3.0 (EN 16931). Die rechtlich maßgeblichen Rechnungsdaten sind als XML-Datei in diese PDF-Datei eingebettet.', 7.2, 3.1); }
    if (firma.datenschutzHinweis) { doc.setTextColor(110); para(fillText(firma.datenschutzHinweis, ctx, c, firma), 7.2, 3.1); }
    doc.setTextColor(0);
    doc.setFontSize(9);
    // Gruß + Stempel/Unterschrift
    const sh = 16.1 * Math.max(Z, 0.8), sw = sh * 50 / 16.1;
    let sx = L;
    if (SIDE) { sx = R - sw; y = yText; } else if (y + sh + 8 > BOTTOM) y = newPage();
    y += 2 * Z; doc.text('Mit freundlichen Grüßen', sx, y); y += 1.2;
    if (img && img.stempel) { try { doc.addImage(img.stempel, 'PNG', sx, y, sw, sh); } catch (e) {} }
    y += sh + 3.2; doc.text(firma.inhaber + ', Inhaber', sx, y);
    footer();
    return doc;
  }

  /* ---------- XRechnung 3.0 (UN/CEFACT CII) ---------- */
  /* Steuerzeichen (z. B. der Zeilenumbruch aus Word) sind in XML verboten und machen die ganze E-Rechnung unlesbar */
  const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const d8 = (iso) => String(iso || '').slice(0, 10).replace(/-/g, '');
  const UNIT = { 'Woche': 'WEE', 'Monat': 'MON', 'Std.': 'HUR', 'Std': 'HUR', 'Stk.': 'H87', 'Stk': 'H87', 'pauschal': 'LS', 'm²': 'MTK', 'm': 'MTR', 'km': 'KMT' };
  function splitAddr(lines) {
    const a = (lines || []).slice(1); let plz = '', ort = '', street = '', extra = [];
    a.forEach((s) => { const m = /^(\d{5})\s+(.+)$/.exec(s); if (m) { plz = m[1]; ort = m[2]; } else if (/^c\/o|z\. ?Hd/i.test(s)) extra.push(s); else street = s; });
    return { name: (lines || [''])[0], street, extra: extra.join(', '), plz, ort };
  }
  /* Minuszeilen (Rabatt): EN 16931 verbietet negative Einzelpreise (BR-27), deshalb positiver Preis und negative Menge */
  function xrechnung(inv, firma, kunde, opt) {
    const c = calc(inv); const b = splitAddr(inv.empfaenger); const f = firma; const f2 = (v) => r2(v).toFixed(2); const ST = inv.art === 'storno'; const g = ST ? -1 : 1;
    const preis = (v) => { const x = Math.abs(Number(v) || 0), t = String(Number(x.toFixed(6))); return (t.split('.')[1] || '').length > 2 ? t : f2(x); };   // 0,125 € je Einheit bleibt 0,125
    const KAT = c.satz === 0 ? 'E' : 'S';   // E = steuerfrei (Kleinunternehmer), S = Regelsteuersatz
    const mail = String(inv.email || (kunde && kunde.email) || '').split(/\s*[,;]\s*/)[0].trim();
    const lines = c.pos.map((p, i) => `
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>${xe(p.text)}</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${preis(p.ep)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${UNIT[p.einheit] || 'C62'}">${Number(((Number(p.ep) < 0 ? -g : g) * Number(p.menge)).toFixed(6))}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${KAT}</ram:CategoryCode><ram:RateApplicablePercent>${c.satz}</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${f2(g * p.gp)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>`).join('');
    const faellig = addDays(inv.datum, Number(f.zahlungszielTage || 14)); const ctx = { ...inv, faellig, tage: Number(f.zahlungszielTage || 14) };
    const terms = ST ? fillText(f.textStorno || TEXT_STORNO, ctx, c, f) : inv.abschlag ? fillText(f.textAbschlag, ctx, c, f) : fillText(f.textZahlung, ctx, c, f);
    return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</ram:ID></ram:BusinessProcessSpecifiedDocumentContextParameter>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${opt && opt.profil === 'en16931' ? 'urn:cen.eu:en16931:2017' : 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0'}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${xe(inv.nr)}</ram:ID>
    <ram:TypeCode>${ST ? '384' : '380'}</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">${d8(inv.datum)}</udt:DateTimeString></ram:IssueDateTime>
    <ram:IncludedNote><ram:Content>${xe(ST ? 'Stornorechnung zu Rechnung ' + (inv.bezug ? inv.bezug.nr : '') + (inv.grund ? '. Grund: ' + inv.grund : '') : inv.betreff)}</ram:Content></ram:IncludedNote>${!ST && arbeitskosten(inv).netto > 0 ? `
    <ram:IncludedNote><ram:Content>${xe('Enthaltene Arbeits-, Maschinen- und Fahrtkosten (§ 35a EStG): ' + f2(arbeitskosten(inv).netto) + ' EUR netto, ' + f2(arbeitskosten(inv).brutto) + ' EUR brutto')}</ram:Content><ram:SubjectCode>AAI</ram:SubjectCode></ram:IncludedNote>` : ''}
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>${lines}
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>${xe(inv.leitwegId || (kunde && kunde.leitwegId) || ('Kd-Nr. ' + (inv.kdnr || '')))}</ram:BuyerReference>
      <ram:SellerTradeParty>${f.ustid ? '' : `
        <ram:ID>${xe(f.steuernr)}</ram:ID>`}
        <ram:Name>${xe(f.name)}</ram:Name>
        <ram:DefinedTradeContact>
          <ram:PersonName>${xe(f.inhaber)}</ram:PersonName>
          <ram:TelephoneUniversalCommunication><ram:CompleteNumber>${xe(f.tel)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>
          <ram:EmailURIUniversalCommunication><ram:URIID>${xe(f.email)}</ram:URIID></ram:EmailURIUniversalCommunication>
        </ram:DefinedTradeContact>
        <ram:PostalTradeAddress><ram:PostcodeCode>${xe(f.plz)}</ram:PostcodeCode><ram:LineOne>${xe(f.strasse)}</ram:LineOne><ram:CityName>${xe(f.ort)}</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:URIUniversalCommunication><ram:URIID schemeID="EM">${xe(f.email)}</ram:URIID></ram:URIUniversalCommunication>
${f.ustid ? `        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${xe(f.ustid)}</ram:ID></ram:SpecifiedTaxRegistration>
` : ''}        <ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${xe(f.steuernr)}</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>${xe(b.name)}</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>${xe(b.plz)}</ram:PostcodeCode><ram:LineOne>${xe(b.street)}</ram:LineOne>${b.extra ? `<ram:LineTwo>${xe(b.extra)}</ram:LineTwo>` : ''}<ram:CityName>${xe(b.ort)}</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        ${mail ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${xe(mail)}</ram:URIID></ram:URIUniversalCommunication>` : ''}
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>
      <ram:ShipToTradeParty><ram:Name>${xe(inv.objektadresse || inv.objekt || '')}</ram:Name></ram:ShipToTradeParty>
    </ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:PaymentReference>${xe(inv.nr)}</ram:PaymentReference>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${xe(String(f.iban).replace(/\s/g, ''))}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax><ram:CalculatedAmount>${f2(g * c.ust)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>${KAT === 'E' ? `<ram:ExemptionReason>${xe(TEXT_19)}</ram:ExemptionReason>` : ''}<ram:BasisAmount>${f2(g * c.netto)}</ram:BasisAmount><ram:CategoryCode>${KAT}</ram:CategoryCode><ram:RateApplicablePercent>${c.satz}</ram:RateApplicablePercent></ram:ApplicableTradeTax>
      ${inv.von ? `<ram:BillingSpecifiedPeriod><ram:StartDateTime><udt:DateTimeString format="102">${d8(inv.von)}</udt:DateTimeString></ram:StartDateTime><ram:EndDateTime><udt:DateTimeString format="102">${d8(inv.bis)}</udt:DateTimeString></ram:EndDateTime></ram:BillingSpecifiedPeriod>` : ''}
      <ram:SpecifiedTradePaymentTerms><ram:Description>${xe(terms)}</ram:Description>${ST ? '' : `<ram:DueDateDateTime><udt:DateTimeString format="102">${d8(faellig)}</udt:DateTimeString></ram:DueDateDateTime>`}</ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>${f2(g * c.netto)}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>${f2(g * c.netto)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">${f2(g * c.ust)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${f2(g * c.brutto)}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${f2(g * c.brutto)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>${inv.bezug ? `
      <ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${xe(inv.bezug.nr)}</ram:IssuerAssignedID><ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${d8(inv.bezug.datum)}</qdt:DateTimeString></ram:FormattedIssueDateTime></ram:InvoiceReferencedDocument>` : ''}
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
`;
  }

  /* ---------- GoBD: kanonischer Inhalt + SHA-256 ---------- */
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  const CONTENT = ['nr', 'art', 'datum', 'jahr', 'kdnr', 'empfaenger', 'email', 'objekt', 'objektadresse', 'betreff', 'von', 'bis', 'abschlag', 'ustSatz', 'einleitung', 'hinweis', 'fussnote', 'bezug', 'grund', 'leitwegId'];
  function canon(inv) {
    const o = {};
    CONTENT.forEach((k) => { const v = inv[k]; if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) o[k] = v; });
    if (o.jahr != null) o.jahr = Number(o.jahr);
    if (o.ustSatz != null) o.ustSatz = Number(o.ustSatz);
    o.abschlag = !!inv.abschlag;
    o.positionen = (inv.positionen || []).map((p) => ({ text: String(p.text || ''), menge: Number(p.menge) || 0, einheit: String(p.einheit || ''), ep: Number(p.ep) || 0 }));
    const c = calc(inv); o.summen = { netto: c.netto, ust: c.ust, brutto: c.brutto };
    return stable(o);
  }
  async function sha256(s) {
    const b = typeof s === 'string' ? new TextEncoder().encode(s) : s;
    const h = await crypto.subtle.digest('SHA-256', b);
    return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- ZUGFeRD 2.3 / Factur-X 1.07 (Profil EN 16931): XML in PDF/A-3 einbetten ---------- */
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  async function facturx(PDFLib, pdfBytes, xml, meta) {
    const { PDFDocument, PDFName, PDFString, PDFHexString, PDFHeader, AFRelationship } = PDFLib;
    const doc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    const now = meta.date ? new Date(meta.date) : new Date();
    const iso = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
    await doc.attach(new TextEncoder().encode(xml), 'factur-x.xml', { mimeType: 'text/xml', description: 'Factur-X / ZUGFeRD Rechnungsdaten', creationDate: now, modificationDate: now, afRelationship: AFRelationship.Alternative });
    const title = meta.title || 'Rechnung', author = meta.author || '', producer = 'Kontor';
    doc.setTitle(title, { showInWindowTitleBar: true }); doc.setAuthor(author); doc.setSubject(meta.subject || title); doc.setCreator(producer); doc.setProducer(producer); doc.setKeywords(['Rechnung', 'Factur-X', 'ZUGFeRD']);
    doc.setCreationDate(now); doc.setModificationDate(now);
    const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const xmp = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${x(title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${x(author)}</rdf:li></rdf:Seq></dc:creator><dc:description><rdf:Alt><rdf:li xml:lang="x-default">${x(meta.subject || title)}</rdf:li></rdf:Alt></dc:description></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>${producer}</pdf:Producer><pdf:Keywords>Rechnung, Factur-X, ZUGFeRD</pdf:Keywords></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>${producer}</xmp:CreatorTool><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><xmp:MetadataDate>${iso}</xmp:MetadataDate></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">
<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix>
<pdfaSchema:property><rdf:Seq>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>name of the embedded XML invoice file</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>INVOICE</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded Factur-X data</pdfaProperty:description></rdf:li>
</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>${/xrechnung/.test(xml) ? 'XRECHNUNG' : 'EN 16931'}</fx:ConformanceLevel></rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
    const ctx = doc.context;
    const ms = ctx.stream(new TextEncoder().encode(xmp), { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of('Metadata'), ctx.register(ms));
    if (meta.icc) {
      const icc = ctx.flateStream(typeof meta.icc === 'string' ? b64ToBytes(meta.icc) : meta.icc, { N: 3 });
      const oi = ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'), DestOutputProfile: ctx.register(icc) });
      doc.catalog.set(PDFName.of('OutputIntents'), ctx.obj([oi]));
    }
    const af = doc.catalog.lookup(PDFName.of('AF'));
    if (!af) {
      const names = doc.catalog.lookup(PDFName.of('Names')); const ef = names && names.lookup(PDFName.of('EmbeddedFiles'));
      const arr = ef && ef.lookup(PDFName.of('Names')); if (arr) { const refs = []; for (let i = 1; i < arr.size(); i += 2) refs.push(arr.get(i)); doc.catalog.set(PDFName.of('AF'), ctx.obj(refs)); }
    }
    doc.catalog.set(PDFName.of('MarkInfo'), ctx.obj({ Marked: false }));
    doc.getPages().forEach((pg) => { const res = pg.node.Resources(); const fd = res && res.lookup(PDFName.of('Font')); if (!fd) return;
      const keys = fd.keys(); const isEmb = (k) => { const f = fd.lookup(k); return !!(f && (f.lookup(PDFName.of('DescendantFonts')) || f.lookup(PDFName.of('FontDescriptor')))); };
      if (keys.some(isEmb)) keys.forEach((k) => { if (!isEmb(k)) fd.delete(k); }); });
    const idHex = (meta.id || iso).split('').map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('').slice(0, 32).padEnd(32, '0');
    ctx.trailerInfo.ID = ctx.obj([PDFHexString.of(idHex), PDFHexString.of(idHex)]);
    if (PDFHeader) ctx.header = PDFHeader.forVersion(1, 7);
    return doc.save({ useObjectStreams: false, addDefaultPage: false, updateFieldAppearances: false });
  }

  root.HMS = { fmtStile, fmtSegmente, THEMEN: { klassisch: 'Klassisch', modern: 'Modern (Farbband)', elegant: 'Elegant (Linien)', kompakt: 'Kompakt (Seitenleiste)' }, arbeitskosten, istMaterial, addDays, epc,  r2, eur, num, dmy, calc, pdf, xrechnung, fillText, splitAddr, stable, canon, sha256, facturx, TEXT_STORNO };
})(typeof window !== 'undefined' ? window : globalThis);
