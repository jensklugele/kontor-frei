// Startseite (Cockpit) – Oberfläche: große Uhr, Arbeitszeit mit Zeitkonto, Zu erledigen, Zuletzt bearbeitet, Meilensteine.
import { verhext } from '../../kern/schoner-wahl.js';
import { VERHEXT } from '../../kern/bruecke.js';
import { esc, meldung, fehlertext, db } from '../../kern/oberflaeche.js';
import { MED, medStand, medWert, medErreicht, medNeu, zuErledigen, zuletzt, kw, hms, hm, monate, zeitkontoMonat, zeitkontoCsv, uhrDe } from './cockpit-kern.js';
import { ausZeile, wofuer, sgn, istPost, statusText } from '../rechnungen/kern.js';

const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const MONN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MED_KEY = 'kontor-medaillen';
const SVGNS = 'http://www.w3.org/2000/svg';

export async function datenLaden() {
  const [zeilen, firma] = await Promise.all([
    db.liste('rechnungen'),
    db.abfrage('select doc from rechnung.firma where id = 1').then(r => (r[0] || {}).doc || {}).catch(() => ({}))
  ]);
  return { liste: zeilen.map(ausZeile), firma };
}

/* ---------- Große Uhr (analog + digital, Datum, KW) ---------- */
export function uhrAnbringen(box) {
  const zahlen = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6; return `<text x="${(50 + 30.5 * Math.sin(a)).toFixed(2)}" y="${(53.6 - 30.5 * Math.cos(a)).toFixed(2)}">${i + 1}</text>`; }).join('');
  const striche = Array.from({ length: 60 }, (_, i) => `<line x1="50" y1="${i % 5 ? 6 : 5}" x2="50" y2="${i % 5 ? 8 : 10}" transform="rotate(${i * 6} 50 50)" class="${i % 5 ? 'st' : 'sg'}"/>`).join('');
  box.innerHTML = `<svg class="uhr" viewBox="0 0 100 100" role="img" aria-label="Uhr"><circle cx="50" cy="50" r="47" class="zb"/>${striche}<g class="zz">${zahlen}</g>
    <line data-z="h" x1="50" y1="54" x2="50" y2="29" class="zh"/><line data-z="m" x1="50" y1="56" x2="50" y2="17" class="zm"/>
    <g data-z="s"><line x1="50" y1="60" x2="50" y2="12" class="zs"/><circle cx="50" cy="12" r="1.6" class="zsd"/></g><circle cx="50" cy="50" r="2.8" class="zk"/><circle cx="50" cy="50" r="1.1" class="zm2"/></svg>
    <div class="uhrt"><span class="uhr-dig" aria-live="off"></span><span class="blass uhr-dat"></span></div>`;
  const z = k => box.querySelector(`[data-z="${k}"]`);
  const tick = () => {
    if (verhext()) return; const d = new Date(); const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    z('h').setAttribute('transform', `rotate(${h * 30} 50 50)`); z('m').setAttribute('transform', `rotate(${m * 6} 50 50)`); z('s').setAttribute('transform', `rotate(${s * 6} 50 50)`);
    box.querySelector('.uhr-dig').textContent = d.toLocaleTimeString('de-DE');
    box.querySelector('.uhr-dat').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).replace('. ', '.\u00a0') + ' · KW\u00a0' + kw(d);
  };
  /* Verhext (Bildschirmschoner): alles dreht rückwärts, erst zögernd, dann in Schwung. Beim Aufwachen stimmt sofort wieder die echte Zeit. */
  let hexe = 0; const hexen = () => { clearInterval(hexe); hexe = 0; if (!verhext()) { tick(); return; } const ab = Date.now(); hexe = setInterval(() => {
    const s = (Date.now() - ab) / 1000, v = s < 6 ? s * s / 12 : s - 3, d = new Date(ab - v * 45000), e = new Date(ab), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    z('h').setAttribute('transform', `rotate(${h * 30} 50 50)`); z('m').setAttribute('transform', `rotate(${m * 6} 50 50)`); z('s').setAttribute('transform', `rotate(${e.getSeconds() * 6 - v * 48} 50 50)`); box.querySelector('.uhr-dig').textContent = d.toLocaleTimeString('de-DE'); }, 50); };
  addEventListener('kontor:verhext', hexen); tick(); if (verhext()) hexen(); const t = setInterval(tick, 1000); return () => { clearInterval(t); clearInterval(hexe); removeEventListener('kontor:verhext', hexen); };
}

