export type Source = 'steam' | 'epic' | 'gog' | 'ubisoft' | 'custom' | 'manual'

export const SOURCE_LABELS: Record<Source, string> = {
  steam: 'Steam',
  epic: 'Epic Games',
  gog: 'GOG',
  ubisoft: 'Ubisoft',
  custom: 'Eigene Ordner',
  manual: 'Manuell'
}

export interface LaunchInfo {
  /** url = Store-Link, exe = Programm direkt starten, open = über Windows öffnen (.bat, .lnk) */
  type: 'url' | 'exe' | 'open'
  target: string
  args?: string[]
  cwd?: string
}

/** Ein Spiel, wie es ein Scanner findet (ohne Benutzerdaten). */
export interface ScannedGame {
  id: string
  source: Source
  name: string
  /** Ordner, in dem die Spiel-Prozesse laufen (zur Erkennung, ob das Spiel läuft). */
  installDir?: string
  launch: LaunchInfo
  steamAppId?: string
  /** Zuletzt gespielt laut Store (ms), falls bekannt. */
  lastPlayed?: number
}

/** Ein Spiel, wie es die Oberfläche bekommt. */
export interface Game extends ScannedGame {
  cover?: string
  hero?: string
  favorite: boolean
  hidden: boolean
}

export interface ManualGame {
  id: string
  name: string
  exe: string
  args: string
}

export interface UserGameData {
  favorite?: boolean
  hidden?: boolean
  lastPlayed?: number
  customCover?: string
}

export interface Settings {
  customPaths: string[]
  manualGames: ManualGame[]
  steamGridDbKey: string
  autostart: boolean
  /** Select + Start während eines Spiels holt den Launcher nach vorne. */
  returnCombo: boolean
  userData: Record<string, UserGameData>
}

export interface RunningState {
  id: string
  name: string
  /** true, sobald ein Prozess des Spiels erkannt wurde. */
  detected: boolean
}

export interface FsEntry {
  name: string
  path: string
  type: 'drive' | 'dir' | 'file'
}

export interface FsListing {
  path: string | null
  parent: string | null
  entries: FsEntry[]
}

export type PowerAction = 'shutdown' | 'restart'

export type LaunchResult = { ok: true } | { ok: false; error: string }

export interface UpdateState {
  status: 'idle' | 'checking' | 'none' | 'downloading' | 'ready' | 'error'
  /** Installierte Version */
  current: string
  /** Neue Version, falls gefunden */
  version?: string
  progress?: number
  error?: string
}

export interface LauncherApi {
  getGames(): Promise<Game[]>
  rescan(): Promise<Game[]>
  launch(id: string): Promise<LaunchResult>
  updateGame(id: string, patch: UserGameData): Promise<void>
  addManualGame(game: Omit<ManualGame, 'id'>): Promise<void>
  removeManualGame(id: string): Promise<void>
  killRunning(): Promise<void>
  getRunning(): Promise<RunningState | null>
  getSettings(): Promise<Settings>
  setSettings(patch: Partial<Omit<Settings, 'userData' | 'manualGames'>>): Promise<Settings>
  listDir(path: string | null, mode: 'dir' | 'exe' | 'image'): Promise<FsListing>
  minimize(): Promise<void>
  power(action: PowerAction): Promise<void>
  quit(): Promise<void>
  isPackaged(): Promise<boolean>
  getUpdateState(): Promise<UpdateState>
  checkForUpdates(): Promise<UpdateState>
  installUpdate(): Promise<void>
  onUpdateState(cb: (state: UpdateState) => void): () => void
  onGamesUpdated(cb: (games: Game[]) => void): () => void
  onRunningChanged(cb: (state: RunningState | null) => void): () => void
}
