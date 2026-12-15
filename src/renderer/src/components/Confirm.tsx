import { Modal } from './Modal'

interface Props {
  text: string
  confirmLabel: string
  onDone: (ok: boolean) => void
}

export function Confirm({ text, confirmLabel, onDone }: Props): React.JSX.Element {
  return (
    <Modal className="confirm" onClose={() => onDone(false)}>
      <p className="confirm-text">{text}</p>
      <div className="row-buttons">
        <button data-focusable data-autofocus className="btn" onClick={() => onDone(false)}>
          Abbrechen
        </button>
        <button data-focusable className="btn primary" onClick={() => onDone(true)}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
