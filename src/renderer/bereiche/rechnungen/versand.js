// Versand per E-Mail (über Datenbank-Mailausgang → Kontor-Server → IONOS) und per Post – Ablauf wie Kontor 2.2.4.
export const mailGueltig = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
export const empfaengerVon = (inv, kunde) => String(inv.email || (kunde || {}).email || '').split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean);
export const b64 = bytes => { let s = ''; const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Betreff und Text aus den Firmendaten (Platzhalter wie {NR}, {TAGE} füllt der Kern) */
export function mailTexte(HMS, firma, inv) {
  const c = HMS.calc(inv);
  const betreff = HMS.fillText(firma.mailBetreff || ('Rechnung {NR}' + (firma.name ? ' – ' + firma.name : '')), inv, c, firma) + (inv.objekt ? ' – ' + inv.objekt : '');
  const text = HMS.fillText(firma.mailText || 'Sehr geehrte Damen und Herren,\n\nanbei erhalten Sie unsere Rechnung {NR}.\n\nMit freundlichen Grüßen', inv, c, firma);
  return { betreff, text };
}
export function mailHtml(text, firma) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#202020">' + esc(text).replace(/\n/g, '<br>') + '</div>' + (firma.mailSignaturHtml || '');
}

/* Vorprüfung – liefert Fehlertext oder null */
export function versandPruefen(inv, an, firma) {
  if (!an.length || !an.every(mailGueltig)) return 'Beim Kunden ist keine gültige E-Mail-Adresse hinterlegt' + (an.length ? ' (' + an.join(', ') + ')' : '') + '.';
  if (inv.status === 'storniert') return 'Stornierte Rechnungen werden nicht versendet.';
  if (!firma.versandVon) return 'Unter Einstellungen → E-Mail-Versand ist keine Absender-Adresse eingetragen.';
  return null;
}
export const schonVersendet = inv => !!(inv.versendetAm || inv.status === 'versendet' || inv.status === 'bezahlt');

/* Kern des Versands. dienste: { abfrage(sql, werte), warte(ms), fortschritt(schritt, info) } */
export async function einreihenUndWarten(dienste, { nr, an, betreff, text, html, anhaenge, erneut, versuche = 25 }) {
  const { abfrage, warte = ms => new Promise(r => setTimeout(r, ms)), fortschritt = () => {} } = dienste;
  fortschritt('einreihen');
  const q = (await abfrage('select rechnung.mail_einreihen($1::jsonb) as r', [JSON.stringify({ nr, erneut: !!erneut, an: an.join(', '), betreff, text, html, anhaenge })]))[0].r;
  let st = null;
  for (let i = 0; i < versuche; i++) {
    await warte(2000);
    try { st = (await abfrage('select rechnung.mail_status($1) as s', [q.id]))[0].s; } catch (e) { st = null; }
    fortschritt('warten', { versuch: i + 1, von: versuche, status: st && st.status });
    if (st && (st.status === 'gesendet' || st.status === 'fehler')) break;
  }
  return { id: q.id, status: st ? st.status : 'unbestaetigt', fehler: st && st.fehler };
}

/* Einfache HTML-Signatur aus der Text-Signatur: erste Zeile fett in Lila, Rest grau, Trennlinie oben (Inline-Stile, weil Mailprogramme kein CSS laden) */
export function signaturHtml(text) {
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const z = String(text || '').split('\n').map(x => x.trim()).filter((x, i, a) => x || (i > 0 && a[i - 1]));
  while (z.length && !z[0]) z.shift(); if (!z.length) return '';
  const zeile = x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? `<a href="mailto:${e(x)}" style="color:#6d28d9;text-decoration:none">${e(x)}</a>` : /^https?:\/\//.test(x) ? `<a href="${e(x)}" style="color:#6d28d9;text-decoration:none">${e(x.replace(/^https?:\/\//, ''))}</a>` : e(x);
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#555;border-top:1px solid #e3dcef;margin-top:14px;padding-top:10px">'
    + '<div style="font-weight:bold;color:#6d28d9;font-size:14px">' + e(z[0]) + '</div>'
    + z.slice(1).map(x => x ? '<div>' + zeile(x) + '</div>' : '<div style="height:6px"></div>').join('') + '</div>';
}
