# Pixel Habits

Simpler Habit-Tracker im Pixel-Stil – reines HTML/CSS/JS, keine Abhängigkeiten, kein Build-Schritt.
Alle Daten bleiben lokal im Browser (`localStorage`).

## Seiten

- **Tracker** – Wochenraster Mo–So, Habits untereinander. Jedes Habit hat ein Ziel (1–6× pro Woche oder täglich) oder ist vom Typ „Vermeiden“: immer erfüllt, solange man es nicht antippt (Antippen = Ausrutscher, optional 0–3 erlaubt pro Woche).
  Verpasste Tage bei täglichen Habits und verfehlte Wochenziele werden rot markiert. Wochen per Pfeil, Wischen,
  Pfeiltasten oder über die KW-Leiste wechseln. Vergangene Tage lassen sich nachtragen.
- **Zähler** – Karten antippen = +1, mit −1 korrigieren. Pro Zähler wählbar, wann er sich zurücksetzt (nie / täglich / wöchentlich / monatlich / jährlich), mit Schrittweite und optionalem Ziel. Die Einträge bleiben für die Statistik erhalten.
- **Challenges** – Start- und Enddatum, neueste oben, ältere eingeklappt; mit einem Habit verknüpfte Ziele zählen automatisch jeden Tag (z. B. 7 Tage) mit Zielen für die ganze Zeit (14 h Uni, 70.000 Schritte …).
  Zeitbalken oben, pro Ziel ein Fortschrittsbalken mit Soll-Marke für gleichmäßiges Tempo. Werte am Tagesende
  über „Tag eintragen“ erfassen; Ziele können auch mit einem Habit verknüpft werden und zählen dann automatisch.
- **Statistik** – Übersicht über alle Habits & Zähler sowie Detailseiten mit Quote, Serien, Wochen-Verlauf,
  Kalender-Heatmap und Wochentags-Auswertung.

## Pausieren

Im Bearbeiten-Dialog eines Habits (Namen antippen) lässt es sich ab einem Datum pausieren – z. B. bei Verletzung.
Pausierte Tage zählen weder als verpasst noch in die Quote, die Serie bleibt erhalten. Angebrochene Wochen
werden anteilig bewertet (4×/Woche bei 3 aktiven Tagen → Ziel 2).

## Als App installieren / offline

Die Seite ist eine installierbare Web-App mit eigenem Icon und funktioniert nach dem ersten Laden auch offline.
iPhone: Safari → *Teilen → Zum Home-Bildschirm*. Das schützt auch die Daten: Safari löscht Speicher von
Webseiten, die man länger nicht besucht hat – bei Apps auf dem Home-Bildschirm nicht.

## Updates

Neue Versionen lädt die App im Hintergrund und zeigt dann „Neue Version verfügbar → Neu laden“.
Wer nicht tippt, bekommt die neue Version automatisch beim nächsten Kaltstart. Die Daten bleiben dabei erhalten.

**Beim Veröffentlichen einer Änderung:** `VERSION` in `sw.js` und `APP_VERSION` in `app.js` gleich hochzählen
(z. B. 1.1.0 → 1.1.1) – sonst bemerkt die installierte App das Update nicht.

## Daten & Backup

Über **Daten** oben rechts: Backup als JSON exportieren/importieren (auch zum Umziehen auf ein anderes Gerät).
Achtung: Browserdaten löschen löscht auch die Habits.

## Deployment auf GitHub Pages

1. Alle Dateien (inkl. `sw.js`, `manifest.webmanifest`, `icons/`) in den Root des Repos pushen.
2. Im Repo: **Settings → Pages → Build and deployment → Source: „Deploy from a branch“**, Branch `main`, Ordner `/ (root)`.
3. Nach ein, zwei Minuten läuft die App unter `https://<user>.github.io/<repo>/`.

Hinweis: Die Daten hängen an der Adresse – lokal geöffnet (`file://`) und auf GitHub Pages sind es getrennte Speicher.
