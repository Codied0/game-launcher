import fs from 'node:fs'
import path from 'node:path'
import type { ScannedGame } from '../../shared/types'
import type { ScanResult } from './index'

const MANIFEST_DIR = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests'

interface EpicManifest {
  DisplayName?: string
  InstallLocation?: string
  LaunchExecutable?: string
  CatalogNamespace?: string
  CatalogItemId?: string
  AppName?: string
  MainGameAppName?: string
  AppCategories?: string[]
  bIsIncompleteInstall?: boolean
}

export async function scanEpic(): Promise<ScanResult> {
  let files: string[]
  try {
    files = fs.readdirSync(MANIFEST_DIR).filter((f) => f.toLowerCase().endsWith('.item'))
  } catch {
    return { games: [], watchDirs: [] }
  }
  const games: ScannedGame[] = []
  for (const f of files) {
    try {
      const m: EpicManifest = JSON.parse(fs.readFileSync(path.join(MANIFEST_DIR, f), 'utf8'))
      if (!m.DisplayName || !m.InstallLocation || !m.AppName) continue
      if (m.bIsIncompleteInstall) continue
      if (m.MainGameAppName && m.MainGameAppName !== m.AppName) continue // DLC
      if (Array.isArray(m.AppCategories) && m.AppCategories.length && !m.AppCategories.includes('games')) continue
      if (!fs.existsSync(m.InstallLocation)) continue
      const triple = [m.CatalogNamespace, m.CatalogItemId, m.AppName].map((s) => encodeURIComponent(s ?? '')).join('%3A')
      games.push({
        id: `epic:${m.AppName}`,
        source: 'epic',
        name: m.DisplayName,
        installDir: m.InstallLocation,
        launch: { type: 'url', target: `com.epicgames.launcher://apps/${triple}?action=launch&silent=true` }
      })
    } catch {
      /* ungültiges Manifest */
    }
  }
  return { games, watchDirs: [MANIFEST_DIR] }
}
