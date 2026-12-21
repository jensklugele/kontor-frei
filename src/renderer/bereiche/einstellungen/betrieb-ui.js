// „Dein Betrieb“: Branche (Knöpfe nach Gruppen), Rechtsform, Mitarbeiter, Startpaket und Layout-Katalog.
// Wird im Erststart und unter Einstellungen verwendet. Kein Inline-Stil (Sicherheitsregel) – Farben über Klassen/CSSOM.
import { esc } from '../../kern/oberflaeche.js';
import { GRUPPEN, RECHTSFORMEN, MITARBEITER_STUFEN, LAYOUTS, layoutFuer, gruppeVon, STARTPAKETE } from './branchen.js';

const THEMA = { klassisch: 'Klassisch', modern: 'Modern', elegant: 'Elegant', kompakt: 'Kompakt' };

/* box: Element; start: { branche: {gruppe, name}, rechtsform, mitarbeiterAnzahl, mitarbeiter: [], layoutId }; optionen: { startpaketHaken } */
export function betriebFormular(box, start = {}, { startpaketHaken = false, layoutAuto = false } = {}) {
  const Z = { gruppe: (start.branche && start.branche.gruppe) || '', branche: (start.branche && start.branche.name) || '', rechtsform: start.rechtsform || '',
    anzahl: start.mitarbeiterAnzahl || '', mitarbeiter: (Array.isArray(start.mitarbeiter) ? start.mitarbeiter : []).map(m => ({ ...m })), layout: start.layoutId || '', startpaket: startpaketHaken, layoutGewaehlt: false };
  const zeichnen = () => {
    const g = gruppeVon(Z.gruppe); const empf = Z.gruppe ? layoutFuer(Z.gruppe) : null; if (!Z.layout && empf) Z.layout = empf.id;
    box.innerHTML = `<fieldset class="bt-feld"><legend>Branche</legend>
        <div class="bt-gruppen" role="group" aria-label="Branchengruppe">${GRUPPEN.map(x => `<button type="button" class="bt-chip${x.id === Z.gruppe ? ' an' : ''}" aria-pressed="${x.id === Z.gruppe}" data-gruppe="${x.id}">${esc(x.name)}</button>`).join('')}</div>
        ${g ? `<div class="bt-branchen" role="group" aria-label="Branche in ${esc(g.name)}">${g.branchen.map(b => `<button type="button" class="bt-chip klein${b === Z.branche ? ' an' : ''}" aria-pressed="${b === Z.branche}" data-branche="${esc(b)}">${esc(b)}</button>`).join('')}</div>` : '<p class="blass">Wähle zuerst eine Gruppe.</p>'}
      </fieldset>
      <div class="felder">
        <label class="feld"><span>Rechtsform</span><select id="bt-rf"><option value="">– bitte wählen –</option>${RECHTSFORMEN.map(([k, t]) => `<option value="${esc(k)}" ${k === Z.rechtsform ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="feld"><span>Mitarbeiter (mit dir)</span><select id="bt-anz"><option value="">– bitte wählen –</option>${MITARBEITER_STUFEN.map(s => `<option ${s === Z.anzahl ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      </div>
      <fieldset class="bt-feld"><legend>Mitarbeiter eintragen <span class="blass">(freiwillig)</span></legend>
        <div id="bt-ma">${Z.mitarbeiter.map((m, i) => `<div class="bt-ma-zeile"><input data-ma="${i}" data-f="name" value="${esc(m.name || '')}" placeholder="Name" aria-label="Name Mitarbeiter ${i + 1}"><input data-ma="${i}" data-f="funktion" value="${esc(m.funktion || '')}" placeholder="Funktion, z. B. Geselle" aria-label="Funktion Mitarbeiter ${i + 1}"><button type="button" class="knopf klein" data-ma-weg="${i}" aria-label="Mitarbeiter ${i + 1} entfernen">✕</button></div>`).join('')}</div>
        <button type="button" class="knopf klein" id="bt-ma-neu">+ Mitarbeiter</button>
      </fieldset>
      <fieldset class="bt-feld"><legend>Rechnungs-Layout</legend>
        <div class="bt-layouts" role="radiogroup" aria-label="Layout-Katalog">${LAYOUTS.map(l => `<button type="button" role="radio" class="bt-layout${l.id === Z.layout ? ' an' : ''}" aria-checked="${l.id === Z.layout}" data-layout="${l.id}"><span class="bt-mini" data-farbe="${l.farbe}"><i></i><i></i><i></i></span><b>${esc(l.name)}</b><small>${THEMA[l.theme]}${empf && empf.id === l.id ? ' · empfohlen' : ''}</small></button>`).join('')}</div>
      </fieldset>
      ${Z.gruppe && STARTPAKETE[Z.gruppe] ? `<label class="ankreuz bt-paket"><input type="checkbox" id="bt-paket" ${Z.startpaket ? 'checked' : ''}> Startpaket für ${esc(gruppeVon(Z.gruppe).name)} anlegen: ${STARTPAKETE[Z.gruppe].produkte.length} Produkte und ${STARTPAKETE[Z.gruppe].konditionen.length} Konditionen – Preise trägst du selbst ein.</label>` : ''}`;
    box.querySelectorAll('.bt-mini').forEach(m => { m.style.setProperty('--bt-farbe', m.dataset.farbe); });
    box.querySelectorAll('[data-gruppe]').forEach(b => { b.onclick = () => { if (Z.gruppe !== b.dataset.gruppe) { Z.gruppe = b.dataset.gruppe; Z.branche = ''; Z.layout = ''; } zeichnen(); const f = box.querySelector('[data-branche]'); if (f) f.focus(); }; });
    box.querySelectorAll('[data-branche]').forEach(b => { b.onclick = () => { Z.branche = b.dataset.branche; zeichnen(); box.querySelector(`[data-branche="${CSS.escape(Z.branche)}"]`).focus(); }; });
    box.querySelectorAll('[data-layout]').forEach(b => { b.onclick = () => { Z.layout = b.dataset.layout; Z.layoutGewaehlt = true; zeichnen(); box.querySelector(`[data-layout="${Z.layout}"]`).focus(); }; });
    box.querySelector('#bt-rf').onchange = e => { Z.rechtsform = e.target.value; };
    box.querySelector('#bt-anz').onchange = e => { Z.anzahl = e.target.value; };
    box.querySelectorAll('[data-ma]').forEach(i => { i.oninput = () => { Z.mitarbeiter[+i.dataset.ma][i.dataset.f] = i.value; }; });
    box.querySelectorAll('[data-ma-weg]').forEach(b => { b.onclick = () => { Z.mitarbeiter.splice(+b.dataset.maWeg, 1); zeichnen(); }; });
    box.querySelector('#bt-ma-neu').onclick = () => { Z.mitarbeiter.push({ name: '', funktion: '' }); zeichnen(); const f = box.querySelectorAll('[data-f="name"]'); f[f.length - 1].focus(); };
    const pk = box.querySelector('#bt-paket'); if (pk) pk.onchange = () => { Z.startpaket = pk.checked; };
  };
  zeichnen();
  return {
    werte: () => ({ branche: Z.gruppe ? { gruppe: Z.gruppe, name: Z.branche || 'Sonstiges' } : null, rechtsform: Z.rechtsform, mitarbeiterAnzahl: Z.anzahl,
      mitarbeiter: Z.mitarbeiter.map(m => ({ name: String(m.name || '').trim(), funktion: String(m.funktion || '').trim() })).filter(m => m.name), layoutId: (layoutAuto || Z.layoutGewaehlt) ? Z.layout : '', startpaket: !!Z.startpaket && !!Z.gruppe })
  };
}
