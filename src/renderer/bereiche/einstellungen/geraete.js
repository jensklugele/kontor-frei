// Karte „Meine Geräte“: Welche Rechner dürfen an dieses Kontor? Freigeben, umbenennen, sperren. Dazu die Rückfrage, wenn ein neuer Rechner anklopft.
// Die Regeln stehen in der Datenbank (db/migrations/0013_geraete.sql). Hier wird nur gezeigt und gefragt.
import { abfrage } from '../../kern/speicher.js';
import { esc, fehlertext, frage, frageWert, meldung as kurzmeldung } from '../../kern/oberflaeche.js';
import { eigenerName, standardName, siegel } from '../../kern/geraet.js';

const G = () => window.kontor && window.kontor.geraete;
const wann = z => (z ? new Date(z).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : 'noch nie');
const ziffern = c => esc(String(c || '').slice(0, 3)) + ' ' + esc(String(c || '').slice(3));
export const liste = async () => (await abfrage('select rechnung.geraete_liste() as l'))[0].l;
const entscheiden = (id, was, name = null) => abfrage('select rechnung.geraet_entscheiden($1, $2, $3)', [id, was, name]);
/* Seit wann war ein Rechner zuletzt da? Unter drei Minuten gilt er als gerade verbunden (Kontor meldet sich jede Minute) */
export const zuletzt = (z, jetzt = Date.now()) => (z && jetzt - new Date(z) < 180e3 ? 'gerade verbunden' : 'zuletzt da: ' + wann(z));

export function zeile(g) {
  const st = g.status === 'wartet' ? `<b class="geraet-code klein">${ziffern(g.code)}</b><span class="blass">möchte rein, angefragt ${wann(g.angefragt_am)}</span>`
    : g.status === 'gesperrt' ? `<span class="blass">gesperrt seit ${wann(g.gesperrt_am)}, von ${esc(g.gesperrt_von)}</span>` : `<span class="blass">${zuletzt(g.zuletzt_am)}${g.version ? ' · Kontor ' + esc(g.version) : ''}</span>`;
  const k = (was, text, art = '') => `<button type="button" class="knopf klein ${art}" data-was="${was}">${text}</button>`;
  return `<li data-id="${esc(g.id)}" data-st="${esc(g.status)}"><div class="gz-wer">${siegel({ art: g.art, name: g.name })}${g.ich ? '<em>dieser Rechner</em>' : ''}</div><div class="gz-st">${st}</div>
    <div class="knoepfe">${g.status === 'wartet' ? k('freigeben', 'Freigeben', 'haupt') + k('ablehnen', 'Ablehnen') : g.status === 'gesperrt' ? k('entsperren', 'Wieder freigeben') : k('umbenennen', 'Umbenennen') + (g.ich ? '' : k('sperren', 'Sperren', 'gefahr'))}</div></li>`;
}

