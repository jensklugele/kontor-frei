# Kontor – Quellpaket zum Weiterentwickeln

Hallo Charmaine,

in diesem Paket liegt der komplette Quellcode von Kontor. Der Brief (PDF) erklärt, was Kontor ist und wie es
entstanden ist. Hier steht nur, wie du es zum Laufen bringst.

## Was du brauchst
- **Node.js 20 oder neuer** (nodejs.org)
- einen Editor, z. B. VS Code

## Starten
```
npm ci            # einmalig: Abhängigkeiten laden
npm run dev       # Kontor im Entwicklungsmodus starten
```
Beim ersten Start fragt Kontor, wie du anfangen willst. Nimm **„Erst mal ausprobieren“** – dann füllt sich
alles mit erfundenen Beispieldaten (Firma, Kunden, Produkte, ein Jahr Rechnungen). Es wird dabei nichts
nach außen geschickt; die Daten liegen in einer Datenbank im Programm selbst (PGlite) auf deiner Festplatte.

```
npm test          # die automatischen Tests (aktuell 137)
npm run build     # Oberfläche bauen
npm run dist      # fertiges Installationsprogramm bauen (Windows: .exe)
```

## Wie der Code aufgebaut ist
```
src/main/        Hauptprozess (Electron): Datenbank, Mail, Updates, Scanner, Wetter …
  daten/         lokal (PGlite) oder eigener PostgreSQL-Server, Migrationen
src/preload/     die einzige Brücke zwischen Oberfläche und System (bewusst eng gehalten)
src/renderer/    die Oberfläche
  bereiche/      je ein Ordner pro Menüpunkt (rechnungen, kunden, bank, auswertung …)
  kern/          gemeinsame Bausteine (Dialoge, Navigation, Medien, Rechner, Beispieldaten)
  styles/        Farben, Elemente, Rahmen, Effekte – Hell und Dunkel über CSS-Variablen
  public/rechenkern/hms-kern.js   Rechnen, PDF und E-Rechnung (das Herz des Programms)
db/migrations/   das Datenbankschema samt GoBD-Regeln als Trigger
tests/           Tests, laufen ohne Datenbank
```

## Zwei Dinge, die wichtig sind
1. **Festgeschriebene Rechnungen bleiben unverändert.** Das ist keine Stilfrage, sondern Pflicht (GoBD).
   Die Datenbank selbst verhindert Änderungen – bitte nicht umgehen.
2. **Die Namensnennung bleibt.** Lizenz ist Apache 2.0: ändern und weitergeben ist erlaubt, der Hinweis
   „JK Soft · Jens Kutzscher“ in LICENSE und NOTICE muss drinbleiben.

## Updates
Kontor spielt Updates nur ein, wenn sie mit dem privaten Schlüssel des Herausgebers unterschrieben sind.
Dieser Schlüssel ist aus Sicherheitsgründen **nicht** im Paket – mit ihm könnte man sonst Updates in jede
Kontor-Installation einspielen. Wenn du eine eigene Fassung herausgeben willst, erzeugst du dir ein eigenes
Schlüsselpaar und trägst den öffentlichen Teil in `src/main/updates.js` ein:

```
node -e "const c=require('crypto'),fs=require('fs');const {publicKey,privateKey}=c.generateKeyPairSync('ed25519');fs.writeFileSync('mein-schluessel-PRIVAT.pem',privateKey.export({type:'pkcs8',format:'pem'}));console.log(publicKey.export({type:'spki',format:'pem'}))"
```
Den privaten Schlüssel gut aufbewahren und niemals mitliefern.

Viel Spaß damit.
Jens
