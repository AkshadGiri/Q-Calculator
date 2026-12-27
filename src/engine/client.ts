/** Runs the engine off the main thread, so no input can freeze the page. */
import type { Angle, Ans, EvalResult } from './evaluate'
import type { Request } from './worker'

export type Computed = { result: EvalResult; ms: number }
type Job = { req: Request; resolve: (c: Computed) => void }

const TIME_LIMIT = 4000
let worker: Worker | null = null
let active: Job | null = null
let timer = 0
let nextId = 1
const queue: Job[] = []

function start() {
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Computed & { id: number }>) => {
    if (active?.req.id === data.id) finish({ result: data.result, ms: data.ms })
  }
  worker.onerror = () => stop('Something went wrong while computing that')
}
function finish(c: Computed) {
  clearTimeout(timer)
  const job = active
  active = null
  job?.resolve(c)
  pump()
}
function stop(message: string) {
  worker?.terminate()
  worker = null
  finish({ result: { ok: false, message }, ms: TIME_LIMIT })
}
function pump() {
  if (active || !queue.length) return
  active = queue.shift()!
  if (!worker) start()
  worker!.postMessage(active.req)
  timer = window.setTimeout(() => stop('This takes too long to compute here'), TIME_LIMIT)
}

export function compute(src: string, opts: { angle: Angle; ans?: Ans }): Promise<Computed> {
  return new Promise((resolve) => {
    queue.push({ req: { id: nextId++, src, ...opts }, resolve })
    pump()
  })
}
