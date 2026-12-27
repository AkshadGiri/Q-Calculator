import { MathError } from '../engine/parser'
import { identify } from './patterns'
import * as S from './symbolic'

export type LabRequest =
  | { op: 'simplify' | 'expand' | 'factor'; src: string }
  | { op: 'solve' | 'integrate'; src: string; v?: string }
  | { op: 'diff'; src: string; v?: string; order: number }
  | { op: 'definite'; src: string; from: string; to: string }
  | { op: 'limit'; src: string; to: string }
  | { op: 'taylor'; src: string; about: string; order: number }
  | { op: 'identify'; src: string }

function run(r: LabRequest) {
  switch (r.op) {
    case 'simplify': case 'expand': case 'factor': return S.rewrite(r.op, r.src)
    case 'solve': return S.solve(r.src, r.v)
    case 'integrate': return S.integrate(r.src, r.v)
    case 'diff': return S.differentiate(r.src, r.v, r.order)
    case 'definite': return S.definite(r.src, r.from, r.to)
    case 'limit': return S.limit(r.src, r.to)
    case 'taylor': return S.taylor(r.src, r.about, r.order)
    case 'identify': return identify(r.src)
  }
}
self.onmessage = ({ data: { id, req } }: MessageEvent<{ id: number; req: LabRequest }>) => {
  const start = performance.now()
  const done = (r: object) => self.postMessage({ id, ms: performance.now() - start, ...r })
  try { done({ value: run(req) }) } catch (e) { done({ error: e instanceof MathError ? e.message : 'That couldn’t be computed' }) }
}
