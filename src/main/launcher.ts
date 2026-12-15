import { shell } from 'electron'
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { RunningState, ScannedGame } from '../shared/types'
import { loadSettings } from './store'
import { isInside } from './util'
import { ProcessWatcher, type WatchSnapshot } from './watcher'

const START_TIMEOUT_MS = 90_000
const EXIT_GRACE_MS = 5_000

interface Session {
  game: ScannedGame
  startedAt: number
  detected: boolean
  lastSeen: number
  pids: number[]
}

export interface LauncherHooks {
  minimize(): void
  restore(): void
  onStateChanged(state: RunningState | null): void
  onGameEnded(): void
}

let session: Session | null = null
let hooks: LauncherHooks
const watcher = new ProcessWatcher(onSnapshot, () => {
  if (loadSettings().returnCombo) hooks.restore()
})

export function initLauncher(h: LauncherHooks): void {
  hooks = h
}

export function getRunning(): RunningState | null {
  return session ? { id: session.game.id, name: session.game.name, detected: session.detected } : null
}

const STORE_NAMES: Record<string, string> = {
  steam: 'Steam',
  'com.epicgames.launcher': 'Epic Games Launcher',
  uplay: 'Ubisoft Connect'
}

/** Startet das Programm und wartet, bis Windows den Start bestätigt oder ablehnt. */
function spawnDetached(target: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(target, args, { cwd, detached: true, stdio: 'ignore', windowsHide: false })
    } catch (err) {
      return reject(err)
    }
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
    child.once('error', reject)
  })
}

/**
 * Startet ein Spiel. Wirft einen Fehler mit verständlicher Meldung, wenn das nicht klappt –
 * dann wird weder minimiert noch eine Überwachung begonnen.
 */
export async function launchGame(game: ScannedGame): Promise<void> {
  const { launch } = game
  if (launch.type === 'url') {
    const scheme = launch.target.split(':')[0]
    try {
      await shell.openExternal(launch.target)
    } catch {
      throw new Error(`${STORE_NAMES[scheme] ?? scheme} konnte nicht geöffnet werden – ist der Launcher installiert?`)
    }
  } else {
    if (!fs.existsSync(launch.target)) throw new Error(`Datei nicht gefunden: ${launch.target}`)
    if (launch.type === 'open') {
      const err = await shell.openPath(launch.target)
      if (err) throw new Error(`Start fehlgeschlagen: ${err}`)
    } else {
      try {
        await spawnDetached(launch.target, launch.args ?? [], launch.cwd || path.dirname(launch.target))
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code
        throw new Error(
          code === 'EACCES' || code === 'EPERM'
            ? 'Keine Berechtigung zum Starten (eventuell als Administrator nötig).'
            : `Start fehlgeschlagen (${code ?? (err as Error).message})`
        )
      }
    }
  }

  if (session) endSession(false)
  session = { game, startedAt: Date.now(), detected: false, lastSeen: 0, pids: [] }
  hooks.onStateChanged(getRunning())
  watcher.start()
  setTimeout(() => {
    if (session?.game.id === game.id) hooks.minimize()
  }, 800)
}

function matches(game: ScannedGame, snap: WatchSnapshot): number[] {
  const dirs: string[] = []
  if (game.installDir) dirs.push(game.installDir)
  if (game.launch.type !== 'url') dirs.push(path.dirname(game.launch.target))
  return snap.processes.filter((p) => dirs.some((d) => isInside(p.path, d))).map((p) => p.pid)
}

function onSnapshot(snap: WatchSnapshot): void {
  if (!session) return watcher.stop()
  const now = Date.now()
  const pids = matches(session.game, snap)
  const steamRunning = !!session.game.steamAppId && String(snap.steamRunningAppId) === session.game.steamAppId
  const running = pids.length > 0 || steamRunning
  session.pids = pids

  if (running) {
    session.lastSeen = now
    if (!session.detected) {
      session.detected = true
      hooks.onStateChanged(getRunning())
    }
    return
  }
  const ended = session.detected ? now - session.lastSeen > EXIT_GRACE_MS : now - session.startedAt > START_TIMEOUT_MS
  if (ended) endSession(true)
}

function endSession(restore: boolean): void {
  session = null
  watcher.stop()
  hooks.onStateChanged(null)
  if (restore) {
    hooks.restore()
    hooks.onGameEnded()
  }
}

/** Beendet alle Prozesse des laufenden Spiels. */
export function killRunning(): void {
  if (!session) return
  for (const pid of session.pids) {
    execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => {})
  }
  if (!session.pids.length) endSession(true)
}

export function stopLauncher(): void {
  watcher.stop()
}
