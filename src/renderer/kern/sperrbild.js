// Bildschirmsperre mit Vorhang: ein heller Punkt wächst auf (Singularität), daraus wird ein ruhiger
// Zeichenregen aus Wörtern rund ums Rechnungsschreiben. In der Mitte das Kontor-K, Uhrzeit, Tag und Arbeitszeit.
// Entsperrt wird mit der PIN (Tastenfeld aus sperre-ui.js), am Mac auch mit Touch ID.
import kontorK from '../assets/Kontor-K.svg';
import { entsperren, pinFestlegen } from './sperre-ui.js';
import { frage, meldung, fehlertext } from './oberflaeche.js';

const WOERTER = ['JK SOFT', 'KONTOR', 'RECHNUNG', 'ENTWURF', 'ZAHLUNG', 'EURO', 'NETTO', 'BRUTTO', 'SKONTO',
  'MAHNUNG', 'UMSATZ', 'BELEG', 'ANFAHRT', 'STUNDENSATZ', 'KUNDE', 'OBJEKT', 'FAELLIG', 'GOBD', 'ZUGFERD', 'ARCHIV'];
const GLYPHEN = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ0123456789€§%#+';
/* Kometen: kurze deutsche Meldungen aus der eigenen Technik, die durchs Bild schießen.
   KOMETEN = Verbindungen in Gold, TECHNIK = Ports, Verfahren und Zustand in hellem Gelb. */
const KOMETEN = ['VERBUNDEN MIT IONOS', 'VERBUNDEN MIT SUPABASE', 'VERBUNDEN MIT FRANKFURT',
  'VERBUNDEN MIT BERLIN', 'LOKAL IN LEIPZIG VERBUNDEN', 'KONTOR IST ONLINE', 'POSTFACH VERBUNDEN',
  'DATENBANK ERREICHBAR', 'SICHERUNG GEPRÜFT', 'ARCHIV UNVERÄNDERT', 'GOBD PROTOKOLL IN ORDNUNG',
  'ZUGFERD BEREIT', 'UPDATE GEPRÜFT', 'ALLE DIENSTE LAUFEN'];
const TECHNIK = ['PORT 443 HTTPS', 'PORT 8100 DIENST', 'PORT 8110 UPDATES', 'PORT 5432 DATENBANK',
  'TLS 1.3 VERSCHLÜSSELT', 'SIGNATUR ED25519 GÜLTIG', 'REGION EU CENTRAL 1', 'DATEN BLEIBEN IN EUROPA',
  'LOKAL SICHER', 'ALLES OKAY', 'ALLES IN ORDNUNG'];
/* Bewusst ohne Serveradresse, Benutzernamen oder Schlüssel – auf einem Sperrbildschirm sieht das jeder. */
const zufall = a => a[Math.floor(Math.random() * a.length)];

let bild = null, laeuft = false;

function uhrzeit() {
  const t = new Date();
  return { uhr: t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    tag: t.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) };
}

/* Arbeitszeit von der Startseite übernehmen, wenn sie dort steht – ohne neue Abfrage. */
function arbeitszeit() {
  const q = document.querySelector('.az-wert, #st-az .az-wert, .az-heute');
  const t = q && q.textContent ? q.textContent.trim() : '';
  return /\d/.test(t) ? t : '';
}

