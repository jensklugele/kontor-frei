// Eine Verbindung im Blick: Klick auf „Supabase“, „IONOS“ oder „Lokal“ zeigt genau diese eine, so wie sie gerade ist.
// Es wird nur gezeichnet, was wirklich passiert: Punkte laufen nur, wenn gerade Daten unterwegs sind oder geprüft wird. Die Geschichte mit allen Stationen ist die Demo (kern/datenfluss.js).
import { offeneAbfragen } from './speicher.js';
import { eigenerName, standardName } from './geraet.js';
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uhr = z => new Date(z).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
const mehr = (n, e, m) => n + ' ' + (n === 1 ? e : m);
export const NAMEN = Object.freeze({ supabase: 'Supabase', ionos: 'IONOS', lokal: 'Lokal' });
/* Technische Fehler in Alltagssprache. Der genaue Wortlaut steht im Fenster trotzdem dabei. */
export function klartext(meldung = '') {
  const m = String(meldung);
  if (/Kein Netz|ENETUNREACH|ENOTFOUND|EAI_AGAIN|Netz weg|Aufgewacht/i.test(m)) return 'Der Rechner findet gerade keinen Weg ins Internet.';
  if (/Schlüsselbund/i.test(m)) return 'Internet ist da. Der Mac gibt nur das gespeicherte Passwort nicht frei. Kontor beenden, neu starten und bei der Frage nach dem Schlüsselbund „Immer erlauben“ wählen.';
  if (/password|28P01|SASL|Passwort/i.test(m)) return 'Der Server antwortet, nimmt aber das Passwort nicht an.';
  if (/timeout|ETIMEDOUT|abgelaufen|EHOSTUNREACH|zu lange/i.test(m)) return 'Der Server antwortet nicht. Oft sperrt das WLAN oder eine Firewall die Datenbank.';
  if (/ECONNREFUSED|ECONNRESET|terminated|closed/i.test(m)) return 'Die Verbindung wurde abgewiesen oder abgebrochen.';
  if (/ENOENT|EACCES|EPERM|EROFS|EIO|ENODEV|UNKNOWN/i.test(m)) return 'Der Ordner ist nicht erreichbar. Liegt er auf einer externen Festplatte, ist sie vermutlich nicht angesteckt.';
  if (/ENOSPC/i.test(m)) return 'Die Festplatte ist voll.';
  return '';
}
/* Aus dem, was das Hauptprogramm meldet, wird genau ein Zustand: { st: ok | sync | fehler | aus, kopf, text, fakten } */
export function lage(teil, { status = {}, ping = null, server = null, ordner = null, online = true } = {}) {
  const l = status.lokal || {}, F = [];
  if (teil === 'ionos') {
    if (!server) return { st: 'sync', kopf: 'Wird geprüft …', text: '', fakten: F };
    if (!server.eingerichtet) return { st: 'aus', kopf: 'Nicht eingerichtet', text: 'Kontor läuft auch ohne diesen Server. Mit ihm gehen Mailversand, Sicherung und Updates.', fakten: F };
    F.push(['Aufgaben', 'Mail, Sicherung, Updates']); if (server.host) F.push(['Server', server.host]); if (server.ok) F.push(['Antwortzeit', server.ms + ' ms']);
    return server.ok ? { st: 'ok', kopf: 'Verbunden', text: 'Der Server antwortet.', fakten: F }
      : { st: 'fehler', kopf: 'Nicht verbunden', text: online ? 'Internet ist da, aber der Server antwortet nicht.' : 'Der Rechner hat gerade kein Internet.', fakten: F };
  }
  if (teil === 'supabase') {
    F.push(['Aufgabe', 'Datenbank: Rechnungen, Kunden, Protokoll']);
    if (status.art !== 'server') return { st: 'aus', kopf: 'Nicht eingerichtet', text: 'Kontor läuft hier nur auf diesem Rechner. Das ist in Ordnung.', fakten: F };
    if (ping && ping.ok) { F.push(['Antwortzeit', ping.ms + ' ms']); if (status.nurLesen) F.push(['Rechte', 'nur lesen']); return { st: 'ok', kopf: 'Verbunden', text: 'Die Datenbank antwortet.', fakten: F }; }
    if (!ping) return { st: 'sync', kopf: 'Wird geprüft …', text: '', fakten: F };
    const grund = status.grund || ping.meldung || status.meldung || '';
    if (l.ausstehend) F.push(['Wartet', mehr(l.ausstehend, 'Änderung', 'Änderungen')]);
    if (grund && !/^Offline/.test(grund)) F.push(['Meldung', grund]);
    return { st: 'fehler', kopf: 'Nicht verbunden', text: (klartext(grund) || (online ? 'Internet ist da, aber die Datenbank antwortet nicht.' : 'Der Rechner hat gerade kein Internet.')) + (status.offline ? ' Kontor arbeitet solange mit der lokalen Kopie und versucht es alle 30 Sekunden neu.' : ''), fakten: F };
  }
  if (status.verhext) return { st: 'ok', kopf: 'Vorführung', text: 'Alles liegt nur im Arbeitsspeicher und ist erfunden.', fakten: F };
  if (status.art !== 'server') return status.bereit === false ? { st: 'fehler', kopf: 'Problem', text: klartext(status.meldung) || status.meldung || '', fakten: F } : { st: 'ok', kopf: 'Bereit', text: 'Alle Daten liegen auf diesem Rechner. Kontor braucht dafür kein Internet.', fakten: F };
  if (ordner && ordner.ordner) F.push(['Ordner', ordner.ordner]);
  if (l.stand) F.push(['Stand', uhr(l.stand)]);
  if (l.ausstehend) F.push(['Wartet aufs Netz', mehr(l.ausstehend, 'Änderung', 'Änderungen')]);
  if (l.zustand === 'sync') return { st: 'sync', kopf: 'Wird abgeglichen …', text: l.meldung || '', fakten: F };
  if (l.zustand === 'fehler') { if (l.meldung) F.push(['Meldung', l.meldung]); return { st: 'fehler', kopf: 'Problem', text: klartext(l.meldung) || 'Die lokale Kopie konnte nicht aufgefrischt werden.', fakten: F }; }
  if (l.zustand === 'offline') return { st: 'ok', kopf: 'Bereit', text: 'Die lokale Kopie ist da, Kontor arbeitet gerade damit. Es fehlt nur die Verbindung zur Datenbank. Entwürfe gehen, Rechnungsnummern gibt es erst wieder mit Netz.', fakten: F };
  if (l.zustand === 'bereit') return { st: 'ok', kopf: 'Bereit', text: l.stand ? 'Auf diesem Rechner liegt eine Kopie. Damit geht es auch ohne Internet weiter.' : 'Die erste Kopie wird gleich angelegt.', fakten: F };
  return { st: 'aus', kopf: 'Noch keine Kopie', text: 'Sobald Kontor einmal mit der Datenbank verbunden ist, legt es hier eine Kopie an.', fakten: F };
}
const ZIEL = {
  supabase: '<path d="M656 96v106q50 24 100 0V96" class="fl"/><ellipse cx="706" cy="96" rx="50" ry="16" class="fl"/><path d="M656 131q50 24 100 0M656 166q50 24 100 0"/><path d="M700 116l-14 22h16l-8 22 22-28h-15l7-16z" class="ze"/>',
  ionos: '<rect x="650" y="78" width="112" height="132" rx="10" class="fl"/><path d="M650 122h112M650 166h112M732 100h14M732 144h14M732 188h14"/><path d="M668 92h36v18h-36zM668 92l18 11 18-11" class="ze"/><path d="M668 153l5-9h12l3 4h14v14h-34zM677 188l6 6 12-12" class="ze"/>',
  lokal: '<rect x="640" y="98" width="132" height="92" rx="12" class="fl"/><path d="M640 160h132M660 175h34"/><circle cx="752" cy="175" r="4.5" class="la"/><path d="M682 118h48v28h-48zM692 118v-8h28v8" class="ze"/>'
};
export function bildEine(teil, geraet = 'Dieser Rechner') {
  const p = 'M246 144C340 144 330 96 420 96S520 144 626 144', wo = { supabase: 'Supabase · Frankfurt', ionos: 'IONOS', lokal: 'Festplatte' }[teil];
  const lauf = (n, d, zur) => Array.from({ length: n }, (_, i) => `<circle r="5" class="${zur ? 'zu' : 'hin'}"><animateMotion dur="${d}s" begin="${-(i * d / n).toFixed(2)}s" repeatCount="indefinite" path="${p}"${zur ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}/></circle>`).join('');
  return `<svg class="vb" data-st="sync" viewBox="0 0 860 270" role="img" aria-label="Verbindung von diesem Rechner zu ${esc(wo)}"><g class="ding"><rect x="92" y="78" width="146" height="96" rx="10" class="fl"/><path d="M165 174v22M128 200h74"/><path d="M112 102h56M112 120h84M112 138h40" class="ze"/></g>
  <path d="${p}" class="weg"/><g class="lauf">${lauf(4, 2.6)}${lauf(3, 3.4, true)}</g><circle r="6" class="herz"><animateMotion dur="7s" repeatCount="indefinite" path="${p}" keyPoints="0;1;1" keyTimes="0;.45;1" calcMode="linear"/><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.05;.4;.46;1" dur="7s" repeatCount="indefinite"/></circle>
  <g class="gut" transform="translate(424 96)"><circle r="24"/><path d="M-10 1l7 8 14-17"/></g><g class="weh" transform="translate(424 96)"><circle r="24"/><path d="M-9 -9l18 18M9 -9l-18 18"/></g><g class="ding">${ZIEL[teil]}</g>
  <text x="165" y="238" text-anchor="middle">${esc(geraet)}</text><text x="706" y="238" text-anchor="middle">${esc(wo)}</text></svg>`;
}

