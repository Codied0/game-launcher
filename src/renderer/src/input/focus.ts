export type Direction = 'up' | 'down' | 'left' | 'right'

/** Der oberste Fokusbereich (z. B. ein offener Dialog) – Navigation bleibt darin. */
export function currentScope(): HTMLElement {
  const scopes = document.querySelectorAll<HTMLElement>('[data-focus-scope]')
  return scopes[scopes.length - 1] ?? document.body
}

function focusables(scope: HTMLElement): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>('[data-focusable]')].filter((el) => {
    if ((el as HTMLButtonElement).disabled) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
}

export function focusFirst(preferId?: string | null): void {
  const scope = currentScope()
  const items = focusables(scope)
  const preferred = preferId ? items.find((el) => el.dataset.focusId === preferId) : undefined
  focusEl(preferred ?? scope.querySelector<HTMLElement>('[data-autofocus]') ?? items[0])
}

function focusEl(el: HTMLElement | undefined | null): void {
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

/** Räumliche Navigation: das nächste Element in der gewünschten Richtung. */
export function moveFocus(dir: Direction): void {
  const scope = currentScope()
  const items = focusables(scope)
  const cur = document.activeElement as HTMLElement | null
  if (!cur || !scope.contains(cur) || !cur.hasAttribute('data-focusable')) return focusFirst()

  const r = cur.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  let best: HTMLElement | null = null
  let bestScore = Infinity

  for (const el of items) {
    if (el === cur) continue
    const b = el.getBoundingClientRect()
    const bx = b.left + b.width / 2
    const by = b.top + b.height / 2
    let main: number
    let cross: number
    switch (dir) {
      case 'right':
        if (bx <= cx + 1) continue
        main = Math.max(0, b.left - r.right)
        cross = Math.abs(by - cy)
        break
      case 'left':
        if (bx >= cx - 1) continue
        main = Math.max(0, r.left - b.right)
        cross = Math.abs(by - cy)
        break
      case 'down':
        if (by <= cy + 1) continue
        main = Math.max(0, b.top - r.bottom)
        cross = Math.abs(bx - cx)
        break
      case 'up':
        if (by >= cy - 1) continue
        main = Math.max(0, r.top - b.bottom)
        cross = Math.abs(bx - cx)
        break
    }
    const score = main + cross * 2
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  focusEl(best)
}

export function activateFocused(): void {
  const el = document.activeElement as HTMLElement | null
  if (el && el.hasAttribute('data-focusable') && currentScope().contains(el)) el.click()
}