function regen(c, ck) {
  const g = c.getContext('2d');
  const gk = ck.getContext('2d');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ABSTAND = 24;
  let b = 0, h = 0, spalten = [], letzte = 0, anfrage = 0;

  let kometen = [], naechster = 1.2;
  const neuerKomet = () => {
    const gelb = Math.random() < .4;
    const text = zufall(gelb ? TECHNIK : KOMETEN).split('');
    return { x: ABSTAND / 2 + Math.floor(Math.random() * Math.max(1, Math.ceil(b / ABSTAND))) * ABSTAND,
      y: -ABSTAND * 2, v: 150 + Math.random() * 70, text, gelb };
  };
  const neueSpalte = (x) => {
    const wort = Math.random() < .22 ? zufall(WOERTER).replace(/ /g, '') : null;
    return { x, y: -Math.random() * 700, v: 26 + Math.random() * 46, wort, i: 0,
      zeichen: Array.from({ length: 14 + Math.floor(Math.random() * 10) }, () => zufall(GLYPHEN)), ton: Math.random() };
  };
  function messen() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    b = window.innerWidth; h = window.innerHeight;
    c.width = Math.round(b * dpr); c.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    ck.width = c.width; ck.height = c.height; gk.setTransform(dpr, 0, 0, dpr, 0, 0); gk.textAlign = 'center';
    spalten = Array.from({ length: Math.ceil(b / ABSTAND) }, (_, i) => spalten[i] || neueSpalte(i * ABSTAND + ABSTAND / 2));
    spalten.forEach((s, i) => { s.x = i * ABSTAND + ABSTAND / 2; });
    g.font = '600 15px "SF Mono", ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center';
  }
  function malen(dt) {
    g.fillStyle = 'rgba(10, 6, 18, .16)'; g.fillRect(0, 0, b, h);
    g.font = '600 15px "SF Mono", ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center';
    for (const s of spalten) {
      s.y += s.v * dt;
      const zeichen = s.wort ? s.wort.split('').reverse() : s.zeichen;   // Kopf unten: umgedreht liest es sich von oben nach unten
      for (let k = 0; k < zeichen.length; k++) {
        const y = s.y - k * ABSTAND; if (y < -ABSTAND || y > h + ABSTAND) continue;
        const kopf = k === 0;
        const a = (kopf ? .92 : .42 * (1 - k / zeichen.length)) * (s.wort ? 1 : .8);
        g.fillStyle = kopf ? `rgba(237, 233, 254, ${a})` : (s.wort ? `rgba(196, 181, 253, ${a})` : `rgba(139, 92, 246, ${a})`);
        g.fillText(zeichen[k], s.x, y);
      }
      if (!s.wort && Math.random() < .03) s.zeichen[Math.floor(Math.random() * s.zeichen.length)] = zufall(GLYPHEN);
      if (s.y - zeichen.length * ABSTAND > h) Object.assign(s, neueSpalte(s.x));
    }
    kometenMalen(dt);
  }
  /* Kometen: eigene Ebene, jedes Bild frisch – dadurch gestochen scharf, ohne Schlieren. */
  function kometenMalen(dt) {
    gk.clearRect(0, 0, b, h);
    naechster -= dt;
    if (naechster <= 0 && kometen.length < 3) { kometen.push(neuerKomet()); naechster = .9 + Math.random() * 1.8; }
    gk.font = '700 18px "SF Mono", ui-monospace, Menlo, Consolas, monospace';
    gk.textBaseline = 'alphabetic';
    for (const k of kometen) {
      k.y += k.v * dt;
      const n = k.text.length;
      const x = Math.round(k.x);
      for (let i = 0; i < n; i++) {
        const y = Math.round(k.y - i * ABSTAND); if (y < -ABSTAND || y > h + ABSTAND) continue;
        const z = k.text[n - 1 - i]; if (z === ' ') continue;
        const kopf = i === 0;
        const a = kopf ? 1 : Math.max(.55, 1 - i / n * .45);
        // weicher Schein zuerst, dann der scharfe Buchstabe darüber
        gk.shadowColor = k.gelb ? 'rgba(255, 214, 10, .8)' : 'rgba(255, 228, 150, .9)';
        gk.shadowBlur = kopf ? 18 : 10;
        gk.fillStyle = k.gelb ? 'rgba(255, 214, 10, .35)' : 'rgba(255, 236, 170, .45)';
        gk.fillText(z, x, y);
        gk.shadowBlur = 0;
        gk.fillStyle = kopf ? `rgba(255, 253, 245, ${a})` : (k.gelb ? `rgba(255, 221, 51, ${a})` : `rgba(255, 219, 120, ${a})`);
        gk.fillText(z, x, y);
      }
    }
    kometen = kometen.filter(k => k.y - k.text.length * ABSTAND < h + ABSTAND);
  }
  function schritt(t) {
    if (!laeuft) return;
    const dt = Math.min(.05, (t - letzte) / 1000 || .016); letzte = t;
    malen(ruhig ? 0 : dt);
    anfrage = requestAnimationFrame(schritt);
  }
  messen(); window.addEventListener('resize', messen);
  g.fillStyle = '#0a0612'; g.fillRect(0, 0, b, h); gk.clearRect(0, 0, b, h);
  anfrage = requestAnimationFrame(schritt);
  return () => { cancelAnimationFrame(anfrage); window.removeEventListener('resize', messen); };
}

