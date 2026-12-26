// „Jetzt sichern“ (wie 2.2.4): Kontor-Server in Berlin (verschlüsselt, falls eingerichtet) + dieser PC + GoBD-Prüfung – gleichzeitig.
// „Sichern & ausschalten“ und Schließen über das Kreuz: erst sichern, dann beenden.
import { esc, fehlertext, db } from '../../kern/oberflaeche.js';
import { aufPC } from './index.js';
import { lichtshow } from '../../kern/effekte.js';

const kb = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
let LAEUFT = false;
const pause = ms => new Promise(r => setTimeout(r, ms));
/* Das fertige Fenster fliegt in den Knopf, von dem aus gesichert wurde, und ist dann weg */
async function einfliegen(e, von) {
  const d = e.querySelector('.dialog'); const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (von && von.isConnected && d.animate && !ruhig) {
    const a = d.getBoundingClientRect(), b = von.getBoundingClientRect();
    const x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2);
    e.animate([{ backgroundColor: getComputedStyle(e).backgroundColor }, { backgroundColor: 'rgba(0,0,0,0)', backdropFilter: 'blur(0)' }], { duration: 900, fill: 'forwards' });
    await d.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * .15}px, ${y * .15}px) scale(.8)`, opacity: 1, offset: .35 }, { transform: `translate(${x}px, ${y}px) scale(.04)`, opacity: .2 }], { duration: 900, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' }).finished.catch(() => {});
    if (von.isConnected) von.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.12)', filter: 'brightness(1.6)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 420, easing: 'ease-out' });
  }
  e.remove();
}

export async function allesSichern({ aus = false, von = null } = {}) {
  if (LAEUFT) return; LAEUFT = true;
  const st = await db.status().catch(() => ({})); const srv = await window.kontor.server.status().catch(() => ({}));
  const mitServer = !!(srv.adresse && srv.hatToken && !srv.entwicklung && st.art === 'server');
  const e = document.createElement('div'); e.className = 'ebene';
  e.innerHTML = `<div class="dialog klein sichern-hud" role="dialog" aria-modal="true" aria-labelledby="ah-h"><span class="kugel gross" aria-hidden="true"></span>
    <h2 class="unter" id="ah-h">${aus ? 'Sichern und ausschalten' : 'Alles wird gesichert …'}</h2>
    <ul class="sichern-schritte">
      <li data-s="srv"><b>Kontor-Server Berlin (verschlüsselt)</b><small>${mitServer ? 'wartet …' : 'nicht eingerichtet – übersprungen'}</small></li>
      <li data-s="pc"><b>Dieser PC (Ordner „Sicherungen“)</b><small>wartet …</small></li>
      <li data-s="gobd"><b>GoBD-Prüfung</b><small>wartet …</small></li></ul>
    <div class="sichern-balken"><i></i></div>
    <div class="knoepfe"><button type="button" class="knopf haupt" id="ah-ok" disabled>Bitte warten …</button></div></div>`;
  document.body.append(e); const show = lichtshow({ von, ziele: [mitServer && 'IONOS', st.art === 'server' && !st.offline && 'Supabase'].filter(Boolean) });   // nur Ziele, die wirklich beteiligt sind
  const setz = (k, kl, t) => { const li = e.querySelector(`[data-s="${k}"]`); li.className = kl; li.querySelector('small').textContent = t; };
  let fertig = 0, fehler = 0; const schritt = () => { fertig++; e.querySelector('.sichern-balken i').style.width = Math.round(fertig / 3 * 100) + '%'; };
  const p1 = (async () => { if (!mitServer) { schritt(); return; } setz('srv', 'lauf', 'läuft …'); try { const j = await window.kontor.server.sichern(); setz('srv', 'ok', '✓ ' + kb(j.bytes || 0) + (j.anzahl_sicherungen ? ' · ' + j.anzahl_sicherungen + ' Sicherungen auf dem Server' : '')); } catch (x) { fehler++; setz('srv', 'feh', 'Nicht erreicht: ' + fehlertext(x)); } schritt(); })();
  const p2 = (async () => { setz('pc', 'lauf', 'läuft …'); try { const r = await aufPC(false); setz('pc', 'ok', '✓ ' + kb(r.bytes) + ' · ' + r.pfad); } catch (x) { fehler++; setz('pc', 'feh', 'Fehler: ' + fehlertext(x)); } schritt(); })();
  const p3 = (async () => { setz('gobd', 'lauf', 'läuft …'); try { const r = (await db.abfrage('select rechnung.pruefen() p'))[0].p || {}; if (r.ok === false) throw new Error((r.fehler || []).length + ' Auffälligkeiten – bitte unter Protokoll prüfen'); setz('gobd', 'ok', '✓ ' + (r.belege ?? 'alle') + ' Belege und ' + (r.protokoll ?? '') + ' Protokolleinträge in Ordnung'); } catch (x) { fehler++; setz('gobd', 'feh', fehlertext(x)); } schritt(); })();
  await Promise.all([p1, p2, p3]); const danach = show.stop(!fehler);
  try { if (!st.nurLesen) await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Sicherung per Knopf', '', JSON.stringify({ server: mitServer, pc: true, fehler, ausschalten: aus })]); } catch (x) { /* Protokoll Zusatz */ }
  const h = e.querySelector('#ah-h'), b = e.querySelector('#ah-ok'); LAEUFT = false;
  const zu = () => e.remove();
  if (aus) {
    await import('../start/cockpit.js').then(m => m.arbeitszeitBeenden()).catch(() => {});
    if (!fehler) { h.textContent = 'Alles gesichert ✓ – Kontor wird beendet'; b.textContent = 'Bis zum nächsten Mal'; setTimeout(() => window.kontor.beenden(), 1400); return; }
    h.textContent = 'Sicherung mit Hinweisen'; b.disabled = false; b.textContent = 'Trotzdem beenden'; b.onclick = () => window.kontor.beenden();
    const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'knopf'; b2.textContent = 'Offen lassen'; b2.onclick = zu; b.after(b2); b2.focus(); return;
  }
  h.textContent = fehler ? 'Sicherung mit Hinweisen' : 'Alles gesichert ✓'; b.disabled = false; b.textContent = 'Fertig'; b.onclick = zu; b.focus();
  e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
  /* Alles in Ordnung: kurz stehen lassen, dann fliegt das Fenster von selbst in den Knopf. Bei Fehlern bleibt es offen, damit nichts untergeht. */
  if (!fehler) { b.textContent = 'Geprüft ✓'; await Promise.resolve(danach).catch(() => {}); await pause(1400); if (e.isConnected) await einfliegen(e, von); }
}

/* Server-Einstellungen (Adresse + Zugangsschlüssel) als Karte für „Sicherung“ */
export async function serverKarte(box, meldung) {
  const s = await window.kontor.server.status();
  box.innerHTML = `<h2 class="unter">Kontor-Server (Sicherung in Berlin)</h2>
    <p class="blass">Der Server sichert jede Nacht um 2:30 Uhr verschlüsselt (30 Tage plus je Monat eine Sicherung für 2 Jahre). Mit „Jetzt sichern“ stößt du zusätzlich sofort eine Sicherung an. Der Zugangsschlüssel liegt nur verschlüsselt auf diesem Rechner.</p>
    <div class="felder"><label class="feld breit"><span>Server-Adresse</span><input id="sv-adr" value="${esc(s.adresse)}" placeholder="https://…"></label>
      <label class="feld breit"><span>Zugangsschlüssel ${s.hatToken ? '(gespeichert – leer lassen, um ihn zu behalten)' : ''}</span><input id="sv-tok" type="password" autocomplete="off"></label></div>
    <div class="knoepfe"><button type="button" class="knopf" id="sv-sp">Speichern</button></div>${s.entwicklung ? '<p class="blass">Entwicklungsfassung: Eine Server-Sicherung wird hier nie ausgelöst.</p>' : ''}`;
  box.querySelector('#sv-sp').onclick = async () => { try { await window.kontor.server.speichern(box.querySelector('#sv-adr').value, box.querySelector('#sv-tok').value); meldung('Server-Einstellungen gespeichert.'); window.dispatchEvent(new Event('kontor:server-geaendert')); serverKarte(box, meldung); } catch (x) { meldung(fehlertext(x), true); } };
}
