import { useEffect } from 'react'
import { SOURCE_LABELS, type Game, type RunningState } from '../../../shared/types'
import { gradientFor } from '../components/GameTile'
import { Hints } from '../components/Hints'
import { useInput } from '../input/bus'
import { focusFirst } from '../input/focus'
import { useUi } from '../ui'

interface Props {
  game: Game
  running: RunningState | null
  onBack: () => void
  onBackground: (url: string | undefined) => void
}

function formatDate(ts?: number): string {
  if (!ts) return 'Noch nie'
  return new Date(ts).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function GameDetail({ game, running, onBack, onBackground }: Props): React.JSX.Element {
  const ui = useUi()
  const isRunning = running?.id === game.id

  useEffect(() => {
    onBackground(game.hero ?? game.cover)
  }, [game.hero, game.cover, onBackground])

  useEffect(() => {
    const t = requestAnimationFrame(() => focusFirst())
    return () => cancelAnimationFrame(t)
  }, [game.id])

  useInput((a) => {
    if (a === 'b') return onBack(), true
    if (a === 'y') return void window.api.updateGame(game.id, { favorite: !game.favorite }), true
    return false
  })

  const chooseCover = async (): Promise<void> => {
    const file = await ui.pickPath('image', 'Cover-Bild wählen (Hochformat, z. B. 600×900)')
    if (file) await window.api.updateGame(game.id, { customCover: file })
  }

  const toggleHidden = async (): Promise<void> => {
    await window.api.updateGame(game.id, { hidden: !game.hidden })
    ui.toast(game.hidden ? 'Spiel wird wieder angezeigt' : 'Spiel ausgeblendet (Einstellungen → Ausgeblendete Spiele)')
    if (!game.hidden) onBack()
  }

  const remove = async (): Promise<void> => {
    if (await ui.confirm(`„${game.name}“ aus der Liste entfernen? (Das Spiel selbst wird nicht gelöscht.)`, 'Entfernen')) {
      await window.api.removeManualGame(game.id)
      onBack()
    }
  }

  return (
    <div className="page detail">
      <div className="detail-body">
        <div className="detail-cover">
          {game.cover ? (
            <img src={game.cover} alt="" />
          ) : (
            <div className="tile-fallback" style={{ background: gradientFor(game.name) }}>
              <span>{game.name}</span>
            </div>
          )}
        </div>
        <div className="detail-info">
          <div className="detail-source">{SOURCE_LABELS[game.source]}</div>
          <h1 className="detail-title">{game.name}</h1>
          <div className="detail-meta">Zuletzt gespielt: {formatDate(game.lastPlayed)}</div>
          {game.installDir && <div className="detail-meta muted">{game.installDir}</div>}

          <div className="detail-actions">
            {isRunning ? (
              <button data-focusable data-autofocus className="btn play" onClick={() => window.api.minimize()}>
                ▶ Zurück zum Spiel
              </button>
            ) : (
              <button data-focusable data-autofocus className="btn play" onClick={() => window.api.launch(game.id)}>
                ▶ Spielen
              </button>
            )}
            <button data-focusable className="btn" onClick={() => window.api.updateGame(game.id, { favorite: !game.favorite })}>
              {game.favorite ? '★ Favorit entfernen' : '☆ Zu Favoriten'}
            </button>
            <button data-focusable className="btn" onClick={chooseCover}>
              🖼 Eigenes Cover
            </button>
            <button data-focusable className="btn" onClick={toggleHidden}>
              {game.hidden ? '👁 Wieder anzeigen' : '🚫 Ausblenden'}
            </button>
            {game.source === 'manual' && (
              <button data-focusable className="btn danger" onClick={remove}>
                ✕ Entfernen
              </button>
            )}
          </div>
        </div>
      </div>
      <Hints
        items={[
          { action: 'a', label: 'Auswählen' },
          { action: 'y', label: 'Favorit' },
          { action: 'b', label: 'Zurück' }
        ]}
      />
    </div>
  )
}
