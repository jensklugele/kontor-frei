/* Kontor – natürliche Stimme für Jensi, kostenlos und ohne Internet: Piper (MIT) mit freien deutschen Frauenstimmen.
   Wird erst auf Wunsch geladen (nicht im Installer), jede Datei mit fest hinterlegter SHA-256 geprüft. Sprechen läuft komplett auf dem PC. */
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os'); const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');

const GH = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/';
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/';
const PROGRAMM = {
  win32: { datei: 'piper_windows_amd64.zip', sha: 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea', exe: 'piper.exe' },
  linux: { datei: 'piper_linux_x86_64.tar.gz', sha: 'a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992', exe: 'piper' }
};
const STIMMEN = {
  kerstin: { name: 'Kerstin', pfad: 'kerstin/low/de_DE-kerstin-low', sha: 'd352a7641892cebf2903859af94e9ba81a141110215fe3943bcda7f7da401b7a', shaJson: '56e708556b7b9b7a53c4f8957e021421e69f11a600962bba554cffbe72cf2d47' },
  ramona: { name: 'Ramona', pfad: 'ramona/low/de_DE-ramona-low', sha: 'a1068592532aad8c49bf3d1a01b8749c11d7dba726689ee28ad64e7b627ae4c5', shaJson: '64906ab7a050ac685fa3dcea044baa798f67ed77be164f9c668a69298c6487d2' },
  eva: { name: 'Eva', pfad: 'eva_k/x_low/de_DE-eva_k-x_low', sha: 'e88cf290fbfb768bf111330d2e8a46e376b0d85e3423a28bfebbc863a260dad8', shaJson: 'ef14b3dcb279ab4b18422a7a132877bee7a148821bd91152fb7ae9c4b3d79625' }
};

function stimme(ordner) {
  const P = PROGRAMM[process.platform];
  const exe = () => P && path.join(ordner, 'piper', P.exe);
  const modell = id => path.join(ordner, path.basename(STIMMEN[id].pfad) + '.onnx');
  const hash = f => new Promise((ok, nein) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', nein); });

  async function laden(url, ziel, sha, fortschritt) {
    const r = await fetch(url, { redirect: 'follow' }); if (!r.ok) throw new Error('Download fehlgeschlagen (' + r.status + ')');
    const ges = Number(r.headers.get('content-length')) || 0; let n = 0;
    const tmp = ziel + '.teil'; const w = fs.createWriteStream(tmp);
    for await (const stueck of r.body) { w.write(stueck); n += stueck.length; if (fortschritt && ges) fortschritt(n / ges); }
    await new Promise((ok, nein) => w.end(e => (e ? nein(e) : ok())));
    const h = await hash(tmp); if (h !== sha) { fs.rmSync(tmp, { force: true }); throw new Error('Prüfsumme stimmt nicht – Datei verworfen.'); }
    fs.renameSync(tmp, ziel);
  }
  const auspacken = (archiv) => new Promise((ok, nein) => execFile(process.platform === 'win32' ? 'tar.exe' : 'tar', ['-xf', archiv, '-C', ordner], { windowsHide: true }, e => (e ? nein(new Error('Entpacken nicht möglich: ' + e.message)) : ok())));

  return {
    stimmen: () => Object.entries(STIMMEN).map(([id, s]) => ({ id, name: s.name, da: fs.existsSync(modell(id)) })),
    status: () => ({ moeglich: !!P, programm: !!(P && fs.existsSync(exe())), stimmen: Object.entries(STIMMEN).map(([id, s]) => ({ id, name: s.name, da: fs.existsSync(modell(id)) })) }),
    async installieren(id = 'kerstin', fortschritt) {
      if (!P) throw new Error('Die natürliche Stimme gibt es bisher für Windows und Linux.');
      const s = STIMMEN[id]; if (!s) throw new Error('Unbekannte Stimme');
      fs.mkdirSync(ordner, { recursive: true });
      if (!fs.existsSync(exe())) { const a = path.join(ordner, P.datei); await laden(GH + P.datei, a, P.sha, x => fortschritt && fortschritt(x * 0.25)); await auspacken(a); fs.rmSync(a, { force: true }); }
      if (!fs.existsSync(modell(id))) { await laden(HF + s.pfad + '.onnx.json', modell(id) + '.json', s.shaJson); await laden(HF + s.pfad + '.onnx', modell(id), s.sha, x => fortschritt && fortschritt(0.25 + x * 0.75)); }
      return this.status();
    },
    /* Text → WAV (Base64). Länge begrenzt, Text geht nur per stdin an das Programm. */
    sprechen(text, id = 'kerstin', tempo = 1) {
      return new Promise((ok, nein) => {
        if (!P || !fs.existsSync(exe()) || !STIMMEN[id] || !fs.existsSync(modell(id))) return nein(new Error('Stimme nicht installiert'));
        const aus = path.join(os.tmpdir(), 'kontor-jensi-' + process.pid + '-' + Date.now() + '.wav');
        const laenge = Math.max(0.7, Math.min(1.6, 1 / (Number(tempo) || 1)));
        const p = spawn(exe(), ['-m', modell(id), '-f', aus, '--length_scale', String(laenge), '--sentence_silence', '0.25', '--noise_scale', '0.6'], { windowsHide: true, cwd: path.dirname(exe()) });
        const t = setTimeout(() => p.kill(), 60000);
        p.on('error', e => { clearTimeout(t); nein(e); });
        p.on('close', code => { clearTimeout(t); try { if (code !== 0 || !fs.existsSync(aus)) return nein(new Error('Sprechen fehlgeschlagen')); ok(fs.readFileSync(aus).toString('base64')); } finally { fs.rmSync(aus, { force: true }); } });
        p.stdin.end(String(text || '').replace(/\s+/g, ' ').slice(0, 2000));
      });
    }
  };
}
module.exports = { stimme, STIMMEN };
