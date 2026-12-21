// Lila „Matrix“-Regen im Hintergrund eines Knopfs: fallende Punkte, ruhig im Leerlauf, schneller beim Suchen.
// Läuft nur, solange der Knopf im Dokument hängt; bei „Bewegung reduzieren“ steht ein ruhiges Standbild.

export function matrixAnbringen(knopf, { abstand = 7, groesse = 1.1 } = {}) {
  if (!knopf || knopf.querySelector('canvas.matrix-regen')) return { schnell() {} };
  knopf.classList.add('knopf-matrix');
  const text = document.createElement('span'); text.className = 'matrix-text';
  while (knopf.firstChild) text.append(knopf.firstChild);
  const c = document.createElement('canvas'); c.className = 'matrix-regen'; c.setAttribute('aria-hidden', 'true');
  knopf.append(c, text);
  const g = c.getContext('2d');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ABSTAND = abstand;
  let tempo = 1, spalten = [], b = 0, h = 0, dpr = 1, zuletzt = 0;

  function messen() {
    const r = knopf.getBoundingClientRect(); dpr = window.devicePixelRatio || 1;
    b = Math.max(1, r.width); h = Math.max(1, r.height);
    c.width = Math.round(b * dpr); c.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.ceil(b / ABSTAND);
    spalten = Array.from({ length: n }, (_, i) => spalten[i] || { y: Math.random() * h, v: (8 + Math.random() * 18) * abstand / 7, l: 3 + Math.floor(Math.random() * 5) });
  }

  function malen(dt) {
    g.clearRect(0, 0, b, h);
    spalten.forEach((s, i) => {
      s.y += s.v * tempo * dt;
      if (s.y - s.l * ABSTAND > h) { s.y = -Math.random() * h * .5; s.v = (8 + Math.random() * 18) * abstand / 7; s.l = 3 + Math.floor(Math.random() * 5); }
      const x = i * ABSTAND + ABSTAND / 2;
      for (let k = 0; k < s.l; k++) {
        const y = s.y - k * ABSTAND; if (y < -2 || y > h + 2) continue;
        const a = k === 0 ? .95 : .55 * (1 - k / s.l);
        g.fillStyle = k === 0 ? `rgba(233, 213, 255, ${a})` : `rgba(168, 85, 247, ${a})`;
        g.beginPath(); g.arc(x, y, k === 0 ? groesse * 1.3 : groesse, 0, Math.PI * 2); g.fill();
      }
    });
  }

  /* Abschluss: alle Punkte ziehen sich zur Mitte zusammen und werden zu einem hellen Punkt (Singularität). */
  let sog = null;
  function sogMalen(t) {
    const p = Math.min(1, (t - sog.start) / sog.dauer);
    const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;   // weich rein, weich raus
    const mx = b / 2, my = h / 2;
    g.clearRect(0, 0, b, h);
    sog.punkte.forEach(q => {
      const x = q.x + (mx - q.x) * e, y = q.y + (my - q.y) * e;
      const hell = Math.min(1, e * 1.3);
      g.fillStyle = `rgba(${168 + 87 * hell | 0}, ${85 + 170 * hell | 0}, ${247 + 8 * hell | 0}, ${q.a + (1 - q.a) * e})`;
      g.beginPath(); g.arc(x, y, groesse * (1 - .5 * e), 0, Math.PI * 2); g.fill();
    });
    if (p > .55) {   // der helle Punkt wächst und strahlt
      const k = (p - .55) / .45, r = 4 + k * Math.min(b, h) * .09;
      const glanz = g.createRadialGradient(mx, my, 0, mx, my, r * 4);
      glanz.addColorStop(0, `rgba(255, 255, 255, ${.95 * k})`); glanz.addColorStop(.25, `rgba(233, 213, 255, ${.7 * k})`);
      glanz.addColorStop(.6, `rgba(168, 85, 247, ${.25 * k})`); glanz.addColorStop(1, 'rgba(168, 85, 247, 0)');
      g.fillStyle = glanz; g.beginPath(); g.arc(mx, my, r * 4, 0, Math.PI * 2); g.fill();
    }
    if (p >= 1 && sog.fertig) { const f = sog.fertig; sog.fertig = null; f(); }
  }

  function schritt(t) {
    if (!knopf.isConnected) return;
    const dt = zuletzt ? Math.min(.05, (t - zuletzt) / 1000) : 0; zuletzt = t;
    if (sog) sogMalen(t); else malen(dt);
    requestAnimationFrame(schritt);
  }

  messen();
  if (window.ResizeObserver) new ResizeObserver(messen).observe(knopf);
  if (ruhig) malen(0); else requestAnimationFrame(schritt);
  return {
    schnell(an) { tempo = an ? 4 : 1; knopf.classList.toggle('sucht', !!an); },
    sammeln(dauer = 1400) {
      return new Promise(fertig => {
        if (ruhig) { fertig(); return; }
        const punkte = [];
        spalten.forEach((s2, i) => { for (let k = 0; k < s2.l; k++) { const y = s2.y - k * ABSTAND; if (y >= -2 && y <= h + 2) punkte.push({ x: i * ABSTAND + ABSTAND / 2, y, a: k === 0 ? .95 : .55 * (1 - k / s2.l) }); } });
        sog = { start: performance.now(), dauer, punkte, fertig };
      });
    }
  };
}
