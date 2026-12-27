import { flushSync } from 'react-dom'
import type { Angle } from '../engine/evaluate'
import { TOOL_IDS, type ToolId } from './router'
import { createStore } from './store'

export type Theme = 'obsidian' | 'ultraviolet' | 'daylight'
export type Mode = 'exact' | 'decimal' | 'high'
export const THEMES: { id: Theme; name: string }[] = [
  { id: 'obsidian', name: 'Obsidian' }, { id: 'ultraviolet', name: 'Ultraviolet' }, { id: 'daylight', name: 'Daylight' },
]
export const MODES: { id: Mode; name: string }[] = [
  { id: 'exact', name: 'Exact' }, { id: 'decimal', name: 'Decimal' }, { id: 'high', name: '50 digits' },
]

export const settings = createStore(
  { theme: 'obsidian' as Theme, simpleMotion: false, angle: 'rad' as Angle, mode: 'exact' as Mode, showHistory: true, showFunctions: true, showNotation: true, navOpen: true, order: [...TOOL_IDS] as ToolId[] },
  'qc:settings',
)

const osReduced = matchMedia('(prefers-reduced-motion: reduce)')
export const motionReduced = () => settings.get().simpleMotion || osReduced.matches

function apply() {
  const s = settings.get()
  const root = document.documentElement
  root.dataset.theme = s.theme
  root.dataset.motion = motionReduced() ? 'simple' : 'full'
}
settings.subscribe(apply)
osReduced.addEventListener('change', apply)
apply()

/** Switches theme with a circular reveal that starts from where the person clicked. */
export function setTheme(theme: Theme, from?: { x: number; y: number }) {
  if (theme === settings.get().theme) return
  const change = () => flushSync(() => settings.set({ theme }))
  if (motionReduced() || !document.startViewTransition) return change()
  const { x, y } = from ?? { x: innerWidth / 2, y: 0 }
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document.startViewTransition(change).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(.3,0,.1,1)', pseudoElement: '::view-transition-new(root)' },
    )
  }, () => {})
}
