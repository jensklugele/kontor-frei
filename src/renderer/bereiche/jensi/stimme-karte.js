// Einstellungen-Karte „Stimme von Jensi“: natürliche Stimmen (kostenlos, laufen auf dem PC) oder Systemstimmen, Tempo, Probe.
import { esc, meldung, fehlertext } from '../../kern/oberflaeche.js';
import { stimmStatus, sagen } from '../../kern/sprechen.js';
const lies = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const merk = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };
const PROBE = 'Hallo, ich bin Jensi. Frag mich, wie etwas geht, oder lass dich herumführen.';

export async function stimmeKarte(box) {
  const st = await stimmStatus(true);
  const sys = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(x => /^de/i.test(x.lang));
  const w = lies('kontor-stimme'); const t = lies('kontor-stimme-tempo', '0.96');
  const natur = st.stimmen.filter(s => s.da && st.programm);
  box.innerHTML = `<h2 class="unter">Stimme von Jensi</h2>
    ${st.moeglich ? `<div class="stimm-natur"><b>Natürliche Stimmen</b><p class="blass">Kostenlos, laufen ganz auf diesem PC, ohne Internet. Einmal laden (Programm ca. 25 MB, je Stimme ca. 60 MB), jede Datei wird geprüft.</p>
      <div class="stimm-liste">${st.stimmen.map(s => `<div class="stimm-zeile"><span>${esc(s.name)}</span>${s.da && st.programm ? '<span class="stimm-ok">✓ geladen</span>' : `<button type="button" class="knopf klein" data-laden="${s.id}">Laden</button>`}<button type="button" class="knopf klein" data-probe="piper:${s.id}" ${s.da && st.programm ? '' : 'disabled'}>Probe</button></div>`).join('')}</div>
      <div class="stimm-balken" hidden><i></i></div></div>` : ''}
    <div class="felder"><label class="feld"><span>Stimme</span><select id="js-v">
      <option value="">Automatisch${natur.length ? ' (natürliche Stimme ' + esc(natur[0].name) + ')' : ''}</option>
      ${natur.map(s => `<option value="piper:${s.id}" ${w === 'piper:' + s.id ? 'selected' : ''}>${esc(s.name)} ★ natürlich</option>`).join('')}
      ${sys.map(x => `<option value="${esc(x.name)}" ${x.name === w ? 'selected' : ''}>${esc(x.name.replace(/^Microsoft /, ''))} (System)</option>`).join('')}</select></label>
    <label class="feld"><span>Sprechtempo</span><input id="js-t" type="range" min="0.7" max="1.3" step="0.02" value="${esc(t)}"></label></div>
    <p class="blass">Die Auswahl gilt nur für diesen Rechner.</p>
    <div class="knoepfe"><button type="button" class="knopf" id="js-probe">Probe hören</button></div>`;
  box.querySelector('#js-v').onchange = e => merk('kontor-stimme', e.target.value);
  box.querySelector('#js-t').onchange = e => merk('kontor-stimme-tempo', e.target.value);
  const tempo = () => Number(box.querySelector('#js-t').value) || 0.96;
  box.querySelector('#js-probe').onclick = () => sagen(PROBE, { waehle: box.querySelector('#js-v').value || null, tempo: tempo() });
  box.querySelectorAll('[data-probe]').forEach(b => { b.onclick = () => sagen(PROBE, { waehle: b.dataset.probe, tempo: tempo() }); });
  box.querySelectorAll('[data-laden]').forEach(b => { b.onclick = async () => {
    const balken = box.querySelector('.stimm-balken'); const i = balken.querySelector('i'); balken.hidden = false; box.querySelectorAll('[data-laden]').forEach(x => { x.disabled = true; });
    const weg = window.kontor.stimme.beiFortschritt(x => { i.style.width = Math.round(x * 100) + '%'; });
    try { await window.kontor.stimme.laden(b.dataset.laden); meldung('Stimme geladen'); if (!lies('kontor-stimme')) merk('kontor-stimme', 'piper:' + b.dataset.laden); await stimmeKarte(box); sagen(PROBE, { waehle: 'piper:' + b.dataset.laden, tempo: tempo() }); }
    catch (e) { meldung(fehlertext(e), true); box.querySelectorAll('[data-laden]').forEach(x => { x.disabled = false; }); balken.hidden = true; }
    finally { weg(); }
  }; });
}
