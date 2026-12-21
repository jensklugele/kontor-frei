// Textformatierung in Positionen (Spezifikation 2.2.0): text bleibt reiner Text, Formatierung getrennt in fmt = [{ a, z, b, i, u, c }].
export const FARBEN = { '#1d1b20': 'schwarz', '#7c3aed': 'lila', '#c0392b': 'rot', '#1e8449': 'gruen', '#1f5fa8': 'blau', '#d35400': 'orange',
  '#6b6475': 'grau', '#b7950b': 'gold', '#0e7c86': 'petrol', '#c2185b': 'pink', '#5d4037': 'braun', '#1a237e': 'marine' };
/* Größen (Faktor zur Grundschrift) und Schriftarten – g: k = klein, g = groß, xg = sehr groß; f: serif, mono */
export const GROESSEN = { k: 0.85, g: 1.2, xg: 1.4 };
export const SCHRIFTEN = { serif: 'Serif', mono: 'Schreibmaschine' };

/* Stil je Zeichen → zusammengefasste Bereiche */
export function stile(text, fmt) {
  const n = text.length; const st = Array.from({ length: n }, () => ({}));
  (Array.isArray(fmt) ? fmt : []).forEach(r => { const a = Math.max(0, r.a | 0), z = Math.min(n, r.z | 0); for (let k = a; k < z; k++) { if (r.b) st[k].b = 1; if (r.i) st[k].i = 1; if (r.u) st[k].u = 1; if (r.g && GROESSEN[r.g]) st[k].g = r.g; if (r.f && SCHRIFTEN[r.f]) st[k].f = r.f; if (r.c) st[k].c = r.c; } });
  return st;
}
export function ausStilen(st) {
  const out = []; const key = s => (s.b ? 'b' : '') + (s.i ? 'i' : '') + (s.u ? 'u' : '') + (s.c || '') + '|' + (s.g || '') + '|' + (s.f || '');
  let k = 0; while (k < st.length) { const s = st[k]; let e = k + 1; while (e < st.length && key(st[e]) === key(s)) e++; if (key(s) !== '||') out.push({ a: k, z: e, ...(s.b ? { b: 1 } : {}), ...(s.i ? { i: 1 } : {}), ...(s.u ? { u: 1 } : {}), ...(s.c ? { c: s.c } : {}), ...(s.g ? { g: s.g } : {}), ...(s.f ? { f: s.f } : {}) }); k = e; }
  return out;
}
/* art: b/i/u (umschalten: an, wenn nicht schon alles an), c (Farbe setzen; Schwarz entfernt die Farbe), g (Größe k/g/xg, leer = normal), f (Schrift serif/mono, leer = Standard), x (alles entfernen) */
export function anwenden(text, fmt, a, z, art, wert) {
  if (z <= a) return fmt || [];
  const st = stile(text, fmt);
  if (art === 'b' || art === 'i' || art === 'u') { const alle = st.slice(a, z).every(s => s[art]); for (let k = a; k < z; k++) { if (alle) delete st[k][art]; else st[k][art] = 1; } }
  else if (art === 'c') for (let k = a; k < z; k++) { if (!wert || wert === '#1d1b20') delete st[k].c; else st[k].c = wert; }
  else if (art === 'g') for (let k = a; k < z; k++) { if (!wert || !GROESSEN[wert]) delete st[k].g; else st[k].g = wert; }
  else if (art === 'f') for (let k = a; k < z; k++) { if (!wert || !SCHRIFTEN[wert]) delete st[k].f; else st[k].f = wert; }
  else if (art === 'x') for (let k = a; k < z; k++) st[k] = {};
  return ausStilen(st);
}
/* Nach einer Textänderung die Bereiche mitschieben (gemeinsamer Anfang/Ende bleibt formatiert, eingefügter Text übernimmt den Stil links davon) */
export function nachAenderung(alt, neu, fmt) {
  if (!Array.isArray(fmt) || !fmt.length || alt === neu) return fmt || [];
  let p = 0; while (p < alt.length && p < neu.length && alt[p] === neu[p]) p++;
  let s = 0; while (s < alt.length - p && s < neu.length - p && alt[alt.length - 1 - s] === neu[neu.length - 1 - s]) s++;
  const st = stile(alt, fmt); const links = p > 0 ? st[p - 1] : {};
  const mitte = Array.from({ length: neu.length - p - s }, () => ({ ...links }));
  return ausStilen([...st.slice(0, p), ...mitte, ...st.slice(alt.length - s)]);
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Vorschau als HTML mit Klassen (keine Inline-Stile wegen der Sicherheitsregel) */
export function vorschauHtml(text, fmt) {
  const st = stile(text, fmt); let h = ''; let k = 0;
  while (k < text.length) {
    const s = st[k]; let e = k + 1; const key = x => (x.b ? 'b' : '') + (x.i ? 'i' : '') + (x.u ? 'u' : '') + (x.c || '') + '|' + (x.g || '') + '|' + (x.f || ''); while (e < text.length && key(st[e]) === key(s)) e++;
    const cls = [s.b ? 'f-b' : '', s.i ? 'f-i' : '', s.u ? 'f-u' : '', s.c && FARBEN[s.c] ? 'f-' + FARBEN[s.c] : '', s.g ? 'f-g' + s.g : '', s.f ? 'f-' + s.f : ''].filter(Boolean).join(' ');
    const t = esc(text.slice(k, e)).replace(/\n/g, '<br>'); h += cls ? `<span class="${cls}">${t}</span>` : t; k = e;
  }
  return h;
}
