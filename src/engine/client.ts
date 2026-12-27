/** Runs heavy maths off the main thread, so no input can freeze the page. */
import type { Angle, Ans, EvalResult } from './evaluate'

export type Reply<T> = { value: T; ms: number } | { error: string; ms: number }
type Job = { id: number; req: unknown; resolve: (r: Reply<never>) => void }

/** A one-at-a-time queue around a worker. A job that overruns is stopped and the worker replaced. */
export function createClient(make: () => Worker, limit: number) {
  let worker: Worker | null = null
  let active: Job | null = null
  let timer = 0
  let nextId = 1
  const queue: Job[] = []
  const finish = (r: Reply<unknown>) => { clearTimeout(timer); const job = active; active = null; job?.resolve(r as Reply<never>); pump() }
  const stop = (error: string) => { worker?.terminate(); worker = null; finish({ error, ms: limit }) }
  function pump() {
    if (active || !queue.length) return
    active = queue.shift()!
    if (!worker) {
      worker = make()
      worker.onmessage = ({ data }: MessageEvent<Reply<unknown> & { id: number }>) => { if (active?.id === data.id) finish(data) }
      worker.onerror = () => stop('Something went wrong while computing that')
    }
    worker.postMessage({ id: active.id, req: active.req })
    timer = window.setTimeout(() => stop('This takes too long to compute here'), limit)
  }
  return <T,>(req: unknown): Promise<Reply<T>> => new Promise((resolve) => { queue.push({ id: nextId++, req, resolve: resolve as Job['resolve'] }); pump() })
}

export type Computed = { result: EvalResult; ms: number }
const send = createClient(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), 4000)
export async function compute(src: string, opts: { angle: Angle; ans?: Ans }): Promise<Computed> {
  const r = await send<EvalResult>({ src, ...opts })
  return { ms: r.ms, result: 'error' in r ? { ok: false, message: r.error } : r.value }
}
