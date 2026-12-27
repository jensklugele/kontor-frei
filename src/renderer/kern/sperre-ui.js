// Kontor – Tresor-Sperre: Beim Start, bei Bildschirmsperre/Ruhezustand und nach Untätigkeit muss Kontor entsperrt werden –
// mit Fingerabdruck (Touch ID, Mac) oder einer 4-stelligen PIN. Beim Öffnen dreht sich das schwere Griffrad, dann fahren die Riegel ein.
import { esc, fehlertext } from './oberflaeche.js';
import '../styles/tresor.css';

const S = () => window.kontor && window.kontor.sperre;
const FINGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3.5c0 2-1 3.8-2.4 5"/><path d="M8.6 9.3A4 4 0 0 1 16 11v2.4c0 2.4-.6 4.6-1.7 6.6"/><path d="M5.6 15.8c.3-1.1.4-2.2.4-3.4v-1.4A6 6 0 0 1 17.4 8"/><path d="M19.6 13.5c.2-.8.4-1.6.4-2.5V11a8 8 0 0 0-12.5-6.6"/><path d="M3.6 9.5A8 8 0 0 1 5 6.6"/></svg>';
const ZURUECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H8"/><path d="m12 7-5 5 5 5"/></svg>';
/* Tresortür aus gehärtetem Stahl. Licht und Glanz stehen still, nur das Griffrad dreht sich: So wirkt es wie Metall und nicht wie ein Bild. */
const BOLZEN = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45 + 22.5} 200 200)"><circle cx="200" cy="24" r="10.5" fill="url(#ts-kopf)" stroke="#07070a" stroke-width="1.6"/><path d="M194.6 24l2.7-4.7h5.4l2.7 4.7-2.7 4.7h-5.4z" fill="#0c0d11" stroke="rgba(255,255,255,.28)" stroke-width=".8"/></g>`).join('');
const ARME = [0, 120, 240].map(w => `<g transform="rotate(${w} 200 200)"><path d="M191 200V84q0-6 9-6t9 6v116z" fill="url(#ts-arm)" stroke="#0a0b0e" stroke-width="1"/><path d="M200 196V82" stroke="rgba(255,255,255,.34)" stroke-width="1.2"/><rect x="186" y="46" width="28" height="40" rx="11" fill="url(#ts-griff)" stroke="#08090c" stroke-width="1.4"/><path d="M191 58h18M191 65h18M191 72h18" stroke="rgba(5,5,8,.6)" stroke-width="1.6"/></g>`).join('');
const TUER = `<div class="tresor-rad" aria-hidden="true"><i class="ts-riegel"></i><i class="ts-riegel"></i><i class="ts-riegel"></i><i class="ts-riegel"></i><span class="ts-rahmen"></span><span class="ts-fuge"></span><span class="ts-blatt"></span>
      <svg class="ts-fest" viewBox="0 0 400 400"><defs><radialGradient id="ts-kopf" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#f2f4f8"/><stop offset=".4" stop-color="#9aa0ab"/><stop offset="1" stop-color="#34373e"/></radialGradient></defs>${BOLZEN}</svg><span class="ts-kranz"></span>
      <svg class="ts-rad" viewBox="0 0 400 400"><defs><linearGradient id="ts-arm"><stop offset="0" stop-color="#4a4e57"/><stop offset=".32" stop-color="#d5d9e1"/><stop offset=".55" stop-color="#8b909b"/><stop offset="1" stop-color="#2c2f36"/></linearGradient><linearGradient id="ts-griff"><stop offset="0" stop-color="#26282e"/><stop offset=".3" stop-color="#8a8f9a"/><stop offset=".5" stop-color="#565b65"/><stop offset="1" stop-color="#17181c"/></linearGradient></defs>${ARME}</svg><span class="ts-nabe"></span></div>`;
let OFFEN = null;

/* Gemeinsames Tastenfeld. art: 'entsperren' | 'festlegen'. Liefert ein Promise, das beim Öffnen erfüllt wird. */
function tresor({ titel, text, touchId = false, pruefen, passwortWeg = false, abbrechbar = false, abbruchText = 'Abbrechen', flott = false }) {
  return new Promise(fertig => {
    const e = document.createElement('div'); e.className = 'tresor-ebene' + (flott ? ' flott' : ''); e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', titel);
    e.innerHTML = `<div class="tresor-box">
      ${TUER}
      <h1>${esc(titel)}</h1><p id="tr-text">${esc(text || '')}</p>
      <div class="tresor-punkte" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="tresor-tasten">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(z => `<button type="button" data-z="${z}" aria-label="${z}">${z}</button>`).join('')}
        <button type="button" class="leise" id="tr-finger" ${touchId ? '' : 'hidden'} aria-label="Mit Fingerabdruck entsperren">${FINGER}</button>${touchId ? '' : '<span></span>'}
        <button type="button" data-z="0" aria-label="0">0</button><button type="button" class="leise" id="tr-weg" aria-label="Ziffer löschen">${ZURUECK}</button></div>
      ${abbrechbar ? `<button type="button" class="tresor-link" id="tr-abbr">${esc(abbruchText)}</button>` : ''}
      ${passwortWeg ? '<button type="button" class="tresor-link" id="tr-pw">PIN vergessen? Mit Kontor-Passwort entsperren</button>' : ''}
      <div class="tresor-pw" id="tr-pwform" hidden><input type="password" id="tr-pwin" placeholder="Kontor-Passwort" autocomplete="current-password"><button type="button" class="knopf haupt" id="tr-pwok">Entsperren</button></div>
    </div>`;
    document.body.append(e);
    const punkte = [...e.querySelectorAll('.tresor-punkte i')]; const textEl = e.querySelector('#tr-text');
    const rad = e.querySelector('.tresor-rad');
    let eingabe = ''; let beschaeftigt = false; let schritte = 0;
    /* Jede Ziffer bewegt das Griffrad ein Stück weiter, träge wie echtes Gewicht. Löschen dreht zurück. */
    const werkDrehen = n => { schritte += n; rad.style.setProperty('--s', schritte); };
    const zeichnen = () => punkte.forEach((p, i) => p.classList.toggle('an', i < eingabe.length));
    const sag = (t, fehler) => { textEl.textContent = t; textEl.classList.toggle('fehler', !!fehler); };
    const oeffnen = () => {
      document.removeEventListener('keydown', taste, true);
      e.classList.add('oeffnet'); punkte.forEach(p => p.classList.add('an'));
      rad.style.setProperty('--s', schritte + 8);
      setTimeout(() => e.classList.add('auf'), flott ? 120 : 2300);
      setTimeout(() => { e.remove(); fertig(true); }, flott ? 620 : 3200);
    };
    const falsch = t => { e.classList.remove('falsch'); void e.offsetWidth; e.classList.add('falsch'); sag(t, true); eingabe = ''; zeichnen(); werkDrehen(-1); };
    const fertigEingabe = async () => {
      beschaeftigt = true;
      try { const r = await pruefen(eingabe, { falsch, sag }); if (r === true) oeffnen(); else if (r && r.weiter) { eingabe = ''; zeichnen(); sag(r.weiter); } else if (typeof r === 'string') falsch(r); }
      catch (x) { falsch(fehlertext(x)); }
      beschaeftigt = false;
    };
    const druecke = z => {
      if (beschaeftigt || e.classList.contains('oeffnet')) return;
      if (z === 'weg') { if (eingabe) werkDrehen(-1); eingabe = eingabe.slice(0, -1); zeichnen(); return; }
      if (eingabe.length >= 4) return;
      eingabe += z; werkDrehen(1); zeichnen(); if (eingabe.length === 4) setTimeout(fertigEingabe, 120);
    };
    e.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => druecke(b.dataset.z); });
    e.querySelector('#tr-weg').onclick = () => druecke('weg');
    const taste = ev => {
      if (e.querySelector('#tr-pwform:not([hidden])') && ev.target.id === 'tr-pwin') { if (ev.key === 'Enter') e.querySelector('#tr-pwok').click(); return; }
      if (/^\d$/.test(ev.key)) { ev.preventDefault(); const b = e.querySelector(`[data-z="${ev.key}"]`); if (b) { b.classList.add('druck'); setTimeout(() => b.classList.remove('druck'), 260); } druecke(ev.key); }
      else if (ev.key === 'Backspace') { ev.preventDefault(); druecke('weg'); }
      else if (ev.key === 'Escape' && abbrechbar) { ev.preventDefault(); e.querySelector('#tr-abbr').click(); }
      else if (ev.key === 'Escape' || ev.key === 'Tab') ev.preventDefault();
    };
    document.addEventListener('keydown', taste, true);
    const finger = e.querySelector('#tr-finger');
    if (touchId && finger) {
      const fragen = async () => { try { if (await S().touchId()) oeffnen(); } catch (x) { /* PIN bleibt */ } };
      finger.onclick = fragen; setTimeout(fragen, 350);
    }
    const abbr = e.querySelector('#tr-abbr');
    if (abbr) abbr.onclick = () => { document.removeEventListener('keydown', taste, true); e.remove(); fertig(false); };
    const pwKnopf = e.querySelector('#tr-pw');
    if (pwKnopf) pwKnopf.onclick = () => { e.querySelector('#tr-pwform').hidden = false; e.querySelector('#tr-pwin').focus(); };
    e.querySelector('#tr-pwok').onclick = async () => {
      const pw = e.querySelector('#tr-pwin').value;
      try { if (await S().mitPasswort(pw)) oeffnen(); else sag('Das Passwort stimmt nicht.', true); } catch (x) { sag(fehlertext(x), true); }
    };
    e.zeigeNurPasswort = () => { e.querySelector('.tresor-tasten').hidden = true; e.querySelector('.tresor-punkte').hidden = true; if (pwKnopf) pwKnopf.hidden = true; e.querySelector('#tr-pwform').hidden = false; e.querySelector('#tr-pwin').focus(); };
    OFFEN = e;
  });
}

