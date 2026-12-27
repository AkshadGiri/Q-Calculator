import { evaluate, type Angle, type Ans } from './evaluate'

self.onmessage = ({ data: { id, req } }: MessageEvent<{ id: number; req: { src: string; angle: Angle; ans?: Ans } }>) => {
  const start = performance.now()
  const value = evaluate(req.src, req)
  self.postMessage({ id, value, ms: performance.now() - start })
}
