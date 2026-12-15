import { useEffect, useState } from 'react'
import type { RunningState } from '../../../shared/types'
import { onGamepadConnection } from '../input/gamepad'

interface Props {
  running: RunningState | null
  onRunningClick: () => void
}

export function TopBar({ running, onRunningClick }: Props): React.JSX.Element {
  const [now, setNow] = useState(new Date())
  const [pad, setPad] = useState(false)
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
      <div className="brand">
        <span className="brand-mark">▶</span> Bibliothek
      </div>
      <div className="topbar-right">
        {running && (
          <button className="running-pill" onClick={onRunningClick} tabIndex={-1}>
            ● {running.name}
          </button>
        )}
        <span className={`pad-status ${pad ? 'on' : ''}`} title={pad ? 'Controller verbunden' : 'Kein Controller'}>
          🎮
        </span>
        <span className="clock">{now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </header>
  )
}
