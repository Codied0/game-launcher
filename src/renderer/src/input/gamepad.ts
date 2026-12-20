import { dispatch, type Action } from './bus'
import { scrollFocusArea } from './focus'
import { initInputMode, setInputMode } from './mode'

// Standard-Belegung der Gamepad-API (Xbox-Layout; PlayStation entsprechend)
const BUTTONS: Record<number, Action> = {
  0: 'a',
  1: 'b',
  2: 'x',
  3: 'y',
  4: 'lb',
  5: 'rb',
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right'
}
const REPEATABLE = new Set<Action>(['up', 'down', 'left', 'right'])
const FIRST_DELAY = 400
const REPEAT_EVERY = 120
const STICK = 0.5

const pressedAt = new Map<Action, number>()
const lastRepeat = new Map<Action, number>()
let listeners: ((connected: boolean) => void)[] = []
let connected = false

export function onGamepadConnection(cb: (connected: boolean) => void): () => void {
  listeners.push(cb)
  cb(connected)
  return () => (listeners = listeners.filter((l) => l !== cb))
}

function setConnected(v: boolean): void {
  if (v === connected) return
  connected = v
  listeners.forEach((l) => l(v))
}

function poll(): void {
  const pads = navigator.getGamepads().filter(Boolean) as Gamepad[]
  setConnected(pads.length > 0)

  // Kein Input, wenn der Launcher nicht im Vordergrund ist (z. B. während ein Spiel läuft)
  const active = document.hasFocus() && document.visibilityState === 'visible'
  const down = new Set<Action>()
  if (active) {
    for (const pad of pads) {
      pad.buttons.forEach((b, i) => {
        const a = BUTTONS[i]
        if (a && b.pressed) down.add(a)
      })
      const [x = 0, y = 0] = pad.axes
      if (x > STICK) down.add('right')
      if (x < -STICK) down.add('left')
      if (y > STICK) down.add('down')
      if (y < -STICK) down.add('up')
      // Rechter Stick: frei scrollen
      const ry = pad.axes[3] ?? 0
      if (Math.abs(ry) > 0.25) {
        setInputMode('pad')
        scrollFocusArea(Math.sign(ry) * (Math.abs(ry) - 0.25) * 30)
      }
    }
  }

  const now = performance.now()
  for (const a of down) {
    if (!pressedAt.has(a)) {
      pressedAt.set(a, now)
      lastRepeat.set(a, now)
      setInputMode('pad')
      dispatch(a)
    } else if (REPEATABLE.has(a) && now - pressedAt.get(a)! > FIRST_DELAY && now - lastRepeat.get(a)! > REPEAT_EVERY) {
      lastRepeat.set(a, now)
      dispatch(a)
    }
  }
  for (const a of [...pressedAt.keys()]) {
    if (!down.has(a)) pressedAt.delete(a)
  }
  requestAnimationFrame(poll)
}

/** Tastatur-Belegung (nach e.key, damit sie auf QWERTZ und QWERTY gleich ist). */
const KEYS: Record<string, Action> = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  enter: 'a',
  escape: 'b',
  backspace: 'b',
  x: 'x',
  y: 'y',
  q: 'lb',
  e: 'rb',
  tab: 'start',
  f1: 'start'
}

/** Anzeige der Tasten in den Hinweisen. */
export const KEY_LABELS: Partial<Record<Action, string>> = {
  a: 'Enter',
  b: 'Esc',
  x: 'X',
  y: 'Y',
  lb: 'Q',
  rb: 'E',
  start: 'Tab'
}

export function startInput(): void {
  initInputMode()
  requestAnimationFrame(poll)
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const a = KEYS[e.key.toLowerCase()]
    if (!a) return
    e.preventDefault()
    setInputMode('keyboard')
    dispatch(a)
  })
  // Maus-Zurück-Taste
  window.addEventListener('mouseup', (e) => {
    if (e.button === 3) {
      e.preventDefault()
      dispatch('b')
    }
  })
}
