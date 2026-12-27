// Kopfzeile oben (statt Browser-/Windows-Leiste): Brotkrumen links, Schnellsuche in der Mitte, Neue Rechnung und Kundenkonto rechts (Sichern sitzt im Banner neben dem Schloss und im Bereich Sicherung).
// Schnellsuche (Strg+K): Rechnungen (Nr., Objekt, Empfänger, Betreff) und Kunden (Name, Kd-Nr., Objekte, Verwaltung).
import { esc } from './oberflaeche.js';
import { paketSuche } from '../bereiche/steuerberater/paket-kern.js';
import { wofuer } from '../bereiche/rechnungen/kern.js';
import { schalterHtml, schalterAnbringen } from './sicht.js';
import { jahresuhrAnbringen } from './jahresuhr.js';

/* „Kunde 230“, „Kd-Nr. 230“ und „230“ meinen dasselbe */
const suchtext = q => String(q || '').trim().toLowerCase().replace(/^(?:kundennummer|kunden-?nr\.?|kunde|kd\.?-?\s?nr\.?|kd\.?)\s*:?\s*(?=\S*\d\S*$)/, '');
const kundenTreffer = k => ({ art: 'kunde', id: String(k.kdnr), titel: k.kdnr + ' · ' + (k.name || ''), unter: [(k.objekte || []).slice(0, 3).join(', '), k.verwaltung].filter(Boolean).join(' · ') });

export function suchtreffer(q, rechnungen, kunden, n = 8, pakete = new Map()) {
  const s = suchtext(q); if (!s) return [];
  const nummer = k => String(k.kdnr).toLowerCase();
  if (s.length < 2) return kunden.filter(k => nummer(k) === s).map(kundenTreffer);   // ein Zeichen: nur die genaue Kundennummer
  const teile = s.split(/\s+/); const passt = t => teile.every(x => t.includes(x));
  const R = rechnungen.filter(r => passt([r.nr, r.objekt, r.betreff, (r.empfaenger || []).join(' '), r.kdnr].join(' ').toLowerCase()))
    .sort((a, b) => String(b.nr).localeCompare(String(a.nr), 'de', { numeric: true })).slice(0, n)
    .map(r => ({ art: 'rechnung', id: r.nr, titel: r.nr + (wofuer(r) ? ' · ' + wofuer(r) : ''), unter: ((r.empfaenger || [])[0] || '') + (r.status === 'entwurf' ? ' · Entwurf' : '') }));
  const K = kunden.filter(k => passt([k.kdnr, k.name, k.verwaltung, (k.objekte || []).join(' '), k.email].join(' ').toLowerCase()))
    .map(k => ({ k, rang: nummer(k) === s ? 0 : nummer(k).startsWith(s) ? 1 : 2 }))
    .sort((a, b) => a.rang - b.rang || (a.rang === 1 ? nummer(a.k).localeCompare(nummer(b.k), 'de', { numeric: true }) : 0))
    .slice(0, 5).map(x => kundenTreffer(x.k));
  const P = paketSuche(q).map(p => ({ art: 'paket', id: p.wert, zeitraum: p.art, titel: p.name + ' · Steuerberater-Paket', unter: 'CSV' + (p.art === 'jahr' ? ', DATEV' : '') + ', Belege · ' + (pakete.get(p.wert) ? 'gespeichert am ' + new Date(pakete.get(p.wert)).toLocaleDateString('de-DE') : 'noch nicht gespeichert') }));
  return [...K, ...P, ...R];
}

