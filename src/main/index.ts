import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { FsEntry, FsListing, LaunchResult, ManualGame, PowerAction, Settings, UserGameData } from '../shared/types'
import { handleCoverProtocol, registerCoverScheme, resetOnlineAttempts } from './covers'
import { getRunning, initLauncher, killRunning, launchGame, stopLauncher } from './launcher'
import { getGames, getScanned, onLibraryChanged, rebuild, rescan } from './library'
import { flushSettings, isFirstRun, loadSettings, saveSettings } from './store'
import { checkForUpdates, getUpdateState, initUpdater, installUpdate } from './updater'

registerCoverScheme()

// Diagnose-Aufrufe laufen neben einem gestarteten Launcher, ohne ihn nach vorne zu holen
const DIAGNOSTIC = ['--list-games', '--screenshot', '--update-check'].some((f) => process.argv.includes(f))

if (!DIAGNOSTIC && !app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

let win: BrowserWindow | null = null

function createWindow(): void {
  const icon = path.join(__dirname, '../../build/icon.png')
  win = new BrowserWindow({
    ...(fs.existsSync(icon) ? { icon } : {}),
    fullscreen: true,
    frame: false,
    show: false,
    backgroundColor: '#0b0e14',
    autoHideMenuBar: true,
    title: 'Game Launcher',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: true,
      backgroundThrottling: false
    }
  })
  win.once('ready-to-show', () => {
    win?.show()
    win?.focus()
  })
  win.on('restore', () => void rescan())
  win.on('closed', () => (win = null))

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function minimizeWindow(): void {
  win?.minimize()
}

/** Holt das Fenster im Vollbild nach vorne (der AlwaysOnTop-Trick umgeht die Fokus-Sperre von Windows). */
function restoreWindow(): void {
  if (!win) return createWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.setFullScreen(true)
  win.setAlwaysOnTop(true, 'screen-saver')
  win.focus()
  win.moveTop()
  setTimeout(() => win?.setAlwaysOnTop(false), 600)
}

function send(channel: string, ...args: unknown[]): void {
  win?.webContents.send(channel, ...args)
}

function applyAutostart(enabled: boolean): void {
  // Im Entwicklungsmodus würde sonst electron.exe ohne App eingetragen
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin: enabled, args: ['--autostart'] })
}

function listDir(dir: string | null, mode: 'dir' | 'exe' | 'image'): FsListing {
  if (!dir) {
    const entries: FsEntry[] = []
    for (let c = 67; c <= 90; c++) {
      const drive = String.fromCharCode(c) + ':\\'
      if (fs.existsSync(drive)) entries.push({ name: drive, path: drive, type: 'drive' })
    }
    return { path: null, parent: null, entries }
  }
  const exts = mode === 'exe' ? ['.exe', '.lnk', '.bat'] : mode === 'image' ? ['.jpg', '.jpeg', '.png', '.webp'] : []
  const entries: FsEntry[] = []
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('$') || e.name.startsWith('.')) continue
      const full = path.join(dir, e.name)
      if (e.isDirectory()) entries.push({ name: e.name, path: full, type: 'dir' })
      else if (exts.includes(path.extname(e.name).toLowerCase())) entries.push({ name: e.name, path: full, type: 'file' })
    }
  } catch {
    /* kein Zugriff */
  }
  entries.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, 'de') : a.type === 'dir' ? -1 : 1))
  const parent = path.dirname(dir)
  return { path: dir, parent: parent === dir ? null : parent, entries }
}

