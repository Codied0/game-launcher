import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { findMainExe, manualToScanned, scanCustomPaths } from './custom'
import { findSteamImages } from './steam'

let root: string

function file(rel: string, size = 10): string {
  const full = path.join(root, rel)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, Buffer.alloc(size))
  return full
}

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-test-'))
})
afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

describe('findMainExe', () => {
  it('nimmt die größte exe und ignoriert Deinstaller, Crash-Reporter und Redistributables', () => {
    file('games/Cool Game/unins000.exe', 5000)
    file('games/Cool Game/UnityCrashHandler64.exe', 5000)
    file('games/Cool Game/_CommonRedist/vcredist_x64.exe', 9000)
    const main = file('games/Cool Game/CoolGame.exe', 3000)
    file('games/Cool Game/tools/helper.exe', 100)
    expect(findMainExe(path.join(root, 'games/Cool Game'))).toBe(main)
  })

  it('gibt null zurück, wenn es keine passende exe gibt', () => {
    file('games/Empty/readme.txt')
    expect(findMainExe(path.join(root, 'games/Empty'))).toBeNull()
  })
})

describe('scanCustomPaths', () => {
  it('erkennt jeden Unterordner mit exe als Spiel', async () => {
    file('lib/Alpha/alpha.exe', 200)
    file('lib/Beta/bin/beta.exe', 200)
    file('lib/NoGame/notes.txt')
    const res = await scanCustomPaths([path.join(root, 'lib'), path.join(root, 'gibt-es-nicht')])
    expect(res.games.map((g) => g.name).sort()).toEqual(['Alpha', 'Beta'])
    expect(res.watchDirs).toEqual([path.join(root, 'lib')])
    expect(res.games.every((g) => g.launch.type === 'exe' && g.source === 'custom')).toBe(true)
  })
})

describe('manualToScanned', () => {
  it('startet exe direkt und .bat über Windows', () => {
    const [exe, bat] = manualToScanned([
      { id: 'manual:1', name: 'A', exe: 'C:\\Games\\A\\a.exe', args: '-x "y z"' },
      { id: 'manual:2', name: 'B', exe: 'C:\\Games\\B\\start.bat', args: '' }
    ])
    expect(exe.launch).toMatchObject({ type: 'exe', args: ['-x', 'y z'], cwd: 'C:\\Games\\A' })
    expect(bat.launch.type).toBe('open')
    expect(bat.installDir).toBe('C:\\Games\\B')
  })
})

describe('findSteamImages', () => {
  it('findet Bilder in der neuen Ordnerstruktur und bevorzugt 600x900', () => {
    const steam = path.join(root, 'steam')
    file('steam/appcache/librarycache/42/abc/library_capsule.jpg')
    const big = file('steam/appcache/librarycache/42/def/library_600x900.jpg')
    const hero = file('steam/appcache/librarycache/42/ghi/library_hero.jpg')
    expect(findSteamImages(steam, '42')).toEqual({ cover: big, hero })
  })

  it('findet Bilder in der alten flachen Struktur', () => {
    const steam = path.join(root, 'steam')
    const cover = file('steam/appcache/librarycache/7_library_600x900.jpg')
    expect(findSteamImages(steam, '7').cover).toBe(cover)
    expect(findSteamImages(steam, '999')).toEqual({ cover: undefined, hero: undefined })
  })
})
