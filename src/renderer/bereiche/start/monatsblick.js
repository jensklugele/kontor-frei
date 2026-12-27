// Startseite – „Monatsblick“: rechte Spalte mit dem aktuellen Monat auf einen Blick.
// Umsatz (Ring nach Zahlungsstand), Finanzamt-Balken (Umsatzsteuer des Monats), stärkste Monate, beste Kunden.
// Nur Anzeige: liest Rechnungen, ändert nichts. Rechnet in Cent.
// Jahresrechnungen mit monatlichen Abschlägen sind nicht enthalten (sie würden einen Monat mit einem Schlag aufblähen).
import { faelligAm } from '../auswertung/zahlungseingaenge/rechnen.js';
import { besondereTage } from './kalender.js';

const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const EUR0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONL = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ZAEHLT = ['offen', 'versendet', 'bezahlt', 'storniert', 'archiv'];
const cent = x => Math.round(Number(x || 0) * 100);
const mk = iso => String(iso || '').slice(0, 7);                // „2026-12“
const mkPlus = (k, n) => { let [j, m] = k.split('-').map(Number); m += n; while (m < 1) { m += 12; j--; } while (m > 12) { m -= 12; j++; } return j + '-' + String(m).padStart(2, '0'); };
const lies = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const merk = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };

/* Abgabefrist der Voranmeldung: 10. des Folgemonats (§ 18 Abs. 1 UStG). Fällt er auf Samstag, Sonntag oder Feiertag (Sachsen), gilt der nächste Werktag (§ 108 Abs. 3 AO). */
export function abgabeFrist(monat) {
  const [j, m] = mkPlus(monat, 1).split('-').map(Number), frei = besondereTage(j), d = new Date(Date.UTC(j, m - 1, 10)), tag = () => d.toISOString().slice(0, 10);
  while ([0, 6].includes(d.getUTCDay()) || (frei[tag()] || []).some(x => x.frei)) d.setUTCDate(d.getUTCDate() + 1);
  return tag();
}
/* Belege → Buchungen in Cent (netto, ust). Storno immer negativ. */
export function buchungen(belege) {
  const ab = new Set(belege.filter(r => r.abschlag).map(r => String(r.nr)));   // Storno einer Abschlagsrechnung bleibt draußen wie das Original
  return belege.filter(r => ZAEHLT.includes(r.status) && !r.abschlag && r.datum && !(r.art === 'storno' && r.bezugNr && ab.has(String(r.bezugNr)))).map(r => {
    const vz = r.art === 'storno' ? -1 : 1;
    const b = Math.abs(cent(r.brutto));
    const n = r.netto != null ? Math.abs(cent(r.netto)) : Math.round(b / 1.19);
    return { ...r, nC: vz * n, uC: vz * (r.ust != null ? Math.abs(cent(r.ust)) : b - n), bC: vz * b };
  });
}

