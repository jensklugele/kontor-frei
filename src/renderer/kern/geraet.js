// Gerätesignatur: An jeder Rechnung, jedem Kunden, jeder Arbeitsnotiz und jedem Protokolleintrag steht, an welchem Rechner es entstanden ist.
// Gesetzt wird sie an einer einzigen Stelle (kern/speicher.js), damit kein Knopf sie vergessen kann.
// Ehrlich bleibt sie so: Was vor dieser Fassung angelegt wurde, bekommt nachträglich kein „erstellt“ – nur ein „zuletzt bearbeitet“.
const ARTEN = Object.freeze({ win32: { art: 'win', kurz: 'WIN', name: 'Windows-PC' }, darwin: { art: 'mac', kurz: 'MAC', name: 'Mac' }, linux: { art: 'linux', kurz: 'LNX', name: 'Linux-PC' } });
let PLATTFORM = '';
export const plattformSetzen = p => { PLATTFORM = ARTEN[p] ? p : ''; };
const SPEICHER = 'kontor-geraet-name';
export const eigenerName = () => { try { return (localStorage.getItem(SPEICHER) || '').trim(); } catch (e) { return ''; } };
export function nameSetzen(n) { const s = String(n || '').replace(/[<>"]/g, '').trim().slice(0, 30); try { if (s) localStorage.setItem(SPEICHER, s); else localStorage.removeItem(SPEICHER); } catch (e) { /* dann gilt der Standardname */ } return s; }
export const standardName = () => (ARTEN[PLATTFORM] || {}).name || '';

/* Signatur dieses Rechners für jetzt – null, solange der Rechner nicht bekannt ist (lieber keine als eine geratene) */
export function signatur({ offline = false, jetzt = new Date() } = {}) {
  const a = ARTEN[PLATTFORM]; if (!a) return null;
  return { art: a.art, name: eigenerName() || a.name, zeit: jetzt.toISOString(), ...(offline ? { offline: true } : {}) };
}
export const kurz = g => (Object.values(ARTEN).find(a => a.art === (g && g.art)) || { kurz: '?' }).kurz;
const text = g => g.name + (g.offline ? ' (ohne Internet)' : '');

/* geraet-Feld eines Datensatzes fortschreiben. alt = vorhandenes Feld, neu = Datensatz gibt es noch nicht */
export function fortschreiben(alt, neu, s) {
  if (!s) return alt;
  if (alt && alt.erstellt) return { erstellt: alt.erstellt, zuletzt: s };
  return neu ? { erstellt: s } : { zuletzt: s };
}

/* Einen Schreibbefehl mit der Signatur versehen. lesen(sql, werte) fragt die Datenbank, offline() sagt, ob gerade ohne Netz gearbeitet wird. */
const DETAILS = [[/^\s*select rechnung\.festschreiben\(/i, 4], [/^\s*select rechnung\.status\(/i, 4], [/^\s*select rechnung\.protokollieren\(/i, 2], [/^\s*select rechnung\.zahlung_eingang\(/i, 2], [/^\s*select rechnung\.zahlung_zuruecknehmen\(/i, 1]];
export async function zeichnen(sql, werte, { lesen, offline = async () => false } = {}) {
  if (!ARTEN[PLATTFORM] || !Array.isArray(werte)) return werte;
  const s = String(sql), w = [...werte];
  const m = s.match(/^\s*select rechnung\.speichern\('(rechnungen|kunden)'/i) || s.match(/^\s*insert into rechnung\.(rechnungen)\(nr, status, doc\) values/i);
  try {
    if (m) {
      const doc = JSON.parse(w[1]), sig = signatur({ offline: await offline() });
      let alt = doc.geraet, neu = false;
      if (!alt || !alt.erstellt) {
        const z = await lesen(m[1] === 'rechnungen' ? "select doc->'geraet' as g from rechnung.rechnungen where nr = $1" : "select doc->'geraet' as g from rechnung.kunden where kdnr = $1", [w[0]]);
        neu = !z.length && !alt; alt = (z[0] && z[0].g) || alt;
      }
      w[1] = JSON.stringify({ ...doc, geraet: fortschreiben(alt, neu, sig) }); return w;
    }
    if (/^\s*insert into rechnung\.spickzettel /i.test(s) && typeof w[5] === 'string') { w[5] = w[5] + ' · ' + text(signatur({ offline: await offline() })); return w; }
    const d = DETAILS.find(([r]) => r.test(s));
    if (d && typeof w[d[1]] === 'string') { const o = JSON.parse(w[d[1]]); if (o && typeof o === 'object' && !Array.isArray(o)) { w[d[1]] = JSON.stringify({ ...o, geraet: text(signatur()) }); return w; } }
  } catch (e) { /* Die Signatur darf das Speichern nie verhindern */ }
  return werte;
}

/* ---------- Anzeige ---------- */
const BILD = { win: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>', mac: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 18.5h19l-1.6-3.5H4.1z"/>', linux: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>' };
const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wann = z => { const d = new Date(z); return isNaN(d) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
export const siegel = g => (!g || !g.name ? '' : `<span class="geraet-siegel g-${BILD[g.art] ? g.art : 'win'}" title="${e(text(g) + (g.zeit ? ', ' + wann(g.zeit) : ''))}"><svg viewBox="0 0 24 24" aria-hidden="true">${BILD[g.art] || BILD.win}</svg><span>${e(g.name)}</span>${g.offline ? '<i>ohne Internet</i>' : ''}</span>`);
/* Zeilen für „Erstellt am“ und „Zuletzt bearbeitet am“ (leer bei Datensätzen von früher) */
export function zeilen(doc) {
  const g = (doc && doc.geraet) || {}, sprache = doc && /^Sprachzugang/.test(doc.quelle || '');
  return (g.erstellt ? `<dt>Erstellt an</dt><dd>${siegel(g.erstellt)} <span class="blass">${wann(g.erstellt.zeit)}</span></dd>` : sprache ? '<dt>Erstellt an</dt><dd>unterwegs per Sprache</dd>' : '')
    + (g.zuletzt ? `<dt>Zuletzt bearbeitet an</dt><dd>${siegel(g.zuletzt)} <span class="blass">${wann(g.zuletzt.zeit)}</span></dd>` : '');
}
