import type { ScannedGame, Settings } from '../../shared/types'
import { isInside } from '../util'
import { manualToScanned, scanCustomPaths } from './custom'
import { scanEpic } from './epic'
import { scanGog } from './gog'
import { scanSteam } from './steam'
import { scanUbisoft } from './ubisoft'

export interface ScanResult {
  games: ScannedGame[]
  watchDirs: string[]
}

export async function scanAll(settings: Settings): Promise<ScanResult> {
  const results = await Promise.all([
    scanSteam().catch(empty),
    scanEpic().catch(empty),
    scanGog().catch(empty),
    scanUbisoft().catch(empty),
    scanCustomPaths(settings.customPaths).catch(empty)
  ])
  const [steam, epic, gog, ubisoft, custom] = results
  const storeGames = [...steam.games, ...epic.games, ...gog.games, ...ubisoft.games]
  const storeDirs = storeGames.map((g) => g.installDir).filter(Boolean) as string[]

  // Spiele aus eigenen Ordnern verwerfen, wenn sie schon über einen Store erkannt wurden
  const customGames = custom.games.filter(
    (g) => !storeDirs.some((d) => isInside(g.launch.target, d) || isInside(d + '\\x', g.installDir!))
  )

  const all = [...storeGames, ...customGames, ...manualToScanned(settings.manualGames)]
  const seen = new Set<string>()
  const games = all.filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)))
  return { games, watchDirs: results.flatMap((r) => r.watchDirs) }
}

function empty(): ScanResult {
  return { games: [], watchDirs: [] }
}