/* ---------- Arbeitszeit (Stoppuhr) mit Zeitkonto ---------- */
export const az = async aktion => (await db.abfrage('select rechnung.az($1) as r', [aktion]))[0].r;
export function arbeitszeitAnbringen(box) {
  box.innerHTML = `<span class="blass">Arbeitszeit im Kontor</span><span class="az-lauf" aria-live="off">00:00:00</span>
    <dl class="az-sum"><div><dt>Heute</dt><dd>–</dd></div><div><dt>Woche</dt><dd>–</dd></div><div><dt>Monat</dt><dd>–</dd></div></dl>
    <div class="az-knoepfe"><button type="button" class="knopf az-knopf" disabled aria-pressed="false">…</button><button type="button" class="knopf az-konto" title="Zeitkonto ansehen">Zeitkonto</button></div>`;
  const summen = box.querySelectorAll('.az-sum dd');
  const A = { seit: null, off: 0, heute: 0, woche: 0, monat: 0 }; const b = box.querySelector('.az-knopf');
  const setzen = r => { if (!r) return; A.seit = r.laeuft_seit ? new Date(r.laeuft_seit).getTime() : null; A.off = Date.now() - new Date(r.jetzt).getTime();
    const lauf = A.seit ? (Date.now() - A.off - A.seit) / 1000 : 0; A.heute = Number(r.heute_s || 0) - lauf; A.woche = Number(r.woche_s || 0) - lauf; A.monat = Number(r.monat_s || 0) - lauf; zeichnen(); };
  const zeichnen = () => {
    const lauf = A.seit ? (Date.now() - A.off - A.seit) / 1000 : 0; box.classList.toggle('laeuft', !!A.seit);
    box.querySelector('.az-lauf').textContent = hms(lauf); b.disabled = false; b.textContent = A.seit ? '■ Stopp' : '▶ Start'; b.setAttribute('aria-pressed', A.seit ? 'true' : 'false');
    [A.heute, A.woche, A.monat].forEach((x, i) => { summen[i].textContent = hm(x + lauf); });
  };
  b.onclick = async () => { b.disabled = true; try { setzen(await az(A.seit ? 'stop' : 'start')); meldung(A.seit ? 'Zeiterfassung läuft.' : 'Zeiterfassung gestoppt.'); } catch (e) { meldung('Zeiterfassung nicht möglich: ' + fehlertext(e), true); b.disabled = false; } };
  box.querySelector('.az-konto').onclick = zeitkonto;
  az('status').then(setzen).catch(e => { box.querySelector('.az-sum').textContent = 'Nicht verfügbar: ' + fehlertext(e); });
  const t = setInterval(zeichnen, 1000); return () => clearInterval(t);
}
/* automatisch: startet beim Öffnen, Lebenszeichen jede Minute (verwaiste Sitzungen endet die Datenbank nach 3 Minuten) */
let AUTO = false;
export async function arbeitszeitAutomatisch() {
  if (AUTO) return; AUTO = true;
  const st = await db.status().catch(() => ({})); if (!st.bereit || st.nurLesen) return;
  try { await az('auto'); } catch (e) { return; }
  setInterval(() => { az('puls').catch(() => {}); }, 60000);
}
export const arbeitszeitBeenden = () => az('stop').catch(() => {});

