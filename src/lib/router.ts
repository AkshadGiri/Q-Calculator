import { useSyncExternalStore } from 'react'

export type Route = 'home' | 'calculator'
const read = (): Route => (location.hash.replace(/^#\/?/, '') === 'calculator' ? 'calculator' : 'home')
export const hrefFor = (r: Route) => (r === 'home' ? '#/' : `#/${r}`)
export const go = (r: Route) => { location.hash = hrefFor(r).slice(1) }
export const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, read)
