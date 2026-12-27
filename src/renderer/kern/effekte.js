// Kontor – Animationen wie in 2.2.4: Startbildschirm, Lade-Balken, Lebenszeichen der Datenbank,
// atmende Verbindungskugel und die Lichtshow beim Sichern. Alles respektiert „Bewegung reduzieren“
// (System) und die eigene Einstellung „Ruhige Darstellung“.
const RUHIG_KEY = 'kontor-ruhig';
export const ruhig = () => { try { return localStorage.getItem(RUHIG_KEY) === '1'; } catch (e) { return false; } };
const reduziert = () => ruhig() || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export function ruhigSetzen(an) {
  try { localStorage.setItem(RUHIG_KEY, an ? '1' : '0'); } catch (e) { /* ohne Speicher */ }
  document.documentElement.classList.toggle('d-ruhig', !!an);
}
document.documentElement.classList.toggle('d-ruhig', ruhig());

/* ---------- Oberfläche: „klassisch“ (Vorgabe), „horizont“ oder „stahl“ ----------
   „Stahl“ ist dieselbe Technik wie Horizont in anderem Metall (styles/stahl.css): Alles, was dort läuft, läuft hier auch.
   Horizont wird nur geladen, wenn es gewählt ist. Klappt es nicht (z. B. keine Grafikkarte), läuft Kontor klassisch weiter. */
const OBERFLAECHE_KEY = 'kontor-oberflaeche', STAHL_KEY = 'kontor-stahl';
const stahlGewaehlt = () => { try { return localStorage.getItem(STAHL_KEY) === '1'; } catch (e) { return false; } };
export const oberflaeche = () => { try { return localStorage.getItem(OBERFLAECHE_KEY) !== 'horizont' ? 'klassisch' : stahlGewaehlt() ? 'stahl' : 'horizont'; } catch (e) { return 'klassisch'; } };
export const horizontAktiv = () => document.documentElement.classList.contains('horizont');
export async function oberflaecheSetzen(name) {
  const an = name === 'horizont' || name === 'stahl';
  if (an && !horizontAktiv()) { const m = await import('./horizont.js'); if (!m.einschalten()) return false; }
  else if (!an && horizontAktiv()) (await import('./horizont.js')).ausschalten();
  document.documentElement.classList.toggle('stahl', name === 'stahl');
  try { localStorage.setItem(OBERFLAECHE_KEY, an ? 'horizont' : 'klassisch'); localStorage.setItem(STAHL_KEY, name === 'stahl' ? '1' : '0'); } catch (e) { /* ohne Speicher */ }
  return true;
}
document.documentElement.classList.toggle('horizont', oberflaeche() !== 'klassisch');
document.documentElement.classList.toggle('stahl', oberflaeche() === 'stahl');

/* ---------- Startbildschirm ---------- */
export function startbildschirm() {
  const sp = document.getElementById('splash');
  if (!sp) return { schritt() {}, firma() {}, fertig: async () => {} };
  const bar = sp.querySelector('.sp-bar'); const li = [...sp.querySelectorAll('.sp-schritte li')];
  let weg = false, ziel = 8, jetzt = 0; const t0 = Date.now();
  let hz = null;
  if (horizontAktiv()) {
    document.documentElement.classList.add('hz-start');
    import('./horizont.js').then(m => { if (!m.einschalten()) throw new Error('ohne Grafik'); hz = m; if (!weg) m.startZeigen(sp.querySelector('.sp-orb-rahmen')); })
      .catch(() => document.documentElement.classList.remove('hz-start', 'horizont', 'stahl'));
  } else import('./zeichen3d.js').then(m => { if (!weg) m.zeichenEinsetzen(sp.querySelector('.sp-k'), 'start', sp.querySelector('.sp-orb-rahmen')); }).catch(() => {});
  /* Slogans fliegen nacheinander herein (Stärken von Kontor) */
  const sl = sp.querySelector('.sp-slogan'); let sn = 0; let slT = null;
  if (sl) { import('./staerken.js').then(({ SLOGANS }) => { sn = Math.floor(Math.random() * SLOGANS.length); const zeig = () => { sl.classList.remove('rein'); void sl.offsetWidth; sl.textContent = SLOGANS[sn++ % SLOGANS.length]; sl.classList.add('rein'); }; zeig(); slT = setInterval(zeig, 1400); }).catch(() => {}); }
  const tick = setInterval(() => { jetzt += (ziel - jetzt) * 0.18; bar.style.width = jetzt.toFixed(1) + '%'; }, 60);
  const api = {
    schritt(n, fehler) { li.forEach((l, i) => { l.className = i < n ? 'ok' : i === n ? (fehler ? 'fehler' : 'akt') : ''; }); ziel = Math.max(ziel, [15, 40, 70, 92][n] || 92); },
    firma(name) { const f = sp.querySelector('.sp-sub'); if (f && name) f.textContent = name; },
    fertig() {
      if (weg) return Promise.resolve(); weg = true;
      li.forEach(l => { if (l.className !== 'fehler') l.className = 'ok'; }); ziel = 100;
      return new Promise(res => setTimeout(() => {
        clearInterval(tick); clearInterval(slT); bar.style.width = '100%';
        sp.classList.add('weg'); document.body.classList.add('sp-rein'); document.documentElement.classList.remove('hz-start');
        setTimeout(() => { if (hz) hz.startBeenden(); sp.remove(); res(); setTimeout(() => document.body.classList.remove('sp-rein'), 900); }, reduziert() ? 150 : 700);
      }, reduziert() ? 60 : Math.max(380, (horizontAktiv() ? 3000 : 2200) - (Date.now() - t0))));
    }
  };
  setTimeout(() => api.fertig(), 15000); // Sicherheitsnetz: nie hängen bleiben
  return api;
}