/* Alles für einen Monat. art: 'soll' (nach Rechnungsdatum) oder 'ist' (nach Zahlungseingang). */
export function monatsDaten(belege, monat, { art = 'soll', heute, standardZiel } = {}) {
  const B = buchungen(belege);
  const zuord = r => art === 'ist' ? (r.status === 'bezahlt' && r.bezahltAm ? mk(r.bezahltAm) : null) : mk(r.datum);
  const imMonat = k => B.filter(r => zuord(r) === k);
  const summe = (l, f = 'nC') => l.reduce((s, r) => s + r[f], 0);
  const dies = imMonat(monat);
  const ring = { bezahlt: 0, offen: 0, ueberfaellig: 0 };
  for (const r of dies) {   // Stornos und stornierte Rechnungen heben sich auf und bleiben aus dem Ring
    if (r.art === 'storno' || r.status === 'storniert') continue;
    if (r.status === 'bezahlt') ring.bezahlt += r.nC;
    else if (faelligAm(r, standardZiel) && faelligAm(r, standardZiel) < heute) ring.ueberfaellig += r.nC;
    else ring.offen += r.nC;
  }
  const verlauf = Array.from({ length: 12 }, (_, i) => { const k = mkPlus(monat, i - 11); const l = imMonat(k); return { k, n: summe(l), u: summe(l, 'uC') }; });
  // Kunden: Umsatz der letzten 12 Monate, Zahlungsdauer aus allen bezahlten Rechnungen
  const kunden = new Map();
  for (const r of B) {
    const k = r.kunde || 'Ohne Namen'; const e = kunden.get(k) || { name: k, n: 0, tage: [] };
    if (verlauf.some(v => v.k === zuord(r))) e.n += r.nC;
    if (r.status === 'bezahlt' && r.bezahltAm && r.art !== 'storno') e.tage.push(Math.max(0, Math.round((Date.parse(r.bezahltAm.slice(0, 10)) - Date.parse(r.datum.slice(0, 10))) / 864e5)));
    kunden.set(k, e);
  }
  const top = [...kunden.values()].filter(k => k.n > 0).sort((a, b) => b.n - a.n).map(k => ({ ...k, schnitt: k.tage.length ? Math.round(k.tage.reduce((s, x) => s + x, 0) / k.tage.length) : null }));
  const vor = verlauf[10];
  return { monat, art, n: summe(dies), u: summe(dies, 'uC'), b: summe(dies, 'bC'), anzahl: dies.filter(r => r.art !== 'storno').length,
    vorN: vor.n, ring, verlauf, top: top.slice(0, 5), restN: top.slice(5).reduce((s, k) => s + k.n, 0) };
}

/* ---------- Zeichnen ---------- */
const FARBEN = ['url(#mb-g1)', 'url(#mb-g2)', 'url(#mb-g3)', 'url(#mb-g4)', 'url(#mb-g5)', 'var(--linie)'];
const VERLAEUFE = `<defs>
  <linearGradient id="mb-gruen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient>
  <linearGradient id="mb-gelb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
  <linearGradient id="mb-rot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="1" stop-color="#dc2626"/></linearGradient>
  <linearGradient id="mb-g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>
  <linearGradient id="mb-g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient>
  <linearGradient id="mb-g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
  <linearGradient id="mb-g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdba74"/><stop offset="1" stop-color="#ea580c"/></linearGradient>
  <linearGradient id="mb-g5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0284c7"/></linearGradient>
</defs>`;
function ringSvg(teile, mitte, unter, label) {
  const R = 52, U = 2 * Math.PI * R, ges = teile.reduce((s, t) => s + Math.max(0, t.w), 0);
  let pos = 0; const boegen = ges <= 0 ? '' : teile.filter(t => t.w > 0).map(t => {
    const l = t.w / ges * U, luecke = teile.filter(x => x.w > 0).length > 1 ? 2.5 : 0;
    const s = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${t.f}" stroke-width="16" stroke-linecap="butt" stroke-dasharray="${Math.max(0, l - luecke)} ${U}" stroke-dashoffset="${-pos}" transform="rotate(-90 70 70)" class="mb-bogen"><title>${esc(t.t)}</title></circle>`;
    pos += l; return s;
  }).join('');
  return `<svg viewBox="0 0 140 140" class="mb-ring" role="img" aria-label="${esc(label)}">${VERLAEUFE}<circle cx="70" cy="70" r="${R}" fill="none" stroke="var(--linie)" stroke-width="16" opacity=".5"/>${boegen}
    <text x="70" y="68" text-anchor="middle" class="mb-ring-w">${esc(mitte)}</text><text x="70" y="86" text-anchor="middle" class="mb-ring-u">${esc(unter)}</text></svg>`;
}
const pfeil = (jetzt, vorher) => {
  if (!vorher) return jetzt > 0 ? '<span class="mb-trend gut">neu</span>' : '';
  const p = Math.round((jetzt - vorher) / Math.abs(vorher) * 100);
  return `<span class="mb-trend ${p >= 0 ? 'gut' : 'schlecht'}" title="Vergleich zum Vormonat">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)} %</span>`;
};
const tagFarbe = t => t == null ? '' : t <= 14 ? 'gut' : t <= 30 ? 'mittel' : 'schlecht';

