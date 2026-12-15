import { createContext, useContext } from 'react'

export interface KeyboardRequest {
  title: string
  initial?: string
  secret?: boolean
}

export interface UiApi {
  /** Bildschirmtastatur öffnen. null = abgebrochen. */
  prompt(req: KeyboardRequest): Promise<string | null>
  /** Datei-/Ordnerauswahl öffnen. null = abgebrochen. */
  pickPath(mode: 'dir' | 'exe' | 'image', title: string): Promise<string | null>
  confirm(text: string, confirmLabel?: string): Promise<boolean>
  toast(text: string): void
  /** Startet ein Spiel; schlägt der Start fehl, erscheint die Fehlermeldung als Hinweis. */
  launch(id: string): Promise<boolean>
  /** Fragt nach und installiert ein heruntergeladenes Update (Launcher startet neu). */
  installUpdate(): Promise<void>
}

export const UiContext = createContext<UiApi>(null as unknown as UiApi)

export function useUi(): UiApi {
  return useContext(UiContext)
}
