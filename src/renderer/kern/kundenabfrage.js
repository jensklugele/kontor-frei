// Vor jedem Entwurf aus Notiz oder Diktat: Ist das der richtige Kunde? Zeigt Name, Kundennummer und Anschrift.
// Steht der Kunde nicht sicher fest, muss er hier ausgewählt werden. Ohne Bestätigung entsteht kein Entwurf.
import { esc } from './oberflaeche.js';

const adr = k => (k.adresse || []).filter(z => z && z !== k.name).join(', ');
const passt = (k, s) => { const t = [k.kdnr, k.name, ...(k.adresse || []), ...(k.objekte || []), k.verwaltung].join(' ').toLowerCase(); return s.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.includes(w)); };

/* kunden: alle Kontakte · kunde: vorgeschlagen (oder null) · vorschlaege: wer in Frage kommt · hinweis: Warnung
   Liefert den bestätigten Kunden oder null (abgebrochen). */
export function kundeBestaetigen({ kunden = [], kunde = null, objekt = '', vorschlaege = [], hinweis = '' }) {
  return new Promise(fertig => {
    const vorher = document.activeElement; let wahl = kunde;
    const e = document.createElement('div'); e.className = 'ebene';
    const zu = w => { e.remove(); if (vorher && vorher.focus) vorher.focus(); fertig(w); };
    const zeigen = () => {
      const k = wahl;
      e.innerHTML = k ? `<div class="dialog klein kundenabfrage" role="alertdialog" aria-modal="true" aria-labelledby="ka-t" aria-describedby="ka-k">
        <h2 class="unter" id="ka-t">Stimmt der Kunde?</h2>
        <div class="ka-karte" id="ka-k"><strong>${esc(k.name || 'Ohne Namen')}</strong><span>Kundennummer ${esc(k.kdnr)}</span>${adr(k) ? `<span>${esc(adr(k))}</span>` : ''}${objekt && k === kunde ? `<span>Objekt: ${esc(objekt)}</span>` : ''}</div>
        ${hinweis && k === kunde ? `<p class="ka-hinweis" role="note">${esc(hinweis)}</p>` : ''}
        <div class="knoepfe"><button type="button" class="knopf haupt" data-ja>Ja, Entwurf öffnen</button><button type="button" class="knopf" data-anders>Anderer Kunde</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></div>`
      : `<div class="dialog klein kundenabfrage" role="dialog" aria-modal="true" aria-labelledby="ka-t">
        <h2 class="unter" id="ka-t">Wer bekommt die Rechnung?</h2>
        ${kunde ? '' : `<p class="ka-hinweis" role="note">${esc(hinweis || (vorschlaege.length ? 'Der Kunde ist nicht eindeutig. Bitte den richtigen auswählen.' : 'Kontor hat keinen passenden Kunden gefunden. Bitte auswählen.'))}</p>`}
        <label class="feld"><span>Kunde suchen</span><input type="search" data-suche placeholder="Name, Nummer oder Straße" autocomplete="off"></label>
        <div class="ka-liste" role="group" aria-label="Kunden"></div>
        <div class="knoepfe"><button type="button" class="knopf" data-nein>Abbrechen</button></div></div>`;
      e.querySelector('[data-nein]').onclick = () => zu(null);
      if (k) { e.querySelector('[data-ja]').onclick = () => zu(wahl); e.querySelector('[data-anders]').onclick = () => { wahl = null; zeigen(); }; e.querySelector('[data-anders]').focus(); return; }
      const suche = e.querySelector('[data-suche]'), liste = e.querySelector('.ka-liste');
      const fuellen = () => {
        const s = suche.value.trim(); const z = (s ? kunden.filter(x => passt(x, s)) : vorschlaege).slice(0, 12);
        liste.innerHTML = z.map(x => `<button type="button" class="ka-karte" data-k="${esc(x.kdnr)}"><strong>${esc(x.name || 'Ohne Namen')}</strong><span>Kundennummer ${esc(x.kdnr)}</span>${adr(x) ? `<span>${esc(adr(x))}</span>` : ''}</button>`).join('') || `<p class="blass">${s ? 'Kein Kunde gefunden.' : 'Tippe einen Namen, eine Nummer oder eine Straße ein.'}</p>`;
        liste.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { wahl = kunden.find(x => String(x.kdnr) === b.dataset.k) || null; zeigen(); }; });
      };
      suche.oninput = fuellen; fuellen(); suche.focus();
    };
    e.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); zu(null); } });
    document.body.append(e); zeigen();
  });
}

/* Text → bestätigter Entwurf. festKdnr = Kunde, der an der Notiz steht: er gilt, egal welche Straßen im Text vorkommen.
   Liefert die Teilrechnung für den Editor oder null (abgebrochen). */
export async function entwurfMitKunde(text, k, { festKdnr = null, festName = '', festObjekt = '' } = {}) {
  const { auswerten, kundeFinden } = await import('../bereiche/diktat/kern.js');
  const kunden = [...k.kunden.values()], rest = { kunden, produkte: k.produkte, firma: k.firma };
  const fest = festKdnr ? k.kunden.get(String(festKdnr)) || null : null;
  /* Notiz ohne Nummer, aber mit Namen oder Objekt: das geht dem Text vor, bleibt aber ein Vorschlag */
  const amZettel = !festKdnr && (festName || festObjekt) ? kundeFinden(`${festName}, ${festObjekt}`, kunden) : null;
  const im = amZettel ? amZettel : kundeFinden(text, kunden); let hinweis = '';
  if (festKdnr && !fest) hinweis = `Der Kunde Nr. ${festKdnr} aus der Notiz ist nicht mehr in den Kontakten. Bitte auswählen.`;
  if (amZettel && !amZettel.kunde) hinweis = `An der Notiz steht „${festName || festObjekt}“. Dazu gibt es keinen eindeutigen Kunden. Bitte auswählen.`;
  const andere = fest ? [im.kunde, ...im.vorschlaege].filter(x => x && String(x.kdnr) !== String(fest.kdnr)) : [];
  if (andere.length) hinweis = `Der Text könnte auch zu „${andere[0].name}“ passen. Die Rechnung geht an den Kunden, der an der Notiz steht.`;
  const vor = fest || (festKdnr ? null : im.kunde);
  const obj = festObjekt || (vor ? auswerten(text, { ...rest, vorgabe: vor }).E.objekt : '');
  const kunde = await kundeBestaetigen({ kunden, kunde: vor, objekt: obj, vorschlaege: im.kunde ? [im.kunde] : im.vorschlaege, hinweis });
  if (!kunde) return null;
  const { E, hinweise } = auswerten(text, { ...rest, vorgabe: kunde });
  if (hinweise.length) E._hinweise = hinweise;   // steht im Editor oben, bis der Entwurf gespeichert ist
  if (festObjekt && (!vor || String(kunde.kdnr) === String(vor.kdnr))) E.objekt = festObjekt;
  return E;
}
