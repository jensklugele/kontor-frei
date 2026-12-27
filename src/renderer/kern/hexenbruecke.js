// Die verhexte Brücke: Datenbank im Arbeitsspeicher mit erfundenen Daten. Zum Hauptprogramm darf nur, was unten ausdrücklich steht.
// Grundsatz: Was hier nicht genannt ist, geht nicht. Es wird nichts gelesen, nichts gespeichert, nichts verschickt.
export const SPERRTEXT = 'Kontor ist gerade verhext. In der Vorführung geht das nicht, deine echten Daten bleiben unberührt.';
/* Harmlos und ohne Kundendaten: Aussehen, Sperre, Wetter, Videos, Vorlesen, erfundene PDF ansehen */
export const ERLAUBT = Object.freeze({
  '': ['info', 'darstellung', 'wetter', 'beenden', 'beiZeigen', 'beiFormat', 'beiDatenbank'],
  sperre: ['status', 'pruefen', 'touchId', 'mitPasswort', 'beiSperren'],
  stimme: ['status', 'sprechen', 'beiFortschritt'],
  medien: ['videos', 'podcasts', 'folgen'],
  datei: ['pdfOeffnen'],
  update: ['status', 'neustart']
});
export function hexenbruecke(echt, weltOeffnen) {
  let W = null; const welt = () => (W = W || weltOeffnen());
  const nein = async () => { throw new Error(SPERRTEXT); };
  const eigen = {
    '': { vorSchliessen: () => echt.vorSchliessen && echt.vorSchliessen(() => echt.beenden()) },
    daten: {
      status: async () => { try { await welt(); return { bereit: true, art: 'lokal', beschreibung: 'Vorführung mit erfundenen Daten', nurLesen: false, verhext: true }; } catch (e) { return { bereit: false, art: 'lokal', meldung: 'Die Vorführung konnte nicht starten: ' + e.message, verhext: true }; } },
      abfrage: async (sql, werte) => (await welt()).abfrage(sql, werte || []),
      ping: async () => { await welt(); return { ok: true, ms: 1 }; }, rueckfragen: async () => [], rueckfrageLoesen: nein
    },
    server: { ping: async () => ({ eingerichtet: false }), status: async () => ({ adresse: '', hatToken: false }), kalender: async () => ({ termine: [], fehler: [], quellen: [], eingerichtet: false }) },
    mail: { status: async () => ({ hatPasswort: false }) },
    zugang: { status: async () => ({ registriert: true, angemeldet: true, name: 'Vorführung' }) },
    verbindung: { lesen: async () => ({ art: 'lokal', projekt: '', region: '', adresse: '', hatPasswort: false }) },
    tresor: { status: async () => ({ kennung: '', eingerichtet: false, verbunden: false, projekt: '' }) },
    ablage: { ordner: async () => ({ ordner: '' }), lokalOrdner: async () => ({ ordner: '', eigen: false, lokal: null }) },
    uebernahme: { status: async () => ({ schritte: [], ausVersion: null, bilderOffen: false }) },
    umzug: { suchen: async () => [] }, geraete: { status: async () => ({ server: false, erreichbar: false, eigen: false }) }, einrichtung: { installwahl: async () => null }
  };
  const teil = (name, quelle) => Object.freeze(Object.fromEntries(Object.keys(quelle).filter(k => typeof quelle[k] === 'function').map(k => [k,
    (eigen[name] || {})[k] || ((ERLAUBT[name] || []).includes(k) ? quelle[k] : /^bei[A-Z]/.test(k) ? () => {} : nein)])));
  const b = { ...teil('', echt) };
  for (const k of Object.keys(echt)) if (echt[k] && typeof echt[k] === 'object') b[k] = teil(k, echt[k]);
  return Object.freeze(b);
}
