/* Kontor – Scannen für Mail-Anhänge.
   Windows: über WIA (Windows Image Acquisition) mit dem gewohnten Scan-Dialog des Scanners.
   Linux: scanimage (SANE), falls installiert. macOS: kein direkter Zugriff – Hinweis auf „Digitale Bilder“.
   Liefert ein JPEG oder null, wenn abgebrochen wurde. */
'use strict';
const { execFile } = require('node:child_process');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');

const WIA_JPEG = '{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}';
function lauf(cmd, args, timeout = 300000) {
  return new Promise((ok, fehl) => execFile(cmd, args, { timeout, windowsHide: true }, (e, out, err) => (e ? fehl(Object.assign(e, { stderr: String(err || '') })) : ok(String(out || '')))));
}

async function scannen({ testbild } = {}) {
  const ziel = path.join(os.tmpdir(), 'kontor-scan-' + Date.now() + '.jpg');
  try {
    if (testbild) { fs.copyFileSync(testbild, ziel); }
    else if (process.platform === 'win32') {
      // Direkt scannen statt Dialog: der WIA-Dialog öffnete sich bei manchen Rechnern hinter Kontor oder gar nicht.
      // Ein Scanner → sofort scannen (200 dpi, Farbe) mit Fortschrittsanzeige; mehrere → Auswahl.
      const skript = [
        "$ErrorActionPreference = 'Stop'",
        '$dm = New-Object -ComObject WIA.DeviceManager',
        '$scanner = @(); foreach ($di in $dm.DeviceInfos) { if ($di.Type -eq 1) { $scanner += $di } }',
        "if ($scanner.Count -eq 0) { Write-Output 'KEINSCANNER'; exit 0 }",
        '$d = New-Object -ComObject WIA.CommonDialog',
        'if ($scanner.Count -eq 1) { $dev = $scanner[0].Connect() } else { $dev = $d.ShowSelectDevice(1, $true, $false) }',
        "if ($dev -eq $null) { Write-Output 'ABGEBROCHEN'; exit 0 }",
        '$item = $dev.Items.Item(1)',
        "foreach ($p in $item.Properties) { try { if ($p.PropertyID -eq 6146) { $p.Value = 1 } elseif ($p.PropertyID -eq 6147 -or $p.PropertyID -eq 6148) { $p.Value = 200 } } catch {} }",
        `$i = $d.ShowTransfer($item, '${WIA_JPEG}', $false)`,
        "if ($i -eq $null) { Write-Output 'ABGEBROCHEN'; exit 0 }",
        "if ($i.FormatID -ne '" + WIA_JPEG + "') { $ip = New-Object -ComObject WIA.ImageProcess; $ip.Filters.Add($ip.FilterInfos.Item('Convert').FilterID); $ip.Filters.Item(1).Properties.Item('FormatID').Value = '" + WIA_JPEG + "'; $i = $ip.Apply($i) }",
        `$i.SaveFile('${ziel.replace(/'/g, "''")}')`,
        "Write-Output 'OK'"
      ].join('; ');
      let out;
      try { out = await lauf('powershell.exe', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', skript]); }
      catch (e) {
        const t = String(e.stderr || e.message);
        if (/0x80210015|kein.*Ger|no .*device|WIA_ERROR_OFFLINE|0x80210005/i.test(t)) throw new Error('Kein Scanner gefunden. Ist er eingeschaltet und mit dem PC verbunden?');
        if (/0x80210064|abgebrochen|cancel/i.test(t)) return null;
        throw new Error('Scannen nicht möglich: ' + t.split(/\r?\n/).find(Boolean));
      }
      if (/KEINSCANNER/.test(out)) throw new Error('Windows findet keinen Scanner (WIA). Ist er eingeschaltet? Test: Programm „Windows-Fax und -Scan“ öffnen – erscheint der Scanner dort nicht, fehlt der WIA-Treiber des Herstellers.');
      if (/ABGEBROCHEN/.test(out) || !fs.existsSync(ziel)) return null;
    } else if (process.platform === 'linux') {
      try { await lauf('scanimage', ['--format=jpeg', '--resolution', '200', '--mode', 'Color', '-o', ziel]); }
      catch (e) { throw new Error(/ENOENT/.test(String(e.code || e.message)) ? 'Zum Scannen unter Linux bitte das Paket „sane-utils“ (scanimage) installieren.' : 'Scannen nicht möglich: ' + String(e.stderr || e.message).split('\n')[0]); }
    } else {
      throw new Error('Auf dem Mac bitte mit dem Programm „Digitale Bilder“ scannen und die Datei über „+ Weitere Anhänge“ hinzufügen.');
    }
    const b = fs.readFileSync(ziel);
    return { mime: 'image/jpeg', b64: b.toString('base64') };
  } finally { try { fs.unlinkSync(ziel); } catch (e) { /* schon weg */ } }
}
module.exports = { scannen };