export async function zeitkonto() {
  let E = []; try { E = (await az('liste')).eintraege || []; } catch (e) { meldung('Zeitkonto nicht verfügbar: ' + fehlertext(e), true); return; }
  const ms = monate(E); let mon = ms[0] || new Date().toISOString().slice(0, 7);
  const e = document.createElement('div'); e.className = 'ebene'; document.body.append(e);
  const zu = () => e.remove();
  const zeichne = () => {
    const z = zeitkontoMonat(E, mon);
    e.innerHTML = `<div class="dialog weit" role="dialog" aria-modal="true" aria-labelledby="zk-h"><h2 class="unter" id="zk-h">Zeitkonto</h2>
      <p class="blass">Wird automatisch erfasst, solange Kontor geöffnet ist. Mit „Stopp“ pausierst du bis zum nächsten Öffnen.</p>
      <label class="feld"><span>Monat</span><select id="zk-m">${(ms.length ? ms : [mon]).map(m => `<option value="${m}" ${m === mon ? 'selected' : ''}>${MONN[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}</option>`).join('')}</select></label>
      <div class="ms-stat"><div><span class="blass">Gesamt im Monat</span><b>${hm(z.ges)}</b></div><div><span class="blass">Arbeitstage</span><b>${z.tage}</b></div><div><span class="blass">Ø je Arbeitstag</span><b>${z.tage ? hm(z.schnitt) : '–'}</b></div><div><span class="blass">Sitzungen</span><b>${z.M.length}</b></div></div>
      <div class="tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Datum</th><th scope="col">Beginn</th><th scope="col">Ende</th><th scope="col" class="zahl">Dauer</th><th scope="col">Art</th></tr></thead><tbody>
      ${Object.entries(z.T).map(([d, L]) => L.map((x, k) => `<tr><td>${k ? '' : esc(d)}</td><td>${uhrDe(x.start)}</td><td>${uhrDe(x.ende)}</td><td class="zahl">${hms(x.sek)}</td><td class="blass">${esc(x.quelle || '')}</td></tr>`).join('') + `<tr class="summe"><td colspan="3">Summe ${esc(d)}</td><td class="zahl">${hm(L.reduce((s, x) => s + Number(x.sek || 0), 0))}</td><td></td></tr>`).join('') || '<tr><td colspan="5" class="blass">Noch keine Einträge.</td></tr>'}
      </tbody></table></div>
      <div class="knoepfe"><button type="button" class="knopf" id="zk-csv" ${z.M.length ? '' : 'disabled'}>Als CSV (Excel)</button><button type="button" class="knopf haupt" id="zk-x">Schließen</button></div></div>`;
    e.querySelector('#zk-x').onclick = zu; e.querySelector('#zk-m').onchange = ev => { mon = ev.target.value; zeichne(); };
    e.querySelector('#zk-csv').onclick = async () => { try { const ort = await window.kontor.datei.speichern('Zeitkonto_' + mon + '.csv', zeitkontoCsv(z.M)); if (ort) meldung('Gespeichert: ' + ort); } catch (x) { meldung(fehlertext(x), true); } };
    e.querySelector('#zk-x').focus();
  };
  zeichne(); e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); }); e.onclick = ev => { if (ev.target === e) zu(); };
}

