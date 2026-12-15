import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/types'

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000

let state: UpdateState = { status: 'idle', current: '' }
let notify: (s: UpdateState) => void = () => {}

function set(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch }
  notify(state)
}

export function getUpdateState(): UpdateState {
  return state
}

/**
 * Sucht auf GitHub-Releases nach neuen Versionen, lädt sie im Hintergrund
 * und installiert sie beim nächsten Beenden (oder sofort auf Wunsch).
 */
export function initUpdater(onChange: (s: UpdateState) => void, opts: { diagnostic?: boolean } = {}): void {
  notify = onChange
  state = { status: 'idle', current: app.getVersion() }
  if (!app.isPackaged) return // im Entwicklungsmodus gibt es nichts zu aktualisieren

  autoUpdater.autoDownload = true
  // Im Diagnose-Modus nur prüfen und laden, niemals installieren
  autoUpdater.autoInstallOnAppQuit = !opts.diagnostic
  autoUpdater.logger = null

  autoUpdater.on('checking-for-update', () => set({ status: 'checking', error: undefined }))
  autoUpdater.on('update-not-available', () => set({ status: 'none' }))
  autoUpdater.on('update-available', (info) => set({ status: 'downloading', version: info.version, progress: 0 }))
  autoUpdater.on('download-progress', (p) => set({ status: 'downloading', progress: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (info) => set({ status: 'ready', version: info.version, progress: 100 }))
  autoUpdater.on('error', (err) => set({ status: 'error', error: err?.message ?? String(err) }))

  if (opts.diagnostic) return
  setTimeout(() => void checkForUpdates(), 10_000)
  setInterval(() => void checkForUpdates(), CHECK_EVERY_MS)
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (!app.isPackaged) {
    set({ status: 'error', error: 'Updates gibt es nur in der installierten Version' })
    return state
  }
  if (state.status === 'downloading' || state.status === 'ready') return state
  try {
    await autoUpdater.checkForUpdates()
  } catch (err) {
    set({ status: 'error', error: (err as Error)?.message ?? String(err) })
  }
  return state
}

/** Beendet den Launcher, installiert das Update still und startet ihn danach neu. */
export function installUpdate(): void {
  if (state.status !== 'ready') return
  autoUpdater.quitAndInstall(true, true)
}
