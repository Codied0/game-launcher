import { useEffect, useRef } from 'react'
import { activateFocused, moveFocus, type Direction } from './focus'

export type Action = Direction | 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'start' | 'select'

type Handler = (a: Action) => boolean | void
interface Entry {
  fn: { current: Handler }
  exclusive: boolean
}

const stack: Entry[] = []

/**
 * Verteilt eine Aktion von oben nach unten über die registrierten Handler.
 * Gibt ein Handler true zurück, ist die Aktion erledigt. Ein exklusiver Handler (z. B. ein Dialog)
 * lässt nichts zu den Handlern darunter durch. Was übrig bleibt, wird als Navigation/Bestätigen behandelt.
 */
export function dispatch(a: Action): void {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].fn.current(a) === true) return
    if (stack[i].exclusive) break
  }
  if (a === 'up' || a === 'down' || a === 'left' || a === 'right') moveFocus(a)
  else if (a === 'a') activateFocused()
}

/** Registriert einen Handler für die Lebensdauer der Komponente (Reihenfolge = Mount-Reihenfolge). */
export function useInput(handler: Handler, exclusive = false): void {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const entry: Entry = { fn: ref, exclusive }
    stack.push(entry)
    return () => {
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [exclusive])
}
