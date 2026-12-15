import { useEffect, useRef, useState } from 'react'
import { useInputMode } from '../input/mode'
import { Hints } from './Hints'
import { Modal } from './Modal'

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'ß'],
  ['q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'ü'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'ä'],
  ['y', 'x', 'c', 'v', 'b', 'n', 'm', '-', '_', '.', ':'],
  ['\\', '/', '(', ')', '&', "'", '!', '?', '+', ',', '@']
]

interface Props {
  title: string
  initial?: string
  secret?: boolean
  onDone: (value: string | null) => void
}

/**
 * Bildschirmtastatur. Controller: A = Taste, X = Löschen, Y = Leerzeichen, LB = Umschalt, Start = Fertig, B = Abbrechen.
 * Eine echte Tastatur und Einfügen (Strg+V) funktionieren ebenfalls.
 */
export function OnScreenKeyboard({ title, initial = '', secret, onDone }: Props): React.JSX.Element {
  const [value, setValue] = useState(initial)
  const [shift, setShift] = useState(false)
  const [reveal, setReveal] = useState(!secret)
  const mode = useInputMode()
  const valueRef = useRef(value)
  valueRef.current = value
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  const type = (s: string): void => setValue((v) => v + s)
  const backspace = (): void => setValue((v) => v.slice(0, -1))

  // Physische Tastatur: Tippen schreibt direkt, Enter = Fertig
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        doneRef.current(valueRef.current)
      } else if (e.key.length === 1) {
        e.preventDefault()
        e.stopPropagation()
        type(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        e.stopPropagation()
        backspace()
      }
    }
    const onPaste = (e: ClipboardEvent): void => {
      const text = e.clipboardData?.getData('text')
      if (text) type(text.trim())
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('paste', onPaste)
    }
  }, [])

  const shown = reveal ? value : '•'.repeat(value.length)

  return (
    <Modal
      title={title}
      className="osk"
      onClose={() => onDone(null)}
      onAction={(a) => {
        if (a === 'x') return backspace(), true
        if (a === 'y') return type(' '), true
        if (a === 'lb') return setShift((s) => !s), true
        if (a === 'start') return onDone(valueRef.current), true
        return false
      }}
    >
      <div className="osk-display">
        {shown}
        <span className="caret" />
      </div>
      <div className="osk-keys">
        {ROWS.map((row, i) => (
          <div className="osk-row" key={i}>
            {row.map((k, j) => {
              const ch = shift ? k.toUpperCase() : k
              return (
                <button key={k} data-focusable data-autofocus={i === 1 && j === 0 ? '' : undefined} className="key" onClick={() => type(ch)}>
                  {ch}
                </button>
              )
            })}
          </div>
        ))}
        <div className="osk-row">
          <button data-focusable className={`key wide ${shift ? 'on' : ''}`} onClick={() => setShift((s) => !s)}>
            ⇧ Umschalt
          </button>
          <button data-focusable className="key space" onClick={() => type(' ')}>
            Leerzeichen
          </button>
          <button data-focusable className="key wide" onClick={backspace}>
            ⌫ Löschen
          </button>
          {secret && (
            <button data-focusable className="key wide" onClick={() => setReveal((r) => !r)}>
              {reveal ? 'Verbergen' : 'Anzeigen'}
            </button>
          )}
          <button data-focusable className="key wide primary" onClick={() => onDone(value)}>
            ✓ Fertig
          </button>
        </div>
      </div>
      <Hints
        className="small"
        items={
          mode === 'keyboard'
            ? [
                { action: 'a', label: 'Fertig', key: 'Enter' },
                { action: 'b', label: 'Abbrechen' }
              ]
            : [
                { action: 'x', label: 'Löschen' },
                { action: 'y', label: 'Leerzeichen' },
                { action: 'lb', label: 'Umschalt' },
                { action: 'start', label: 'Fertig' },
                { action: 'b', label: 'Abbrechen' }
              ]
        }
      />
    </Modal>
  )
}
