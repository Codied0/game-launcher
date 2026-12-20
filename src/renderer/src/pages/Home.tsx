import { useEffect, useMemo, useRef, useState } from 'react'
import { SOURCE_LABELS, type Game, type Source } from '../../../shared/types'
import { GameTile } from '../components/GameTile'
import { Glyph } from '../components/Glyph'
import { Hints } from '../components/Hints'
import { useInput } from '../input/bus'
import { focusFirst } from '../input/focus'
import { useInputMode } from '../input/mode'
import { useUi } from '../ui'

type Filter = 'all' | 'fav' | Source

interface Props {
  games: Game[]
  loading: boolean
  onOpen: (g: Game) => void
  onBackground: (url: string | undefined) => void
  onSettings: () => void
}

// Bleibt beim Seitenwechsel erhalten, damit der Fokus zurückkehrt
let lastFocusId: string | null = null
let lastFilter: Filter = 'all'

export function Home({ games, loading, onOpen, onBackground, onSettings }: Props): React.JSX.Element {
  const { launch } = useUi()
  const [filter, setFilter] = useState<Filter>(lastFilter)
  // Nur die ID merken und das Spiel immer frisch aus der Liste holen –
  // sonst bleibt nach einer Änderung (z. B. Favorit) eine veraltete Kopie stehen
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const mode = useInputMode()
  const visible = useMemo(() => games.filter((g) => !g.hidden), [games])
  const focused = useMemo(() => games.find((g) => g.id === focusedId) ?? null, [games, focusedId])

  const filters = useMemo<Filter[]>(() => {
    const f: Filter[] = ['all']
    if (visible.some((g) => g.favorite)) f.push('fav')
    for (const s of Object.keys(SOURCE_LABELS) as Source[]) if (visible.some((g) => g.source === s)) f.push(s)
    return f
  }, [visible])

  useEffect(() => {
    if (!filters.includes(filter)) setFilter('all')
  }, [filters, filter])
  useEffect(() => {
    lastFilter = filter
  }, [filter])

  const recent = useMemo(
    () => visible.filter((g) => g.lastPlayed).sort((a, b) => b.lastPlayed! - a.lastPlayed!).slice(0, 10),
    [visible]
  )
  const list = useMemo(() => {
    if (filter === 'all') return visible
    if (filter === 'fav') return visible.filter((g) => g.favorite)
    return visible.filter((g) => g.source === filter)
  }, [visible, filter])

  // Fokus wiederherstellen, wenn die Seite erscheint oder sich der Filter ändert
  useEffect(() => {
    const t = requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected) {
        focusFirst(lastFocusId)
      }
    })
    return () => cancelAnimationFrame(t)
  }, [list.length, recent.length])

  // Mausrad über der Zeile „Zuletzt gespielt“ scrollt nur seitwärts (passt sie ganz aufs Bild, scrollt die Seite)
  const rowRef = useRef<HTMLDivElement>(null)
  const hasRow = filter === 'all' && recent.length > 0
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const onWheel = (e: WheelEvent): void => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return // Touchpad wischt schon seitwärts
      const max = row.scrollWidth - row.clientWidth
      if (max <= 0) return
      // Auch am Ende der Zeile nicht an die Seite weitergeben – sonst springt sie nach unten
      e.preventDefault()
      row.scrollBy({ left: e.deltaY * (e.deltaMode === 1 ? 80 : 3), behavior: 'smooth' })
    }
    row.addEventListener('wheel', onWheel, { passive: false })
    return () => row.removeEventListener('wheel', onWheel)
  }, [hasRow])

  const background = focused?.hero ?? focused?.cover
  useEffect(() => {
    onBackground(background)
  }, [background, onBackground])

  const switchFilter = (dir: 1 | -1): void => {
    const i = filters.indexOf(filter)
    const next = filters[(i + dir + filters.length) % filters.length]
    selectFilter(next)
  }

  const selectFilter = (f: Filter): void => {
    setFilter(f)
    lastFocusId = null
    requestAnimationFrame(() => focusFirst())
  }

  useInput((a) => {
    if (a === 'lb') return switchFilter(-1), true
    if (a === 'rb') return switchFilter(1), true
    if (a === 'y' && focused) {
      void window.api.updateGame(focused.id, { favorite: !focused.favorite })
      return true
    }
    if (a === 'x' && focused) {
      void launch(focused.id)
      return true
    }
    return false
  })

  const onFocusTile = (row: string) => (g: Game) => {
    lastFocusId = `${row}:${g.id}`
    setFocusedId(g.id)
  }

  const label = (f: Filter): string => (f === 'all' ? 'Alle' : f === 'fav' ? '★ Favoriten' : SOURCE_LABELS[f])

  return (
    <div className="page home">
      <div className="filters">
        {mode !== 'mouse' && <Glyph action="lb" mode={mode} />}
        {filters.map((f) => (
          <button
            key={f}
            className={`filter ${f === filter ? 'active' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => selectFilter(f)}
            tabIndex={-1}
          >
            {label(f)}
          </button>
        ))}
        {mode !== 'mouse' && <Glyph action="rb" mode={mode} />}
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          <h2>{loading ? 'Suche nach Spielen …' : 'Keine Spiele gefunden'}</h2>
          {!loading && (
            <>
              <p>Füge in den Einstellungen eigene Spiele-Ordner hinzu oder trage Spiele manuell ein.</p>
              <button data-focusable data-autofocus className="btn primary" onClick={onSettings}>
                ⚙ Einstellungen öffnen
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="scroller">
          {filter === 'all' && recent.length > 0 && (
            <section>
              <h3 className="section-title">Zuletzt gespielt</h3>
              <div className="row" ref={rowRef}>
                {recent.map((g) => (
                  <GameTile key={g.id} game={g} focusId={`recent:${g.id}`} onFocus={onFocusTile('recent')} onOpen={onOpen} />
                ))}
              </div>
            </section>
          )}
          <section>
            <h3 className="section-title">
              {label(filter)} <span className="count">{list.length}</span>
            </h3>
            <div className="grid">
              {list.map((g) => (
                <GameTile key={g.id} game={g} focusId={`all:${g.id}`} onFocus={onFocusTile('all')} onOpen={onOpen} />
              ))}
            </div>
          </section>
        </div>
      )}

      <Hints
        items={[
          { action: 'a', label: 'Details' },
          { action: 'x', label: 'Sofort spielen' },
          { action: 'y', label: focused?.favorite ? 'Favorit entfernen' : 'Favorit' },
          { action: ['lb', 'rb'], label: 'Filter' },
          { action: 'start', label: 'Menü' }
        ]}
      />
    </div>
  )
}