/* ---------- Zu erledigen + Zuletzt bearbeitet ---------- */
export function erledigenHtml(d, druckOffen) {
  const z = zuErledigen(d.liste, { druckOffen, istPost });
  const p = [];
  if (z.entwuerfe) p.push(`<li><button type="button" class="link" data-f="entwurf">${z.entwuerfe} ${z.entwuerfe === 1 ? 'Entwurf wartet' : 'Entwürfe warten'}</button> aufs Festschreiben.</li>`);
  if (z.unversendet) p.push(`<li><button type="button" class="link" data-f="offen">${z.unversendet} ${z.unversendet === 1 ? 'Rechnung ist' : 'Rechnungen sind'}</button> festgeschrieben, aber noch nicht verschickt.</li>`);
  if (z.druckOffen) p.push(`<li><button type="button" class="link" data-druck>${z.druckOffen} versendete ${z.druckOffen === 1 ? 'Rechnung ist' : 'Rechnungen sind'}</button> noch nicht ausgedruckt.</li>`);
  if (z.post) p.push(`<li>${z.post} ${z.post === 1 ? 'Rechnung ging' : 'Rechnungen gingen'} per Post.</li>`);
  return p.length ? `<h2 class="unter">Zu erledigen</h2><ul class="erledigen">${p.join('')}</ul>` : '<h2 class="unter">Zu erledigen</h2><p class="blass">Alles erledigt ✓</p>';
}
export function zuletztHtml(d, ansicht = 'brutto') {
  const L = zuletzt(d.liste, 6); const calc = window.HMS && window.HMS.calc;
  return `<h2 class="unter">Zuletzt bearbeitet</h2><div class="tabellenrahmen"><table class="liste"><thead><tr><th scope="col">Nr.</th><th scope="col">Objekt</th><th scope="col" class="zahl">${ansicht === 'netto' ? 'Netto' : 'Brutto'}</th><th scope="col">Status</th></tr></thead><tbody>
    ${L.map(i => `<tr class="klickbar${istPost(i) && i.status !== 'storniert' ? ' postzeile' : ''}" tabindex="0" data-nr="${esc(i.nr)}"><td>${esc(i.nr)}</td><td>${esc(wofuer(i))}</td><td class="zahl">${calc ? EUR.format(sgn(i) * calc(i)[ansicht === 'netto' ? 'netto' : 'brutto']) : ''}</td><td><span class="pille ${i.status === 'bezahlt' ? 'bezahlt' : i.status === 'storniert' ? 'storniert' : i.status === 'entwurf' ? 'entwurf' : 'offen'}">${esc(statusText(i))}</span></td></tr>`).join('') || '<tr><td colspan="4" class="blass">Noch keine Rechnungen.</td></tr>'}
    </tbody></table></div>`;
}

/* ---------- Meilensteine ---------- */
const gesehen = () => { try { return JSON.parse(localStorage.getItem(MED_KEY) || 'null'); } catch (e) { return null; } };
const merken = ids => { if (VERHEXT) return; /* erfundene Umsätze verdienen keine Medaillen */ try { localStorage.setItem(MED_KEY, JSON.stringify(ids)); } catch (e) { /* ohne Speicher */ } };
const siegel = (m, ok) => `<span class="siegel${ok ? ' ok' : ''} s-${m.stufe}" aria-hidden="true">${ok ? '✓' : esc(m.sym)}</span>`;

/* Neue Medaillen seit dem letzten Mal feiern; beim allerersten Mal nur merken */
export function medaillenPruefen(d) {
  if (!window.HMS || VERHEXT) return 0; const st = medStand(d.liste, d.firma.altUmsatz, window.HMS.calc); const g = gesehen();
  const neu = medNeu(st, g); if (!g) merken(medErreicht(st));
  if (neu.length) { const m = MED.find(x => x.id === neu[neu.length - 1]); feiern(m, () => merken(medErreicht(st))); }
  return neu.length;
}
function feiern(m, fertig) {
  const e = document.createElement('div'); e.className = 'ebene medfeier';
  e.innerHTML = `<div class="dialog klein" role="dialog" aria-modal="true" aria-labelledby="mf-h">${siegel(m, true)}<h2 class="unter" id="mf-h">Neue Medaille: ${esc(m.name)}!</h2><p>${esc(m.txt)}</p><div class="knoepfe"><button type="button" class="knopf haupt">Weiter so 💪</button></div></div>`;
  document.body.append(e); const b = e.querySelector('button'); const zu = () => { e.remove(); fertig(); };
  b.onclick = zu; b.focus(); e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); });
}