export function istGesperrt() { return !!bild; }

export async function sperren() {
  if (bild) return;
  const S = () => window.kontor && window.kontor.sperre;
  let st = null; try { st = await S().status(); } catch (e) { st = null; }
  if (!st) { meldung('Diese Fassung kennt die Sperre noch nicht.', true); return; }
  if (!st.pin) {
    if (!await frage('Noch keine PIN', 'Zum Sperren braucht Kontor eine vierstellige PIN. Jetzt festlegen?', { ja: 'PIN festlegen', nein: 'Später' })) return;
    try { await pinFestlegen({ titel: 'PIN für die Bildschirmsperre' }); } catch (e) { meldung(fehlertext(e), true); return; }
    try { st = await S().status(); } catch (e) { /* weiter */ }
    if (!st || !st.pin) return;
  }

  bild = document.createElement('div');
  bild.className = 'sperrbild';
  bild.setAttribute('role', 'dialog'); bild.setAttribute('aria-modal', 'true'); bild.setAttribute('aria-label', 'Kontor ist gesperrt');
  const z = uhrzeit(); const az = arbeitszeit();
  bild.innerHTML = `<canvas class="sb-regen" aria-hidden="true"></canvas><canvas class="sb-kometen" aria-hidden="true"></canvas><div class="sb-punkt" aria-hidden="true"></div>
    <div class="sb-mitte">
      <img class="sb-k" src="${kontorK}" alt="" width="92" height="92">
      <div class="sb-uhr">${z.uhr}</div>
      <div class="sb-tag">${z.tag}</div>
      ${az ? `<div class="sb-az">Arbeitszeit heute · ${az}</div>` : ''}
      <p class="sb-text">Kontor ist gesperrt</p>
      <button type="button" class="knopf haupt sb-auf">Entsperren</button>
      <p class="sb-wink">Maus bewegen oder Taste drücken</p>
    </div>`;
  document.body.appendChild(bild);
  document.body.classList.add('gesperrt');
  laeuft = true;
  const stopp = regen(bild.querySelector('.sb-regen'), bild.querySelector('.sb-kometen'));
  requestAnimationFrame(() => bild && bild.classList.add('da'));
  const uhrLauf = setInterval(() => { if (!bild) return; const n = uhrzeit(); bild.querySelector('.sb-uhr').textContent = n.uhr; bild.querySelector('.sb-tag').textContent = n.tag; }, 10000);

  /* Das Tastenfeld kommt erst, wenn jemand da ist: Maus bewegen, klicken oder eine Taste drücken. */
  let fragt = false;
  const aufmachen = async () => {
    if (fragt || !bild) return; fragt = true; wecker(false);
    bild.classList.add('tresor-offen');   // solange das Tastenfeld da ist, gibt es nichts anzuklicken
    try { await entsperren('knopf'); } catch (e) { fragt = false; bild && bild.classList.remove('tresor-offen'); if (bild) setTimeout(() => wecker(true), 400); return; }
    clearInterval(uhrLauf); laeuft = false; stopp();
    bild.classList.add('weg');
    const alt = bild; bild = null;
    setTimeout(() => { alt.remove(); document.body.classList.remove('gesperrt'); }, 420);
  };
  const EREIGNISSE = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'];
  const geweckt = () => aufmachen();
  function wecker(an) { for (const e of EREIGNISSE) an ? window.addEventListener(e, geweckt, { passive: true }) : window.removeEventListener(e, geweckt); }
  bild.querySelector('.sb-auf').onclick = aufmachen;
  setTimeout(() => { if (bild && !fragt) wecker(true); }, 1200);   // erst die Singularität, dann wartet der Vorhang
}
