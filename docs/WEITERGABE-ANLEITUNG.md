# Kontor – Anleitung zur Installation und Einrichtung

Kontor ist ein Rechnungsprogramm für Handwerk und Dienstleister: Rechnungen mit E-Rechnung (ZUGFeRD/XRechnung), Kunden, Produkte, Mahnungen, Kontoauszug-Abgleich, Auswertung, GoBD-Protokoll, Sicherung und Export für den Steuerberater (DATEV).
Kostenlos, Lizenz Apache 2.0. Herausgeber: JK Soft · Jens Kutzscher, Leipzig.

Diese Fassung enthält keine Kunden- oder Firmendaten. Kontor startet leer.

---

## 1. Was du brauchst
- Windows 10 oder 11 (64 Bit). Eine Fassung für macOS und Linux ist vorbereitet.
- Etwa 400 MB freier Platz.
- Für den Rechnungsversand per E-Mail: die Zugangsdaten deines E-Mail-Postfachs (SMTP).

## 2. Installieren
1. `Kontor-Setup-<Version>.exe` doppelt anklicken. Administratorrechte sind nicht nötig.
2. Windows zeigt eventuell „Der Computer wurde durch Windows geschützt“, weil das Programm noch keine Code-Signatur hat. Dann auf **Weitere Informationen** und **Trotzdem ausführen** klicken.
   Echtheit prüfen (freiwillig): In der Eingabeaufforderung `certutil -hashfile Kontor-Setup-<Version>.exe SHA256` eingeben. Das Ergebnis muss mit dem Inhalt der Datei `….sha256` übereinstimmen.
3. Wähle, wo deine Daten liegen sollen:
   - **Lokal auf diesem Rechner** – einfachste Wahl für einen Arbeitsplatz. Kein Internetdienst nötig.
   - **Mit Server** – wenn mehrere Rechner dieselben Daten sehen sollen (siehe Abschnitt 4).
   Das lässt sich später unter „Sicherung & Datenquelle“ ändern.
4. Fertigstellen. Kontor startet.

## 3. Erster Start
1. **Zugang anlegen:** Name und Passwort vergeben. Danach bleibst du angemeldet. Den angezeigten **Wiederherstellungsschlüssel** bitte ausdrucken oder sicher aufschreiben – er ist der einzige Weg, wenn du das Passwort vergisst.
2. **Firmenprofil anlegen:** Firmenname, Inhaber, Anschrift, Steuernummer bzw. USt-IdNr., Bankverbindung. Alles lässt sich später unter „Einstellungen“ ändern.
   Alternativ: eine vorhandene Kontor-Sicherung (`.json.gz`) übernehmen – freiwillig.
3. Unter **Einstellungen**:
   - Logo und Stempel mit Unterschrift hochladen (PNG/JPG).
   - Nummernkreis prüfen (Standard: Jahr-Nummer, z. B. 2027-1001).
   - Stundensätze und Pauschalen anlegen – im Rechnungseditor über die lila Kugel „Konditionen“.
   - E-Mail-Versand: Postausgangsserver (SMTP), Port, Benutzer; das Passwort wird verschlüsselt auf diesem Rechner gespeichert.
   - Ablage-Ordner wählen (dorthin gehen Sicherungen, PDFs, Exporte).

## 4. Mit Server arbeiten (optional)
Ausführlich Schritt für Schritt: Datei **ANLEITUNG-Server-einbinden.md**.

Kontor kann eine PostgreSQL-Datenbank im Netz nutzen:
- **Eigener Server** (empfohlen, wenn Datenschutz wichtig ist): PostgreSQL 15 oder neuer bei einem deutschen Anbieter oder im eigenen Netz. Unter „Sicherung & Datenquelle“ → „eigene PostgreSQL-Adresse“ eintragen (`postgres://benutzer@server:5432/datenbank`), Passwort eingeben, **Verbindung testen**, **Speichern und verbinden**.
- **Supabase**: Projekt anlegen, als Region **Frankfurt (eu-central-1)** wählen. Projekt-ID (20 Zeichen aus der Projektadresse) und Datenbank-Passwort eintragen. Hinweis: Supabase ist ein US-Unternehmen, auch wenn die Daten in Frankfurt liegen.
Kontor richtet eine leere Datenbank beim ersten Verbinden selbst ein. Das Passwort wird nur verschlüsselt gespeichert, Verbindungen laufen über TLS.

## 5. Im Alltag
- **Startseite:** Neue Rechnung, Zu erledigen, Zuletzt bearbeitet, erwartete Zahlungseingänge, Kalender, Arbeitszeit.
- **Rechnung schreiben:** Kunde wählen, Positionen über Produkte oder „Konditionen“ einfügen. Netto-Spalten sind farblich von Brutto abgesetzt. Arbeits- und Fahrtkosten (§ 35a EStG) erkennt Kontor selbst, Material steht immer getrennt.
- **Festschreiben:** Danach ist die Rechnung unveränderbar (GoBD). Korrekturen nur über **Stornieren** und neue Rechnung.
- **Versand:** per E-Mail mit Vorschau „So sieht es beim Kunden aus“ oder per Post.
- **Jensi** (lila Kugel unten rechts, Taste F1) beantwortet Fragen und zeigt Rundgänge.

## 6. Sichern – bitte regelmäßig
- **Jetzt sichern** (Startseite oder „Sicherung“): Sicherungsdatei auf diesem PC + GoBD-Prüfung.
- **Sichern & ausschalten**: erst sichern, dann beenden. Auch beim Schließen über das Kreuz wird gesichert.
- Zusätzlich empfohlen: den Ablage-Ordner regelmäßig auf eine externe Festplatte kopieren.

## 7. Für den Steuerberater
Startseite → **Für den Steuerberater**: Monats- oder Jahrespaket als ZIP, Übersicht als PDF, DATEV-Buchungsstapel (EXTF).

## 8. Updates
Kontor ändert sich nie von selbst. Neue Versionen kommen als Datei `Kontor-Update-<Version>.kontorupdate`:
Einstellungen → **Updates** → „Update einspielen …“. Kontor prüft die Signatur von JK Soft und jede einzelne Datei; nur dann wird das Update verwendet.
Größere Versionssprünge kommen als neuer Installer – Daten bleiben dabei erhalten.

## 9. Deinstallieren
Startmenü → Kontor → „Kontor deinstallieren“. Deine Daten (Datenbank, `%APPDATA%\Kontor`, Ablage-Ordner) bleiben bewusst erhalten; bei Bedarf löschst du sie selbst.

## 10. Rechtliches
- Lizenz: Apache 2.0 (Datei `LICENSE`). Die Namensnennung „JK Soft · Jens Kutzscher“ und die Datei `NOTICE` müssen bei jeder Weitergabe erhalten bleiben.
- Kostenlos und ohne Gewähr. Kontor hilft bei GoBD und E-Rechnungspflicht, ersetzt aber keine steuerliche oder rechtliche Beratung. Die Verantwortung für korrekte Rechnungen und Aufbewahrung (in der Regel 8 bzw. 10 Jahre) liegt beim Nutzer.
- Der Herausgeber hat keinen Zugriff auf deine Daten.
