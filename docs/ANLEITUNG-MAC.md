# Kontor auf dem Mac

## 1. Die richtige Datei
- Mac mit Apple-Chip (M1, M2, M3, M4 …): `Kontor-3.1.0-arm64.zip`
- Älterer Mac mit Intel-Chip: `Kontor-3.1.0-x64.zip`

Welchen Chip du hast: Apfel oben links → „Über diesen Mac“ → Zeile „Chip“ bzw. „Prozessor“.

## 2. Installieren
1. ZIP doppelklicken – es entsteht „Kontor“.
2. „Kontor“ in den Ordner „Programme“ ziehen.
3. Kontor ist (noch) nicht bei Apple signiert. Deshalb einmalig im Programm **Terminal** diese Zeile einfügen und Enter drücken:

```
xattr -cr /Applications/Kontor.app && codesign --force --deep --sign - /Applications/Kontor.app
```

4. Kontor aus „Programme“ starten.

## 3. Deine Zugänge mitnehmen (nur für dich, nicht für die Weitergabe)
1. Auf dem Windows-PC in Kontor 3.1.0: Einstellungen → „Auf anderen Rechner mitnehmen“ → Kennwort festlegen → „Umzugsdatei erstellen“.
2. Die Datei `Kontor-Umzug.kontorumzug` auf den Mac in den Ordner „Downloads“ legen (USB-Stick, AirDrop – nicht per Mail).
3. Kontor auf dem Mac starten: Es findet die Datei selbst, du gibst nur das Kennwort ein. Danach arbeitest du sofort mit denselben Daten (Supabase) und dem Kontor-Server.
4. Danach die Umzugsdatei löschen.

## Was auf dem Mac (noch) nicht geht
- Scannen direkt aus Kontor: mit „Digitale Bilder“ scannen und als Anhang hinzufügen.
- Natürliche Stimme für Jensi: auf dem Mac nutzt Jensi die Stimmen von macOS (z. B. „Anna“, gut).
