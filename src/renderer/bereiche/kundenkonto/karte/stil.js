// Kartenbild in der Sprache von Kontor: ruhige Flächen, weiches Licht, Lila nur für die eigenen Objekte. Hell und dunkel.
const FARBEN = {
  hell: { land: '#f1eee9', gruen: '#d3e3c5', wald: '#bfd6b0', leicht: '#e0ead4', wasser: '#a9cce6', strasse: '#ffffff', rand: '#dcd6cc', gross: '#fbe6bf', grossRand: '#e8cd96', bahn: '#c4bdb4',
    haus: '#f6f3ee', hausHoch: '#ebe6de', text: '#4b4756', textLeise: '#7d7787', halo: 'rgba(250,248,244,.92)', ort: '#3a3348', wasserText: '#4a7fa6', gruenText: '#5d7f47', himmel: '#dfe9f3', dunst: '#f4f1ec',
    licht: '#ffffff', kraft: .22, obj: '#8b5cf6', objHoch: '#7c3aed', wahl: '#6d28d9' },
  dunkel: { land: '#171322', gruen: '#1a2a24', wald: '#16251d', leicht: '#1d2824', wasser: '#17334f', strasse: '#332b4a', rand: '#1a1528', gross: '#43385f', grossRand: '#231c35', bahn: '#352d49',
    haus: '#3a3254', hausHoch: '#4a406b', text: '#c9c0dc', textLeise: '#928aa6', halo: 'rgba(13,9,22,.9)', ort: '#ece6f8', wasserText: '#6d9cc4', gruenText: '#7fa287', himmel: '#0d0a16', dunst: '#1a1428',
    licht: '#e6dcff', kraft: .34, obj: '#a78bfa', objHoch: '#8b5cf6', wahl: '#d3c3ff' }
};
const SCHRIFT = ['Segoe UI', 'SF Pro Text', 'Roboto', 'Helvetica Neue', 'Arial'];   // Schriften vom Rechner, keine Schriftdateien aus dem Netz
const breite = (a, b, c, d) => ['interpolate', ['exponential', 1.6], ['zoom'], 11, a, 14, b, 16, c, 18.5, d];
const nach = (_k, werte, sonst) => ['match', ['get', 'k'], ...werte.flatMap(([x, w]) => [x, w]), sonst];

