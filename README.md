# Game Launcher

Vollbild-Spielebibliothek für den PC, gedacht fürs Sofa: zeigt nur **installierte** Spiele und lässt sich komplett mit dem Controller bedienen.

**[⬇ Installer herunterladen](https://github.com/Codied0/game-launcher/releases/latest)** (Windows 10/11)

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

Controller, Tastatur und Maus funktionieren gleichzeitig. Die Tastenhinweise passen sich an das zuletzt benutzte Gerät an. Bei Mausbedienung werden sie ausgeblendet, stattdessen gibt es „Zurück“- und Menü-Schaltflächen.

| Controller | Tastatur | Maus | Aktion |
|---|---|---|---|
| Steuerkreuz / linker Stick | Pfeiltasten | Zeigen | Navigieren |
| A | Enter | Klick | Auswählen / Details |
| B | Esc / Rücktaste | Zurück-Taste / „← Zurück“ | Zurück |
| X | X | – | Sofort spielen |
| Y | Y | – | Favorit |
| LB / RB | Q / E | Filter anklicken | Filter wechseln |
| Start | Tab / F1 | ☰ | Menü |

Die Rückkehr-Kombination (Select + Start während eines Spiels) lässt sich in den Einstellungen ausschalten.

## Entwicklung

Voraussetzung: Node.js 22+

```bash
npm install
npx install-electron      # lädt das Electron-Programm, falls npm Install-Skripte blockiert
npm run dev               # startet die App mit Hot Reload
npm run typecheck
npm run dist              # erstellt dist/GameLauncher-Setup-<version>.exe
```

### Neue Version veröffentlichen (Auto-Update)

Installierte Launcher ab 0.2.0 prüfen beim Start und alle 6 Stunden die GitHub-Releases. Neue Versionen laden sie im Hintergrund und installieren sie beim Beenden oder über Menü → „Update installieren“.

1. `version` in `package.json` erhöhen
2. `npm run dist`
3. `npm run release -- "Was ist neu"` – lädt Installer, `.blockmap` und `latest.yml` als GitHub-Release hoch

Diagnose ohne Fenster:

```bash
npm run build
npx electron . --list-games                 # erkannte Spiele auflisten
npx electron . --screenshot bild.png        # Oberfläche unsichtbar rendern
"dist/win-unpacked/Game Launcher.exe" --update-check   # Update-Prüfung (lädt, installiert nie)
```

## Aufbau

- `src/main/` – Electron-Hauptprozess: Scanner (`scanners/`), Spielüberwachung (`launcher.ts`, `watcher.ts`), Cover (`covers.ts`), Einstellungen (`store.ts`)
- `src/preload/` – sichere Brücke zur Oberfläche
- `src/renderer/` – React-Oberfläche mit Gamepad-Eingabe (`input/`), Seiten und Dialogen

Einstellungen und heruntergeladene Cover liegen in `%APPDATA%\Game Launcher\`.
