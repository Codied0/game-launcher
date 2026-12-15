import { dispatch, type Action } from '../input/bus'
import { useInputMode } from '../input/mode'
import { Glyph } from './Glyph'

export interface HintDef {
  action: Action | Action[]
  label: string
  /** Im Maus-Modus als klickbare Schaltfläche zeigen (Standard: ausblenden). */
  mouse?: boolean
  /** Andere Tastenbeschriftung im Tastatur-Modus, z. B. für die Bildschirmtastatur. */
  key?: string
}

/**
 * Fußleiste mit Tastenhinweisen. Controller: Xbox-Symbole, Tastatur: Tasten,
 * Maus: nur klickbare Aktionen (alles andere ist ohnehin anklickbar).
 */
export function Hints({ items, className = '' }: { items: HintDef[]; className?: string }): React.JSX.Element {
  const mode = useInputMode()
  return (
    <footer className={`hints ${className}`}>
      {items.map((h) => {
        const actions = Array.isArray(h.action) ? h.action : [h.action]
        if (mode === 'mouse') {
          if (!h.mouse) return null
          return (
            <button key={h.label} className="hint-click" onMouseDown={(e) => e.preventDefault()} onClick={() => dispatch(actions[0])}>
              {h.label}
            </button>
          )
        }
        return (
          <span className="hint" key={h.label}>
            {mode === 'keyboard' && h.key ? (
              <kbd className="keycap">{h.key}</kbd>
            ) : (
              actions.map((a) => <Glyph key={a} action={a} mode={mode} />)
            )}
            {h.label}
          </span>
        )
      })}
    </footer>
  )
}
