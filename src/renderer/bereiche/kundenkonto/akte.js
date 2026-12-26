// Angaben eines Objekts von Hand eintragen oder ändern. Leere Felder heißen „nicht bekannt“, nichts wird ergänzt.
import { esc, fehlertext } from '../../kern/oberflaeche.js';

const zahl = t => { const n = Number(String(t || '').trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return n > 0 ? n : null; };
export function akteAusFormular(alt, w) {
  const t = k => String(w[k] || '').trim(), v0 = alt.vertrag || {};
  const v = { ...v0, mit: t('mit'), vom: t('vom'), beginn: t('beginn'), ende: t('ende'), laufzeit: t('laufzeit'), kuendigungMonate: zahl(w.kuendigungMonate), kuendigungText: t('kuendigungText'), monatNetto: zahl(w.monatNetto),
    preisanpassung: t('preisanpassung'), preisanpassungText: t('preisanpassungText'), winter: t('winter'), winterText: t('winterText'), notdienst: t('notdienst'), extras: t('extras'), extrasText: t('extrasText'), abrechnung: t('abrechnung'), unterschrift: t('unterschrift'), unterschriftText: t('unterschriftText') };
  v.vorhanden = !!w.vorhanden;
  return { ...alt, adresse: t('adresse'), verwaltung: t('verwaltung'), ansprechpartner: t('ansprechpartner'), telefon: t('telefon'), email: t('email'), vertrag: v, punkte: String(w.punkte || '').split('\n').map(x => x.trim()).filter(Boolean) };
}

export function akteBearbeiten(o, doc, speichern) {
  const v = doc.vertrag || {}, vorher = document.activeElement, e = document.createElement('div'); e.className = 'ebene';
  const f = (id, t, w, x = '') => `<label class="feld"><span>${t}</span><input name="${id}" value="${esc(w ?? '')}" ${x} autocomplete="off"></label>`;
  const s = (id, t, w, O) => `<label class="feld"><span>${t}</span><select name="${id}">${[['', 'nicht bekannt'], ...O].map(([k, n]) => `<option value="${k}" ${k === (w || '') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const z = n => (n ? String(n).replace('.', ',') : '');
  e.innerHTML = `<form class="dialog kk-form" role="dialog" aria-modal="true" aria-labelledby="kk-ft"><h2 class="unter" id="kk-ft">${esc(o.titel)}</h2>
    <h3>Ansprechpartner</h3><div class="felder">${f('adresse', 'Anschrift des Objekts', doc.adresse || o.adresse)}${f('verwaltung', 'Verwaltung', doc.verwaltung || o.verwaltung)}${f('ansprechpartner', 'Ansprechpartner', doc.ansprechpartner)}${f('telefon', 'Telefon', doc.telefon || o.telefon)}${f('email', 'E-Mail', doc.email || o.email)}</div>
    <h3>Vertrag</h3><label class="ankreuz"><input type="checkbox" name="vorhanden" ${v.vorhanden ? 'checked' : ''}> Es gibt einen Vertrag, die Angaben unten stammen daraus</label>
    <div class="felder">${f('mit', 'Vertragspartner', v.mit)}${f('vom', 'Vertrag vom', v.vom, 'type="date"')}${f('beginn', 'Beginn', v.beginn, 'type="date"')}${f('ende', 'Festes Ende', v.ende, 'type="date"')}${f('laufzeit', 'Laufzeit', v.laufzeit)}${f('monatNetto', 'Preis im Monat, netto', z(v.monatNetto), 'inputmode="decimal"')}
      ${f('kuendigungMonate', 'Kündigungsfrist in Monaten', z(v.kuendigungMonate), 'inputmode="numeric"')}${f('kuendigungText', 'Kündigung im Wortlaut', v.kuendigungText)}
      ${s('preisanpassung', 'Preisanpassung', v.preisanpassung, [['ja', 'geregelt'], ['nein', 'nicht geregelt oder Festpreis']])}${f('preisanpassungText', 'Preisanpassung, Einzelheiten', v.preisanpassungText)}
      ${s('winter', 'Winterdienst', v.winter, [['einsatz', 'je Einsatz oder mit Bereitschaft'], ['pauschal', 'pauschal enthalten'], ['keiner', 'nicht im Vertrag']])}${f('winterText', 'Winterdienst, Einzelheiten', v.winterText)}
      ${s('extras', 'Material und Zusatzarbeiten', v.extras, [['extra', 'werden extra bezahlt'], ['enthalten', 'sind enthalten']])}${f('extrasText', 'Material, Einzelheiten', v.extrasText)}
      ${s('unterschrift', 'Unterschriften', v.unterschrift, [['beide', 'beide Seiten'], ['fehlt', 'es fehlt eine']])}${f('unterschriftText', 'Unterschriften, Einzelheiten', v.unterschriftText)}
      ${f('notdienst', 'Bereitschaft, Notdienst', v.notdienst)}${f('abrechnung', 'Abrechnung', v.abrechnung)}
      <label class="feld breit"><span>Besondere Punkte (eine Zeile je Punkt)</span><textarea name="punkte" rows="4">${esc((doc.punkte || []).join('\n'))}</textarea></label></div>
    <div role="alert" class="hinweiszeile"></div>
    <div class="knoepfe"><button type="submit" class="knopf haupt">Speichern</button><button type="button" class="knopf" data-nein>Abbrechen</button></div></form>`;
  const zu = () => { e.remove(); if (vorher && vorher.focus) vorher.focus(); }, form = e.querySelector('form');
  e.querySelector('[data-nein]').onclick = zu;
  form.onsubmit = async ev => { ev.preventDefault(); const w = Object.fromEntries(new FormData(form)); try { const neu = akteAusFormular(doc, w); zu(); await speichern(neu); } catch (x) { document.body.append(e); e.querySelector('[role=alert]').textContent = fehlertext(x); } };
  document.body.append(e); form.querySelector('input').focus();
}
