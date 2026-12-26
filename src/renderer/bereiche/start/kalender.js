// Kalender-Karte für die Startseite: Monat mit Feiertagen (bundesweit + Sachsen), besonderen Tagen, Tageswetter (DWD) und Uhr.
import { paketName, paketMoeglich } from '../steuerberater/paket-kern.js';
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fehlertext = e => String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': /, '').replace(/^(Error|error): /, '');
export function ostern(j) {
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * (b % 4) + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), t = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(j, mo - 1, t);
}
/* { 'JJJJ-MM-TT': [{ n: Name, frei: true|false }] } – frei = gesetzlicher Feiertag in Sachsen */
export function besondereTage(j) {
  const M = {}; const add = (d, n, frei = false) => { (M[iso(d)] = M[iso(d)] || []).push({ n, frei }); }; const o = ostern(j);
  add(new Date(j, 0, 1), 'Neujahr', true); add(new Date(j, 0, 6), 'Heilige Drei Könige'); add(new Date(j, 1, 14), 'Valentinstag');
  add(plus(o, -48), 'Rosenmontag'); add(plus(o, -46), 'Aschermittwoch'); add(plus(o, -7), 'Palmsonntag'); add(plus(o, -3), 'Gründonnerstag');
  add(plus(o, -2), 'Karfreitag', true); add(o, 'Ostersonntag'); add(plus(o, 1), 'Ostermontag', true); add(new Date(j, 4, 1), 'Tag der Arbeit', true);
  const mai = new Date(j, 4, 1); const muttertag = plus(mai, ((7 - mai.getDay()) % 7) + 7); add(muttertag, 'Muttertag');
  add(plus(o, 39), 'Christi Himmelfahrt', true); add(plus(o, 49), 'Pfingstsonntag'); add(plus(o, 50), 'Pfingstmontag', true); add(plus(o, 60), 'Fronleichnam');
  add(new Date(j, 9, 3), 'Tag der Deutschen Einheit', true); add(new Date(j, 9, 31), 'Reformationstag', true); add(new Date(j, 10, 1), 'Allerheiligen'); add(new Date(j, 10, 11), 'Martinstag');
  const nov23 = new Date(j, 10, 23); const buss = plus(nov23, -(((nov23.getDay() - 3 + 7) % 7) || 7)); add(buss, 'Buß- und Bettag', true);
  const h24 = new Date(j, 11, 24); const advent4 = plus(h24, -h24.getDay());
  [3, 2, 1, 0].forEach((w, k) => add(plus(advent4, -7 * w), (k + 1) + '. Advent')); add(new Date(j, 11, 6), 'Nikolaus');
  add(new Date(j, 11, 24), 'Heiligabend'); add(new Date(j, 11, 25), '1. Weihnachtstag', true); add(new Date(j, 11, 26), '2. Weihnachtstag', true); add(new Date(j, 11, 31), 'Silvester');
  return M;
}
const SYMBOL = { 'clear-day': '☀️', 'clear-night': '🌙', 'partly-cloudy-day': '⛅', 'partly-cloudy-night': '☁️', cloudy: '☁️', fog: '🌫️', wind: '💨', rain: '🌧️', sleet: '🌨️', snow: '❄️', hail: '🌨️', thunderstorm: '⛈️' };
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lies = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const merk = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };

/* Termine aus Google/iCloud (über den Kontor-Server) je Tag; Feier- und Kirchentage, die der Kalender selbst schon zeigt, nicht doppelt */
const norm = t => String(t || '').toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
const kern = t => norm(t).replace(/feiertag|tag|fest/g, '').replace(/\s+/g, ' ').trim();   // „1. Weihnachtsfeiertag“ = „1. Weihnachtstag“
export function termineJeTag(L, B = {}) {
  const T = {};
  for (const t of L || []) {
    if (!t || !t.d) continue;
    const fest = (B[t.d] || []).map(x => kern(x.n)).filter(Boolean); const n = norm(t.t), k = kern(t.t);
    if (k && fest.some(f => f === k || f.startsWith(k) || k.startsWith(f))) continue;
    if ((T[t.d] = T[t.d] || []).some(x => norm(x.t) === n && (x.z || '') === (t.z || ''))) continue;   // gleiche Termine aus mehreren Kalendern nur einmal
    T[t.d].push(t);
  }
  for (const d of Object.keys(T)) T[d].sort((a, b) => String(a.z || '').localeCompare(String(b.z || '')));
  return T;
}