/* ---------- Lade-Balken oben + Lebenszeichen bei jedem Datenbankkontakt ---------- */
export function datenbankEffekte() {
  const lb = document.getElementById('ladebalken'); const fill = lb && lb.querySelector('i');
  const streif = document.getElementById('lebenszeichen'); const netz = document.getElementById('netz');
  if (!lb || !fill || !window.kontor || !window.kontor.beiDatenbank) return;
  let p = 0, an = false, zeigT = null, tick = null, ausT = null, letzt = 0;
  const setze = v => { p = v; fill.style.width = v.toFixed(1) + '%'; lb.setAttribute('aria-valuenow', String(Math.round(v))); };
  const puls = () => {
    const t = Date.now(); if (t - letzt < 9000) return; letzt = t;
    if (streif) { streif.classList.remove('los'); void streif.offsetWidth; streif.classList.add('los'); }
    if (netz) { netz.classList.remove('ping'); void netz.offsetWidth; netz.classList.add('ping'); setTimeout(() => netz.classList.remove('ping'), 4200); }
  };
  window.kontor.beiDatenbank((n, ok) => {
    const b = n > 0;
    if (b && !an) {
      an = true; clearTimeout(ausT);
      if (!lb.classList.contains('an')) { setze(0); zeigT = setTimeout(() => { lb.classList.add('an'); setze(Math.max(p, 12)); }, 120); }
      clearInterval(tick); tick = setInterval(() => { if (p < 92) setze(p + (92 - p) * 0.05); }, 90);
    } else if (!b && an) {
      an = false; clearTimeout(zeigT); clearInterval(tick);
      if (lb.classList.contains('an')) { setze(100); ausT = setTimeout(() => { lb.classList.remove('an'); setTimeout(() => { if (!an) setze(0); }, 400); }, 280); } else setze(0);
      if (ok) puls();
    }
  });
}

/* ---------- Lichtshow beim Sichern: lila Streifen kreuz und quer, leuchtender Rand ---------- */
export function lichtshow({ von = null, ziele = [] } = {}) {
  const red = reduziert();
  if (horizontAktiv() && !red) {
    const ende = import('./horizont.js').then(m => m.singularitaet({ von, ziele })).catch(() => () => false);
    return { stop: (gut = true) => ende.then(f => f(gut)) };   // Versprechen: true, sobald „Gesichert“ zu sehen war
  }
  const w = document.createElement('div'); w.className = 'k-show'; w.setAttribute('aria-hidden', 'true');
  const c = document.createElement('canvas'); w.append(c);
  const rand = document.createElement('div'); rand.className = 'k-rand'; rand.setAttribute('aria-hidden', 'true');
  const flut = document.createElement('div'); flut.className = 'k-flut'; flut.setAttribute('aria-hidden', 'true');
  document.body.append(flut, rand, w);
  const g = c.getContext('2d'); let W = 0, H = 0; const dpr = Math.min(2, window.devicePixelRatio || 1);
  const groesse = () => { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  groesse(); addEventListener('resize', groesse);
  const S = []; let lauf = true; const t0 = Date.now();
  const neu = () => {
    const a = Math.random() * Math.PI * 2; const v = red ? 2.5 : 4 + Math.random() * 5; const L = 140 + Math.random() * 240; const M = Math.max(W, H) * 0.75;
    S.push({ x: W / 2 + Math.cos(a + Math.PI) * M + (Math.random() - 0.5) * W * 0.6, y: H / 2 + Math.sin(a + Math.PI) * M + (Math.random() - 0.5) * H * 0.6,
      dx: Math.cos(a) * v, dy: Math.sin(a) * v, L, b: 1 + Math.random() * 1.4, f: Math.random() < 0.65 ? '167,139,250' : '124,58,237', t: 0 });
  };
  const bild = () => {
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    const soll = !lauf ? 0 : red ? 3 : 16; while (S.length < soll) neu();
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i]; s.x += s.dx; s.y += s.dy; s.t++; const n = Math.hypot(s.dx, s.dy); const tx = s.x - s.dx / n * s.L, ty = s.y - s.dy / n * s.L;
      const gr = g.createLinearGradient(tx, ty, s.x, s.y); gr.addColorStop(0, `rgba(${s.f},0)`); gr.addColorStop(1, `rgba(${s.f},.5)`);
      g.strokeStyle = gr; g.lineWidth = s.b; g.lineCap = 'round'; g.shadowColor = `rgba(${s.f},.6)`; g.shadowBlur = 8;
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(s.x, s.y); g.stroke();
      g.beginPath(); g.fillStyle = 'rgba(237,233,254,.55)'; g.arc(s.x, s.y, s.b * 0.7, 0, 7); g.fill();
      if (s.t > 900 || s.x < -500 || s.x > W + 500 || s.y < -500 || s.y > H + 500) S.splice(i, 1);
    }
    if (lauf || S.length) requestAnimationFrame(bild); else w.remove();
  };
  requestAnimationFrame(bild);
  return {
    stop() {
      if (!lauf) return; const rest = (red ? 0 : 2200) - (Date.now() - t0); if (rest > 0) { setTimeout(() => this.stop(), rest); return; }
      lauf = false; removeEventListener('resize', groesse);
      flut.classList.add('aus'); rand.classList.add('aus');
      setTimeout(() => { flut.remove(); rand.remove(); }, 1000);
    }
  };
}
