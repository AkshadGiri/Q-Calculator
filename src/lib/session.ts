/** The calculation in progress. The home console and the calculator page share it. */
import { compute } from '../engine/client'
import type { Ans, EvalOk, EvalResult } from '../engine/evaluate'
import { settings } from './settings'
import { createStore } from './store'
import { toast } from './toast'

export type Entry = { id: number; src: string; angle: 'rad' | 'deg'; res: EvalOk; ansBefore?: Ans; pinned?: boolean }

export const history = createStore({ entries: [] as Entry[] }, 'qc:history')
export const session = createStore({
  src: '',
  caret: 0,
  /** Bumped when the caret is moved from code, so the input knows to follow. */
  caretRev: 0,
  result: null as EvalResult | null,
  /** True from pressing equals until the next edit. */
  committed: false,
  busy: false,
  ms: null as number | null,
  /** Successful calculations this visit. The quantum core listens to this. */
  pulses: 0,
  ans: history.get().entries[0]?.res.ans as Ans | undefined,
})

let latest = 0
async function run(src: string) {
  const id = ++latest
  const busyTimer = setTimeout(() => id === latest && session.set({ busy: true }), 120)
  const { angle } = settings.get()
  const c = await compute(src, { angle, ans: session.get().ans })
  clearTimeout(busyTimer)
  if (id !== latest) return null
  session.set({ busy: false, ms: c.ms, result: c.result })
  return c.result
}

export function edit(src: string, caret = src.length, moveCaret = false) {
  session.set((s) => ({ src, caret, committed: false, caretRev: s.caretRev + (moveCaret ? 1 : 0) }))
  if (src.trim()) void run(src)
  else { latest++; session.set({ result: null, busy: false }) }
}

const CONTINUES = /^([+\-−*×/÷^!%²³]|\s*mod\b)/
/** Adds text at the caret. After a result, operators carry on from the answer and anything else starts afresh. */
export function insert(text: string, selection?: [number, number]) {
  const s = session.get()
  if (s.committed || !s.src) {
    const continues = CONTINUES.test(text) && !(text === '-' && !s.committed) && s.ans && (s.committed ? s.result?.ok : true)
    const next = continues ? `ans${text}` : text
    return edit(next, next.length, true)
  }
  const [a, b] = selection ?? [s.caret, s.caret]
  edit(s.src.slice(0, a) + text + s.src.slice(b), a + text.length, true)
}
export function backspace() {
  const s = session.get()
  if (s.committed) return edit('')
  const before = s.src.slice(0, s.caret)
  // A function name and its bracket were entered with one key, so they go with one key.
  const cut = /([a-z]+\d*\(|ans|\s?mod\s?)$/i.exec(before)?.[0].length ?? 1
  const at = Math.max(0, before.length - cut)
  edit(s.src.slice(0, at) + s.src.slice(s.caret), at, true)
}

export async function commit() {
  const { src, committed, ans } = session.get()
  if (!src.trim() || committed) return
  const angle = settings.get().angle
  const res = await run(src)
  if (!res) return
  session.set({ committed: true })
  if (!res.ok) return
  session.set((s) => ({ ans: res.ans, pulses: s.pulses + 1 }))
  const entry: Entry = { id: Date.now(), src, angle, res, ansBefore: ans }
  history.set(({ entries }) => {
    const kept = [entry, ...entries]
    // Pinned entries never fall off the end.
    return { entries: kept.filter((e, i) => i < 100 || e.pinned) }
  })
}

export function recall(e: Entry) {
  settings.set({ angle: e.angle })
  session.set({ ans: e.ansBefore })
  edit(e.src, e.src.length, true)
}
export const togglePin = (id: number) =>
  history.set(({ entries }) => ({ entries: entries.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)) }))
export const removeEntry = (id: number) => history.set(({ entries }) => ({ entries: entries.filter((e) => e.id !== id) }))
export function clearHistory() {
  const before = history.get().entries
  const kept = before.filter((e) => e.pinned)
  if (kept.length === before.length) return
  history.set({ entries: kept })
  toast(kept.length ? 'History cleared, pinned items kept' : 'History cleared', { label: 'Undo', run: () => history.set({ entries: before }) })
}

// Changing the angle unit changes the answer, so recompute what is on screen.
let angle = settings.get().angle
settings.subscribe(() => {
  const next = settings.get().angle
  if (next === angle) return
  angle = next
  const { src } = session.get()
  if (src.trim()) { session.set({ committed: false }); void run(src) }
})
