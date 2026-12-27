import { useEffect, useMemo, useRef } from 'react'
import { compile, variablesIn } from '../engine/compile'
import { MathError, parse } from '../engine/parser'
import { toTex } from '../engine/tex'
import { motionReduced, settings } from '../lib/settings'
import { useStore } from '../lib/store'
import { Notation } from '../calculator/Notation'
import { attempt, Field, pretty, Problem, Slider, useSaved } from './ui'

const N = 56
const EXAMPLES = ['sin(x)*cos(y)', '(x^2-y^2)/6', 'exp(-(x^2+y^2)/4)*4', 'sin(sqrt(x^2+y^2))*2', 'abs(x)-abs(y)']

export function Surface() {
  const [src, setSrc] = useSaved('surface', EXAMPLES[3])
  const [size, setSize] = useSaved('surface-size', 6)
  const theme = useStore(settings, (s) => s.theme)
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<ReturnType<typeof createSurface> | null>(null)
  const read = useMemo(() => attempt(() => {
    const node = parse(src.replace(/^\s*(z|f\(x,\s*y\))\s*=/i, ''), ['x', 'y'])
    variablesIn(node)
    const f = compile(node, ['x', 'y'])
    const z = new Float64Array((N + 1) ** 2)
    let [lo, hi] = [Infinity, -Infinity]
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const v = f([(i / N * 2 - 1) * size, (j / N * 2 - 1) * size]); z[i * (N + 1) + j] = v; if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v) } }
    if (lo > hi) throw new MathError('This has no real values in this range')
    return { node, z, lo, hi }
  }), [src, size])
  useEffect(() => { const s = (api.current = createSurface(canvas.current!)); return s.destroy }, [])
  useEffect(() => { if (read.value) api.current!.set(read.value.z, read.value.lo, read.value.hi, size) }, [read, size])
  useEffect(() => { api.current!.repaint() }, [theme])
  return (
    <div className="graph">
      <aside className="panel graph-side" aria-label="Surface">
        <Field label="Height z, in x and y" math value={src} onChange={setSrc} error={read.error} />
        {read.value && <div className="fn-note"><Notation tex={`z=${toTex(read.value.node)}`} plain="" /></div>}
        <Slider label="Range" min={1} max={20} step={1} value={size} onChange={setSize} show={`±${size}`} />
        {read.value && <p className="field-hint">Heights run from {pretty(read.value.lo, 5)} to {pretty(read.value.hi, 5)}. The vertical scale is stretched to fit.</p>}
        <div className="examples" role="group" aria-label="Examples">{EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setSrc(e)}>{e}</button>)}</div>
      </aside>
      <div className="plot">
        <canvas ref={canvas} tabIndex={0} role="img" aria-label="3D surface. Drag or use the arrow keys to turn it. Plus and minus zoom." />
        {read.error && <div className="plot-note"><Problem>Showing the last surface that worked</Problem></div>}
      </div>
    </div>
  )
}

