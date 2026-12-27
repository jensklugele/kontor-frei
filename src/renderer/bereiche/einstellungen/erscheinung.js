// Karte „Erscheinungsbild“: Oberfläche wählen (Klassisch oder Horizont) und Horizont anpassen. Gilt nur für diesen Rechner.
import { oberflaeche, oberflaecheSetzen } from '../../kern/effekte.js';
import { SCHONERARTEN, schonerArt, schonerArtSetzen, STAERKEN, EXTRAS, staerke, staerkeSetzen, extra, extraSetzen, alleSetzen } from '../../kern/schoner-wahl.js';
import { SCHONER, schonerStart, schonerProbe } from '../../kern/privat.js';
import { ANZEIGEN, FARBEN, uhrWahl, uhrSetzen, uhrFarbe, farbeSetzen } from '../../kern/jahresuhr.js';

const reihe = (id, name, punkte) => `<div class="wahlschalter" role="radiogroup" aria-label="${name}" id="${id}">${punkte.map(([w, t]) => `<button type="button" role="radio" data-w="${w}">${t}</button>`).join('')}</div>`;

export function erscheinungKarte(box, meldung, nachWechsel = () => {}) {
  box.innerHTML = `<h2 class="unter">Erscheinungsbild</h2>
    ${reihe('s-ober', 'Oberfläche', [['klassisch', 'Klassisch'], ['horizont', 'Horizont'], ['stahl', 'Stahl']])}
    <p class="blass">„Horizont“ ist die neue Oberfläche in Schwarz und Lila: Glas, Laserkanten, das räumliche K. „Stahl“ ist dasselbe in gebürstetem, gehärtetem Stahl. Beide sind immer dunkel. Gilt nur für diesen Rechner.</p>
    <div id="s-hz" hidden>
      <h3 class="unter">Farbwelt</h3>${reihe('s-hz-farbe', 'Farbwelt', [['lila', 'Schwarz und Lila'], ['mitternacht', 'Mitternacht']])}
      <h3 class="unter">Laserkanten</h3>${reihe('s-hz-laser', 'Laserkanten', [['0', 'Aus'], ['0.75', 'Ruhig'], ['1', 'Kräftig']])}
      <h3 class="unter">Bildschirmschoner</h3>${reihe('s-hz-schlange', 'Bildschirmschoner', [['0', 'Aus'], ['1', 'Ein']])}
      ${reihe('s-schoner-art', 'Welcher Bildschirmschoner', SCHONERARTEN)}
      <p class="blass" id="s-reise-text">Die Datenreise erzählt in elf kurzen Kapiteln, welchen Weg deine Daten nehmen: vom PC durch die Glasfaser, über Funkmast und Satellit nach Frankfurt und zum Kunden.</p>
      <div class="felder"><label class="feld"><span>Beginnt nach</span><select id="s-schoner">${SCHONER.map(([w, t]) => `<option value="${w}">${t}</option>`).join('')}</select></label></div>
      <div id="s-wesen">${reihe('s-staerke', 'Wie viel passiert', STAERKEN)}
      <h3 class="unter">Was mitspielt</h3>
      <p class="blass">Jedes Ding hat seinen eigenen Schalter. Was mit „neu“ markiert ist, bleibt aus, bis du es zuschaltest.</p>
      <div class="knoepfe"><button type="button" class="knopf" data-alle="alles">Alles einschalten</button><button type="button" class="knopf" data-alle="gewohnt">Wie gewohnt</button><button type="button" class="knopf" data-alle="nichts">Alles aus</button></div>
      <div class="schoner-extras">${EXTRAS.map(([titel, dinge]) => `<fieldset><legend>${titel}</legend>${dinge.map(([k, t, neu]) => `<label class="ankreuz"><input type="checkbox" data-extra="${k}"> <span>${t}${neu ? ' <em>neu</em>' : ''}</span></label>`).join('')}</fieldset>`).join('')}</div></div>
      <div class="knoepfe"><button type="button" class="knopf haupt" id="s-schoner-probe">Jetzt ansehen</button></div>
      <p class="blass">Beim Arbeiten ist nichts zu sehen. Ruhen Maus und Tastatur, zieht die Lichtschlange über den Bildschirm und erweckt Kontor zum Leben. Sie läuft immer fünf Minuten, danach kommt das Ruhebild. Steht das unten bei „Darstellung“ auf „nie“, läuft sie durch.</p>
      <div class="knoepfe"><button type="button" class="knopf" id="s-hz-faden">Lichtfäden ansehen</button><button type="button" class="knopf" id="s-hz-loch">Schwarzes Loch ansehen</button></div>
    </div>
    <h3 class="unter">Jahresuhr</h3>${reihe('s-uhr', 'Jahresuhr', ANZEIGEN)}
    ${reihe('s-uhr-farbe', 'Farbe der Jahresuhr', FARBEN)}
    <p class="blass">Zählt oben rechts das Jahr rückwärts. Bei null gibt es eine Überraschung, jedes Jahr eine andere.</p>
    <div class="knoepfe"><button type="button" class="knopf" id="s-uhr-probe">Überraschung ansehen</button></div>`;
  const mark = (id, wert) => box.querySelectorAll('#' + id + ' button').forEach(b => { const an = b.dataset.w === String(wert); b.classList.toggle('an', an); b.setAttribute('aria-checked', an ? 'true' : 'false'); });
  const stand = async () => {
    const o = oberflaeche(); mark('s-ober', o); box.querySelector('#s-hz').hidden = o === 'klassisch';
    if (o !== 'klassisch') { const w = (await import('../../kern/horizont.js')).wahl(); mark('s-hz-farbe', w.farbe); mark('s-hz-laser', w.laser); mark('s-hz-schlange', w.schlange ? 1 : 0); mark('s-staerke', staerke()); mark('s-schoner-art', schonerArt()); box.querySelector('#s-wesen').hidden = schonerArt() === 'reise'; box.querySelector('#s-reise-text').hidden = schonerArt() !== 'reise'; box.querySelector('#s-schoner-probe').disabled = !w.schlange; box.querySelectorAll('[data-extra]').forEach(c => { c.checked = extra(c.dataset.extra); }); }
    mark('s-uhr', uhrWahl()); mark('s-uhr-farbe', uhrFarbe()); box.querySelector('#s-schoner').value = schonerStart(); nachWechsel(o);
  };
  const beiKlick = (id, tun) => box.querySelectorAll('#' + id + ' button').forEach(b => { b.onclick = async () => { await tun(b.dataset.w); await stand(); }; });
  beiKlick('s-ober', async w => { if (!await oberflaecheSetzen(w).catch(() => false)) meldung('Diese Oberfläche läuft auf diesem Rechner nicht. Es bleibt bei „Klassisch“.', true); });
  beiKlick('s-hz-farbe', async w => (await import('../../kern/horizont.js')).wahlSetzen({ farbe: w }));
  beiKlick('s-hz-laser', async w => (await import('../../kern/horizont.js')).wahlSetzen({ laser: Number(w) }));
  beiKlick('s-hz-schlange', async w => (await import('../../kern/horizont.js')).wahlSetzen({ schlange: w === '1' }));
  box.querySelector('#s-schoner').onchange = ev => { try { localStorage.setItem('kontor-schoner-start', ev.target.value); } catch (e) { /* ohne Speicher */ } };
  beiKlick('s-schoner-art', async w => schonerArtSetzen(w));
  beiKlick('s-staerke', async w => staerkeSetzen(w));
  box.querySelectorAll('[data-extra]').forEach(c => { c.onchange = () => extraSetzen(c.dataset.extra, c.checked); });
  box.querySelectorAll('[data-alle]').forEach(b => { b.onclick = async () => { alleSetzen(b.dataset.alle); await stand(); }; });
  box.querySelector('#s-schoner-probe').onclick = () => { location.hash = '#start'; setTimeout(schonerProbe, 1200); };
  beiKlick('s-uhr-farbe', async w => farbeSetzen(w));
  beiKlick('s-uhr', async w => uhrSetzen(w));
  box.querySelector('#s-uhr-probe').onclick = async () => (await import('../../kern/jahreswechsel.js')).jahreswechsel(new Date().getFullYear() + 1);
  box.querySelector('#s-hz-faden').onclick = async () => (await import('../../kern/horizont.js')).faedenZiehen();
  box.querySelector('#s-hz-loch').onclick = async () => (await import('../../kern/horizont.js')).singularitaet()();
  return stand();
}
