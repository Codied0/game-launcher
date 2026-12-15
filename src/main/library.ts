import fs from 'node:fs'
import type { Game, ScannedGame } from '../shared/types'
import { fetchMissingImages, resolveImages } from './covers'
import { scanAll } from './scanners'
import { loadSettings } from './store'

let scanned: ScannedGame[] = []
let games: Game[] = []
let lastJson = ''
let watchers: fs.FSWatcher[] = []
let watchKey = ''
let rescanTimer: NodeJS.Timeout | null = null
let scanning: Promise<Game[]> | null = null
let pendingRescan = false
let listener: (games: Game[]) => void = () => {}

export function onLibraryChanged(cb: (games: Game[]) => void): void {
  listener = cb
}

export function getGames(): Game[] {
  return games
}

export function getScanned(id: string): ScannedGame | undefined {
  return scanned.find((g) => g.id === id)
}

/** Vollständiger Scan. Gleichzeitige Aufrufe werden zusammengefasst. */
export function rescan(): Promise<Game[]> {
  if (scanning) {
    pendingRescan = true
    return scanning
  }
  scanning = doScan().finally(() => {
    scanning = null
    if (pendingRescan) {
      pendingRescan = false
      void rescan()
    }
  })
  return scanning
}

async function doScan(): Promise<Game[]> {
  const settings = loadSettings()
  const result = await scanAll(settings)
  scanned = result.games
  await rebuild()
  updateWatchers(result.watchDirs)
  fetchMissingImages(scanned, settings, () => void rebuild())
  return games
}

/** Fügt Benutzerdaten und Bilder hinzu und meldet Änderungen an die Oberfläche. */
export async function rebuild(): Promise<void> {
  const settings = loadSettings()
  const imgs = await resolveImages(scanned, settings)
  games = scanned
    .map((g) => {
      const u = settings.userData[g.id] ?? {}
      return {
        ...g,
        ...imgs.get(g.id),
        favorite: !!u.favorite,
        hidden: !!u.hidden,
        lastPlayed: Math.max(u.lastPlayed ?? 0, g.lastPlayed ?? 0) || undefined
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }))
  const json = JSON.stringify(games)
  if (json !== lastJson) {
    lastJson = json
    listener(games)
  }
}

function scheduleRescan(): void {
  if (rescanTimer) clearTimeout(rescanTimer)
  rescanTimer = setTimeout(() => void rescan(), 2000)
}

function updateWatchers(dirs: string[]): void {
  const key = [...new Set(dirs)].sort().join('|')
  if (key === watchKey) return
  watchKey = key
  for (const w of watchers) w.close()
  watchers = []
  for (const dir of new Set(dirs)) {
    try {
      const w = fs.watch(dir, { persistent: false }, () => scheduleRescan())
      w.on('error', () => w.close())
      watchers.push(w)
    } catch {
      /* Ordner nicht beobachtbar */
    }
  }
}
