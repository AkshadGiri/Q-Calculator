import { evaluate, type Ans, type Angle } from './evaluate'

export type Request = { id: number; src: string; angle: Angle; ans?: Ans }

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const start = performance.now()
  const result = evaluate(data.src, data)
  self.postMessage({ id: data.id, result, ms: performance.now() - start })
}
