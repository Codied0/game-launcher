import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Game, RunningState } from '../../shared/types'
import { Confirm } from './components/Confirm'
import { FileBrowser } from './components/FileBrowser'
import { OnScreenKeyboard } from './components/OnScreenKeyboard'
import { RunningOverlay } from './components/RunningOverlay'
import { SystemMenu } from './components/SystemMenu'
import { TopBar } from './components/TopBar'
import { useInput } from './input/bus'
import { GameDetail } from './pages/GameDetail'
import { Home } from './pages/Home'
import { Settings } from './pages/Settings'
import { UiContext, type KeyboardRequest, type UiApi } from './ui'
import { useUpdateState } from './update'

type Page = { name: 'home' } | { name: 'detail'; id: string; from: 'home' | 'settings' } | { name: 'settings' }

interface Pending<T, R> {
  req: T
  resolve: (r: R) => void
}

export function App(): React.JSX.Element {
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  // ?page=settings ist nur für Diagnose-Screenshots gedacht
  const [page, setPage] = useState<Page>(
    new URLSearchParams(location.search).get('page') === 'settings' ? { name: 'settings' } : { name: 'home' }
  )
  const [running, setRunning] = useState<RunningState | null>(null)
  const [showRunning, setShowRunning] = useState(false)
  const [menu, setMenu] = useState(false)
  const [background, setBackground] = useState<string | undefined>()
  const [keyboard, setKeyboard] = useState<Pending<KeyboardRequest, string | null> | null>(null)
  const [picker, setPicker] = useState<Pending<{ mode: 'dir' | 'exe' | 'image'; title: string }, string | null> | null>(null)
  const [confirm, setConfirm] = useState<Pending<{ text: string; label: string }, boolean> | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>(0)

  useEffect(() => {
    void window.api.getGames().then((g) => {
      setGames(g)
      if (g.length) setLoading(false)
    })
    void window.api.getRunning().then(setRunning)
    const offGames = window.api.onGamesUpdated((g) => {
      setGames(g)
      setLoading(false)
    })
    let runningId: string | undefined
    const offRun = window.api.onRunningChanged((r) => {
      // Overlay nur bei einem neuen Spiel automatisch zeigen, nicht bei jedem Status-Update
      if (r?.id !== runningId) setShowRunning(!!r)
      runningId = r?.id
      setRunning(r)
    })
    // Spätestens nach einigen Sekunden "Keine Spiele" statt "Suche …" anzeigen
    const t = setTimeout(() => setLoading(false), 6000)
    return () => {
      offGames()
      offRun()
      clearTimeout(t)
    }
  }, [])

  const showToast = useCallback((text: string, ms: number) => {
    setToast(text)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), ms)
  }, [])

  const update = useUpdateState()
  const runningRef = useRef(running)
  runningRef.current = running

  const ui = useMemo<UiApi>(
    () => ({
      installUpdate: async () => {
        const r = runningRef.current
        const text = r
          ? `Update installieren? Der Launcher startet neu. „${r.name}“ läuft weiter, wird danach aber nicht mehr überwacht.`
          : 'Update jetzt installieren? Der Launcher startet danach automatisch neu.'
        if (await new Promise<boolean>((resolve) => setConfirm({ req: { text, label: 'Installieren' }, resolve }))) {
          void window.api.installUpdate()
        }
      },
      prompt: (req) => new Promise((resolve) => setKeyboard({ req, resolve })),
      pickPath: (mode, title) => new Promise((resolve) => setPicker({ req: { mode, title }, resolve })),
      confirm: (text, label = 'OK') => new Promise((resolve) => setConfirm({ req: { text, label }, resolve })),
      toast: (text) => showToast(text, 3000),
      launch: async (id) => {
        const res = await window.api.launch(id)
        if (!res.ok) showToast(`⚠ ${res.error}`, 6000)
        return res.ok
      }
    }),
    [showToast]
  )

  // Einmal Bescheid geben, sobald ein Update bereitliegt
  const announced = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (update?.status === 'ready' && announced.current !== update.version) {
      announced.current = update.version
      ui.toast(`Update ${update.version} ist bereit – installieren über das Menü`)
    }
  }, [update, ui])

  // Globale Tasten (unterste Ebene)
  useInput((a) => {
    if (a === 'start') return setMenu(true), true
    if (a === 'select' && running) return setShowRunning(true), true
    return false
  })

  const openGame = useCallback((g: Game) => setPage((p) => ({ name: 'detail', id: g.id, from: p.name === 'settings' ? 'settings' : 'home' })), [])
  const bg = useCallback((url: string | undefined) => setBackground(url), [])
  const detailGame = page.name === 'detail' ? games.find((g) => g.id === page.id) : undefined

  useEffect(() => {
    if (page.name === 'detail' && !detailGame && !loading) setPage({ name: 'home' })
  }, [page, detailGame, loading])

  return (
    <UiContext.Provider value={ui}>
      <div className="bg" style={{ backgroundImage: background ? `url("${background}")` : undefined }} />
      <div className="bg-shade" />
      <TopBar
        running={running}
        canGoBack={page.name !== 'home'}
        updateVersion={update?.status === 'ready' ? update.version : undefined}
        onRunningClick={() => setShowRunning(true)}
        onUpdateClick={() => void ui.installUpdate()}
      />

      {page.name === 'home' && (
        <Home games={games} loading={loading} onOpen={openGame} onBackground={bg} onSettings={() => setPage({ name: 'settings' })} />
      )}
      {page.name === 'detail' && detailGame && (
        <GameDetail
          key={detailGame.id}
          game={detailGame}
          running={running}
          onBack={() => setPage(page.from === 'settings' ? { name: 'settings' } : { name: 'home' })}
          onBackground={bg}
        />
      )}
      {page.name === 'settings' && <Settings games={games} onBack={() => setPage({ name: 'home' })} onOpenGame={openGame} />}

      {menu && <SystemMenu onClose={() => setMenu(false)} onSettings={() => setPage({ name: 'settings' })} />}
      {running && showRunning && <RunningOverlay running={running} onClose={() => setShowRunning(false)} />}
      {picker && (
        <FileBrowser
          mode={picker.req.mode}
          title={picker.req.title}
          onDone={(p) => {
            setPicker(null)
            picker.resolve(p)
          }}
        />
      )}
      {keyboard && (
        <OnScreenKeyboard
          title={keyboard.req.title}
          initial={keyboard.req.initial}
          secret={keyboard.req.secret}
          onDone={(v) => {
            setKeyboard(null)
            keyboard.resolve(v)
          }}
        />
      )}
      {confirm && (
        <Confirm
          text={confirm.req.text}
          confirmLabel={confirm.req.label}
          onDone={(ok) => {
            setConfirm(null)
            confirm.resolve(ok)
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </UiContext.Provider>
  )
}
