import { useEffect, useState } from 'react'
import type { FsListing } from '../../../shared/types'
import { focusFirst } from '../input/focus'
import { Hints } from './Hints'
import { Modal } from './Modal'

interface Props {
  mode: 'dir' | 'exe' | 'image'
  title: string
  onDone: (path: string | null) => void
}

const START_KEY = 'fileBrowser.last'

/** Datei-/Ordnerauswahl, komplett mit dem Controller bedienbar. B = eine Ebene nach oben. */
export function FileBrowser({ mode, title, onDone }: Props): React.JSX.Element {
  const [listing, setListing] = useState<FsListing | null>(null)

  const open = async (dir: string | null): Promise<void> => {
    const l = await window.api.listDir(dir, mode)
    setListing(l)
    if (l.path) localStorage.setItem(START_KEY, l.path)
    requestAnimationFrame(() => focusFirst())
  }

  useEffect(() => {
    void open(localStorage.getItem(START_KEY))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const up = (): void => {
    if (!listing?.path) return onDone(null)
    void open(listing.parent)
  }

  return (
    <Modal
      title={title}
      className="file-browser"
      onClose={() => onDone(null)}
      onAction={(a) => {
        if (a === 'b') return up(), true
        if (a === 'x') return onDone(null), true
        return false
      }}
    >
      <div className="fb-path">{listing?.path ?? 'Dieser PC'}</div>
      <div className="fb-actions">
        {listing?.path && (
          <button data-focusable className="btn" onClick={up}>
            ⬑ Nach oben
          </button>
        )}
        {mode === 'dir' && listing?.path && (
          <button data-focusable data-autofocus className="btn primary" onClick={() => onDone(listing.path)}>
            ✓ Diesen Ordner wählen
          </button>
        )}
      </div>
      <div className="fb-list">
        {listing?.entries.length === 0 && <div className="muted">Keine passenden Einträge</div>}
        {listing?.entries.map((e) => (
          <button
            key={e.path}
            data-focusable
            className={`fb-entry ${e.type}`}
            onClick={() => (e.type === 'file' ? onDone(e.path) : void open(e.path))}
          >
            <span className="fb-icon">{e.type === 'drive' ? '🖴' : e.type === 'dir' ? '📁' : mode === 'image' ? '🖼' : '🎮'}</span>
            {e.name}
          </button>
        ))}
      </div>
      <Hints
        className="small"
        items={[
          { action: 'a', label: 'Öffnen / Wählen' },
          { action: 'b', label: 'Nach oben' },
          { action: 'x', label: 'Abbrechen' }
        ]}
      />
    </Modal>
  )
}
