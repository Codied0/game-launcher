import { useEffect, useMemo, useState } from 'react'
import { SOURCE_LABELS, type Game, type Source } from '../../../shared/types'
import { GameTile } from '../components/GameTile'
import { useInput } from '../input/bus'
import { focusFirst } from '../input/focus'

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
  const [filter, setFilter] = useState<Filter>(lastFilter)
  const [focused, setFocused] = useState<Game | null>(null)
  const visible = useMemo(() => games.filter((g) => !g.hidden), [games])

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

  useEffect(() => {
    onBackground(focused?.hero ?? focused?.cover)
  }, [focused, onBackground])

  const switchFilter = (dir: 1 | -1): void => {
    const i = filters.indexOf(filter)
    const next = filters[(i + dir + filters.length) % filters.length]
    setFilter(next)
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
      void window.api.launch(focused.id)
      return true
    }
    return false
  })

  const onFocusTile = (row: string) => (g: Game) => {
    lastFocusId = `${row}:${g.id}`
    setFocused(g)
  }

  const label = (f: Filter): string => (f === 'all' ? 'Alle' : f === 'fav' ? '★ Favoriten' : SOURCE_LABELS[f])

  return (
    <div className="page home">
      <div className="filters">
        <span className="bumper">LB</span>
        {filters.map((f) => (
          <button key={f} className={`filter ${f === filter ? 'active' : ''}`} onClick={() => setFilter(f)} tabIndex={-1}>
            {label(f)}
          </button>
        ))}
        <span className="bumper">RB</span>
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
              <div className="row">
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

      <footer className="hints">
        <span><b className="btn-a">A</b> Details</span>
        <span><b className="btn-x">X</b> Sofort spielen</span>
        <span><b className="btn-y">Y</b> {focused?.favorite ? 'Favorit entfernen' : 'Favorit'}</span>
        <span><b className="btn-lb">LB</b><b className="btn-lb">RB</b> Filter</span>
        <span><b className="btn-start">≡</b> Menü</span>
      </footer>
    </div>
  )
}
