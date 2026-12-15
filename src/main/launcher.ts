import { shell } from 'electron'
import { execFile, spawn } from 'node:child_process'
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

export async function launchGame(game: ScannedGame): Promise<void> {
  if (session) endSession(false)
  const { launch } = game
  if (launch.type === 'url') {
    await shell.openExternal(launch.target)
  } else {
    const child = spawn(launch.target, launch.args ?? [], {
      cwd: launch.cwd || path.dirname(launch.target),
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    })
    child.on('error', (err) => console.error('[launch]', err))
    child.unref()
  }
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
  if (game.launch.type === 'exe') dirs.push(path.dirname(game.launch.target))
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