export async function meilensteine() {
  let d; try { d = await datenLaden(); } catch (x) { meldung(fehlertext(x), true); return; }
  const st = medStand(d.liste, d.firma.altUmsatz, window.HMS.calc); merken(medErreicht(st));
  const hat = medErreicht(st); const best = Object.entries(st.pj).sort((x, y) => y[1] - x[1])[0]; const alt = d.firma.altUmsatz || {};
  const altJ = []; for (let j = 2020; j <= new Date().getFullYear(); j++) if (!st.jahreR.has(String(j))) altJ.push(j);
  const zeile = m => { const v = medWert(m, st), ok = v >= m.ziel, p = Math.min(100, v / m.ziel * 100);
    return `<tr class="${ok ? 'ok' : ''}"><td>${siegel(m, ok)}</td><td><b>${esc(m.name)}</b><br><span class="blass">${esc(m.txt)}</span></td>
      <td class="zahl">${ok ? '<span class="erreicht">erreicht</span>' : `<div class="ms-balken" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100" aria-label="Fortschritt ${esc(m.name)}"><i data-p="${p.toFixed(1)}"></i></div><span class="blass">${Math.round(p)} %</span>`}</td></tr>`; };
  const gruppe = (t, arr) => `<h3 class="unter">${t}</h3><table class="liste ms-tab"><tbody>${arr.map(zeile).join('')}</tbody></table>`;
  const e = document.createElement('div'); e.className = 'ebene';
  e.innerHTML = `<div class="dialog weit" role="dialog" aria-modal="true" aria-labelledby="ms-h"><h2 class="unter" id="ms-h">Meilensteine <span class="blass">${hat.length} von ${MED.length} erreicht</span></h2>
    <div class="ms-stat"><div><span class="blass">Rechnungen festgeschrieben</span><b>${st.anzahl}</b></div><div><span class="blass">Umsatz gesamt (netto)</span><b>${EUR.format(st.umsatz)}</b></div>
      <div><span class="blass">Bestes Jahr</span><b>${best ? esc(best[0]) + ' · ' + EUR.format(best[1]) : '–'}</b></div><div><span class="blass">Ø je Rechnung</span><b>${st.anzahl ? EUR.format(st.umsatz / st.anzahl) : '–'}</b></div></div>
    <h3 class="unter">Umsatz nach Jahren (netto)</h3><table class="liste ms-tab"><tbody>${Object.entries(st.pj).sort().map(([j, v]) => `<tr><td>${esc(j)}${st.jahreR.has(j) ? '' : ' <span class="blass">(selbst eingetragen)</span>'}</td><td class="zahl">${EUR.format(v)}</td></tr>`).join('') || '<tr><td class="blass">Noch keine festgeschriebenen Rechnungen.</td></tr>'}</tbody></table>
    ${altJ.length ? `<details class="ms-alt"><summary>Frühere Jahre ergänzen (ohne Rechnungen im Programm)</summary><p class="blass">Netto-Jahresumsatz aus alten Unterlagen. Zählt nur für die Meilensteine, nicht für Buchhaltung oder Steuerberater.</p>
      <div class="ms-altgrid">${altJ.map(j => `<label class="feld"><span>${j}</span><input type="number" min="0" step="0.01" inputmode="decimal" data-j="${j}" value="${alt[j] != null ? esc(String(alt[j])) : ''}" placeholder="0,00"></label>`).join('')}</div>
      <button type="button" class="knopf" id="ms-alt-ok">Speichern</button></details>` : ''}
    ${gruppe('Nach Anzahl', MED.filter(m => m.art === 'anzahl'))}${gruppe('Nach Umsatz', MED.filter(m => m.art !== 'anzahl'))}
    <div class="knoepfe"><button type="button" class="knopf haupt" id="ms-x">Schließen</button></div></div>`;
  document.body.append(e); e.querySelectorAll('.ms-balken i').forEach(i => { i.style.width = i.dataset.p + '%'; });
  const zu = () => e.remove(); e.querySelector('#ms-x').onclick = zu; e.querySelector('#ms-x').focus();
  e.addEventListener('keydown', ev => { if (ev.key === 'Escape') zu(); }); e.onclick = ev => { if (ev.target === e) zu(); };
  const sv = e.querySelector('#ms-alt-ok');
  if (sv) sv.onclick = async () => {
    const a = {}; e.querySelectorAll('.ms-altgrid input').forEach(i => { const v = parseFloat(String(i.value).replace(',', '.')); if (v > 0) a[i.dataset.j] = Math.round(v * 100) / 100; });
    try { const neu = { ...d.firma, altUmsatz: a }; delete neu._id; await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]); meldung('Frühere Umsätze gespeichert.'); zu(); meilensteine(); } catch (x) { meldung('Speichern nicht möglich: ' + fehlertext(x), true); }
  };
}
