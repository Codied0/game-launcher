import fs from 'node:fs'
import path from 'node:path'
import type { ScannedGame } from '../../shared/types'
import { regSubkeys } from '../registry'
import type { ScanResult } from './index'

export async function scanUbisoft(): Promise<ScanResult> {
  const keys = await regSubkeys('HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs')
  const games: ScannedGame[] = []
  for (const [id, v] of Object.entries(keys)) {
    const dir = v.InstallDir
    if (!dir || !fs.existsSync(dir)) continue
    games.push({
      id: `ubisoft:${id}`,
      source: 'ubisoft',
      name: path.basename(path.normalize(dir)),
      installDir: path.normalize(dir),
      launch: { type: 'url', target: `uplay://launch/${id}/0` }
    })
  }
  return { games, watchDirs: [] }
}
