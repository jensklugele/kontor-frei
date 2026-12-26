// Karte „Erscheinungsbild“: Oberfläche wählen (Klassisch oder Horizont) und Horizont anpassen. Gilt nur für diesen Rechner.
import { oberflaeche, oberflaecheSetzen } from '../../kern/effekte.js';

const reihe = (id, name, punkte) => `<div class="wahlschalter" role="radiogroup" aria-label="${name}" id="${id}">${punkte.map(([w, t]) => `<button type="button" role="radio" data-w="${w}">${t}</button>`).join('')}</div>`;

export function erscheinungKarte(box, meldung, nachWechsel = () => {}) {
  box.innerHTML = `<h2 class="unter">Erscheinungsbild</h2>
    ${reihe('s-ober', 'Oberfläche', [['klassisch', 'Klassisch'], ['horizont', 'Horizont']])}
    <p class="blass">„Horizont“ ist die neue Oberfläche in Schwarz und Lila: Glas, Laserkanten, das räumliche K. Sie ist immer dunkel. Gilt nur für diesen Rechner.</p>
    <div id="s-hz" hidden>
      <h3 class="unter">Farbwelt</h3>${reihe('s-hz-farbe', 'Farbwelt', [['lila', 'Schwarz und Lila'], ['mitternacht', 'Mitternacht']])}
      <h3 class="unter">Laserkanten</h3>${reihe('s-hz-laser', 'Laserkanten', [['0', 'Aus'], ['0.75', 'Ruhig'], ['1', 'Kräftig']])}
      <div class="knoepfe"><button type="button" class="knopf" id="s-hz-faden">Lichtfäden ansehen</button><button type="button" class="knopf" id="s-hz-loch">Schwarzes Loch ansehen</button></div>
    </div>`;
  const mark = (id, wert) => box.querySelectorAll('#' + id + ' button').forEach(b => { const an = b.dataset.w === String(wert); b.classList.toggle('an', an); b.setAttribute('aria-checked', an ? 'true' : 'false'); });
  const stand = async () => {
    const o = oberflaeche(); mark('s-ober', o); box.querySelector('#s-hz').hidden = o !== 'horizont';
    if (o === 'horizont') { const w = (await import('../../kern/horizont.js')).wahl(); mark('s-hz-farbe', w.farbe); mark('s-hz-laser', w.laser); }
    nachWechsel(o);
  };
  const beiKlick = (id, tun) => box.querySelectorAll('#' + id + ' button').forEach(b => { b.onclick = async () => { await tun(b.dataset.w); await stand(); }; });
  beiKlick('s-ober', async w => { if (!await oberflaecheSetzen(w).catch(() => false)) meldung('„Horizont“ läuft auf diesem Rechner nicht. Es bleibt bei „Klassisch“.', true); });
  beiKlick('s-hz-farbe', async w => (await import('../../kern/horizont.js')).wahlSetzen({ farbe: w }));
  beiKlick('s-hz-laser', async w => (await import('../../kern/horizont.js')).wahlSetzen({ laser: Number(w) }));
  box.querySelector('#s-hz-faden').onclick = async () => (await import('../../kern/horizont.js')).faedenZiehen();
  box.querySelector('#s-hz-loch').onclick = async () => (await import('../../kern/horizont.js')).singularitaet()();
  return stand();
}