export function kopfzeileAnbringen() {
  const leiste = document.getElementById('fensterleiste'); if (!leiste || leiste.querySelector('.kopf-suche')) return;
  leiste.insertAdjacentHTML('beforeend', `<div class="kopf-suche" role="search"><svg class="kopf-lupe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4 21 21"/></svg><input id="kopf-q" type="search" placeholder="Kunde, Rechnung, Objekt …" title="Suchen: Kundennummer, Kunde, Rechnung, Objekt (Strg+K)" aria-label="Schnellsuche: Kundennummer, Kunde, Rechnung oder Objekt" aria-controls="kopf-treffer" autocomplete="off" spellcheck="false"><div class="kopf-treffer" id="kopf-treffer" role="listbox" hidden></div></div>
    <div class="kopf-knoepfe">${schalterHtml}<button type="button" class="kopf-knopf haupt" id="kopf-neu" title="Neue Rechnung (Strg+N)">+ Neue Rechnung</button><button type="button" class="kopf-knopf kopf-konto" id="kopf-konto" title="Objekte, Verträge, Einnahmen und Karte"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 21V8l7-4v17M11 21h9V11l-9-3M7 11h1M7 15h1M14.5 14h2M14.5 17.5h2"/></svg><span>Kundenkonto</span></button></div>`);
  schalterAnbringen(leiste); jahresuhrAnbringen();
  const q = leiste.querySelector('#kopf-q'), box = leiste.querySelector('#kopf-treffer');
  let abruf = null, zeit = 0, wahl = -1, T = [], lauf = 0, bereit = null;
  const holen = async () => {
    const [r, k, p] = await Promise.all([
      window.kontor.daten.abfrage("select nr, status, doc->>'objekt' objekt, doc->>'betreff' betreff, doc->'empfaenger' empfaenger, doc->>'kdnr' kdnr from rechnung.rechnungen"),
      window.kontor.daten.abfrage("select kdnr, doc->>'name' as name, doc->>'verwaltung' as verwaltung, doc->'objekte' as objekte, doc->>'email' as email from rechnung.kunden"),
      window.kontor.daten.abfrage("select nr, max(zeit) zeit from rechnung.protokoll where aktion = 'Steuerberater-Paket' group by nr").catch(() => [])]);
    return { r, k, p: new Map(p.map(x => [String(x.nr), x.zeit])) };
  };
  /* Ein Abruf für alle Tastendrücke, höchstens eine Minute alt */
  const laden = () => {
    if (!abruf || Date.now() - zeit > 60000) { zeit = Date.now(); const p = abruf = holen(); p.catch(() => { if (abruf === p) abruf = null; }); }
    return abruf;
  };
  const zu = () => { lauf++; box.hidden = true; wahl = -1; T = []; bereit = null; };
  const oeffnen = async t => {
    zu(); q.value = ''; q.blur();
    if (t.art === 'rechnung') (await import('../bereiche/rechnungen/index.js')).rechnungOeffnen(t.id);
    else if (t.art === 'paket') (await import('../bereiche/steuerberater/paket.js')).paketFenster(t.zeitraum, t.id);
    else (await import('../bereiche/kunden/index.js')).kundeOeffnen(t.id);
  };
  const zeigen = () => {
    box.innerHTML = T.length ? T.map((t, i) => `<button type="button" role="option" class="kopf-t${i === wahl ? ' an' : ''}" data-i="${i}" aria-selected="${i === wahl}"><span class="kopf-art ${t.art}">${t.art === 'kunde' ? 'Kunde' : t.art === 'paket' ? 'Paket' : 'Rechnung'}</span><b>${esc(t.titel)}</b><small>${esc(t.unter)}</small></button>`).join('') : '<p class="blass">Nichts gefunden.</p>';
    box.hidden = false; box.querySelectorAll('[data-i]').forEach(b => { b.onmousedown = ev => { ev.preventDefault(); oeffnen(T[+b.dataset.i]); }; });
  };
  const suchen = async () => {
    const l = ++lauf; T = []; wahl = -1;
    if (!q.value.trim()) { zu(); return; }
    try {
      const d = await laden(); if (l !== lauf) return;   // inzwischen weitergetippt
      T = suchtreffer(q.value, d.r, d.k, 8, d.p); if (!T.length && q.value.trim().length < 2) { box.hidden = true; return; }
      wahl = T.length ? 0 : -1; zeigen();
    } catch (e) { if (l !== lauf) return; box.innerHTML = '<p class="blass">Suche gerade nicht möglich.</p>'; box.hidden = false; }
  };
  q.oninput = () => { bereit = suchen(); };
  q.onkeydown = ev => {
    if (ev.key === 'ArrowDown' && T.length) { ev.preventDefault(); wahl = (wahl + 1) % T.length; zeigen(); }
    else if (ev.key === 'ArrowUp' && T.length) { ev.preventDefault(); wahl = (wahl - 1 + T.length) % T.length; zeigen(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); const l = lauf; Promise.resolve(bereit).then(() => { if (l === lauf && T[wahl]) oeffnen(T[wahl]); }); }   // auch wenn die Daten noch unterwegs sind
    else if (ev.key === 'Escape') { zu(); q.value = ''; q.blur(); }
  };
  q.onblur = () => setTimeout(zu, 150); q.onfocus = () => { abruf = null; if (q.value.trim()) q.oninput(); };
  leiste.querySelector('#kopf-neu').onclick = () => import('../bereiche/rechnungen/index.js').then(m => m.neueRechnungOeffnen());
  leiste.querySelector('#kopf-konto').onclick = () => import('../bereiche/kundenkonto/index.js').then(m => m.kontoOeffnen(''));
  document.addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); q.focus(); q.select(); }
    else if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'n' && !ev.target.closest('input,textarea,[contenteditable]')) { ev.preventDefault(); leiste.querySelector('#kopf-neu').click(); }
  });
}
