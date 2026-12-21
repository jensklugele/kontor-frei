// Gemeinsame Sprachausgabe: natürliche Stimme (Piper, auf dem PC) wenn geladen und gewählt, sonst die Stimmen von Windows/macOS.
// Einstellung „kontor-stimme“: '' = automatisch (Piper Kerstin, wenn da), 'piper:<id>' = Piper-Stimme, sonst Name einer Systemstimme.
const lies = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
let status = null; let audio = null; let nr = 0;

export async function stimmStatus(neu = false) {
  if (!window.kontor || !window.kontor.stimme) return { moeglich: false, programm: false, stimmen: [] };
  if (!status || neu) { try { status = await window.kontor.stimme.status(); } catch (e) { status = { moeglich: false, programm: false, stimmen: [] }; } }
  return status;
}
function piperWahl(st) {
  const w = lies('kontor-stimme');
  if (w.startsWith('piper:')) { const id = w.slice(6); return st.programm && st.stimmen.some(s => s.id === id && s.da) ? id : null; }
  if (w) return null; // Systemstimme ausdrücklich gewählt
  const da = st.programm && st.stimmen.find(s => s.da); return da ? da.id : null;
}
/* Jensi soll von Anfang an natürlich klingen: ist noch nichts gewählt und nichts geladen, holt Kontor einmalig „Kerstin“ im Hintergrund. */
let autoLaeuft = false;
function autoLaden(st) {
  if (autoLaeuft || !st.moeglich || lies('kontor-stimme') || st.stimmen.some(s => s.da && st.programm) || lies('kontor-stimme-auto') === 'versucht') return;
  autoLaeuft = true; try { localStorage.setItem('kontor-stimme-auto', 'versucht'); } catch (e) { /* egal */ }
  window.kontor.stimme.laden('kerstin').then(() => stimmStatus(true)).catch(() => { try { localStorage.removeItem('kontor-stimme-auto'); } catch (e) { /* egal */ } }).finally(() => { autoLaeuft = false; });
}
export function verstummen() { nr++; try { if (audio) { audio.pause(); audio = null; } } catch (e) { /* egal */ } try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* egal */ } }

/* spricht t; ruft beginn/ende für die leuchtende Kugel */
export async function sagen(t, { beginn = () => {}, ende = () => {}, waehle = null, tempo = null } = {}) {
  const txt = String(t || '').trim(); if (!txt) return; verstummen(); const meine = nr;
  const rate = tempo ?? (Number(lies('kontor-stimme-tempo', '0.96')) || 0.96);
  const st = await stimmStatus(); autoLaden(st); const pid = waehle ? (waehle.startsWith('piper:') ? waehle.slice(6) : null) : piperWahl(st);
  if (pid) {
    try {
      const b64 = await window.kontor.stimme.sprechen(txt, pid, rate); if (meine !== nr) return;
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
      audio = new Audio(url); audio.onplay = beginn; audio.onended = audio.onerror = () => { URL.revokeObjectURL(url); ende(); };
      await audio.play(); return;
    } catch (e) { /* weiter mit Systemstimme */ }
  }
  if (!window.speechSynthesis) return;
  try {
    const u = new SpeechSynthesisUtterance(txt); u.lang = 'de-DE';
    const name = waehle || lies('kontor-stimme'); const V = speechSynthesis.getVoices();
    const v = V.find(x => x.name === name) || V.find(x => /^de/i.test(x.lang) && /Natural|Online|Neural/i.test(x.name)) || V.find(x => /^de/i.test(x.lang)); if (v) u.voice = v;
    u.rate = rate; u.onstart = beginn; u.onend = u.onerror = ende; speechSynthesis.speak(u);
  } catch (e) { /* ohne Stimme */ }
}
