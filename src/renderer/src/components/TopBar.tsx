import { useEffect, useState } from 'react'
import type { RunningState } from '../../../shared/types'
import { dispatch } from '../input/bus'
import { onGamepadConnection } from '../input/gamepad'
import { useInputMode } from '../input/mode'

interface Props {
  running: RunningState | null
  canGoBack: boolean
  updateVersion?: string
  onRunningClick: () => void
  onUpdateClick: () => void
}

const noFocus = (e: React.MouseEvent): void => e.preventDefault()

export function TopBar({ running, canGoBack, updateVersion, onRunningClick, onUpdateClick }: Props): React.JSX.Element {
  const [now, setNow] = useState(new Date())
  const [pad, setPad] = useState(false)
  const mode = useInputMode()
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10_000)
    const off = onGamepadConnection(setPad)
    return () => {
      clearInterval(t)
      off()
    }
  }, [])
  return (
    <header className="topbar">
      <div className="topbar-left">
        {mode === 'mouse' && canGoBack && (
          <button className="topbar-btn" onMouseDown={noFocus} onClick={() => dispatch('b')} tabIndex={-1}>
            ← Zurück
          </button>
        )}
        <div className="brand">
          <span className="brand-mark">▶</span> Bibliothek
        </div>
      </div>
      <div className="topbar-right">
        {updateVersion && (
          <button className="update-pill" onMouseDown={noFocus} onClick={onUpdateClick} tabIndex={-1} title="Update installieren">
            ⬆ Update {updateVersion}
          </button>
        )}
        {running && (
          <button className="running-pill" onMouseDown={noFocus} onClick={onRunningClick} tabIndex={-1}>
            ● {running.name}
          </button>
        )}
        <span className={`pad-status ${pad ? 'on' : ''}`} title={pad ? 'Controller verbunden' : 'Kein Controller'}>
          🎮
        </span>
        <span className="clock">{now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
        {mode === 'mouse' && (
          <button className="topbar-btn icon" onMouseDown={noFocus} onClick={() => dispatch('start')} tabIndex={-1} title="Menü">
            ☰
          </button>
        )}
      </div>
    </header>
  )
}
