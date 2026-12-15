import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Game, LauncherApi, RunningState, UpdateState } from '../shared/types'

function subscribe<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, value: T): void => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: LauncherApi = {
  getGames: () => ipcRenderer.invoke('games:get'),
  rescan: () => ipcRenderer.invoke('games:rescan'),
  launch: (id) => ipcRenderer.invoke('game:launch', id),
  updateGame: (id, patch) => ipcRenderer.invoke('game:update', id, patch),
  addManualGame: (g) => ipcRenderer.invoke('manual:add', g),
  removeManualGame: (id) => ipcRenderer.invoke('manual:remove', id),
  killRunning: () => ipcRenderer.invoke('game:kill'),
  getRunning: () => ipcRenderer.invoke('game:running'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  listDir: (dir, mode) => ipcRenderer.invoke('fs:list', dir, mode),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  power: (action) => ipcRenderer.invoke('system:power', action),
  quit: () => ipcRenderer.invoke('app:quit'),
  isPackaged: () => ipcRenderer.invoke('app:isPackaged'),
  getUpdateState: () => ipcRenderer.invoke('update:get'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateState: (cb) => subscribe<UpdateState>('update:state', cb),
  onGamesUpdated: (cb) => subscribe<Game[]>('games:updated', cb),
  onRunningChanged: (cb) => subscribe<RunningState | null>('game:state', cb)
}

contextBridge.exposeInMainWorld('api', api)
