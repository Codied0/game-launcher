import { useSyncExternalStore } from 'react'

/** Womit wird gerade bedient? Bestimmt Tastenhinweise und Mauszeiger. */
export type InputMode = 'pad' | 'keyboard' | 'mouse'

let mode: InputMode = 'pad'
const listeners = new Set<() => void>()

export function getInputMode(): InputMode {
  return mode
}

export function setInputMode(m: InputMode): void {
  if (m === mode) return
  mode = m
  document.body.dataset.input = m
  listeners.forEach((l) => l())
}

export function useInputMode(): InputMode {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => mode
  )
}

export function initInputMode(): void {
  document.body.dataset.input = mode
  // Nur echte Mausbewegungen zählen (Scrollen löst auch mousemove aus, ohne dass sich die Maus bewegt)
  let lastX = -1
  let lastY = -1
  window.addEventListener('mousemove', (e) => {
    if (lastX >= 0 && Math.abs(e.screenX - lastX) + Math.abs(e.screenY - lastY) > 6) setInputMode('mouse')
    lastX = e.screenX
    lastY = e.screenY
  })
  window.addEventListener('mousedown', () => setInputMode('mouse'))
  window.addEventListener('wheel', () => setInputMode('mouse'), { passive: true })
}