async function pinPruefen(pin) {
  const r = await S().pruefen(pin); if (r.ok) return true;
  if (r.nurPasswort) { OFFEN.zeigeNurPasswort(); return 'Zu viele Fehlversuche – bitte mit dem Kontor-Passwort entsperren.'; }
  return 'Falsche PIN' + (r.rest ? ` – noch ${r.rest} Versuch${r.rest === 1 ? '' : 'e'}.` : '.');
}

/* Entsperren, falls eine PIN eingerichtet ist */
export async function entsperren(grund = '') {
  if (!S()) return; if (OFFEN && OFFEN.isConnected) return;
  const st = await S().status(); if (!st.pin) return;
  const text = grund === 'leerlauf' ? 'Kontor hat sich nach einer Pause gesperrt.' : grund === 'bildschirm' || grund === 'ruhezustand' ? 'Kontor war gesperrt, während der Bildschirm aus war.' : st.touchId ? 'Finger auflegen oder PIN eingeben.' : 'Bitte PIN eingeben.';
  const p = tresor({ titel: 'Kontor ist gesperrt', text, touchId: st.touchId, passwortWeg: true,
    pruefen: pinPruefen });
  if (st.nurPasswort) setTimeout(() => OFFEN && OFFEN.zeigeNurPasswort(), 50);
  return p;
}

