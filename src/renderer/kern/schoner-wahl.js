// Einstellungen des Bildschirmschoners (nur dieser Rechner) und der Zustand „verhext“, auf den die Uhren hören.
const lies = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, merke = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };
export const STAERKEN = [['1', 'Zart'], ['2', 'Lebendig'], ['3', 'Verhext']];
/* Jedes Ding hat seinen eigenen Schalter: [Schlüssel, Text, neu]. Was „neu“ ist, bleibt aus, bis es jemand zuschaltet, damit der gewohnte Schoner so bleibt, wie er ist */
export const EXTRAS = [
  ['Elemente', [['frost', 'Frost'], ['wasser', 'Wasser'], ['ranke', 'Pflanzen und Blüten'], ['feuer', 'Feuer'], ['kaelte', 'Absolute Kälte', 1], ['hitze', 'Absolute Hitze', 1]]],
  ['Tiere', [['falter', 'Schmetterlinge'], ['gluehen', 'Glühwürmchen'], ['biene', 'Bienen'], ['kaefer', 'Marienkäfer'], ['ameisen', 'Ameisen'], ['spinne', 'Spinnen']]],
  ['Weltall', [['qualle', 'Weltraumquallen'], ['wal', 'Sternenwal'], ['guck', 'Der Dreiäugige'], ['komet', 'Kometen'], ['loch', 'Schwarzes Loch und Sonnen'], ['schiff', 'Raumschiff', 1], ['sonde', 'Raumsonde Voyager', 1], ['urknall', 'Urknall und Expansion', 1]]],
  ['Physik', [['formel', 'Formeln', 1], ['paar', 'Verschränkung', 1], ['atom', 'Atome, alle 118 Elemente', 1], ['unendlich', 'Unendlichkeit', 1]]],
  ['Effekte', [['konfetti', 'Konfetti und Funken'], ['zauber', 'Verhexte Zahlen, Buchstaben und Uhren'], ['glas', 'Wasser- und Glasoptik']]]];
export const SCHALTER = EXTRAS.flatMap(([, d]) => d), NEUE = SCHALTER.filter(s => s[2]).map(([k]) => k);
/* Bis 3.2.46 gab es nur ganze Gruppen. Wer eine abgewählt hatte, behält das */
const FRUEHER = { elemente: ['frost', 'wasser', 'ranke', 'feuer'], tiere: ['falter', 'gluehen', 'biene', 'kaefer', 'ameisen', 'spinne'], weltall: ['qualle', 'wal', 'guck', 'komet', 'loch'] };
/* Welcher Bildschirmschoner? „wesen“ ist der gewohnte mit der Lichtschlange */
export const SCHONERARTEN = [['wesen', 'Lichtschlange und Wesen'], ['reise', 'Datenreise']];
export const schonerArt = () => (lies('kontor-schoner-art', 'wesen') === 'reise' ? 'reise' : 'wesen');
export const schonerArtSetzen = w => merke('kontor-schoner-art', w);
export const staerke = () => { const w = lies('kontor-schoner-staerke', '2'); return STAERKEN.some(([a]) => a === w) ? Number(w) : 2; };
export const staerkeSetzen = w => merke('kontor-schoner-staerke', w);
const liste = k => { try { const a = JSON.parse(lies(k, '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const aus = () => liste('kontor-schoner-ohne').flatMap(k => FRUEHER[k] || [k]), dazu = () => liste('kontor-schoner-dazu');
export const extra = k => (NEUE.includes(k) ? dazu().includes(k) : !aus().includes(k));
export function extraSetzen(k, an) { const neu = NEUE.includes(k), rest = (neu ? dazu() : aus()).filter(x => x !== k); merke(neu ? 'kontor-schoner-dazu' : 'kontor-schoner-ohne', JSON.stringify(an === neu ? [...rest, k] : rest)); }
/* Alles auf einmal: 'alles', 'nichts' oder 'gewohnt' (alles Bisherige an, alles Neue aus) */
export const alleSetzen = w => SCHALTER.forEach(([k, , neu]) => extraSetzen(k, w === 'alles' || (w === 'gewohnt' && !neu)));
/* Eingeschaltet ist er nur in „Horizont“ und nicht bei reduzierter Bewegung */
export const schonerAn = () => { try { return lies('kontor-oberflaeche', '') === 'horizont' && (JSON.parse(lies('kontor-horizont', '{}')) || {}).schlange === true && lies('kontor-ruhig', '') !== '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
let hexe = false;
export const verhext = () => hexe;
export function verhexen(an) { if (hexe === an) return; hexe = an; dispatchEvent(new CustomEvent('kontor:verhext', { detail: an })); }
