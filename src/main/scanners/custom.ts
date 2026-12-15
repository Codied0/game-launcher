import fs from 'node:fs'
import path from 'node:path'
import type { ManualGame, ScannedGame } from '../../shared/types'
import { splitArgs } from '../util'
import type { ScanResult } from './index'

// exe-Dateien, die sicher nicht das Spiel selbst sind
const NOT_A_GAME =
  /unins|uninstall|setup|installer|redist|dxsetup|dxwebsetup|directx|crashhandler|crashreport|crashpad|bugreport|errorreport|prereq|dotnet|oalinst|physx|easyanticheat|battleye|^be_|cefprocess|webhelper|helper\.exe$|updater|launcherpatcher|quicksfv|notification_helper|^7z|^python|^java|touchup|cleanup|dedicatedserver/i

export function findMainExe(dir: string): string | null {
  let best: { file: string; size: number } | null = null
  const walk = (d: string, depth: number): void => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(d, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const full = path.join(d, e.name)
      if (e.isDirectory()) {
        if (depth < 2 && !/^(_commonredist|redist|directx|support|__installer|engine)$/i.test(e.name)) walk(full, depth + 1)
      } else if (e.isFile() && e.name.toLowerCase().endsWith('.exe') && !NOT_A_GAME.test(e.name)) {
        try {
          const size = fs.statSync(full).size
          // Exe-Dateien weiter oben im Ordner werden bevorzugt
          const weighted = size / (depth + 1)
          if (!best || weighted > best.size) best = { file: full, size: weighted }
        } catch {
          /* ignorieren */
        }
      }
    }
  }
  walk(dir, 0)
  return best ? (best as { file: string }).file : null
}

/** Jeder Unterordner eines eigenen Pfades gilt als ein Spiel. */
export async function scanCustomPaths(customPaths: string[]): Promise<ScanResult> {
  const games: ScannedGame[] = []
  const watchDirs: string[] = []
  for (const root of customPaths) {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(root, { withFileTypes: true })
    } catch {
      continue
    }
    watchDirs.push(root)
    for (const e of entries) {
      if (!e.isDirectory()) continue
      const dir = path.join(root, e.name)
      const exe = findMainExe(dir)
      if (!exe) continue
      games.push({
        id: `custom:${exe.toLowerCase()}`,
        source: 'custom',
        name: e.name,
        installDir: dir,
        launch: { type: 'exe', target: exe, cwd: path.dirname(exe) }
      })
    }
  }
  return { games, watchDirs }
}

export function manualToScanned(manual: ManualGame[]): ScannedGame[] {
  return manual.map((m) => ({
    id: m.id,
    source: 'manual' as const,
    name: m.name,
    installDir: path.dirname(m.exe),
    // .exe direkt starten; .bat/.lnk & Co. kann nur Windows selbst öffnen
    launch: {
      type: m.exe.toLowerCase().endsWith('.exe') ? ('exe' as const) : ('open' as const),
      target: m.exe,
      args: splitArgs(m.args),
      cwd: path.dirname(m.exe)
    }
  }))
}