function registerIpc(): void {
  ipcMain.handle('games:get', () => getGames())
  ipcMain.handle('games:rescan', () => {
    resetOnlineAttempts()
    return rescan()
  })
  ipcMain.handle('game:launch', async (_e, id: string): Promise<LaunchResult> => {
    const game = getScanned(id)
    if (!game) return { ok: false, error: 'Spiel nicht gefunden – bitte neu suchen.' }
    try {
      await launchGame(game)
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
    // Erst nach erfolgreichem Start als "zuletzt gespielt" merken
    const s = loadSettings()
    s.userData[id] = { ...s.userData[id], lastPlayed: Date.now() }
    saveSettings()
    await rebuild()
    return { ok: true }
  })
  ipcMain.handle('game:update', async (_e, id: string, patch: UserGameData) => {
    const s = loadSettings()
    s.userData[id] = { ...s.userData[id], ...patch }
    saveSettings()
    await rebuild()
  })
  ipcMain.handle('manual:add', async (_e, g: Omit<ManualGame, 'id'>) => {
    const s = loadSettings()
    const entry = { ...g }
    // Verknüpfungen auflösen, damit das echte Programm gestartet und überwacht wird
    if (entry.exe.toLowerCase().endsWith('.lnk')) {
      try {
        const link = shell.readShortcutLink(entry.exe)
        if (link.target && fs.existsSync(link.target)) {
          entry.exe = link.target
          if (!entry.args.trim() && link.args) entry.args = link.args
        }
      } catch {
        /* Verknüpfung nicht lesbar – wird dann über Windows geöffnet */
      }
    }
    s.manualGames.push({ ...entry, id: `manual:${crypto.randomUUID()}` })
    saveSettings()
    await rescan()
  })
  ipcMain.handle('manual:remove', async (_e, id: string) => {
    const s = loadSettings()
    s.manualGames = s.manualGames.filter((g) => g.id !== id)
    delete s.userData[id]
    saveSettings()
    await rescan()
  })
  ipcMain.handle('game:kill', () => killRunning())
  ipcMain.handle('game:running', () => getRunning())
  ipcMain.handle('settings:get', () => loadSettings())
  ipcMain.handle('settings:set', async (_e, patch: Partial<Settings>) => {
    const s = loadSettings()
    const pathsChanged = patch.customPaths && JSON.stringify(patch.customPaths) !== JSON.stringify(s.customPaths)
    const keyChanged = patch.steamGridDbKey !== undefined && patch.steamGridDbKey !== s.steamGridDbKey
    if (patch.customPaths) s.customPaths = patch.customPaths
    if (patch.steamGridDbKey !== undefined) s.steamGridDbKey = patch.steamGridDbKey
    if (patch.returnCombo !== undefined) s.returnCombo = patch.returnCombo
    if (patch.autostart !== undefined) {
      s.autostart = patch.autostart
      applyAutostart(s.autostart)
    }
    saveSettings()
    if (keyChanged) resetOnlineAttempts()
    if (pathsChanged || keyChanged) void rescan()
    return s
  })
  ipcMain.handle('fs:list', (_e, dir: string | null, mode: 'dir' | 'exe' | 'image') => listDir(dir, mode))
  ipcMain.handle('window:minimize', () => minimizeWindow())
  ipcMain.handle('system:power', (_e, action: PowerAction) => {
    flushSettings()
    execFile('shutdown', [action === 'restart' ? '/r' : '/s', '/t', '0'], { windowsHide: true })
  })
  ipcMain.handle('app:quit', () => app.quit())
  ipcMain.handle('app:isPackaged', () => app.isPackaged)
  ipcMain.handle('update:get', () => getUpdateState())
  ipcMain.handle('update:check', () => checkForUpdates())
  ipcMain.handle('update:install', () => {
    stopLauncher()
    flushSettings()
    installUpdate()
  })
}

app.on('second-instance', () => restoreWindow())

app.whenReady().then(async () => {
  // Diagnose: erkannte Spiele ausgeben und beenden (ohne Fenster)
  if (process.argv.includes('--list-games')) {
    const games = await rescan()
    for (const g of games) console.log(`[${g.source}] ${g.name} | cover:${g.cover ? 'ja' : 'nein'} hero:${g.hero ? 'ja' : 'nein'} | ${g.launch.target}`)
    console.log(`${games.length} Spiele`)
    app.exit(0)
    return
  }

  // Diagnose: Update-Prüfung ohne Fenster (lädt, installiert aber nie)
  if (process.argv.includes('--update-check')) {
    initUpdater(
      (s) => {
        console.log(JSON.stringify(s))
        if (s.status === 'none' || s.status === 'ready' || s.status === 'error') app.exit(0)
      },
      { diagnostic: true }
    )
    console.log(`Version ${app.getVersion()}, prüfe …`)
    void checkForUpdates()
    return
  }

  handleCoverProtocol()
  registerIpc()

  // Diagnose: Oberfläche unsichtbar rendern und als PNG speichern (stört kein laufendes Spiel)
  const shotIdx = process.argv.indexOf('--screenshot')
  if (shotIdx > 0) {
    const out = process.argv[shotIdx + 1] ?? 'screenshot.png'
    onLibraryChanged((games) => win?.webContents.send('games:updated', games))
    win = new BrowserWindow({
      show: false,
      width: 1920,
      height: 1080,
      backgroundColor: '#0b0e14',
      webPreferences: { preload: path.join(__dirname, '../preload/index.js'), sandbox: true }
    })
    await win.loadFile(path.join(__dirname, '../renderer/index.html'), {
      query: { page: process.argv[shotIdx + 2] ?? '', input: process.argv[shotIdx + 3] ?? '' }
    })
    await rescan()
    await new Promise((r) => setTimeout(r, 2500))
    fs.writeFileSync(out, (await win.webContents.capturePage()).toPNG())
    app.exit(0)
    return
  }

  initLauncher({
    minimize: minimizeWindow,
    restore: restoreWindow,
    onStateChanged: (state) => send('game:state', state),
    onGameEnded: () => void rescan()
  })
  onLibraryChanged((games) => send('games:updated', games))

  if (isFirstRun()) {
    applyAutostart(true)
    saveSettings()
  } else {
    applyAutostart(loadSettings().autostart)
  }

  createWindow()
  void rescan()
  initUpdater((s) => send('update:state', s))
})

app.on('before-quit', () => {
  stopLauncher()
  flushSettings()
})

app.on('window-all-closed', () => app.quit())
