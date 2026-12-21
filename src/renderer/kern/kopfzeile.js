// Kopfzeile oben (statt Browser-/Windows-Leiste): Brotkrumen links, Schnellsuche in der Mitte, Neue Rechnung und Sichern rechts.
// Schnellsuche (Strg+K): Rechnungen (Nr., Objekt, Empfänger, Betreff) und Kunden (Name, Kd-Nr., Objekte, Verwaltung).
import { esc } from './oberflaeche.js';

export function suchtreffer(q, rechnungen, kunden, n = 8) {
  const s = String(q || '').trim().toLowerCase(); if (s.length < 2) return [];
  const teile = s.split(/\s+/); const passt = t => teile.every(x => t.includes(x));
  const R = rechnungen.filter(r => passt([r.nr, r.objekt, r.betreff, (r.empfaenger || []).join(' '), r.kdnr].join(' ').toLowerCase()))
    .sort((a, b) => String(b.nr).localeCompare(String(a.nr), 'de', { numeric: true })).slice(0, n)
    .map(r => ({ art: 'rechnung', id: r.nr, titel: r.nr + (r.objekt ? ' · ' + r.objekt : ''), unter: ((r.empfaenger || [])[0] || '') + (r.status === 'entwurf' ? ' · Entwurf' : '') }));
  const K = kunden.filter(k => passt([k.kdnr, k.name, k.verwaltung, (k.objekte || []).join(' '), k.email].join(' ').toLowerCase()))
    .slice(0, 5).map(k => ({ art: 'kunde', id: String(k.kdnr), titel: k.name, unter: 'Kunde ' + k.kdnr + (k.verwaltung ? ' · ' + k.verwaltung : '') }));
  return [...K, ...R];
}

export function kopfzeileAnbringen() {
  const leiste = document.getElementById('fensterleiste'); if (!leiste || leiste.querySelector('.kopf-suche')) return;
  leiste.insertAdjacentHTML('beforeend', `<div class="kopf-suche" role="search"><input id="kopf-q" type="search" placeholder="Suchen: Rechnung, Kunde, Objekt …  (Strg+K)" aria-label="Schnellsuche" autocomplete="off" spellcheck="false"><div class="kopf-treffer" id="kopf-treffer" role="listbox" hidden></div></div>
    <div class="kopf-knoepfe"><button type="button" class="kopf-knopf haupt" id="kopf-neu" title="Neue Rechnung (Strg+N)">+ Neue Rechnung</button><button type="button" class="kopf-knopf" id="kopf-sichern" title="Server, dieser PC und GoBD-Prüfung">Sichern</button></div>`);
  const q = leiste.querySelector('#kopf-q'), box = leiste.querySelector('#kopf-treffer');
  let daten = null, zeit = 0, wahl = -1, T = [];
  const laden = async () => {
    if (daten && Date.now() - zeit < 60000) return daten;
    const [r, k] = await Promise.all([
      window.kontor.daten.abfrage("select nr, status, doc->>'objekt' objekt, doc->>'betreff' betreff, doc->'empfaenger' empfaenger, doc->>'kdnr' kdnr from rechnung.rechnungen"),
      window.kontor.daten.abfrage("select kdnr, doc->>'name' as name, doc->>'verwaltung' as verwaltung, doc->'objekte' as objekte, doc->>'email' as email from rechnung.kunden")]);
    daten = { r, k }; zeit = Date.now(); return daten;
  };
  const zu = () => { box.hidden = true; wahl = -1; };
  const oeffnen = async t => {
    zu(); q.value = ''; q.blur();
    if (t.art === 'rechnung') (await import('../bereiche/rechnungen/index.js')).rechnungOeffnen(t.id);
    else (await import('../bereiche/kunden/index.js')).kundeOeffnen(t.id);
  };
  const zeigen = () => {
    box.innerHTML = T.length ? T.map((t, i) => `<button type="button" role="option" class="kopf-t${i === wahl ? ' an' : ''}" data-i="${i}" aria-selected="${i === wahl}"><span class="kopf-art ${t.art}">${t.art === 'kunde' ? 'Kunde' : 'Rechnung'}</span><b>${esc(t.titel)}</b><small>${esc(t.unter)}</small></button>`).join('') : '<p class="blass">Nichts gefunden.</p>';
    box.hidden = false; box.querySelectorAll('[data-i]').forEach(b => { b.onmousedown = ev => { ev.preventDefault(); oeffnen(T[+b.dataset.i]); }; });
  };
  q.oninput = async () => { if (q.value.trim().length < 2) { zu(); return; } try { const d = await laden(); T = suchtreffer(q.value, d.r, d.k); wahl = T.length ? 0 : -1; zeigen(); } catch (e) { box.innerHTML = '<p class="blass">Suche gerade nicht möglich.</p>'; box.hidden = false; } };
  q.onkeydown = ev => {
    if (ev.key === 'ArrowDown' && T.length) { ev.preventDefault(); wahl = (wahl + 1) % T.length; zeigen(); }
    else if (ev.key === 'ArrowUp' && T.length) { ev.preventDefault(); wahl = (wahl - 1 + T.length) % T.length; zeigen(); }
    else if (ev.key === 'Enter' && T[wahl]) { ev.preventDefault(); oeffnen(T[wahl]); }
    else if (ev.key === 'Escape') { zu(); q.blur(); }
  };
  q.onblur = () => setTimeout(zu, 150); q.onfocus = () => { daten = null; if (q.value.trim().length >= 2) q.oninput(); };
  leiste.querySelector('#kopf-neu').onclick = () => import('../bereiche/rechnungen/index.js').then(m => m.neueRechnungOeffnen());
  leiste.querySelector('#kopf-sichern').onclick = () => import('../bereiche/sicherung/allessichern.js').then(m => m.allesSichern());
  document.addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); q.focus(); q.select(); }
    else if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'n' && !ev.target.closest('input,textarea,[contenteditable]')) { ev.preventDefault(); leiste.querySelector('#kopf-neu').click(); }
  });
}
