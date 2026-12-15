import { useUi } from '../ui'
import { useUpdateState } from '../update'
import { Modal } from './Modal'

interface Props {
  onClose: () => void
  onSettings: () => void
}

export function SystemMenu({ onClose, onSettings }: Props): React.JSX.Element {
  const ui = useUi()
  const update = useUpdateState()
  const run = (fn: () => unknown) => () => {
    onClose()
    fn()
  }
  const power = async (action: 'shutdown' | 'restart'): Promise<void> => {
    const ok = await ui.confirm(action === 'shutdown' ? 'PC jetzt herunterfahren?' : 'PC jetzt neu starten?', action === 'shutdown' ? 'Herunterfahren' : 'Neu starten')
    if (ok) void window.api.power(action)
  }
  return (
    <Modal title="Menü" className="system-menu" onClose={onClose} onAction={(a) => (a === 'start' ? (onClose(), true) : false)}>
      <div className="menu-list">
        {update?.status === 'ready' && (
          <button data-focusable data-autofocus className="menu-item update" onClick={run(() => ui.installUpdate())}>
            ⬆ Update auf Version {update.version} installieren
          </button>
        )}
        <button data-focusable data-autofocus={update?.status !== 'ready' ? '' : undefined} className="menu-item" onClick={run(async () => {
          ui.toast('Suche nach Spielen …')
          const games = await window.api.rescan()
          ui.toast(`${games.length} Spiele gefunden`)
        })}>
          🔄 Spiele neu suchen
        </button>
        <button data-focusable className="menu-item" onClick={run(onSettings)}>
          ⚙ Einstellungen
        </button>
        <button data-focusable className="menu-item" onClick={run(() => window.api.minimize())}>
          🖥 Zum Desktop
        </button>
        <button data-focusable className="menu-item" onClick={run(() => power('restart'))}>
          ↻ PC neu starten
        </button>
        <button data-focusable className="menu-item" onClick={run(() => power('shutdown'))}>
          ⏻ PC herunterfahren
        </button>
        <button data-focusable className="menu-item danger" onClick={run(() => window.api.quit())}>
          ✕ Launcher beenden
        </button>
      </div>
    </Modal>
  )
}
