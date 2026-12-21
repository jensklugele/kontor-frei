// Einheitlicher E-Mail-Versand: im Server-Betrieb über den Mailausgang der Datenbank (Kontor-Server → IONOS),
// im Betrieb „Lokal“ direkt über SMTP aus den Einstellungen. Liefert { status: 'gesendet' | 'fehler' | 'unbestaetigt' | 'test', id, fehler, datei }.
import { db } from './oberflaeche.js';
import { einreihenUndWarten } from '../bereiche/rechnungen/versand.js';

/* Kann von hier aus versendet werden? Liefert Fehlertext oder null */
export async function versandMoeglich(firma) {
  const st = await db.status();
  if (st.nurLesen) return 'Die Datenbank ist nur zum Lesen geöffnet – Versand gesperrt.';
  if (st.art === 'lokal') {
    if (!firma.smtpHost) return 'Für den Versand im Betrieb „Lokal“ bitte unter Einstellungen → E-Mail-Versand den Postausgangsserver eintragen (z. B. smtp.ionos.de, Port 465).';
    const s = await window.kontor.mail.status(); if (!s.hatPasswort && !s.entwicklung) return 'Bitte unter Einstellungen → E-Mail-Versand das Passwort des Postfachs speichern.';
  }
  return null;
}

export async function sende(firma, { nr, an, betreff, text, html, anhaenge, erneut = false, versuche = 25, fortschritt = () => {} }) {
  const st = await db.status();
  if (st.art !== 'lokal') return einreihenUndWarten({ abfrage: db.abfrage, fortschritt }, { nr, an, betreff, text, html, anhaenge, erneut, versuche });
  fortschritt('smtp');
  try {
    const r = await window.kontor.mail.senden({ von: firma.versandVon, name: firma.versandName || firma.name || '', bcc: firma.versandBcc || '', an, betreff, text, html, anhaenge },
      { host: firma.smtpHost, port: firma.smtpPort, user: firma.smtpUser || firma.versandVon });
    try { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', [r.status === 'test' ? 'E-Mail (Test, nicht gesendet)' : 'E-Mail gesendet (SMTP)', nr || '', JSON.stringify({ an: an.join(', '), betreff, anhaenge: (anhaenge || []).map(a => a.name) })]); } catch (e) { /* Protokoll ist Zusatz */ }
    return { status: r.status, id: r.id || r.datei, datei: r.datei };
  } catch (e) { return { status: 'fehler', fehler: String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }; }
}