/* Freigabe für eine heikle Umstellung mit derselben PIN: true = frei, false = abgebrochen, null = es ist keine PIN eingerichtet.
   Nach der vierten Ziffer wird sofort geprüft, es gibt keinen Knopf zum Bestätigen. */
export async function freigabe(titel, text) {
  if (!S()) return null; if (OFFEN && OFFEN.isConnected) return false;
  let st; try { st = await S().status(); } catch (e) { return null; } if (!st || !st.pin) return null;
  const p = tresor({ titel, text, touchId: st.touchId, passwortWeg: true, abbrechbar: true, abbruchText: 'Bei Netto bleiben', flott: true, pruefen: pinPruefen });
  if (st.nurPasswort) setTimeout(() => OFFEN && OFFEN.zeigeNurPasswort(), 50);
  return p;
}

/* Neue PIN festlegen (zweimal eingeben). altPin nur, wenn schon eine gesetzt ist. */
export async function pinFestlegen({ titel = 'Tresor-PIN festlegen' } = {}) {
  if (!S()) return false;
  const st = await S().status(); let alt = '';
  if (st.pin) {
    const ok = await tresor({ titel: 'Bisherige PIN', text: 'Zuerst die bisherige PIN eingeben.', abbrechbar: true, pruefen: async pin => { const r = await S().pruefen(pin); if (r.ok) { alt = pin; return true; } return r.nurPasswort ? 'Zu viele Fehlversuche.' : 'Falsche PIN.'; } });
    if (!ok) return false;
  }
  let erste = '';
  return tresor({ titel, text: 'Wähle 4 Ziffern – damit entsperrst du Kontor.', abbrechbar: true, pruefen: async pin => {
    if (!erste) { erste = pin; return { weiter: 'Zur Bestätigung noch einmal eingeben.' }; }
    if (pin !== erste) { erste = ''; return 'Die PINs waren verschieden – bitte neu wählen.'; }
    await S().setzen(pin, alt, { touchId: st.touchIdMoeglich }); return true;
  } });
}

