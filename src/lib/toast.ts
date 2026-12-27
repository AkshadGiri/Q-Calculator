import { createStore } from './store'

export type Toast = { id: number; text: string; action?: { label: string; run: () => void } }
export const toasts = createStore({ list: [] as Toast[] })
let id = 0
export const dismiss = (t: number) => toasts.set(({ list }) => ({ list: list.filter((x) => x.id !== t) }))
export function toast(text: string, action?: Toast['action']) {
  const t = { id: ++id, text, action }
  toasts.set(({ list }) => ({ list: [...list.slice(-2), t] }))
  setTimeout(() => dismiss(t.id), action ? 6000 : 2600)
}