export async function geraeteKarte(box, meldung) {
  if (!G()) return;
  const neu = () => geraeteKarte(box, meldung);
  const s = await G().status(); if (!s.server) return; box.hidden = false;
  const kopf = '<h2 class="unter">Meine Geräte</h2><p class="blass">Nur diese Rechner kommen an dein Kontor. Jeder hat einen eigenen Schlüssel, den er selbst erzeugt und behält. Geht einer verloren, sperrst du ihn hier, und er ist sofort draußen.</p>';
  if (!s.erreichbar) { box.innerHTML = kopf + '<p>Die Liste gibt es nur mit Verbindung zur Datenbank.</p>'; return; }
  if (!s.eingerichtet) { box.innerHTML = kopf + '<p>In der Datenbank fehlt dafür noch der Nachtrag 0013. Bis dahin melden sich alle Rechner mit demselben Hauptpasswort an.</p>'; return; }
  const L = await liste();
  box.innerHTML = kopf + (s.eigen ? '' : `<div class="hinweiszeile">Dieser Rechner nutzt noch das Hauptpasswort. Trag ihn ein, dann bekommt er einen eigenen Schlüssel, und das Hauptpasswort verschwindet von ihm.</div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="ge-ein">Diesen Rechner eintragen</button></div>`)
    + (L.length ? `<ul class="geraete-liste">${L.map(zeile).join('')}</ul>` : '<p>Noch ist kein Rechner eingetragen.</p>')
    + '<p class="blass">Einen neuen Rechner meldest du dort mit „Anmeldung von überall“ an. Danach gibst du ihn hier frei. Sperren nimmt ihm den Zugang zur Datenbank. Eine Kopie, die schon auf seiner Festplatte liegt, löscht das nicht.</p>';
  const ein = box.querySelector('#ge-ein');
  if (ein) ein.onclick = async () => {
    if (!await frage('Diesen Rechner eintragen?', 'Kontor erzeugt einen eigenen Schlüssel und prüft, ob damit alle Rechnungen und Kunden da sind. Erst dann wird umgestellt. Klappt etwas nicht, bleibt alles, wie es ist.', { ja: 'Eintragen' })) return;
    ein.disabled = true; ein.textContent = 'Wird umgestellt …';
    try { const r = await G().eintragen(eigenerName() || standardName()); if (!r.ok) throw new Error((r.status && r.status.meldung) || 'Keine Verbindung'); meldung('Eingetragen. Dieser Rechner hat jetzt seinen eigenen Schlüssel.'); neu(); }
    catch (x) { meldung(fehlertext(x), true); ein.disabled = false; ein.textContent = 'Erneut versuchen'; }
  };
  box.querySelectorAll('.geraete-liste [data-was]').forEach(b => { b.onclick = async () => {
    const g = L.find(x => x.id === b.closest('li').dataset.id), was = b.dataset.was; let name = null;
    if (was === 'freigeben') { if (await freigabeFragen(g)) meldung(g.name + ' ist freigegeben.'); neu(); return; }
    if (was === 'sperren' && !await frage(g.name + ' sperren?', 'Der Rechner kommt sofort nicht mehr an deine Daten. Du kannst ihn hier später wieder freigeben.', { ja: 'Sperren', gefahr: true })) return;
    if (was === 'umbenennen') { name = await frageWert('Rechner umbenennen', 'So heißt er in dieser Liste und im Protokoll.', { wert: g.name, ja: 'Umbenennen', pflicht: true }); if (!name || name === g.name) return; }
    b.disabled = true; try { await entscheiden(g.id, was, name); meldung({ sperren: 'Gesperrt.', entsperren: 'Wieder freigegeben.', ablehnen: 'Abgelehnt.', umbenennen: 'Umbenannt.' }[was]); } catch (x) { meldung(fehlertext(x), true); } neu();
  }; });
}

/* Ein neuer Rechner klopft an. Der Code muss von Hand verglichen werden – deshalb steht „Freigeben“ nicht unter dem Finger, der gerade Enter drückt. */
export function freigabeFragen(g) {
  return new Promise(ok => {
    const vorher = document.activeElement, e = document.createElement('div'); e.className = 'ebene';
    e.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="gf-t"><h2 class="unter" id="gf-t">Neuer Rechner möchte an dein Kontor</h2>
      <p>${siegel({ art: g.art, name: g.name })} <span class="blass">${wann(g.angefragt_am)}</span></p><p>Steht auf dem neuen Rechner genau dieser Code?</p><p class="geraet-code">${ziffern(g.code)}</p>
      <p class="blass">Erwartest du gerade keinen neuen Rechner, dann lehne ab und ändere dein Kontor-Kennwort. Jemand kennt es dann.</p>
      <div class="knoepfe"><button type="button" class="knopf haupt" data-w="freigeben">Ja, freigeben</button><button type="button" class="knopf gefahr" data-w="ablehnen">Ablehnen</button><button type="button" class="knopf" data-w="">Später</button></div></div>`;
    const zu = w => { e.remove(); if (vorher && vorher.focus) vorher.focus(); ok(w); };
    e.querySelectorAll('[data-w]').forEach(b => { b.onclick = async () => { if (!b.dataset.w) return zu(false); b.disabled = true; try { await entscheiden(g.id, b.dataset.w); zu(b.dataset.w === 'freigeben'); } catch (x) { kurzmeldung(fehlertext(x), true); zu(false); } }; });
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); zu(false); } }); document.body.append(e); e.querySelector('[data-w=""]').focus();
  });
}
/* Läuft im Hintergrund mit: einmal in 20 Sekunden nachsehen, jede Anfrage nur einmal von selbst zeigen */
export function geraeteWache() {
  const gezeigt = new Set(); let laeuft = false, uhr = null;
  const schau = async () => {
    if (laeuft || document.hidden || document.querySelector('.ebene, .tresor-ebene, .sperrbild')) return; laeuft = true;
    try {
      const s = await G().status(); if (!s.server) { clearInterval(uhr); return; } if (!s.erreichbar || !s.eingerichtet) return;
      for (const g of await liste()) if (g.status === 'wartet' && !gezeigt.has(g.id)) { gezeigt.add(g.id); if (await freigabeFragen(g)) kurzmeldung(g.name + ' ist freigegeben.'); }
    } catch (e) { /* nächster Versuch */ } finally { laeuft = false; }
  };
  if (!G()) return; uhr = setInterval(schau, 20000); setTimeout(schau, 5000);
}