/* Beim Programmstart: sperren, falls PIN gesetzt; danach auf Sperr-Signale hören */
/* gleich: false = beim Verhexen nicht noch einmal nach der PIN fragen, dahinter liegen nur erfundene Daten. Zurück zu echt fragt wieder. */
export async function sperreStart({ gleich = true } = {}) {
  if (!S()) return;
  S().beiSperren(grund => { entsperren(grund).catch(() => {}); });
  if (gleich) await entsperren('start');
}

/* Karte für die Einstellungen */
export async function sperreKarte(box, meldung) {
  if (!S()) { box.hidden = true; return; }
  const st = await S().status();
  box.innerHTML = `<h2 class="unter">Tresor-Sperre</h2>
    <p class="blass">Kontor sperrt sich beim Start, wenn der Bildschirm gesperrt wird oder einschläft, und nach einer Pause. Entsperren mit ${st.touchIdMoeglich ? 'Fingerabdruck oder ' : ''}4-stelliger PIN.</p>
    <p>${st.pin ? '<b>Eingeschaltet.</b>' : 'Noch keine PIN festgelegt.'}</p>
    ${st.pin && st.touchIdMoeglich ? `<label class="ankreuz"><input type="checkbox" id="sk-ti" ${st.touchId ? 'checked' : ''}> Mit Fingerabdruck (Touch ID) entsperren</label>` : ''}
    ${st.pin ? `<label class="feld"><span>Sperren nach Pause von</span><select id="sk-min">${[[2, '2 Minuten'], [5, '5 Minuten'], [10, '10 Minuten'], [15, '15 Minuten'], [30, '30 Minuten'], [60, '1 Stunde'], [0, 'nie (nur Bildschirmsperre)']].map(([m, t]) => `<option value="${m}" ${m === st.minuten ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
    <div class="knoepfe"><button type="button" class="knopf ${st.pin ? '' : 'haupt'}" id="sk-pin">${st.pin ? 'PIN ändern' : 'PIN festlegen'}</button>
      ${st.pin ? '<button type="button" class="knopf" id="sk-jetzt">Jetzt sperren</button><button type="button" class="knopf gefahr" id="sk-aus">Sperre ausschalten</button>' : ''}</div>`;
  const neu = () => sperreKarte(box, meldung);
  box.querySelector('#sk-pin').onclick = async () => { try { if (await pinFestlegen()) { meldung('PIN gespeichert.'); neu(); } } catch (x) { meldung(fehlertext(x), true); } };
  const ti = box.querySelector('#sk-ti'); if (ti) ti.onchange = async () => { await S().touchIdSetzen(ti.checked); meldung(ti.checked ? 'Fingerabdruck eingeschaltet.' : 'Fingerabdruck ausgeschaltet.'); };
  const mi = box.querySelector('#sk-min'); if (mi) mi.onchange = async () => { await S().minuten(mi.value); meldung('Gespeichert.'); };
  const jetzt = box.querySelector('#sk-jetzt'); if (jetzt) jetzt.onclick = () => entsperren('leerlauf');
  const aus = box.querySelector('#sk-aus'); if (aus) aus.onclick = async () => {
    let pinOk = '';
    const ok = await tresor({ titel: 'Sperre ausschalten', text: 'Zur Sicherheit die PIN eingeben.', abbrechbar: true, pruefen: async pin => { const r = await S().pruefen(pin); if (r.ok) { pinOk = pin; return true; } return 'Falsche PIN.'; } });
    if (!ok) return;
    try { await S().entfernen(pinOk); meldung('Sperre ausgeschaltet.'); neu(); } catch (x) { meldung(fehlertext(x), true); }
  };
}
