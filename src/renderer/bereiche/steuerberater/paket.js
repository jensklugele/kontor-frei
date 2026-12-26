// Kleines Fenster für ein Steuerberater-Paket (Monat oder Jahr): ansehen, herunterladen oder senden. Aufruf aus dem Kalender und der Suche.
import { esc, fehlertext, db } from '../../kern/oberflaeche.js';
import { laden, paketAblegen, mailDialog } from './index.js';
import { paketName, paketOrdner } from './paket-kern.js';
import { versandMoeglich } from '../../kern/mailversand.js';
import { monatsliste, jahresstand } from '../dateiarchiv/kern.js';

const wann = v => { const d = new Date(v); return d.toLocaleDateString('de-DE') + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
export const stbName = f => String(f.stbName || '').trim() || 'Steuerberater';
/* So liegt das Paket auf dem Rechner */
export async function zielOrdner(art, wert) {
  const o = await window.kontor.ablage.ordner().catch(() => null), a = (o && o.ordner) || '';
  return [a, ...paketOrdner(art, wert).split('/')].filter(Boolean).join(a.includes('\\') ? '\\' : '/');
}
/* Herunterladen und Senden, gleich für das kleine Fenster und die Schnellansicht. „zeitraum“ liefert den gerade gewählten Zeitraum. */
export function knoepfeBinden({ ab, se, st, d, zeitraum, danach = () => {} }) {
  const sperren = an => { ab.disabled = an; se.disabled = an || !d().firma.stbEmail; };
  ab.onclick = async () => {
    const [art, wert] = zeitraum(); sperren(true); st.textContent = 'Paket ' + paketName(art, wert) + ' wird erstellt …';
    try {
      const r = await paketAblegen(art, wert, d());
      st.innerHTML = `<b class="gut">● ${esc(paketName(art, wert))} gespeichert, ${r.dateien.length} Dateien</b><br><span class="blass">${esc(r.ordner)}</span> <button type="button" class="knopf klein" data-ordner title="Öffnet den Ablageordner, das Paket liegt dort unter „Steuerberater“">Ablageordner öffnen</button>${r.fehlt.length ? `<br><span class="warnung">▲ ${r.fehlt.length} Hinweis(e) in LIESMICH.txt</span>` : ''}`;
      st.querySelector('[data-ordner]').onclick = () => window.kontor.ablage.oeffnen(); danach();
    } catch (x) { st.innerHTML = `<span class="warnung">▲ ${esc(fehlertext(x))}</span>`; }
    sperren(false);
  };
  /* Empfänger, Betreff, Text und Anhänge stehen im nächsten Fenster. Gesendet wird erst dort auf Knopfdruck. */
  se.onclick = async () => {
    const [art, wert] = zeitraum(); sperren(true); st.textContent = 'Unterlagen werden zusammengestellt …';
    try { const grund = await versandMoeglich(d().firma); if (!grund) await mailDialog(art, wert, d()); st.innerHTML = grund ? `<span class="warnung">▲ ${esc(grund)}</span>` : ''; }
    catch (x) { st.innerHTML = `<span class="warnung">▲ Zusammenstellen nicht möglich: ${esc(fehlertext(x))}</span>`; }
    sperren(false);
  };
  sperren(false); if (!d().firma.stbEmail) se.title = 'E-Mail des Steuerberaters in den Einstellungen eintragen';
}

export async function paketFenster(art, wert) {
  if (document.querySelector('.paket-ebene')) return;
  const vorher = document.activeElement; const name = paketName(art, wert);
  const e = document.createElement('div'); e.className = 'ebene paket-ebene';
  e.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="pk-h"><h2 class="unter" id="pk-h">Steuerberater-Paket ${esc(name)}</h2><div id="pk-in"><p class="blass">Wird geladen …</p></div>
    <div class="knoepfe" id="pk-kn"><button type="button" class="knopf" data-nein>Abbrechen</button></div></div>`;
  const zu = () => { e.remove(); if (vorher && vorher.isConnected && vorher.focus) vorher.focus(); };
  e.querySelector('[data-nein]').onclick = zu;
  document.body.append(e); e.querySelector('[data-nein]').focus();
  let d, S, ziel;
  try {
    const [a, P, o] = await Promise.all([laden(), db.abfrage("select zeit, aktion, nr, details from rechnung.protokoll where aktion in ('Steuerberater-Paket', 'Steuerberater-Unterlagen gesendet') and nr = $1 order by seq", [wert]), zielOrdner(art, wert)]);
    d = a; ziel = o; S = art === 'jahr' ? jahresstand(d.liste, P, wert) : monatsliste(d.liste, P, wert.slice(0, 4))[Number(wert.slice(5)) - 1];
    const g = P.filter(p => p.aktion === 'Steuerberater-Unterlagen gesendet').pop(); S.gesendet = g ? g.zeit : null;
  } catch (x) { e.querySelector('#pk-in').innerHTML = `<p class="hinweiszeile">${esc(fehlertext(x))}</p>`; return; }
  if (!e.isConnected) return;
  const offen = S.lage === 'laeuft' || S.lage === 'letzterTag';
  e.querySelector('#pk-in').innerHTML = `<p>${S.belege} ${S.belege === 1 ? 'neuer Beleg' : 'neue Belege'}. Übersicht, Rechnungsausgangsbuch, Zahlungseingänge und offene Posten als CSV${art === 'jahr' ? ', dazu die DATEV-Datei' : ''} und alle Rechnungen als PDF.</p>
    ${offen ? `<p class="hinweiszeile">${art === 'jahr' ? 'Das Jahr' : 'Der Monat'} läuft noch. Das Paket ist ein Zwischenstand.</p>` : ''}
    <p class="blass" id="pk-zuletzt">${S.gespeichert ? 'Zuletzt gespeichert am ' + wann(S.gespeichert) + (S.neu ? `. Danach ${S.neu === 1 ? 'kam 1 Beleg' : 'kamen ' + S.neu + ' Belege'} dazu` : '') + '.' : 'Noch nicht gespeichert.'}${S.gesendet ? '<br>Zuletzt gesendet am ' + wann(S.gesendet) + '.' : ''}</p>
    <p class="blass pk-ziel">Ordner: ${esc(ziel)}</p><p id="pk-st" class="pk-ziel" role="status" aria-live="polite"></p>`;
  const kn = e.querySelector('#pk-kn');
  kn.insertAdjacentHTML('afterbegin', `<button type="button" class="knopf haupt" id="pk-ab">Herunterladen</button><button type="button" class="knopf" id="pk-se">An ${esc(stbName(d.firma))} senden</button><button type="button" class="knopf" id="pk-an">Ansehen</button>`);
  knoepfeBinden({ ab: kn.querySelector('#pk-ab'), se: kn.querySelector('#pk-se'), st: e.querySelector('#pk-st'), d: () => d, zeitraum: () => [art, wert], danach: () => { e.querySelector('[data-nein]').textContent = 'Schließen'; e.querySelector('#pk-zuletzt')?.remove(); } });
  kn.querySelector('#pk-an').onclick = () => { zu(); import('./ansicht.js').then(m => m.csvAnsicht(art, wert)); };
  kn.querySelector('#pk-ab').focus();
}
