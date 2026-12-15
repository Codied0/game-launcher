import { createRoot } from 'react-dom/client'
import type { LauncherApi } from '../../shared/types'
import { App } from './App'
import { startInput } from './input/gamepad'
import './styles.css'

declare global {
  interface Window {
    api: LauncherApi
  }
}

startInput()
createRoot(document.getElementById('root')!).render(<App />)