function createSurface(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let w = 0, h = 0, raf = 0, turn = 0.7, tilt = 0.55, zoom = 1, start = 0
  let z: Float64Array | null = null, from: Float64Array | null = null, lo = 0, hi = 1, size = 1
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw) }
  const css = (n: string) => getComputedStyle(canvas).getPropertyValue(n).trim()
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  function draw(now: number) {
    raf = 0
    if (!z || !w) return
    const t = motionReduced() ? 1 : Math.min(1, (now - start) / 600), grow = 1 - (1 - t) ** 3
    const light = css('--scheme') === 'light'
    // One hue, from faint to strong with height.
    const [base, top] = [rgb(light ? '#cfe3ee' : '#17324d'), rgb(light ? '#00617c' : '#8ff0ff')]
    const [st, ct, sp, cp] = [Math.sin(turn), Math.cos(turn), Math.sin(tilt), Math.cos(tilt)]
    const R = Math.min(w, h * 1.25) * 0.3 * zoom, span = hi - lo || 1
    const project = (x: number, y: number, v: number) => { const a = x * ct - y * st, b = x * st + y * ct, d = b * cp - v * sp, k = 4 / (4 + d); return [w / 2 + a * R * k, h / 2 - (b * sp + v * cp) * R * k, d] }
    const height = (i: number) => { const v = ((z![i] - lo) / span - 0.5) * 1.1; const u = from ? from[i] : 0; return Number.isFinite(v) ? (Number.isFinite(u) ? u : 0) * (1 - grow) + v * grow : NaN }
    const hs = z.map((_, i) => height(i))
    ctx.setTransform(Math.min(devicePixelRatio, 2), 0, 0, Math.min(devicePixelRatio, 2), 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = css('--line-2'); ctx.fillStyle = css('--muted'); ctx.lineWidth = 1; ctx.font = `12px ${css('--mono')}`; ctx.textAlign = 'center'
    const floor = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => project(x, y, -0.55))
    ctx.beginPath(); floor.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke()
    const pts: number[][] = []
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) pts.push(project((i / N) * 2 - 1, (j / N) * 2 - 1, hs[i * (N + 1) + j]))
    const quads: [number, number, number][] = []
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, m = (hs[a] + hs[a + 1] + hs[a + N + 1] + hs[a + N + 2]) / 4; if (Number.isFinite(m)) quads.push([a, (pts[a][2] + pts[a + N + 2][2]) / 2, m]) }
    quads.sort((p, q) => q[1] - p[1])
    for (const [a, , m] of quads) {
      const k = Math.max(0, Math.min(1, m / 1.1 + 0.5))
      // Slopes facing the light are brighter, which makes the shape readable.
      const slope = (hs[a + N + 1] - hs[a]) * 6 + (hs[a + 1] - hs[a]) * 4, lit = 1 + Math.max(-0.28, Math.min(0.22, slope * (light ? 0.18 : 0.3)))
      ctx.fillStyle = ctx.strokeStyle = `rgb(${base.map((c, i) => Math.round(Math.min(255, (c + (top[i] - c) * k) * lit))).join(' ')})`
      ctx.beginPath(); [a, a + 1, a + N + 2, a + N + 1].forEach((p, i) => (i ? ctx.lineTo(pts[p][0], pts[p][1]) : ctx.moveTo(pts[p][0], pts[p][1]))); ctx.closePath(); ctx.fill(); ctx.stroke()
    }
    ctx.fillStyle = css('--ink')
    // Label the two edges nearest the viewer, which the surface can't cover.
    for (const [n, x, y] of [['x', 1.16, 0], ['y', 0, 1.16]] as const) { const a = project(x, y, -0.55), b = project(-x, -y, -0.55), near = a[2] < b[2], p = near ? a : b; ctx.fillText(`${n} = ${near ? '' : '−'}${size}`, p[0], p[1] + 6) }
    if (t < 1) ask(); else from = hs
  }
  const fingers = new Map<number, { x: number; y: number }>()
  const rotate = (dx: number, dy: number) => { turn += dx; tilt = Math.max(0.05, Math.min(1.5, tilt + dy)); ask() }
  const scale = (k: number) => { zoom = Math.max(0.4, Math.min(4, zoom * k)); ask() }
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }) })
  canvas.addEventListener('pointermove', (e) => {
    const o = fingers.get(e.pointerId)
    if (!o) return
    const p = { x: e.clientX, y: e.clientY }
    if (fingers.size === 2) { const q = [...fingers].find(([id]) => id !== e.pointerId)![1]; scale(Math.hypot(p.x - q.x, p.y - q.y) / Math.max(1, Math.hypot(o.x - q.x, o.y - q.y))) } else rotate(-(p.x - o.x) * 0.008, (p.y - o.y) * 0.006)
    fingers.set(e.pointerId, p)
  })
  for (const n of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(n, (e) => fingers.delete(e.pointerId))
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); scale(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)) }, { passive: false })
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]
    if (d) { e.preventDefault(); rotate(d[0], d[1]) } else if ('+='.includes(e.key)) scale(1.15); else if (e.key === '-') scale(1 / 1.15)
  })
  const obs = new ResizeObserver(([e]) => { w = e.contentRect.width; h = e.contentRect.height; const d = Math.min(devicePixelRatio, 2); canvas.width = w * d; canvas.height = h * d; ask() })
  obs.observe(canvas)
  return { set(next: Float64Array, a: number, b: number, s: number) { z = next; lo = a; hi = b; size = s; start = performance.now(); ask() }, repaint: ask, destroy() { cancelAnimationFrame(raf); obs.disconnect() } }
}
