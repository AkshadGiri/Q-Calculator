import { useSyncExternalStore } from 'react'

export type Store<T> = { get: () => T; set: (patch: Partial<T> | ((s: T) => Partial<T>)) => void; subscribe: (f: () => void) => () => void }

/** A small shared store. With a key, its state is kept in localStorage. */
export function createStore<T extends object>(initial: T, key?: string): Store<T> {
  let state = initial
  if (key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (saved && typeof saved === 'object') state = { ...initial, ...saved }
    } catch { /* unreadable storage falls back to defaults */ }
  }
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
      if (key) try { localStorage.setItem(key, JSON.stringify(state)) } catch { /* storage full or blocked */ }
      listeners.forEach((f) => f())
    },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
  }
}

export const useStore = <T extends object, S>(store: Store<T>, pick: (s: T) => S): S =>
  useSyncExternalStore(store.subscribe, () => pick(store.get()))
