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

/** Der nächste vertikal scrollbare Container eines Elements. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

function focusEl(el: HTMLElement | undefined | null): void {
  if (!el) return
  el.focus({ preventScroll: true })
  // Liegt das Element in einer Karte (Einstellungen), möglichst die ganze Karte zeigen,
  // damit auch Text ohne Schaltfläche sichtbar wird
  const card = el.closest<HTMLElement>('.card')
  const parent = scrollParent(el)
  const target = card && parent && card.offsetHeight < parent.clientHeight - 80 ? card : el
  target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

/** Scrollt den Bereich um das fokussierte Element (bzw. den ersten scrollbaren im Fokusbereich). */
export function scrollFocusArea(dy: number, smooth = false): void {
  const cur = document.activeElement as HTMLElement | null
  let box = cur && currentScope().contains(cur) ? scrollParent(cur) : null
  if (!box) {
    box = [...currentScope().querySelectorAll<HTMLElement>('*')].find((e) => {
      const oy = getComputedStyle(e).overflowY
      return (oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight
    }) ?? null
  }
  box?.scrollBy({ top: dy, behavior: smooth ? 'smooth' : 'instant' })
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
  if (best) return focusEl(best)
  // Kein Element mehr in dieser Richtung: restlichen Inhalt (z. B. Text am Seitenende) zeigen
  if (dir === 'up' || dir === 'down') {
    const box = scrollParent(cur)
    if (box) box.scrollBy({ top: (dir === 'down' ? 1 : -1) * box.clientHeight * 0.6, behavior: 'smooth' })
  }
}

export function activateFocused(): void {
  const el = document.activeElement as HTMLElement | null
  if (el && el.hasAttribute('data-focusable') && currentScope().contains(el)) el.click()
}
