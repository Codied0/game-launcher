import fs from 'node:fs'
import path from 'node:path'
import type { ScannedGame } from '../../shared/types'
import { regSubkeys } from '../registry'
import { splitArgs } from '../util'
import type { ScanResult } from './index'

export async function scanGog(): Promise<ScanResult> {
  const keys = await regSubkeys('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games')
  const games: ScannedGame[] = []
  for (const [id, v] of Object.entries(keys)) {
    const name = v.gameName || v.GAMENAME
    const dir = v.path || v.PATH
    const exe = v.exe || v.EXE
    if (!name || !dir || !exe) continue
    if (v.dependsOn) continue // DLC
    if (!fs.existsSync(exe)) continue
    games.push({
      id: `gog:${v.gameID || id}`,
      source: 'gog',
      name,
      installDir: dir,
      launch: {
        type: 'exe',
        target: exe,
        args: splitArgs(v.launchParam || ''),
        cwd: v.workingDir || path.dirname(exe)
      }
    })
  }
  return { games, watchDirs: [] }
}
