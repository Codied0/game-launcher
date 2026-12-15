import type { RunningState } from '../../../shared/types'
import { useUi } from '../ui'
import { Modal } from './Modal'

interface Props {
  running: RunningState
  onClose: () => void
}

export function RunningOverlay({ running, onClose }: Props): React.JSX.Element {
  const ui = useUi()
  return (
    <Modal className="running" onClose={onClose}>
      <div className="running-label">{running.detected ? 'Läuft gerade' : 'Wird gestartet …'}</div>
      <h2 className="running-name">{running.name}</h2>
      <div className="row-buttons">
        <button data-focusable data-autofocus className="btn primary" onClick={() => window.api.minimize()}>
          ▶ Zurück zum Spiel
        </button>
        <button
          data-focusable
          className="btn danger"
          onClick={async () => {
            if (await ui.confirm(`„${running.name}“ wirklich beenden? Nicht gespeicherter Fortschritt geht verloren.`, 'Beenden')) {
              void window.api.killRunning()
            }
          }}
        >
          ✕ Spiel beenden
        </button>
        <button data-focusable className="btn" onClick={onClose}>
          Bibliothek
        </button>
      </div>
    </Modal>
  )
}
