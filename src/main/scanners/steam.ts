import fs from 'node:fs'
import path from 'node:path'
import type { ScannedGame } from '../../shared/types'
import { regGet } from '../registry'
import { obj, parseVdf, str } from './vdf'
import type { ScanResult } from './index'

// Werkzeuge und Laufzeitumgebungen, die keine Spiele sind
const EXCLUDED_IDS = new Set(['228980', '1070560', '1391110', '1628350', '1493710', '1826330', '250820', '1974050'])
const EXCLUDED_NAME = /redistributable|steamworks|proton|steam linux runtime|steamvr|dedicated server|\bsdk\b|soundtrack|wallpaper engine/i

let cachedSteamPath: string | null | undefined

export async function getSteamPath(): Promise<string | null> {
  if (cachedSteamPath !== undefined) return cachedSteamPath
  const fromReg = await regGet('HKCU\\Software\\Valve\\Steam', 'SteamPath')
  const candidates = [fromReg, 'C:/Program Files (x86)/Steam', 'C:/Program Files/Steam'].filter(Boolean) as string[]
  cachedSteamPath = candidates.map((p) => path.normalize(p)).find((p) => fs.existsSync(path.join(p, 'steamapps'))) ?? null
  return cachedSteamPath
}

function libraryPaths(steamPath: string): string[] {
  const libs = new Set<string>([path.normalize(steamPath)])
  try {
    const vdf = parseVdf(fs.readFileSync(path.join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8'))
    const folders = obj(vdf.libraryfolders ?? vdf.LibraryFolders)
    for (const entry of Object.values(folders)) {
      const p = typeof entry === 'string' ? entry : str(obj(entry).path)
      if (p && fs.existsSync(p)) libs.add(path.normalize(p))
    }
  } catch {
    /* keine weiteren Bibliotheken */
  }
  return [...libs]
}

export async function scanSteam(): Promise<ScanResult> {
  const steamPath = await getSteamPath()
  if (!steamPath) return { games: [], watchDirs: [] }

  const games: ScannedGame[] = []
  const watchDirs: string[] = []
  for (const lib of libraryPaths(steamPath)) {
    const appsDir = path.join(lib, 'steamapps')
    let files: string[]
    try {
      files = fs.readdirSync(appsDir).filter((f) => /^appmanifest_\d+\.acf$/i.test(f))
    } catch {
      continue
    }
    watchDirs.push(appsDir)
    for (const f of files) {
      try {
        const state = obj(parseVdf(fs.readFileSync(path.join(appsDir, f), 'utf8')).AppState)
        const appid = str(state.appid)
        const name = str(state.name)
        const flags = Number(str(state.StateFlags)) || 0
        if (!appid || !name) continue
        if (!(flags & 4)) continue // nicht vollständig installiert
        if (EXCLUDED_IDS.has(appid) || EXCLUDED_NAME.test(name)) continue
        const lastPlayed = Number(str(state.LastPlayed)) * 1000
        games.push({
          ...(lastPlayed > 0 ? { lastPlayed } : {}),
          id: `steam:${appid}`,
          source: 'steam',
          name,
          steamAppId: appid,
          installDir: path.join(appsDir, 'common', str(state.installdir)),
          launch: { type: 'url', target: `steam://rungameid/${appid}` }
        })
      } catch {
        /* defekte Manifest-Datei überspringen */
      }
    }
  }
  return { games, watchDirs }
}

/** Sucht lokal zwischengespeicherte Steam-Bilder (alte flache und neue Ordnerstruktur). */
export function findSteamImages(steamPath: string, appid: string): { cover?: string; hero?: string } {
  const cache = path.join(steamPath, 'appcache', 'librarycache')
  const found: Record<string, string> = {}
  const wanted = ['library_600x900.jpg', 'library_capsule.jpg', 'library_hero.jpg']

  for (const name of wanted) {
    const flat = path.join(cache, `${appid}_${name}`)
    if (fs.existsSync(flat)) found[name] = flat
  }
  const dir = path.join(cache, appid)
  const walk = (d: string, depth: number): void => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(d, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const full = path.join(d, e.name)
      if (e.isDirectory() && depth < 2) walk(full, depth + 1)
      else if (e.isFile() && wanted.includes(e.name) && !found[e.name]) found[e.name] = full
    }
  }
  walk(dir, 0)

  return {
    cover: found['library_600x900.jpg'] ?? found['library_capsule.jpg'],
    hero: found['library_hero.jpg']
  }
}