export function stil(dunkel, { schriften = true } = {}) {
  const f = FARBEN[dunkel ? 'dunkel' : 'hell'];
  const str = (id, filter, farbe, w, extra = {}) => ({ id, type: 'line', source: 'grund', 'source-layer': 'strassen', filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': farbe, 'line-width': w, ...extra } });
  const KLEIN = ['in', ['get', 'k'], ['literal', [5, 6]]], MITTE = ['in', ['get', 'k'], ['literal', [3, 4]]], GROSS = ['<=', ['get', 'k'], 2];
  const schrift = (id, ebene, filter, layout, paint, mehr = {}) => ({ id, type: 'symbol', source: 'grund', 'source-layer': ebene, ...(filter ? { filter } : {}), layout: { 'text-field': ['get', 'n'], 'text-font': SCHRIFT, ...layout }, paint: { 'text-halo-color': f.halo, 'text-halo-width': 1.4, ...paint }, ...mehr });
  return {
    version: 8, name: 'Kontor ' + (dunkel ? 'dunkel' : 'hell'),
    sources: {
      grund: { type: 'vector', tiles: ['kontorkarte://grund/{z}/{x}/{y}'], minzoom: 10, maxzoom: 14, attribution: '' },
      haus: { type: 'vector', tiles: ['kontorkarte://haus/{z}/{x}/{y}'], minzoom: 14, maxzoom: 14 }
    },
    light: { anchor: 'viewport', color: f.licht, intensity: f.kraft, position: [1.4, 215, 38] },
    sky: { 'sky-color': f.himmel, 'horizon-color': f.dunst, 'fog-color': f.dunst, 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .85 },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': f.land } },
      { id: 'gruen', type: 'fill', source: 'grund', 'source-layer': 'gruen', paint: { 'fill-color': nach('k', [[1, f.wald], [3, f.leicht]], f.gruen), 'fill-antialias': true } },
      { id: 'fluss', type: 'line', source: 'grund', 'source-layer': 'fluss', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': f.wasser, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 11, nach('k', [[1, 1.6]], .5), 16, nach('k', [[1, 12]], 4), 18.5, nach('k', [[1, 34]], 12)] } },
      { id: 'wasser', type: 'fill', source: 'grund', 'source-layer': 'wasser', paint: { 'fill-color': f.wasser } },
      str('bahn', ['==', ['get', 'k'], 8], f.bahn, breite(.6, 1, 1.6, 3)),
      str('klein-rand', KLEIN, f.rand, breite(0, 2.6, 9, 32), { 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 1] }),
      str('mitte-rand', MITTE, f.rand, breite(1.4, 5, 13, 44)),
      str('gross-rand', GROSS, f.grossRand, breite(2.4, 7.4, 17, 54)),
      str('klein', KLEIN, f.strasse, breite(.2, 1.7, 7.4, 28)),
      str('mitte', MITTE, f.strasse, breite(.8, 3.8, 11, 40)),
      str('gross', GROSS, f.gross, breite(1.6, 5.8, 14.5, 48)),
      str('tram', ['==', ['get', 'k'], 9], f.bahn, breite(0, .5, .9, 1.4), { 'line-opacity': .7 }),
      ...(schriften ? [
        schrift('strassen-namen', 'strassen', ['has', 'n'], { 'symbol-placement': 'line', 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 18, 14], 'symbol-spacing': 340, 'text-max-angle': 32, 'text-pitch-alignment': 'viewport' }, { 'text-color': f.textLeise }, { minzoom: 14.4 }),
        schrift('fluss-namen', 'fluss', ['all', ['has', 'n'], ['==', ['get', 'k'], 1]], { 'symbol-placement': 'line', 'text-size': 11.5, 'symbol-spacing': 480, 'text-letter-spacing': .08 }, { 'text-color': f.wasserText }, { minzoom: 13 })
      ] : []),
      { id: 'haeuser', type: 'fill-extrusion', source: 'haus', 'source-layer': 'haeuser', minzoom: 14,
        paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h'], 4, f.haus, 28, f.hausHoch], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['get', 'h']], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': dunkel ? .94 : .93, 'fill-extrusion-vertical-gradient': true } },
      { id: 'objekte', type: 'fill-extrusion', source: 'haus', 'source-layer': 'haeuser', minzoom: 14, filter: ['==', ['id'], -1],
        paint: { 'fill-extrusion-color': f.obj, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['+', ['get', 'h'], .4]], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': .98, 'fill-extrusion-vertical-gradient': true } },
      { id: 'gewaehlt', type: 'fill-extrusion', source: 'haus', 'source-layer': 'haeuser', minzoom: 14, filter: ['==', ['id'], -1],
        paint: { 'fill-extrusion-color': f.wahl, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['+', ['get', 'h'], .8]], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } },
      ...(schriften ? [
        schrift('gruen-namen', 'gruen', ['has', 'n'], { 'text-size': 11.5, 'text-max-width': 8 }, { 'text-color': f.gruenText }, { minzoom: 13.2 }),
        schrift('orte', 'orte', ['<=', ['get', 'k'], 5], { 'text-size': ['interpolate', ['linear'], ['zoom'], 10, nach('k', [[1, 20], [2, 14], [3, 11]], 10), 15, nach('k', [[1, 30], [2, 19], [3, 16]], 13)], 'symbol-sort-key': ['get', 'k'], 'text-letter-spacing': .03, 'text-max-width': 8 }, { 'text-color': f.ort }, { maxzoom: 15.6 })
      ] : [])
    ]
  };
}
export const kartenfarben = dunkel => FARBEN[dunkel ? 'dunkel' : 'hell'];
