/** Curve sampling and feature finding for the graphing lab. */
export type F1 = (x: number) => number
export type Pt = [number, number]
export type Feature = { x: number; y: number; kind: 'zero' | 'peak' | 'trough' | 'crossing' | 'y-axis'; curves: number[] }

const real = Number.isFinite

/** Last point on the defined side of a boundary between a defined and an undefined x. */
function edge(f: F1, inside: number, outside: number): Pt {
  for (let i = 0; i < 40; i++) { const m = (inside + outside) / 2; if (real(f(m))) inside = m; else outside = m }
  return [inside, f(inside)]
}
/** True when the jump between two close points survives zooming in, so the curve really is broken there. */
export function isBreak(f: F1, a: number, b: number): boolean {
  let [ya, yb] = [f(a), f(b)]
  const start = Math.abs(yb - ya)
  for (let i = 0; i < 44; i++) {
    const m = (a + b) / 2, ym = f(m)
    if (m === a || m === b) break
    if (!real(ym)) return true
    if (Math.abs(ym - ya) > Math.abs(yb - ym)) { b = m; yb = ym } else { a = m; ya = ym }
  }
  return Math.abs(yb - ya) > start * 0.25
}

/** Splits a curve into unbroken runs, so asymptotes and jumps are never joined by a false line. */
export function trace(f: F1, x0: number, x1: number, steps: number, height: number): Pt[][] {
  const runs: Pt[][] = []
  let run: Pt[] = []
  const end = () => { if (run.length > 1) runs.push(run); run = [] }
  let px = x0, py = f(x0)
  if (real(py)) run.push([px, py])
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps, y = f(x)
    if (real(y) && real(py)) {
      if (Math.abs(y - py) > height * 0.2 && isBreak(f, px, x)) {
        // Run each side out toward the break so the curve visibly leaves the view.
        if (Math.sign(y) !== Math.sign(py) && Math.abs(y - py) > height) { run.push([px, py + Math.sign(py) * height * 4]); end(); run.push([x, y + Math.sign(y) * height * 4]) } else end()
      }
      run.push([x, y])
    } else if (real(y)) { run.push(edge(f, x, px), [x, y]) }
    else if (real(py)) { run.push(edge(f, px, x)); end() }
    px = x; py = y
  }
  end()
  return runs
}

export function bisect(f: F1, a: number, b: number): number {
  let ya = f(a)
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2, y = f(m); if (y === 0) return m; if (Math.sign(y) === Math.sign(ya)) { a = m; ya = y } else b = m }
  return (a + b) / 2
}
export function zeros(f: F1, x0: number, x1: number, steps = 800): number[] {
  const out: number[] = []
  const push = (x: number) => { if (!out.some((o) => Math.abs(o - x) < (x1 - x0) * 1e-7)) out.push(x) }
  let px = x0, py = f(x0)
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps, y = f(x)
    if (py === 0) push(px)
    else if (real(y) && real(py) && y !== 0 && Math.sign(y) !== Math.sign(py) && !isBreak(f, px, x)) push(bisect(f, px, x))
    px = x; py = y
  }
  if (py === 0) push(px)
  return out.length > 60 ? [] : out
}
export function extrema(f: F1, x0: number, x1: number, steps = 800): { x: number; y: number; kind: 'peak' | 'trough' }[] {
  const out: { x: number; y: number; kind: 'peak' | 'trough' }[] = []
  const h = (x1 - x0) / steps
  let [a, b] = [f(x0), f(x0 + h)]
  for (let i = 2; i <= steps; i++) {
    const c = f(x0 + h * i)
    const peak = b > a && b >= c, trough = b < a && b <= c
    if (real(a) && real(b) && real(c) && (peak || trough) && Math.abs(b - a) + Math.abs(b - c) > 1e-12 * (1 + Math.abs(b))) {
      const s = peak ? 1 : -1, g = 0.6180339887498949
      let [l, r] = [x0 + h * (i - 2), x0 + h * i]
      for (let k = 0; k < 60; k++) { const m = r - g * (r - l), n = l + g * (r - l); if (s * f(m) > s * f(n)) r = n; else l = m }
      const x = (l + r) / 2
      // A pole also looks like a turning point, but its height runs away on zooming in.
      if (Math.abs(f(x)) < 50 * (1 + Math.abs(b)) && !isBreak(f, x - h * 1e-3, x + h * 1e-3 * 0.7)) out.push({ x, y: f(x), kind: peak ? 'peak' : 'trough' })
    }
    a = b; b = c
  }
  return out.length > 60 ? [] : out
}
export function features(curves: { id: number; f: F1 }[], x0: number, x1: number): Feature[] {
  const out: Feature[] = []
  // Rounds away the last few noisy digits, so a zero at 1e-17 reads as 0.
  const tidy = (v: number) => (Math.abs(v) < (x1 - x0) * 1e-9 ? 0 : v)
  curves.forEach(({ id, f }, i) => {
    zeros(f, x0, x1).forEach((x) => out.push({ x: tidy(x), y: 0, kind: 'zero', curves: [id] }))
    extrema(f, x0, x1).forEach((e) => out.push({ x: tidy(e.x), y: tidy(e.y), kind: e.kind, curves: [id] }))
    if (x0 <= 0 && x1 >= 0 && real(f(0))) out.push({ x: 0, y: f(0), kind: 'y-axis', curves: [id] })
    curves.slice(i + 1).forEach((g) => zeros((x) => f(x) - g.f(x), x0, x1).forEach((x) => out.push({ x: tidy(x), y: tidy(f(x)), kind: 'crossing', curves: [id, g.id] })))
  })
  return out
}
/** Round tick spacing: 1, 2 or 5 times a power of ten. */
export function tickStep(span: number, target: number): number {
  const raw = span / target, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}
