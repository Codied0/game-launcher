import { useEffect, type ReactNode } from 'react'
import { useInput, type Action } from '../input/bus'
import { focusFirst } from '../input/focus'
import { useInputMode } from '../input/mode'

interface Props {
  title?: string
  onClose: () => void
  children: ReactNode
  className?: string
  /** Zusätzliche Tasten (gibt true zurück, wenn behandelt). */
  onAction?: (a: Action) => boolean | void
}

/** Dialog mit eigenem Fokusbereich; B schließt ihn. */
export function Modal({ title, onClose, children, className, onAction }: Props): React.JSX.Element {
  const prev = document.activeElement as HTMLElement | null
  const mode = useInputMode()
  useEffect(() => {
    const t = requestAnimationFrame(() => focusFirst())
    return () => {
      cancelAnimationFrame(t)
      if (prev && document.contains(prev)) prev.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useInput((a) => {
    if (onAction?.(a) === true) return true
    if (a === 'b') {
      onClose()
      return true
    }
    return false
  }, true)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${className ?? ''}`} data-focus-scope onClick={(e) => e.stopPropagation()}>
        {mode === 'mouse' && (
          <button className="modal-close" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        )}
        {title && <h2 className="modal-title">{title}</h2>}
        {children}
      </div>
    </div>
  )
}
