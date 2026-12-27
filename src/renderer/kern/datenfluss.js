// „So laufen deine Daten“: die Demo mit allen Stationen, gestartet aus dem Fenster einer Verbindung (kern/verbindungen.js). Zeigt dieselbe Logik wie src/main/daten/offline.js.
// Reine Zeichnung (SVG), keine echten Kundendaten. bild(sprache) wird auch für die GitHub-Seite benutzt.
const T = {
  de: { titel: 'So laufen deine Daten', zuhause: 'Zuhause', pc: 'Windows-PC', mac: 'Laptop unterwegs', ffm: 'Frankfurt', db: 'Datenbank (Supabase)', ref: 'Schiedsrichter', ionos: 'IONOS', mail: 'Mail und Sicherung', kunde: 'Kunde', lokal: 'lokale Kopie', merk: 'Merkbuch', glas: 'Glasfaser', funk: 'Funkmast', sat: 'Satellit', orte: ['im Auto', 'am Flughafen', 'im Urlaub'], frage: 'Welche gilt?', nr: 'Nr. 2027-1034',
    s: [['Alles verbunden', 'Beide Rechner arbeiten mit derselben Datenbank in Frankfurt. Nebenbei legt jeder eine Kopie auf der eigenen Festplatte ab. Die Daten reisen meist durch Glasfaser und Funk, unterwegs manchmal auch über Satelliten.'],
      ['Kein Internet', 'Der Laptop hat kein Netz und arbeitet mit seiner lokalen Kopie weiter. Jede Änderung kommt in ein Merkbuch. Entwürfe haben noch keine Rechnungsnummer.'],
      ['Zuhause geht es normal weiter', 'Der andere Rechner ist online. Er schreibt Rechnungen fest und verschickt sie. Die Nummer vergibt nur die Datenbank, deshalb gibt es jede nur einmal.'],
      ['Das Netz ist zurück', 'Jetzt überträgt der Laptop sein Merkbuch, Zeile für Zeile. Immer nur einer ist dran, der Schiedsrichter hält die Schranke. Danach holt sich der Laptop eine frische Kopie.'],
      ['Beide haben dasselbe geändert', 'Verschiedene Felder führt Kontor zusammen. Ist es dasselbe Feld, rät Kontor nicht, sondern fragt dich. Bei Entwürfen bleiben beide Fassungen erhalten.'],
      ['Vor dem Verschicken', 'Kontor schaut noch einmal in Frankfurt nach: Ist die Rechnung schon fertig, verschickt oder storniert? Erst dann geht die Mail über IONOS an den Kunden.']] },
  en: { titel: 'How your data travels', zuhause: 'At home', pc: 'Windows PC', mac: 'Laptop on the road', ffm: 'Frankfurt', db: 'Database (Supabase)', ref: 'Referee', ionos: 'IONOS', mail: 'Mail and backup', kunde: 'Customer', lokal: 'local copy', merk: 'notebook', glas: 'fibre', funk: 'cell tower', sat: 'satellite', orte: ['in the car', 'at the airport', 'on holiday'], frage: 'Which one?', nr: 'No. 2027-1034',
    s: [['Everything connected', 'Both computers work with the same database in Frankfurt. Each also keeps a copy on its own disk. The data mostly travels through fibre and radio, on the road sometimes via satellites too.'],
      ['No internet', 'The laptop is offline and carries on with its local copy. Every change goes into a notebook. Drafts do not have an invoice number yet.'],
      ['Business as usual at home', 'The other computer is online. It finalises invoices and sends them. Only the database hands out numbers, so each one exists exactly once.'],
      ['Back online', 'The laptop now hands over its notebook, line by line. Only one computer at a time, the referee holds the barrier. After that the laptop fetches a fresh copy.'],
      ['Both changed the same thing', 'Kontor merges different fields. If it is the same field, Kontor does not guess, it asks you. For drafts, both versions are kept.'],
      ['Before sending', 'Kontor checks with Frankfurt once more: is the invoice already finalised, sent or cancelled? Only then does the mail go to the customer via IONOS.']] }
};
export const texte = (s = 'de') => T[s];
const punkte = (id, n, dauer, farbe, zurueck) => Array.from({ length: n }, (_, i) => `<circle r="2.6" fill="${farbe}"><animateMotion dur="${dauer}s" begin="${-(i * dauer / n).toFixed(2)}s" repeatCount="indefinite"${zurueck ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}><mpath href="#${id}"/></animateMotion></circle>`).join('');
const sterne = () => { let z = 7; const r = () => (z = (z * 16807) % 2147483647) / 2147483647; return Array.from({ length: 90 }, () => `<circle cx="${(r() * 1200).toFixed(0)}" cy="${(r() * 330).toFixed(0)}" r="${(0.4 + r() * 0.9).toFixed(1)}" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`).join(''); };
const satellit = (rx, ry, dauer, von) => `<g class="sat"><g><animateMotion dur="${dauer}s" begin="${von}s" repeatCount="indefinite" path="M-60 ${ry} Q600 ${ry - rx} 1260 ${ry}"/><rect x="-5" y="-6" width="10" height="12" rx="2"/><path d="M-22 -4h14v8h-14zM8 -4h14v8H8zM-15 -4v8M15 -4v8M0 6v6M-4 14q4-5 8 0"/></g></g>`;
/* Am Himmel: ein fliegender Teppich mit Laptop und eine Qualle, ganz ohne Aufgabe */
const himmel = () => `<g class="fl-tepp" fill="none" stroke="#f0c86a" stroke-width="1.6"><g><animateMotion dur="54s" begin="-9s" repeatCount="indefinite" path="M-80 210Q300 90 620 190T1290 120"/><path d="M-46 0Q-31 -8 -15 -1T15 -1T46 -2L38 10Q23 15 8 8T-23 9T-54 11Z" fill="#8c2a58"/><path d="M-36 4Q-23 -2 -11 3T15 4T36 3" stroke-dasharray="4 3"/><path d="M-54 11l-8 3M-51 7l-8 2M46 -2l8 -3M42 4l8 0"/><path d="M-10 -20h20v13h-20zM-15 -5h30" stroke="#b79cff" fill="#1b1030"/></g></g><g fill="none" stroke="#7fd3ff" stroke-width="1.5"><g><animateMotion dur="38s" repeatCount="indefinite" path="M1010 120Q1090 60 1140 150T1010 120"/><path d="M-20 0C-20 -27 20 -27 20 0Q15 6 10 0Q5 6 0 0Q-5 6 -10 0Q-15 6 -20 0Z" fill="#7fd3ff" fill-opacity=".2"/>${[-13, -4, 5, 13].map((x, i) => `<path d="M${x} 3Q${x - 6} 15 ${x} 26T${x} 46"><animate attributeName="d" dur="${3.4 + i * .4}s" repeatCount="indefinite" values="M${x} 3Q${x - 6} 15 ${x} 26T${x} 46;M${x} 3Q${x + 6} 15 ${x} 26T${x + 3} 46;M${x} 3Q${x - 6} 15 ${x} 26T${x} 46"/></path>`).join('')}</g></g>`;
/* data-s = Schritt 1–6; sichtbar ist, was die Klasse s1…s6 trägt (oder keine) */
export function bild(sprache = 'de') {
  const t = T[sprache], x = (a, b, txt, k = '') => `<text x="${a}" y="${b}" text-anchor="middle" class="${k}">${txt}</text>`;
  return `<svg class="df" data-s="1" viewBox="0 0 1200 600" role="img" aria-label="${t.titel}">
  <defs><radialGradient id="df-h" cx="50%" cy="100%" r="75%"><stop offset="0" stop-color="#4a2a9a" stop-opacity=".55"/><stop offset="1" stop-color="#0b0714" stop-opacity="0"/></radialGradient><linearGradient id="df-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1238"/><stop offset="1" stop-color="#0d0818"/></linearGradient></defs>
  <rect width="1200" height="600" fill="url(#df-h)"/><g fill="#fff">${sterne()}</g>
  ${satellit(190, 170, 46, -12)}${satellit(140, 120, 58, -40)}${satellit(230, 230, 52, -30)}${himmel()}
  <path d="M-20 520Q600 372 1220 520V620H-20z" fill="url(#df-e)" stroke="#8b6cf0" stroke-opacity=".7"/><path class="l" d="M-20 548Q600 402 1220 548M-20 578Q600 436 1220 578"/>
  <g class="sat" transform="translate(600 112)"><rect x="-5" y="-6" width="10" height="12" rx="2"/><path d="M-22 -4h14v8h-14zM8 -4h14v8H8zM-15 -4v8M15 -4v8M0 6v6M-4 14q4-5 8 0"/></g>
  <path id="df-glas" class="l" d="M205 505Q450 560 742 452"/><path id="df-funk" class="l" d="M452 392Q505 330 566 336Q650 318 742 372"/><path id="df-sat" class="l" stroke-dasharray="3 6" d="M448 388L600 118L748 366"/><path id="df-ion" class="l" d="M792 420Q880 372 985 428"/><path id="df-kun" class="l" d="M1020 420Q1060 330 1108 330"/>
  <g class="f"><path d="M118 486v-62l52-38 52 38v62zM150 486v-30h24v30"/><rect x="182" y="432" width="28" height="20" rx="2"/><path d="M196 452v6M188 460h16"/></g>${x(170, 372, t.zuhause)}${x(170, 524, t.pc)}
  <g class="f"><rect x="418" y="396" width="56" height="36" rx="3"/><path d="M406 444h80l-10-12h-60z"/></g>${x(446, 494, t.mac)}
  <g class="k">${t.orte.map((o, i) => `<text x="446" y="514" text-anchor="middle" class="k" opacity="${i ? 0 : 1}"><animate attributeName="opacity" values="${[0, 1, 2].map(j => (j === i ? '1;1' : '0;0')).join(';')}" keyTimes="0;.31;.34;.64;.67;1" dur="9s" repeatCount="indefinite"/>${o}</text>`).join('')}</g>
  <g class="f"><path d="M566 440l10-92 10 92M570 408h12M572 384h8M576 348v-10M566 334q10-10 20 0M560 326q16-15 32 0"/></g>${x(576, 462, t.funk, 'k')}
  <g class="f g"><path d="M742 440v-76h50v76zM742 384h50M742 404h50M742 422h50"/><path d="M750 374h4M750 394h4M750 413h4M750 431h4"/></g>${x(767, 350, t.ref, 'gt')}${x(767, 478, t.ffm)}${x(767, 498, t.db, 'k')}
  <g class="f"><path d="M985 474v-58h46v58zM985 436h46M985 455h46"/></g>${x(1008, 506, t.ionos)}${x(1008, 526, t.mail, 'k')}
  <g class="f"><circle cx="1130" cy="318" r="9"/><path d="M1113 350q17-28 34 0"/></g>${x(1130, 374, t.kunde, 'k')}
  ${x(480, 556, t.glas, 'k')}
  <g class="s1 s3 s4 s6">${punkte('df-glas', 5, 5, '#62d99a')}</g><g class="s1 s3">${punkte('df-glas', 3, 7, '#b79cff', true)}</g>
  <g class="s1">${punkte('df-funk', 3, 4.5, '#62d99a')}${punkte('df-sat', 2, 6, '#7fd3ff', true)}<text x="632" y="116" class="k">${t.sat}</text></g>
  <g class="s1 s4"><g class="f gr"><ellipse cx="248" cy="470" rx="15" ry="5"/><path d="M233 470v16q15 10 30 0v-16"/><ellipse cx="505" cy="414" rx="13" ry="4.5"/><path d="M492 414v14q13 9 26 0v-14"/></g>${x(312, 480, t.lokal, 'k')}${x(520, 392, t.lokal, 'k')}</g>
  <g class="s2 s3 s5"><g class="f gr"><ellipse cx="505" cy="414" rx="13" ry="4.5"/><path d="M492 414v14q13 9 26 0v-14"/></g></g>
  <g class="s2 s3"><path class="f r" d="M492 344l18 18m0-18l-18 18M518 262l18 18m0-18l-18 18"/></g>
  <g class="s2 s3 s4"><g class="f g"><path d="M336 396h38v46h-38zM344 407h22M344 417h22M344 427h15"/></g>${x(355, 386, t.merk, 'gt')}</g>
  <g class="s2">${[0, 1, 2].map(i => `<circle r="3" fill="#f0c86a"><animateMotion dur="3s" begin="${-i}s" repeatCount="indefinite" path="M418 414L374 ${407 + i * 10}"/></circle>`).join('')}</g>
  <g class="s3"><rect x="690" y="292" width="154" height="30" rx="15" fill="#2a1c0a" stroke="#e2b64a"/>${x(767, 312, t.nr, 'gt')}</g>
  <g class="s3 s6">${punkte('df-ion', 3, 3.5, '#b79cff')}${punkte('df-kun', 2, 3, '#62d99a')}</g>
  <g class="s4"><circle r="4" fill="#f0c86a"><animateMotion dur="4s" repeatCount="indefinite" keyPoints="0;.86;.86;1" keyTimes="0;.55;.75;1" calcMode="linear"><mpath href="#df-funk"/></animateMotion></circle><circle cx="728" cy="402" r="3" fill="#e2b64a"/><path class="f g" stroke-width="2.4" d="M728 402v-46"><animateTransform attributeName="transform" type="rotate" values="0 728 402;0 728 402;-75 728 402;-75 728 402;0 728 402" keyTimes="0;.66;.75;.93;1" dur="4s" repeatCount="indefinite"/></path></g>
  <g class="s5"><g class="f g"><rect x="560" y="196" width="180" height="58" rx="10" fill="#1c1230"/></g>${x(650, 220, t.frage, 'gt')}<rect x="578" y="229" width="66" height="17" rx="8" fill="none" stroke="#62d99a"/><rect x="656" y="229" width="66" height="17" rx="8" fill="none" stroke="#7fd3ff"/><text x="611" y="242" text-anchor="middle" class="kl">PC</text><text x="689" y="242" text-anchor="middle" class="kl">Mac</text><path class="l" d="M196 380Q330 230 560 226M740 226Q770 270 767 332"/><path class="l" d="M446 388Q470 280 575 254"/></g>
  <g class="s6"><g class="f gr"><circle cx="767" cy="308" r="14"/><path d="M760 308l5 6 9-11"/></g></g></svg>`;
}

