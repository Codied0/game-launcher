import { createRoot } from 'react-dom/client'
import type { LauncherApi } from '../../shared/types'
import { App } from './App'
import { startInput } from './input/gamepad'
import { setInputMode } from './input/mode'
import './styles.css'

declare global {
  interface Window {
    api: LauncherApi
  }
}

startInput()
// ?input=keyboard|mouse ist nur für Diagnose-Screenshots gedacht
const forced = new URLSearchParams(location.search).get('input')
if (forced === 'keyboard' || forced === 'mouse') setInputMode(forced)
createRoot(document.getElementById('root')!).render(<App />)
