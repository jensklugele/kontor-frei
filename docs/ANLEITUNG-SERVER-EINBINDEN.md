# Kontor mit einem Server verbinden – Schritt für Schritt

Brauchst du das? Nur, wenn **mehrere Rechner** (z. B. Büro-PC und Laptop) **dieselben Rechnungen** sehen sollen.
Arbeitest du nur an einem Rechner, bleib bei „Lokal auf diesem Rechner“ – dann ist nichts weiter zu tun.

Dauer: etwa 15 Minuten. Du brauchst: eine E-Mail-Adresse und Kontor (installiert).

---

## Weg A: Supabase (am einfachsten)
Supabase stellt eine Datenbank im Internet bereit. Für den Anfang reicht der kostenlose Tarif.
Hinweis zum Datenschutz: Supabase ist ein US-Unternehmen. Die Daten liegen aber in Frankfurt, wenn du das in Schritt 4 so wählst.

**1. Konto anlegen**
Im Browser `https://supabase.com` öffnen → „Start your project“ → mit E-Mail-Adresse registrieren → Bestätigungs-Mail anklicken.

**2. Neues Projekt anlegen**
„New project“ anklicken.

**3. Name und Passwort**
- Name: z. B. `Kontor`
- **Database Password:** ein langes Passwort ausdenken (oder „Generate a password“) und **sofort aufschreiben**. Ohne dieses Passwort kommt Kontor nicht an die Datenbank.

**4. Region**
**Central EU (Frankfurt)** auswählen. → „Create new project“. Jetzt 1–2 Minuten warten, bis das Projekt fertig ist.

**5. Projekt-ID abschreiben**
Oben in der Adresszeile des Browsers steht jetzt etwas wie
`https://supabase.com/dashboard/project/abcdefghijklmnopqrst`
Die 20 Zeichen am Ende (hier `abcdefghijklmnopqrst`) sind die **Projekt-ID**. Abschreiben oder kopieren.

**6. In Kontor eintragen**
- Kontor öffnen → links **Sicherung** → Karte **Datenquelle**.
  (Beim allerersten Start geht es auch direkt über „Mit Server verbinden“.)
- **„Mit Server: Supabase-Projekt“** anklicken.
- **Projekt-ID** einfügen.
- **Region:** `eu-central-1` (das ist Frankfurt).
- **Datenbank-Passwort** aus Schritt 3 eingeben.

**7. Testen**
„**Verbindung testen**“ anklicken. Es muss „● Verbindung steht“ erscheinen.
Bei einer neuen Datenbank steht dort „Die Datenbank ist leer – Kontor richtet sie beim ersten Verbinden ein.“ Das ist richtig so.

**8. Speichern**
„**Speichern und verbinden**“ → Rückfrage bestätigen. Kontor startet neu und arbeitet jetzt mit dem Server.
Oben links in der Seitenleiste steht dann „Verbunden · Server“.

**9. Zweiten Rechner anbinden**
Kontor auf dem zweiten Rechner installieren → Schritte 6 bis 8 mit **derselben Projekt-ID und demselben Passwort** wiederholen. Fertig – beide sehen dieselben Daten.

### Wenn es nicht klappt
| Meldung | Was tun |
|---|---|
| „password authentication failed“ | Passwort falsch. In Supabase unter Project Settings → Database → „Reset database password“ ein neues setzen und in Kontor neu eintragen. |
| „Tenant or user not found“ | Projekt-ID oder Region falsch. Projekt-ID genau abschreiben (20 Zeichen, nur Kleinbuchstaben), Region `eu-central-1`. |
| Zeitüberschreitung / keine Verbindung | Internet prüfen. Im kostenlosen Tarif hält Supabase ein Projekt nach längerer Nichtbenutzung an: in Supabase anmelden, Projekt öffnen und wieder starten („Restore“). |

---

## Weg B: eigener Server (für Fortgeschrittene)
Wenn du einen eigenen Server mit **PostgreSQL 15 oder neuer** hat (z. B. bei einem deutschen Hoster) hast:
1. Eine leere Datenbank und einen Benutzer mit Passwort anlegen (das erledigt der Hoster oder ein Techniker).
2. In Kontor → Sicherung → Datenquelle → **„Mit Server: eigene PostgreSQL-Adresse“**.
3. Adresse eintragen, z. B. `postgres://kontor@server.example.de:5432/kontor`, Passwort eingeben.
4. Verbindung testen → Speichern und verbinden.
Die Verbindung muss verschlüsselt (TLS) möglich sein.

---

## Gut zu wissen
- Das Passwort speichert Kontor **verschlüsselt** auf dem Rechner – es steht nirgends im Klartext.
- Die lokale Datenbank bleibt beim Wechsel erhalten. Zurück geht es jederzeit über „Lokal auf diesem Rechner“.
- Vorhandene lokale Daten wandern **nicht** automatisch mit. Dafür vorher unter „Sicherung“ eine Sicherungsdatei erstellen und nach dem Wechsel auf der leeren Server-Datenbank beim Erststart „Kontor-Sicherung übernehmen“ wählen.
- Sichern bleibt wichtig: „Jetzt sichern“ regelmäßig drücken und den Ablage-Ordner zusätzlich auf eine externe Festplatte kopieren.
