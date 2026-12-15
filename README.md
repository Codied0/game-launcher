# Game Launcher

Vollbild-Spielebibliothek für den PC, gedacht fürs Sofa: zeigt nur **installierte** Spiele und lässt sich komplett mit dem Controller bedienen.

## Funktionen

- **Automatische Erkennung:** Steam (alle Bibliotheken), Epic Games, GOG, Ubisoft Connect
- **Eigene Spiele-Ordner:** jeder Unterordner wird als Spiel erkannt (die Haupt-exe wird automatisch gesucht)
- **Manuelle Spiele:** beliebige exe mit Name und Startparametern
- **Bleibt aktuell:** neue Installationen werden über Ordner-Überwachung automatisch erkannt
- **Spiel starten:** Der Launcher minimiert sich und kommt nach dem Beenden des Spiels im Vollbild zurück
- **Select + Start** (1 s halten) holt den Launcher während eines Spiels nach vorne (Xbox-/XInput-Controller)
- **Cover:** lokal aus dem Steam-Cache, fehlende Cover von [SteamGridDB](https://www.steamgriddb.com) (kostenloser API-Key)
- **Bedienung:** Favoriten, Ausblenden, eigene Cover, Bildschirmtastatur, Datei-Auswahl mit dem Controller
- **Autostart** nach der Windows-Anmeldung, dazu Herunterfahren und Neustart aus dem Menü

## Steuerung

| Controller | Tastatur | Aktion |
|---|---|---|
| Steuerkreuz / linker Stick | Pfeiltasten | Navigieren |
| A | Enter | Auswählen / Details |
| B | Esc | Zurück |
| X | O | Sofort spielen |
| Y | F | Favorit |
| LB / RB | Q / E | Filter wechseln |
| Start | Tab / F1 | Menü |

## Entwicklung

Voraussetzung: Node.js 22+

```bash
npm install
npx install-electron      # lädt das Electron-Programm, falls npm Install-Skripte blockiert
npm run dev               # startet die App mit Hot Reload
npm run typecheck
npm run dist              # erstellt dist/GameLauncher-Setup-<version>.exe
```

Diagnose ohne Fenster:

```bash
npm run build
npx electron . --list-games                 # erkannte Spiele auflisten
npx electron . --screenshot bild.png        # Oberfläche unsichtbar rendern
```

## Aufbau

- `src/main/` – Electron-Hauptprozess: Scanner (`scanners/`), Spielüberwachung (`launcher.ts`, `watcher.ts`), Cover (`covers.ts`), Einstellungen (`store.ts`)
- `src/preload/` – sichere Brücke zur Oberfläche
- `src/renderer/` – React-Oberfläche mit Gamepad-Eingabe (`input/`), Seiten und Dialogen

Einstellungen und heruntergeladene Cover liegen in `%APPDATA%\Game Launcher\`.
