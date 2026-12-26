// Kompassrose auf der Karte: zeigt immer, wo Norden, Osten, Süden und Westen sind. Ein Klick richtet die Karte nach Norden aus.
const RICHTUNG = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
/* Wohin die Karte oben zeigt; drehung in Grad im Uhrzeigersinn von Norden */
export const blick = drehung => RICHTUNG[Math.round((((drehung % 360) + 360) % 360) / 45) % 8];
const striche = Array.from({ length: 24 }, (_, i) => i % 6 ? `<path d="M0-44V-${i % 3 ? 41 : 38}" transform="rotate(${i * 15})"/>` : '').join('');
const zeichen = [['N', 0, -31], ['O', 32, 0], ['S', 0, 32], ['W', -32, 0]].map(([t, x, y]) => `<text x="${x}" y="${y}" class="${t === 'N' ? 'n' : ''}">${t}</text>`).join('');
/* beiKlick fehlt: reine Anzeige (flache Karte, dort ist Norden immer oben) */
export function kompass(el, beiKlick = null) {
  const k = document.createElement(beiKlick ? 'button' : 'div'); k.className = 'kk-kompass'; if (beiKlick) { k.type = 'button'; k.onclick = beiKlick; } else k.setAttribute('role', 'img');
  k.innerHTML = `<svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><g class="rose"><g class="striche">${striche}</g><path class="nord" d="M0-21 6 0H-6Z"/><path class="sued" d="M0 21 6 0H-6Z"/><circle r="2.4"/>${zeichen}</g></svg>`;
  el.append(k); const rose = k.querySelector('.rose'), texte = [...k.querySelectorAll('text')];
  const drehen = grad => {
    rose.setAttribute('transform', `rotate(${(-grad).toFixed(1)})`); texte.forEach(t => t.setAttribute('transform', `rotate(${grad.toFixed(1)} ${t.getAttribute('x')} ${t.getAttribute('y')})`));   // Buchstaben bleiben aufrecht
    const s = `Kompass: oben ist ${blick(grad)}.` + (beiKlick ? ' Klick richtet die Karte nach Norden aus.' : ''); if (k.title !== s) { k.title = s; k.setAttribute('aria-label', s); }
  };
  drehen(0); return drehen;
}
