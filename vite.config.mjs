// Build-Werkzeug für die Oberfläche (ersetzt das frühere patch.py).
import { defineConfig } from 'vite';
/* Jeder Zugriff auf das Hauptprogramm läuft über kern/bruecke.js, damit der Vorführmodus nirgends echte Daten zeigen kann */
export const bruecke = { name: 'kontor-bruecke', enforce: 'pre', transform(code, id) { return /[\\/]src[\\/]renderer[\\/](kern|bereiche|daten)[\\/].+\.m?js$/.test(id) ? { code: code.replace(/\bwindow\.kontor\b/g, 'window.kontorBruecke'), map: null } : null; } };
export default defineConfig({
  plugins: [bruecke],
  root: 'src/renderer',
  base: './',
  build: { outDir: '../../dist/renderer', emptyOutDir: true, target: 'chrome120', sourcemap: false },
  server: { port: 5199, strictPort: true }
});