let OFFEN = false;
export async function verbindungZeigen(teil, { danach = () => {} } = {}) {
  if (OFFEN || !NAMEN[teil]) return; OFFEN = true;
  const K = window.kontor, vorher = document.activeElement, e = document.createElement('div'); e.className = 'ebene verbindung';
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  e.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="vb-t"><div class="vb-kopf"><h2 class="unter" id="vb-t">${NAMEN[teil]}</h2><a class="knopf klein" href="#start" data-haus title="Zurück zur Startansicht" aria-label="Zurück zur Startansicht"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg></a></div>
    ${bildEine(teil, eigenerName() || standardName() || 'Dieser Rechner')}
    <div class="vb-text" aria-live="polite"><b></b><p></p></div><dl class="vb-fakten"></dl><p class="vb-test" role="status"></p>
    <div class="knoepfe"><button type="button" class="knopf haupt" data-test>Verbindung testen</button><button type="button" class="knopf" data-ordner hidden>Ordner oder Festplatte wählen</button><a class="knopf" href="#sicherung" data-einr>Einrichten</a><button type="button" class="knopf" data-demo>Demo ansehen</button><button type="button" class="knopf" data-x>Schließen</button></div></div>`;
  const q = s => e.querySelector(s), svg = q('svg.vb'); let zuletzt = {}, pruefe = false, uhrwerk = null, takt = null, weg = false;
  const nimm = async f => { try { return await f(); } catch (x) { return null; } };
  const holen = async () => { const status = await nimm(() => K.daten.status()) || {}; return { status, ping: teil === 'supabase' && status.art === 'server' ? await nimm(() => K.daten.ping()) || { ok: false } : null, server: teil === 'ionos' ? await nimm(() => K.server.ping()) || { eingerichtet: false } : null, ordner: teil === 'lokal' && K.ablage && K.ablage.lokalOrdner ? await nimm(() => K.ablage.lokalOrdner()) : null, online: navigator.onLine }; };
  const malen = d => {
    zuletzt = d; const z = lage(teil, d); svg.dataset.st = z.st; q('.vb-text b').textContent = z.kopf; q('.vb-text p').textContent = z.text; q('.vb-text').dataset.st = z.st;
    q('.vb-fakten').innerHTML = z.fakten.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    q('[data-ordner]').hidden = !(teil === 'lokal' && d.status.art === 'server' && !d.status.verhext && K.ablage && K.ablage.lokalWaehlen);
  };
  const auffrischen = async () => { const d = await holen(); if (!weg) malen(d); return d; };
  const sagen = (t, gut) => { q('.vb-test').textContent = t; q('.vb-test').dataset.gut = gut == null ? '' : String(gut); };
  const zu = () => { if (weg) return; weg = true; clearInterval(uhrwerk); clearInterval(takt); e.remove(); OFFEN = false; danach(); if (vorher && vorher.focus) vorher.focus(); };
  q('[data-test]').onclick = async ev => {
    const b = ev.currentTarget; if (pruefe) return; pruefe = true; b.disabled = true; svg.classList.add('aktiv'); sagen('Kontor prüft …');
    const t0 = Date.now(); let d = await holen(), text, gut;
    if (teil === 'supabase' && d.status.art === 'server' && !(d.ping && d.ping.ok)) {   // gerade getrennt: einmal frisch anklopfen, nur lesend
      try { const c = await K.verbindung.lesen(), r = await K.verbindung.testen(c); gut = !!r.ok; text = r.ok ? 'Die Datenbank antwortet wieder. Kontor schaltet in den nächsten 30 Sekunden von selbst um.' : r.fehler; }
      catch (x) { const m = String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); gut = false; text = 'Geprüft um ' + new Date().toLocaleTimeString('de-DE') + ': keine Verbindung.' + (m === d.status.grund ? '' : ' ' + klartext(m) + ' (' + m + ')'); }
    } else { const z = lage(teil, d); gut = z.st === 'ok' || z.st === 'sync'; text = z.st === 'aus' ? z.text : gut ? 'Geprüft um ' + new Date().toLocaleTimeString('de-DE') + ': alles in Ordnung.' : z.text; if (z.st === 'aus') gut = null; }
    await new Promise(r => setTimeout(r, Math.max(0, 1100 - (Date.now() - t0))));
    if (weg) return; malen(d); sagen(text, gut); svg.classList.remove('aktiv'); b.disabled = false; pruefe = false;
  };
  q('[data-ordner]').onclick = async ev => {
    const b = ev.currentTarget, l = zuletzt.status && zuletzt.status.lokal || {};
    if (l.zustand === 'offline' || l.ausstehend) { sagen('Das geht erst wieder mit Internet. Sonst könnten Änderungen verloren gehen, die noch warten.', false); return; }
    b.disabled = true; sagen('Bitte den Ordner auswählen. Kontor legt darin einen eigenen Ordner „Lokal“ an.');
    try { const o = await K.ablage.lokalWaehlen(), d = await auffrischen(), z = lage('lokal', d); if (!o) sagen('Nichts geändert.'); else if (z.st === 'fehler') sagen('Der neue Ordner ist gewählt, aber die Kopie liegt dort noch nicht. ' + z.text, false); else sagen('Die Kopie liegt jetzt hier: ' + o + '. Ist das eine externe Festplatte, steck sie an, bevor du ohne Internet arbeitest.', true); }
    catch (x) { sagen(String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), false); }
    b.disabled = false;
  };
  q('[data-demo]').onclick = async () => { const s = zuletzt.status || {}; zu(); (await import('./datenfluss.js')).datenflussZeigen({ status: s }); };
  q('[data-x]').onclick = zu; q('[data-einr]').onclick = zu; q('[data-haus]').onclick = zu;
  e.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); zu(); } });
  e.addEventListener('pointerdown', ev => { if (ev.target === e) zu(); });
  document.body.append(e); if (ruhig) svg.pauseAnimations(); q('[data-test]').focus();
  if (teil !== 'ionos') takt = setInterval(() => { if (!pruefe) svg.classList.toggle('aktiv', offeneAbfragen() > 0); }, 300);
  await auffrischen(); if (!weg) uhrwerk = setInterval(() => { if (!pruefe) auffrischen(); }, 5000);
}
