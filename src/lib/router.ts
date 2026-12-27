import { useSyncExternalStore } from 'react'

export const TOOL_IDS = ['calculator', 'graphing', 'mathematics', 'quantum', 'physics', 'engineering', 'financial', 'developer', 'units'] as const
export type ToolId = (typeof TOOL_IDS)[number]
export type Route = 'home' | ToolId
const read = (): Route => { const h = location.hash.replace(/^#\/?/, ''); return TOOL_IDS.find((t) => t === h) ?? 'home' }
export const hrefFor = (r: Route) => (r === 'home' ? '#/' : `#/${r}`)
export const go = (r: Route) => { location.hash = hrefFor(r).slice(1) }
export const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, read)
