import type { Game } from '../../../shared/types'
import { getInputMode } from '../input/mode'

interface Props {
  game: Game
  focusId: string
  onFocus: (g: Game) => void
  onOpen: (g: Game) => void
}

export function GameTile({ game, focusId, onFocus, onOpen }: Props): React.JSX.Element {
  return (
    <button
      className="tile"
      data-focusable
      data-focus-id={focusId}
      data-game-id={game.id}
      onFocus={() => onFocus(game)}
      onMouseEnter={(e) => {
        // Nur bei echter Mausbedienung – sonst würde Scrollen unter dem ruhenden Zeiger den Fokus stehlen
        if (getInputMode() === 'mouse') e.currentTarget.focus({ preventScroll: true })
      }}
      onClick={() => onOpen(game)}
    >
      {game.cover ? (
        <img src={game.cover} alt="" loading="lazy" draggable={false} />
      ) : (
        <div className="tile-fallback" style={{ background: gradientFor(game.name) }}>
          <span>{game.name}</span>
        </div>
      )}
      {game.favorite && <span className="tile-fav">★</span>}
      <span className="tile-name">{game.name}</span>
    </button>
  )
}

export function gradientFor(name: string): string {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
  return `linear-gradient(160deg, hsl(${h} 55% 32%), hsl(${(h + 50) % 360} 60% 14%))`
}
