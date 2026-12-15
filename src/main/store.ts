import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { Settings } from '../shared/types'

const DEFAULTS: Settings = {
  customPaths: [],
  manualGames: [],
  steamGridDbKey: '',
  autostart: true,
  returnCombo: true,
  userData: {}
}

let settings: Settings | null = null
let firstRun = false
let saveTimer: NodeJS.Timeout | null = null

function file(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

export function loadSettings(): Settings {
  if (settings) return settings
  try {
    const raw = JSON.parse(fs.readFileSync(file(), 'utf8'))
    settings = { ...DEFAULTS, ...raw, userData: raw.userData ?? {} }
  } catch {
    firstRun = !fs.existsSync(file())
    if (!firstRun) backupBrokenFile()
    settings = structuredClone(DEFAULTS)
  }
  return settings!
}

/** Unlesbare Einstellungen nicht stillschweigend überschreiben, sondern daneben sichern. */
function backupBrokenFile(): void {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    fs.copyFileSync(file(), file().replace(/\.json$/, `.broken-${stamp}.json`))
  } catch {
    /* Sichern fehlgeschlagen – dann wenigstens weiterlaufen */
  }
}

export function isFirstRun(): boolean {
  loadSettings()
  return firstRun
}

/** Speichert verzögert und atomar (erst in eine Temp-Datei, dann umbenennen). */
export function saveSettings(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(flushSettings, 300)
}

export function flushSettings(): void {
  if (!settings) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  const target = file()
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const tmp = target + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2))
  fs.renameSync(tmp, target)
}
