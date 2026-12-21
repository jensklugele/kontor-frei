// Nach dem Umstieg von Kontor 2.2.4: kurz zeigen, was übernommen wurde, und Logo/Stempel nur nach Rückfrage in die Firmendaten legen.
import { db, frage, meldung, fehlertext } from './oberflaeche.js';

export async function uebernahmeNachfragen() {
  const u = window.kontor && window.kontor.uebernahme; if (!u) return;
  let st; try { st = await u.status(); } catch (e) { return; }
  if (st.schritte && st.schritte.length) meldung('Aus deinem bisherigen Kontor übernommen: ' + st.schritte.join(' · '));
  if (!st.bilderOffen) return;
  const ds = await db.status().catch(() => ({}));
  if (!ds.bereit || ds.nurLesen) return;
  let firma = {}; try { firma = ((await db.abfrage('select doc from rechnung.firma where id = 1'))[0] || {}).doc || {}; } catch (e) { return; }
  const fehlt = [!firma.logoBild && 'Logo', !firma.stempelBild && 'Stempel mit Unterschrift'].filter(Boolean);
  if (!fehlt.length) { await u.bilderErledigt(); return; }
  const ja = await frage('Logo und Stempel übernehmen?', `Dein bisheriges Kontor (Version ${st.ausVersion || '2.2.4'}) hatte ${fehlt.join(' und ')} fest eingebaut. Sollen die Bilder in deine Firmendaten übernommen werden? Sie erscheinen dann auf neuen Rechnungen und Schreiben. Festgeschriebene Rechnungen bleiben unverändert.`, { ja: 'Übernehmen', nein: 'Nicht übernehmen' });
  if (!ja) { await u.bilderErledigt(); return; }
  try {
    const b = await u.bilder(); if (!b) throw new Error('Die Bilder wurden in der alten Fassung nicht gefunden.');
    const neu = { ...firma }; delete neu._id; const genommen = [];
    if (!firma.logoBild && b.logo) { neu.logoBild = b.logo; genommen.push('Logo'); }
    if (!firma.stempelBild && b.stempel) { neu.stempelBild = b.stempel; genommen.push('Stempel'); }
    if (genommen.length) {
      await db.abfrage("select rechnung.speichern('firma', '1', $1::jsonb)", [JSON.stringify(neu)]);
      try { await db.abfrage('select rechnung.protokollieren($1, $2, $3::jsonb)', ['Übernahme aus Kontor ' + (st.ausVersion || '2.2.4'), '', JSON.stringify({ bilder: genommen })]); } catch (e) { /* Protokoll Zusatz */ }
    }
    await u.bilderErledigt(); meldung(genommen.length ? genommen.join(' und ') + ' übernommen' : 'Nichts zu übernehmen');
  } catch (x) { meldung('Übernahme nicht möglich: ' + fehlertext(x), true); }
}
