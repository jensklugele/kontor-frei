// Build-Werkzeug für die Oberfläche (ersetzt das frühere patch.py).
import { defineConfig } from 'vite';
export default defineConfig({
  root: 'src/renderer',
  base: './',
  build: { outDir: '../../dist/renderer', emptyOutDir: true, target: 'chrome120', sourcemap: false },
  server: { port: 5199, strictPort: true }
});
