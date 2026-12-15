import { useEffect, useState } from 'react'
import type { UpdateState } from '../../shared/types'

/** Aktueller Update-Status, live aus dem Hauptprozess. */
export function useUpdateState(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null)
  useEffect(() => {
    void window.api.getUpdateState().then(setState)
    return window.api.onUpdateState(setState)
  }, [])
  return state
}

export function describeUpdate(s: UpdateState | null): string {
  if (!s) return ''
  switch (s.status) {
    case 'checking':
      return 'Suche nach Updates …'
    case 'none':
      return 'Du hast die neueste Version.'
    case 'downloading':
      return `Version ${s.version ?? ''} wird geladen … ${s.progress ?? 0} %`
    case 'ready':
      return `Version ${s.version} ist bereit zur Installation.`
    case 'error':
      return `Update-Prüfung fehlgeschlagen: ${s.error ?? 'unbekannter Fehler'}`
    default:
      return ''
  }
}
