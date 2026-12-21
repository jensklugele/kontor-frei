// Schwebende Scan-Kugel im Rechnungseditor (wie „Konditionen“): Belege, Aufmaße, Fotos schon beim Schreiben scannen.
// Die Seiten hängen am Entwurf (E.scans) und gehen beim Versand automatisch als ein PDF mit.
import { esc, fehlertext } from '../../kern/oberflaeche.js';
import { seiteScannen, seiteAusBild, seitenAlsPdf, seitenGroesse } from '../../kern/scan.js';

const MAX = 12 * 1024 * 1024;
export function scanKugelAnbringen(el, E, geaendert = () => {}) {
  E.scans = Array.isArray(E.scans) ? E.scans : [];
  const kugel = document.createElement('button');
  kugel.type = 'button'; kugel.className = 'satz-kugel scan-kugel'; kugel.id = 'e-scan'; kugel.setAttribute('aria-haspopup', 'dialog');
  kugel.title = 'Scannen – Seiten hängen an dieser Rechnung und gehen beim Versand mit';
  const beschriften = () => { kugel.innerHTML = `<span class="kugel" aria-hidden="true"></span><span class="satz-kugel-t">Scannen${E.scans.length ? ` <b class="scan-zahl">${E.scans.length}</b>` : ''}</span>`; };
  beschriften(); el.append(kugel);
  let panel = null;
  const zu = () => { if (panel) { panel.remove(); panel = null; kugel.setAttribute('aria-expanded', 'false'); kugel.focus(); } };
  kugel.onclick = () => (panel ? zu() : auf());
  const melde = t => { const m = panel && panel.querySelector('.scan-st'); if (m) m.textContent = t; };
  const hinzu = s => { if (seitenGroesse(E.scans) + Math.round(s.b64.length * 0.75) > MAX) { melde('Zu groß – zusammen höchstens 12 MB.'); return false; } E.scans.push(s); geaendert(); beschriften(); zeichnen(); return true; };

  function zeichnen() {
    if (!panel) return;
    panel.querySelector('.scan-seiten').innerHTML = E.scans.length
      ? E.scans.map((s, i) => `<figure class="scan-seite"><img src="data:image/jpeg;base64,${s.b64}" alt="Seite ${i + 1}"><figcaption>Seite ${i + 1} <button type="button" class="knopf klein" data-weg="${i}" aria-label="Seite ${i + 1} entfernen">✕</button></figcaption></figure>`).join('')
      : '<p class="blass">Noch nichts gescannt. Die Seiten werden beim Versand als ein PDF an die E-Mail gehängt.</p>';
    panel.querySelectorAll('[data-weg]').forEach(b => { b.onclick = () => { E.scans.splice(+b.dataset.weg, 1); geaendert(); beschriften(); zeichnen(); }; });
    panel.querySelector('#scan-pdf').disabled = !E.scans.length;
  }
  function auf() {
    panel = document.createElement('div'); panel.className = 'satz-panel scan-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Scannen');
    kugel.setAttribute('aria-expanded', 'true');
    panel.innerHTML = `<div class="satz-kopf"><h2 class="unter">Scannen</h2><button type="button" class="knopf klein" id="scan-zu" aria-label="Schließen">✕</button></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="scan-los">Seite scannen</button><label class="knopf" for="scan-datei">Foto/Bild hinzufügen</label><input id="scan-datei" type="file" accept="image/*" multiple hidden><button type="button" class="knopf" id="scan-pdf">Als PDF ansehen</button></div>
      <p class="blass scan-st" aria-live="polite"></p><div class="scan-seiten"></div>
      <p class="blass klein">Gespeichert wird mit dem Entwurf. Beim Versand per E-Mail hängt Kontor die Seiten als „Scan_${esc(String(E.nr || ''))}.pdf“ an.</p>`;
    document.body.append(panel);
    panel.querySelector('#scan-zu').onclick = zu;
    panel.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
    panel.querySelector('#scan-los').onclick = async ev => {
      const b = ev.currentTarget; b.disabled = true; melde('Scanner wird geöffnet …');
      try { const s = await seiteScannen(); if (!s) melde('Abgebrochen.'); else if (hinzu(s)) melde('Seite ' + E.scans.length + ' gescannt – für weitere Seiten nochmal „Seite scannen“.'); }
      catch (x) { melde(fehlertext(x)); } finally { b.disabled = false; }
    };
    panel.querySelector('#scan-datei').onchange = async ev => { for (const f of ev.target.files) { try { if (!hinzu(await seiteAusBild(f))) break; } catch (x) { melde('Bild nicht lesbar: ' + f.name); } } ev.target.value = ''; };
    panel.querySelector('#scan-pdf').onclick = async () => { try { await window.kontor.datei.pdfOeffnen('Scan_' + (E.nr || 'Entwurf') + '.pdf', seitenAlsPdf(E.scans)); } catch (x) { melde(fehlertext(x)); } };
    zeichnen(); panel.querySelector('#scan-los').focus();
  }
}