export function monatsblickHtml(d, { heuteMonat }) {
  const [j, m] = d.monat.split('-').map(Number);
  const maxN = Math.max(1, ...d.verlauf.map(v => v.n)), maxU = Math.max(1, ...d.verlauf.map(v => v.u));
  const schnitt = d.verlauf.filter(v => v.n > 0).reduce((s, v, i, a) => s + v.n / a.length, 0);
  const vaFrist = abgabeFrist(d.monat);
  const balken = d.verlauf.map(v => {
    const h = Math.max(2, Math.round(Math.max(0, v.n) / maxN * 70));
    const f = v.n <= 0 ? 'var(--linie)' : v.n >= schnitt * 1.1 ? 'url(#mb-gruen)' : v.n >= schnitt * .8 ? 'url(#mb-gelb)' : 'url(#mb-rot)';
    const [vj, vm] = v.k.split('-').map(Number);
    return `<button type="button" class="mb-saeule${v.k === d.monat ? ' gewaehlt' : ''}" data-mk="${v.k}" title="${MONL[vm - 1]} ${vj}: ${EUR.format(v.n / 100)} netto" aria-label="${MONL[vm - 1]} ${vj}: ${EUR.format(v.n / 100)} netto – Monat anzeigen" aria-pressed="${v.k === d.monat}">
      <svg viewBox="0 0 14 72" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="${72 - h}" width="12" height="${h}" rx="3" fill="${f}"/></svg><span>${MON[vm - 1].slice(0, 1)}</span></button>`;
  }).join('');
  const kundenTeile = [...d.top.map((k, i) => ({ w: k.n, f: FARBEN[i], t: k.name })), { w: d.restN, f: FARBEN[5], t: 'Alle anderen' }];
  const kundenSumme = kundenTeile.reduce((s, t) => s + t.w, 0);
  return `<div class="mb-kopf"><h2 class="unter">Monatsblick</h2>
      <div class="mb-nav" role="group" aria-label="Monat wählen"><button type="button" class="mb-pfeil" data-schritt="-1" aria-label="Vormonat">‹</button>
      <b aria-live="polite">${MONL[m - 1]} ${j}</b><button type="button" class="mb-pfeil" data-schritt="1" aria-label="Nächster Monat" ${d.monat >= heuteMonat ? 'disabled' : ''}>›</button></div></div>
    <div class="mb-umsatz">${ringSvg([{ w: d.ring.bezahlt, f: 'url(#mb-gruen)', t: 'Bezahlt' }, { w: d.ring.offen, f: 'url(#mb-gelb)', t: 'Offen, noch nicht fällig' }, { w: d.ring.ueberfaellig, f: 'url(#mb-rot)', t: 'Überfällig' }],
        EUR0.format(d.n / 100), 'netto', `Umsatz ${MONL[m - 1]}: ${EUR.format(d.n / 100)} netto`)}
      <div class="mb-legende"><p class="mb-gross">${d.anzahl} Rechnung${d.anzahl === 1 ? '' : 'en'} ${pfeil(d.n, d.vorN)}</p>
        <p><i class="mb-punkt gruen"></i>Bezahlt <b>${EUR0.format(d.ring.bezahlt / 100)}</b></p>
        <p><i class="mb-punkt gelb"></i>Offen <b>${EUR0.format(d.ring.offen / 100)}</b></p>
        <p><i class="mb-punkt rot"></i>Überfällig <b>${EUR0.format(d.ring.ueberfaellig / 100)}</b></p></div></div>
    <div class="mb-slot" id="mb-slot"><div class="mb-fa"><div class="mb-fa-zeile"><span>Finanzamt · Umsatzsteuer</span><b>${EUR.format(d.u / 100)}</b></div>
      <svg class="mb-fa-balken" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="Umsatzsteuer ${EUR.format(d.u / 100)} – Anteil am stärksten Monat"><defs><linearGradient id="mb-fa-v" x1="0" x2="1"><stop offset="0" stop-color="#fde047"/><stop offset=".55" stop-color="#f59e0b"/><stop offset="1" stop-color="#ea580c"/></linearGradient></defs><rect width="100" height="10" rx="5" class="mb-fa-grund"/><rect width="${Math.max(0, Math.min(100, d.u / maxU * 100)).toFixed(1)}" height="10" rx="5" fill="url(#mb-fa-v)"/></svg>
      <p class="klein blass">${d.art === 'ist' ? 'Ist-Versteuerung: nach Zahlungseingang' : 'Soll-Versteuerung: nach Rechnungsdatum'} · Voranmeldung bis ${vaFrist.split('-').reverse().join('.')} (ohne Dauerfristverlängerung). Vorsteuer aus Eingangsrechnungen ist nicht abgezogen.</p></div></div>
    <div class="mb-block"><h3>Stärkste Monate</h3><svg width="0" height="0" aria-hidden="true" class="mb-defs">${VERLAEUFE}</svg>
      <div class="mb-saeulen">${balken}</div>
      <p class="klein blass"><i class="mb-punkt gruen"></i>über Schnitt <i class="mb-punkt gelb"></i>normal <i class="mb-punkt rot"></i>schwach · Schnitt ${EUR0.format(schnitt / 100)}</p></div>
    <div class="mb-block"><h3>Beste Kunden <span class="klein blass">· 12 Monate</span></h3>
      ${d.top.length ? `<div class="mb-kunden">${ringSvg(kundenTeile, String(d.top.length), d.top.length === 1 ? 'Kunde' : 'Top-Kunden', 'Umsatzanteile der besten Kunden')}
      <ol class="mb-kliste">${d.top.map((k, i) => `<li><i class="mb-punkt mb-f${i + 1}"></i><span class="mb-kname" title="${esc(k.name)}">${esc(k.name)}</span>
        <b>${kundenSumme > 0 ? Math.round(k.n / kundenSumme * 100) : 0} %</b>${k.schnitt != null ? `<em class="mb-zahlt ${tagFarbe(k.schnitt)}" title="Zahlt im Schnitt nach ${k.schnitt} Tagen">${k.schnitt} T</em>` : '<em class="mb-zahlt" title="Noch keine Zahlung erfasst">–</em>'}</li>`).join('')}</ol></div>
      <p class="klein blass">T = zahlt im Schnitt nach so vielen Tagen</p>` : '<p class="blass">Noch keine Umsätze.</p>'}</div>
    <div class="mb-fuss"><div class="mb-umschalter" role="group" aria-label="Umsatzsteuer nach">
      <button type="button" data-art="soll" aria-pressed="${d.art === 'soll'}">Soll</button><button type="button" data-art="ist" aria-pressed="${d.art === 'ist'}">Ist</button></div>
      <span class="klein blass">Jahresrechnungen mit Abschlägen nicht enthalten</span></div>`;
}