export function kalenderKarte(box, { ort = '' } = {}) {
  let ansicht = new Date(); ansicht.setDate(1); let wetter = null, wetterFehler = '';
  let TER = { L: [], fehler: [], eingerichtet: false, key: '' }; let QUELLEN = null;
  const wetterAn = () => lies('kontor-wetter', '1') === '1' && !!ort;
  const zeichnen = () => {
    const j = ansicht.getFullYear(), m = ansicht.getMonth(); const B = { ...besondereTage(j - 1), ...besondereTage(j), ...besondereTage(j + 1) };
    const erster = new Date(j, m, 1); const start = plus(erster, -((erster.getDay() + 6) % 7)); const heute = iso(new Date());
    const W = new Map(((wetter && wetter.tage) || []).map(t => [t.tag, t]));
    const tage = Array.from({ length: 42 }, (_, i) => plus(start, i));
    const TT = termineJeTag(TER.L, B); const morgen = iso(plus(new Date(), 1));
    const kommend = Object.entries(B).filter(([d]) => d >= heute).sort(([a], [b]) => a.localeCompare(b)).slice(0, 5);
    box.innerHTML = `<div class="kal-kopf"><h2 class="unter">${MON[m]} ${j}</h2><div class="kal-nav"><button type="button" class="knopf klein" data-n="-1" aria-label="Voriger Monat">‹</button><button type="button" class="knopf klein" data-n="0">Heute</button><button type="button" class="knopf klein" data-n="1" aria-label="Nächster Monat">›</button></div></div>
      <div class="kal-paket" role="group" aria-label="Pakete für den Steuerberater"><span class="blass">Für den Steuerberater:</span>${[['monat', j + '-' + String(m + 1).padStart(2, '0')], ['jahr', String(j)]].map(([a, w]) => `<button type="button" data-paket="${w}" data-art="${a}" ${paketMoeglich(a, w) ? `title="Paket ${paketName(a, w)} herunterladen oder senden"` : 'disabled title="Hat noch nicht begonnen"'}>${paketName(a, w)}</button>`).join('')}<button type="button" id="kal-csv">CSV aktuell</button></div>
      <div class="kal-koerper"><div class="kal-gitter" role="grid" aria-label="${MON[m]} ${j}">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span class="kal-wt" role="columnheader">${t}</span>`).join('')}
        ${tage.map(d => { const k = iso(d); const b = B[k] || []; const w = W.get(k); const frei = b.some(x => x.frei);
          const cls = ['kal-tag', d.getMonth() !== m ? 'aus' : '', d.getDay() === 0 || d.getDay() === 6 ? 'we' : '', frei ? 'frei' : b.length ? 'besonders' : '', k === heute ? 'heute' : ''].filter(Boolean).join(' ');
          return `<div class="${cls}" role="gridcell" title="${esc(b.map(x => x.n).join(', '))}"><span class="kal-n">${d.getDate()}</span>${b.length ? `<span class="kal-name">${esc(b[0].n)}</span>` : ''}${(TT[k] || []).length ? `<span class="kal-ter" title="${esc(TT[k].map(t => (t.z ? t.z + ' ' : '') + t.t + (t.o ? ' – ' + t.o : '')).join('\n'))}">${TT[k].slice(0, 2).map(t => `<span>${t.z ? esc(t.z) + ' ' : ''}${esc(t.t)}</span>`).join('')}${TT[k].length > 2 ? `<em>+${TT[k].length - 2} weitere</em>` : ''}</span>` : ''}${w ? `<span class="kal-wx">${SYMBOL[w.symbol] || ''} ${w.max}°/${w.min}°</span>` : ''}</div>`; }).join('')}</div>
        <div class="kal-rechts"><div class="kal-uhr" aria-live="off"><b id="kal-zeit"></b><span id="kal-datum"></span></div>
          ${TER.eingerichtet ? `<div class="kal-liste kal-termine"><b>Termine heute</b>${(TT[heute] || []).map(t => `<span>${t.z ? '<b class="z">' + esc(t.z) + '</b> ' : ''}${esc(t.t)}</span>`).join('') || '<span class="blass">Heute keine Termine.</span>'}${(TT[morgen] || []).length ? `<b>Morgen</b>${TT[morgen].slice(0, 4).map(t => `<span>${t.z ? '<b class="z">' + esc(t.z) + '</b> ' : ''}${esc(t.t)}</span>`).join('')}` : ''}${(TER.fehler || []).length ? `<span class="hinweiszeile klein">${esc(TER.fehler.join(' · '))}</span>` : ''}</div>` : ''}
          <div class="kal-liste"><b>Demnächst</b>${kommend.map(([d, b]) => `<span>${d.slice(8, 10)}.${d.slice(5, 7)}. ${esc(b.map(x => x.n).join(', '))}${b.some(x => x.frei) ? ' <em>(frei)</em>' : ''}</span>`).join('')}</div>
          <details class="kal-verbinden"${QUELLEN && QUELLEN.offen ? ' open' : ''}><summary>Kalender verbinden (Google, iCloud)</summary><div class="kal-qliste blass klein">${!TER.eingerichtet ? 'Dafür muss unter „Sicherung“ ein Kontor-Server eingerichtet sein. Er holt die Termine; die Links bleiben dort.' : QUELLEN && QUELLEN.liste ? (QUELLEN.liste.length ? 'Verbunden: ' + QUELLEN.liste.map((q, i) => `<span class="kal-q">${esc(q.name)} <button type="button" class="knopf klein" data-q="${i}" aria-label="${esc(q.name)} trennen">✕</button></span>`).join(' ') : 'Noch kein Kalender verbunden.') : 'Wird geladen …'}</div>
            ${TER.eingerichtet ? `<ol class="klein"><li><b>Google:</b> calendar.google.com → Zahnrad → Einstellungen → Kalender wählen → „Kalender integrieren“ → „Geheime Adresse im iCal-Format“ kopieren.</li><li><b>iPhone/iCloud:</b> Kalender-App → (i) neben dem Kalender → „Öffentlicher Kalender“ → Link kopieren.</li></ol>
            <label class="feld"><span>Name</span><input id="kal-qn" placeholder="z. B. Google" autocomplete="off"></label><label class="feld"><span>iCal-Link</span><input id="kal-qu" placeholder="https://… oder webcal://…" autocomplete="off" spellcheck="false"></label>
            <button type="button" class="knopf klein" id="kal-qok">Kalender verbinden</button><p class="klein" id="kal-qm" aria-live="polite"></p>` : ''}</details>
          <div class="kal-wetter">${!ort ? '<span class="blass">Für das Wetter in den Einstellungen den Ort der Firma eintragen.</span>' : !wetterAn() ? `<button type="button" class="knopf klein" id="kal-wan">Wetter für ${esc(ort)} anzeigen</button>` : wetter ? `<span>${SYMBOL[(W.get(heute) || {}).symbol] || ''} <b>${(W.get(heute) || {}).max ?? '–'}°</b> heute in ${esc(wetter.ort)}</span><span class="blass klein">${esc(wetter.quelle)}</span><button type="button" class="knopf klein" id="kal-waus">Wetter ausblenden</button>` : wetterFehler ? `<span class="blass">${esc(wetterFehler)}</span>` : '<span class="blass">Wetter wird geladen …</span>'}</div></div></div>`;
    box.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { const n = +b.dataset.n; ansicht = n === 0 ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : new Date(ansicht.getFullYear(), ansicht.getMonth() + n, 1); zeichnen(); termineLaden(); }; });
    box.querySelectorAll('[data-paket]').forEach(b => { b.onclick = () => import('../steuerberater/paket.js').then(x => x.paketFenster(b.dataset.art, b.dataset.paket)); });
    import('../steuerberater/ansicht.js').then(x => { const k = box.querySelector('#kal-csv'); if (k && !k.dataset.da) { k.dataset.da = '1'; x.csvKnopf(k); } }).catch(() => {});
    const an = box.querySelector('#kal-wan'); if (an) an.onclick = () => { merk('kontor-wetter', '1'); laden(); };
    const aus = box.querySelector('#kal-waus'); if (aus) aus.onclick = () => { merk('kontor-wetter', '0'); wetter = null; zeichnen(); };
    const v = box.querySelector('.kal-verbinden');
    if (v) {
      v.addEventListener('toggle', () => { QUELLEN = { ...(QUELLEN || {}), offen: v.open }; if (v.open && !(QUELLEN && QUELLEN.liste) && TER.eingerichtet) quellenLaden(); });
      v.querySelectorAll('[data-q]').forEach(b => { b.onclick = async () => { try { await window.kontor.server.kalender('loeschen', { nr: +b.dataset.q }); TER.key = ''; QUELLEN = { offen: true }; await quellenLaden(); termineLaden(true); } catch (e) { const m = box.querySelector('#kal-qm'); if (m) m.textContent = fehlertext(e); } }; });
      const ok = v.querySelector('#kal-qok');
      if (ok) ok.onclick = async () => { const m = box.querySelector('#kal-qm'); const url = box.querySelector('#kal-qu').value.trim(); const name = box.querySelector('#kal-qn').value.trim() || 'Kalender';
        if (!url) { box.querySelector('#kal-qu').focus(); return; } m.textContent = 'Wird geprüft …';
        try { await window.kontor.server.kalender('hinzu', { url, name }); QUELLEN = { offen: true }; TER.key = ''; await quellenLaden(); await termineLaden(true); const m2 = box.querySelector('#kal-qm'); if (m2) m2.textContent = '✓ ' + name + ' ist verbunden.'; } catch (e) { m.textContent = fehlertext(e); } };
    }
    uhr();
  };
  /* Termine des sichtbaren Zeitraums (42 Tage), 5 Minuten zwischengespeichert, alle 10 Minuten neu */
  const zeitraum = () => { const e = new Date(ansicht.getFullYear(), ansicht.getMonth(), 1); const st = plus(e, -((e.getDay() + 6) % 7)); return { von: iso(st), bis: iso(plus(st, 41)) }; };
  const termineLaden = async (neu = false) => {
    if (!window.kontor.server || !window.kontor.server.kalender) return;
    const z = zeitraum(); const key = z.von + '_' + z.bis;
    if (!neu && TER.key === key && Date.now() - TER.zeit < 300000) return;
    try { const j = await window.kontor.server.kalender('termine', z); TER = { L: j.termine || [], fehler: j.fehler || [], eingerichtet: !!j.eingerichtet, key, zeit: Date.now() }; }
    catch (e) { TER = { ...TER, eingerichtet: true, fehler: ['Termine gerade nicht abrufbar: ' + fehlertext(e)], key, zeit: Date.now() }; }
    if (document.body.contains(box)) zeichnen();
  };
  const quellenLaden = async () => { try { const j = await window.kontor.server.kalender('quellen'); QUELLEN = { ...(QUELLEN || {}), liste: j.quellen || [] }; } catch (e) { QUELLEN = { ...(QUELLEN || {}), liste: [], fehler: fehlertext(e) }; } if (document.body.contains(box)) zeichnen(); };
  const uhr = () => { const z = box.querySelector('#kal-zeit'), d = box.querySelector('#kal-datum'); if (!z) return; const n = new Date(); z.textContent = n.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); d.textContent = n.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const laden = async () => { if (!wetterAn() || !window.kontor.wetter) { zeichnen(); return; } wetterFehler = ''; zeichnen(); try { wetter = await window.kontor.wetter(ort); } catch (e) { wetterFehler = 'Wetter gerade nicht verfügbar.'; } zeichnen(); };
  const t = setInterval(() => { if (!document.body.contains(box)) { clearInterval(t); return; } uhr(); }, 15000);
  const t2 = setInterval(() => { if (!document.body.contains(box)) { clearInterval(t2); return; } termineLaden(true); }, 600000);
  laden(); termineLaden();
}
