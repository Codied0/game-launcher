import type { Action } from '../input/bus'
import { KEY_LABELS } from '../input/gamepad'
import type { InputMode } from '../input/mode'

const FACE: Partial<Record<Action, { letter: string; color: string }>> = {
  a: { letter: 'A', color: '#6fd35b' },
  b: { letter: 'B', color: '#ff5c5c' },
  x: { letter: 'X', color: '#4ba6ff' },
  y: { letter: 'Y', color: '#ffc933' }
}

/** Controller-Taste im Xbox-Stil (dunkle Taste, farbiger Buchstabe). */
export function PadGlyph({ action, size = 30 }: { action: Action; size?: number }): React.JSX.Element | null {
  const face = FACE[action]
  if (face) {
    return (
      <svg className="glyph" width={size} height={size} viewBox="0 0 32 32" aria-label={face.letter}>
        <defs>
          <radialGradient id={`g-${action}`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#3b404b" />
            <stop offset="100%" stopColor="#1c1f26" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="16" r="15" fill={`url(#g-${action})`} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <text x="16" y="21.5" textAnchor="middle" fontSize="15" fontWeight="700" fill={face.color} fontFamily="Segoe UI, sans-serif">
          {face.letter}
        </text>
      </svg>
    )
  }
  if (action === 'lb' || action === 'rb') {
    const label = action.toUpperCase()
    const d =
      action === 'lb'
        ? 'M3 24 L3 13 Q3 6 12 5 L36 4 Q41 4 41 9 L41 24 Q41 27 38 27 L6 27 Q3 27 3 24 Z'
        : 'M41 24 L41 13 Q41 6 32 5 L8 4 Q3 4 3 9 L3 24 Q3 27 6 27 L38 27 Q41 27 41 24 Z'
    return (
      <svg className="glyph" width={size * 1.4} height={size} viewBox="0 0 44 32" aria-label={label}>
        <path d={d} fill="#262a33" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        <text x="22" y="21" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#e6e9f0" fontFamily="Segoe UI, sans-serif">
          {label}
        </text>
      </svg>
    )
  }
  if (action === 'start' || action === 'select') {
    return (
      <svg className="glyph" width={size} height={size} viewBox="0 0 32 32" aria-label={action === 'start' ? 'Menü' : 'Ansicht'}>
        <circle cx="16" cy="16" r="15" fill="#262a33" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        {action === 'start' ? (
          <g stroke="#e6e9f0" strokeWidth="2" strokeLinecap="round">
            <line x1="10" y1="11.5" x2="22" y2="11.5" />
            <line x1="10" y1="16" x2="22" y2="16" />
            <line x1="10" y1="20.5" x2="22" y2="20.5" />
          </g>
        ) : (
          <g stroke="#e6e9f0" strokeWidth="1.8" fill="none">
            <rect x="9" y="9" width="10" height="9" rx="1.5" />
            <rect x="13" y="14" width="10" height="9" rx="1.5" fill="#262a33" />
          </g>
        )}
      </svg>
    )
  }
  return null
}

/** Taste auf der Tastatur. */
export function KeyGlyph({ label }: { label: string }): React.JSX.Element {
  return <kbd className="keycap">{label}</kbd>
}

export function Glyph({ action, mode }: { action: Action; mode: InputMode }): React.JSX.Element | null {
  if (mode === 'keyboard') {
    const label = KEY_LABELS[action]
    return label ? <KeyGlyph label={label} /> : null
  }
  return <PadGlyph action={action} />
}
