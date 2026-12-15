import { useEffect, useState } from 'react'
import type { Game, Settings as SettingsData } from '../../../shared/types'
import { Hints } from '../components/Hints'
import { useInput } from '../input/bus'
import { focusFirst } from '../input/focus'
import { useUi } from '../ui'
import { describeUpdate, useUpdateState } from '../update'

interface Props {
  games: Game[]
  onBack: () => void
  onOpenGame: (g: Game) => void
}

export function Settings({ games, onBack, onOpenGame }: Props): React.JSX.Element {
  const ui = useUi()
  const [s, setS] = useState<SettingsData | null>(null)
  const [packaged, setPackaged] = useState(true)
  const update = useUpdateState()

  useEffect(() => {
    void window.api.getSettings().then(setS)
    void window.api.isPackaged().then(setPackaged)
  }, [])
  useEffect(() => {
    if (!s) return
    const t = requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) focusFirst()
    })
    return () => cancelAnimationFrame(t)
  }, [s])

  useInput((a) => (a === 'b' ? (onBack(), true) : false))

  if (!s) return <div className="page settings" />

  const save = async (patch: Partial<SettingsData>): Promise<void> => setS(await window.api.setSettings(patch))
  const refresh = async (): Promise<void> => setS(await window.api.getSettings())

  const addPath = async (): Promise<void> => {
    const dir = await ui.pickPath('dir', 'Spiele-Ordner wählen (jeder Unterordner = ein Spiel)')
    if (dir && !s.customPaths.includes(dir)) {
      await save({ customPaths: [...s.customPaths, dir] })
      ui.toast('Ordner hinzugefügt – Spiele werden gesucht …')
    }
  }

  const addManual = async (): Promise<void> => {
    const exe = await ui.pickPath('exe', 'Programm des Spiels wählen (.exe)')
    if (!exe) return
    const guess = exe.split('\\').slice(-2, -1)[0] || exe.split('\\').pop()!.replace(/\.\w+$/, '')
    const name = await ui.prompt({ title: 'Name des Spiels', initial: guess })
    if (!name?.trim()) return
    const args = await ui.prompt({ title: 'Startparameter (optional, Fertig = keine)', initial: '' })
    await window.api.addManualGame({ name: name.trim(), exe, args: args ?? '' })
    await refresh()
    ui.toast(`„${name.trim()}“ hinzugefügt`)
  }

  const editKey = async (): Promise<void> => {
    const key = await ui.prompt({ title: 'SteamGridDB-API-Key (Strg+V zum Einfügen)', initial: s.steamGridDbKey, secret: true })
    if (key !== null) {
      await save({ steamGridDbKey: key.trim() })
      ui.toast(key.trim() ? 'Key gespeichert – fehlende Cover werden geladen' : 'Key entfernt')
    }
  }

  const hidden = games.filter((g) => g.hidden)
  const manual = games.filter((g) => g.source === 'manual')

  return (
    <div className="page settings">
      <div className="settings-scroll">
        <h1 className="page-title">Einstellungen</h1>

        <section className="card">
          <h3>Eigene Spiele-Ordner</h3>
          <p className="muted">Jeder Unterordner wird als Spiel erkannt; neue Ordner erscheinen automatisch.</p>
          {s.customPaths.map((p) => (
            <div className="setting-row" key={p}>
              <span className="path">{p}</span>
              <button data-focusable className="btn small danger" onClick={() => save({ customPaths: s.customPaths.filter((x) => x !== p) })}>
                Entfernen
              </button>
            </div>
          ))}
          <button data-focusable data-autofocus className="btn" onClick={addPath}>
            ＋ Ordner hinzufügen
          </button>
        </section>

        <section className="card">
          <h3>Manuell hinzugefügte Spiele</h3>
          {manual.map((g) => (
            <div className="setting-row" key={g.id}>
              <span>{g.name}</span>
              <button data-focusable className="btn small" onClick={() => onOpenGame(g)}>
                Öffnen
              </button>
            </div>
          ))}
          <button data-focusable className="btn" onClick={addManual}>
            ＋ Spiel hinzufügen
          </button>
        </section>

        <section className="card">
          <h3>Cover-Bilder (SteamGridDB)</h3>
          <p className="muted">
            Fehlende Cover werden von steamgriddb.com geladen. Kostenlosen Key unter steamgriddb.com → Profil → Preferences → API erstellen.
          </p>
          <div className="setting-row">
            <span>{s.steamGridDbKey ? '••••••••' + s.steamGridDbKey.slice(-4) : 'Kein Key eingetragen'}</span>
            <button data-focusable className="btn small" onClick={editKey}>
              {s.steamGridDbKey ? 'Ändern' : 'Eintragen'}
            </button>
          </div>
        </section>

        <section className="card">
          <h3>Start</h3>
          <div className="setting-row">
            <span>
              Beim Anmelden automatisch starten
              {!packaged && <span className="muted"> (wirkt nur in der installierten Version)</span>}
            </span>
            <button data-focusable className={`toggle ${s.autostart ? 'on' : ''}`} onClick={() => save({ autostart: !s.autostart })}>
              {s.autostart ? 'An' : 'Aus'}
            </button>
          </div>
          <div className="setting-row">
            <span>
              Rückkehr-Kombination
              <span className="muted"> – während eines Spiels Select + Start 1 Sekunde halten, um den Launcher zu öffnen</span>
            </span>
            <button data-focusable className={`toggle ${s.returnCombo ? 'on' : ''}`} onClick={() => save({ returnCombo: !s.returnCombo })}>
              {s.returnCombo ? 'An' : 'Aus'}
            </button>
          </div>
        </section>

        <section className="card">
          <h3>Updates</h3>
          <p className="muted">
            Neue Versionen werden automatisch geladen und beim nächsten Beenden installiert.
          </p>
          <div className="setting-row">
            <span>
              Version {update?.current || '–'}
              {update && update.status !== 'idle' && <span className="muted"> · {describeUpdate(update)}</span>}
            </span>
            {update?.status === 'ready' ? (
              <button data-focusable className="btn small primary" onClick={() => ui.installUpdate()}>
                Jetzt installieren
              </button>
            ) : (
              <button
                data-focusable
                className="btn small"
                disabled={update?.status === 'checking' || update?.status === 'downloading'}
                onClick={() => window.api.checkForUpdates()}
              >
                Nach Updates suchen
              </button>
            )}
          </div>
        </section>

        <section className="card">
          <h3>Ausgeblendete Spiele</h3>
          {hidden.length === 0 && <p className="muted">Keine</p>}
          {hidden.map((g) => (
            <div className="setting-row" key={g.id}>
              <span>{g.name}</span>
              <button data-focusable className="btn small" onClick={() => window.api.updateGame(g.id, { hidden: false })}>
                Wieder anzeigen
              </button>
            </div>
          ))}
        </section>
      </div>
      <Hints
        items={[
          { action: 'a', label: 'Auswählen' },
          { action: 'b', label: 'Zurück' }
        ]}
      />
    </div>
  )
}
