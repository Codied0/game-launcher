import { app, net, protocol } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ScannedGame, Settings } from '../shared/types'
import { findSteamImages, getSteamPath } from './scanners/steam'

type Kind = 'grid' | 'hero'
interface Images {
  grid?: string
  hero?: string
}

const images = new Map<string, Images>()
const triedOnline = new Set<string>()
let queue: Promise<void> = Promise.resolve()

function coverDir(): string {
  return path.join(app.getPath('userData'), 'covers')
}

function safe(id: string): string {
  return id.replace(/[^a-z0-9._-]+/gi, '_').slice(0, 120)
}

function downloaded(id: string, kind: Kind): string | undefined {
  for (const ext of ['jpg', 'png', 'webp']) {
    const p = path.join(coverDir(), `${safe(id)}_${kind}.${ext}`)
    if (fs.existsSync(p)) return p
  }
  return undefined
}

/** Muss vor app.whenReady aufgerufen werden. */
export function registerCoverScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'cover', privileges: { standard: true, secure: true, supportFetchAPI: true } }
  ])
}

export function handleCoverProtocol(): void {
  protocol.handle('cover', (req) => {
    const url = new URL(req.url)
    const kind = url.hostname as Kind
    const id = decodeURIComponent(url.pathname.slice(1))
    const file = images.get(id)?.[kind]
    if (!file || !fs.existsSync(file)) return new Response('not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
}

function toUrl(id: string, kind: Kind, file?: string): string | undefined {
  if (!file) return undefined
  let v = 0
  try {
    v = Math.round(fs.statSync(file).mtimeMs)
  } catch {
    /* egal */
  }
  return `cover://${kind}/${encodeURIComponent(id)}?v=${v}`
}

/** Bestimmt lokale Bilder für alle Spiele und gibt URLs für die Oberfläche zurück. */
export async function resolveImages(games: ScannedGame[], settings: Settings): Promise<Map<string, { cover?: string; hero?: string }>> {
  const steamPath = await getSteamPath()
  const out = new Map<string, { cover?: string; hero?: string }>()
  for (const g of games) {
    const custom = settings.userData[g.id]?.customCover
    const steam = g.steamAppId && steamPath ? findSteamImages(steamPath, g.steamAppId) : {}
    const img: Images = {
      grid: (custom && fs.existsSync(custom) ? custom : undefined) ?? downloaded(g.id, 'grid') ?? steam.cover,
      hero: downloaded(g.id, 'hero') ?? steam.hero
    }
    images.set(g.id, img)
    out.set(g.id, { cover: toUrl(g.id, 'grid', img.grid), hero: toUrl(g.id, 'hero', img.hero) })
  }
  return out
}

/** Lädt fehlende Bilder im Hintergrund von SteamGridDB. onChange wird nach jedem neuen Bild aufgerufen. */
export function fetchMissingImages(games: ScannedGame[], settings: Settings, onChange: () => void): void {
  const key = settings.steamGridDbKey.trim()
  if (!key) return
  for (const g of games) {
    const img = images.get(g.id) ?? {}
    if ((img.grid && img.hero) || triedOnline.has(g.id)) continue
    triedOnline.add(g.id)
    queue = queue
      .then(() => fetchFromSteamGridDb(g, key, img))
      .then((changed) => {
        if (changed) onChange()
      })
      .catch((err) => console.warn('[covers]', g.name, err?.message ?? err))
  }
}

export function resetOnlineAttempts(): void {
  triedOnline.clear()
}

const API = 'https://www.steamgriddb.com/api/v2'

async function api<T>(key: string, endpoint: string): Promise<T | null> {
  const res = await net.fetch(API + endpoint, { headers: { Authorization: `Bearer ${key}` } })
  if (!res.ok) return null
  const json = (await res.json()) as { success: boolean; data: T }
  return json.success ? json.data : null
}

async function fetchFromSteamGridDb(g: ScannedGame, key: string, img: Images): Promise<boolean> {
  let base: string
  if (g.steamAppId) {
    base = `/steam/${g.steamAppId}`
  } else {
    const found = await api<{ id: number }[]>(key, `/search/autocomplete/${encodeURIComponent(g.name)}`)
    if (!found?.length) return false
    base = `/game/${found[0].id}`
  }

  let changed = false
  if (!img.grid) {
    const grids = await api<{ url: string }[]>(key, `/grids${base}?dimensions=600x900&types=static`)
    if (grids?.length && (await download(grids[0].url, g.id, 'grid'))) changed = true
  }
  if (!img.hero) {
    const heroes = await api<{ url: string }[]>(key, `/heroes${base}?types=static`)
    if (heroes?.length && (await download(heroes[0].url, g.id, 'hero'))) changed = true
  }
  return changed
}

async function download(url: string, id: string, kind: Kind): Promise<boolean> {
  const res = await net.fetch(url)
  if (!res.ok) return false
  const ext = (path.extname(new URL(url).pathname).slice(1) || 'jpg').toLowerCase()
  fs.mkdirSync(coverDir(), { recursive: true })
  const file = path.join(coverDir(), `${safe(id)}_${kind}.${['png', 'webp'].includes(ext) ? ext : 'jpg'}`)
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  return true
}