let OFFEN = false;
export function datenflussZeigen({ status = {} } = {}) {
  if (OFFEN) return; OFFEN = true;
  const t = T.de, vorher = document.activeElement, e = document.createElement('div'); e.className = 'ebene datenfluss'; let s = 1, uhr = null;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, l = status.lokal || {};
  const jetzt = status.art !== 'server' ? 'Kontor läuft hier nur auf diesem Rechner, ohne Server.' : status.offline ? `Gerade ohne Internet. ${l.ausstehend ? l.ausstehend + ' Änderung' + (l.ausstehend === 1 ? '' : 'en') + ' im Merkbuch.' : 'Das Merkbuch ist leer.'}` : `Gerade verbunden mit Frankfurt.${l.stand ? ' Lokale Kopie von ' + new Date(l.stand).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr.' : ''}`;
  e.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="df-t"><h2 class="unter" id="df-t">Demo: ${t.titel}</h2><p class="blass" id="df-jetzt"></p>${bild('de')}
    <div class="df-text" aria-live="polite"><b></b><p></p></div>
    <div class="knoepfe"><button type="button" class="knopf" data-z>‹ Zurück</button><span class="df-punkte" role="group" aria-label="Schritte">${t.s.map((x, i) => `<button type="button" data-n="${i + 1}" aria-label="Schritt ${i + 1}: ${x[0]}"></button>`).join('')}</span><button type="button" class="knopf haupt" data-w>Weiter ›</button><button type="button" class="knopf" data-p>${ruhig ? 'Abspielen' : 'Anhalten'}</button><a class="knopf" href="#sicherung" data-d>Verbindung einrichten</a><button type="button" class="knopf" data-x>Schließen</button></div></div>`;
  e.querySelector('#df-jetzt').textContent = jetzt;
  const svg = e.querySelector('svg.df'), zeig = n => { s = (n + 5) % 6 + 1; svg.dataset.s = s; e.querySelector('.df-text b').textContent = s + '. ' + t.s[s - 1][0]; e.querySelector('.df-text p').textContent = t.s[s - 1][1]; e.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-current', String(+b.dataset.n === s))); };
  const halt = () => { clearInterval(uhr); uhr = null; svg.pauseAnimations(); e.querySelector('[data-p]').textContent = 'Abspielen'; }, los = () => { clearInterval(uhr); svg.unpauseAnimations(); uhr = setInterval(() => zeig(s + 1), 9000); e.querySelector('[data-p]').textContent = 'Anhalten'; };
  const zu = () => { clearInterval(uhr); e.remove(); OFFEN = false; if (vorher && vorher.focus) vorher.focus(); };
  const hand = n => { zeig(n); if (uhr) { clearInterval(uhr); uhr = setInterval(() => zeig(s + 1), 14000); } };
  e.querySelector('[data-z]').onclick = () => hand(s - 1 || 6); e.querySelector('[data-w]').onclick = () => hand(s + 1); e.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => hand(+b.dataset.n); });
  e.querySelector('[data-p]').onclick = () => (uhr ? halt() : los()); e.querySelector('[data-x]').onclick = zu; e.querySelector('[data-d]').onclick = zu;
  e.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); zu(); } if (ev.key === 'ArrowRight') hand(s + 1); if (ev.key === 'ArrowLeft') hand(s - 1 || 6); });
  e.addEventListener('pointerdown', ev => { if (ev.target === e) zu(); });
  document.body.append(e); zeig(status.offline ? 2 : 1); if (ruhig) halt(); else los(); e.querySelector('[data-w]').focus();
}