export function monatsblickAnbringen(box, quelle) {
  let monat = mk(quelle.heute()); const heuteMonat = monat;
  const zeichnen = async () => {
    const pos = box.scrollTop;
    const belege = await quelle.rechnungen();
    const d = monatsDaten(belege, monat, { art: lies('kontor-mb-art', 'soll'), heute: quelle.heute(), standardZiel: quelle.standardZiel });
    const html = monatsblickHtml(d, { heuteMonat });
    if (html === box._mbHtml) return;   // nichts geändert → nicht neu zeichnen (kein Flackern, kein Springen)
    box._mbHtml = html; box.innerHTML = html;
    import('../../kern/andocken.js').then(a => { a.andocken(); setTimeout(a.andocken, 450); }).catch(() => {});
    box.scrollTop = pos;
    box.querySelectorAll('[data-schritt]').forEach(b => { b.onclick = () => { const n = mkPlus(monat, Number(b.dataset.schritt)); if (n <= heuteMonat) { monat = n; zeichnen(); } }; });
    box.querySelectorAll('[data-mk]').forEach(b => { b.onclick = () => { monat = b.dataset.mk; zeichnen(); }; });
    box.querySelectorAll('[data-art]').forEach(b => { b.onclick = () => { merk('kontor-mb-art', b.dataset.art); zeichnen(); }; });
  };
  box._zeichnen = zeichnen;
  zeichnen().catch(e => { box.innerHTML = '<h2 class="unter">Monatsblick</h2><p class="hinweiszeile">' + esc(String(e.message || e)) + '</p>'; });
  return quelle.abonnieren(() => zeichnen().catch(() => {}));
}
