import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Notation } from '../calculator/Notation'
import { compile, variablesIn, type Fn } from '../engine/compile'
import { MathError, parse, type Node } from '../engine/parser'
import { toTex } from '../engine/tex'
import { features, tickStep, trace, type Feature } from '../graph/analyze'
import { motionReduced, settings } from '../lib/settings'
import { useStore } from '../lib/store'
import { Icon } from '../shell/icons'
import { Surface } from './Surface'
import { attempt, pretty, Slider, ToolPage, useSaved } from './ui'

const NAMES = 'abcdfghjklmnopqrstuvwxyz'.split('')
type Row = { id: number; src: string; color: number; on: boolean }
type Curve = { row: Row; node: Node; polar: boolean; f: (x: number) => number }
type View = { x: number; y: number; /** Graph units per pixel. */ s: number }
const HOME: View = { x: 0, y: 0, s: 1 / 48 }
const KIND = { zero: 'Zero', peak: 'Peak', trough: 'Trough', crossing: 'Crossing', 'y-axis': 'Meets y-axis' }

function read(row: Row, params: Record<string, number>): { curve: Curve; free: string[] } {
  const m = /^\s*(y|r|f\s*\(\s*x\s*\))\s*=(.*)$/is.exec(row.src)
  const body = m ? m[2] : row.src
  if (body.includes('=')) throw new MathError('Write it as y = something, or r = something in t')
  const polar = m?.[1].toLowerCase() === 'r', main = polar ? 't' : 'x'
  const node = parse(body.replaceAll('θ', 't'), NAMES)
  const free = [...variablesIn(node)].filter((v) => v !== main)
  if (free.includes(polar ? 'x' : 'y')) throw new MathError(polar ? 'After r =, use t for the angle' : 'Use x as the variable. For a surface in x and y, switch to 3D')
  const g: Fn = compile(node, NAMES), env = NAMES.map((n) => params[n] ?? 1), k = NAMES.indexOf(main)
  return { curve: { row, node, polar, f: (x) => { env[k] = x; return g(env) } }, free }
}

export default function Graphing() {
  const [mode, setMode] = useSaved<'2d' | '3d'>('graph-mode', '2d')
  return (
    <ToolPage id="graphing" wide tabs={[{ id: '2d', name: 'Curves' }, { id: '3d', name: 'Surfaces' }]} tab={mode} onTab={setMode}>
      {mode === '2d' ? <Curves /> : <Surface />}
    </ToolPage>
  )
}

function Curves() {
  const [rows, setRows] = useSaved<Row[]>('graph-rows', [{ id: 1, src: 'sin(x)', color: 1, on: true }, { id: 2, src: 'x^2/4 - 1', color: 2, on: true }])
  const [params, setParams] = useSaved<Record<string, number>>('graph-params', {})
  const [full, setFull] = useState(false)
  const [found, setFound] = useState<Feature[]>([])
  const canvas = useRef<HTMLCanvasElement>(null)
  const plot = useRef<ReturnType<typeof createPlot> | null>(null)
  const theme = useStore(settings, (s) => s.theme)

  const parsed = useMemo(() => rows.map((row) => (row.src.trim() ? attempt(() => read(row, params)) : { value: undefined, error: undefined })), [rows, params])
  const free = [...new Set(parsed.flatMap((p) => p.value?.free ?? []))].sort()
  useEffect(() => { const p = (plot.current = createPlot(canvas.current!, setFound)); return p.destroy }, [])
  useEffect(() => { plot.current!.setCurves(parsed.flatMap((p) => (p.value?.curve.row.on ? [p.value.curve] : []))) }, [parsed])
  useEffect(() => { plot.current!.repaint() }, [theme])
  useEffect(() => {
    if (!full) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    addEventListener('keydown', f); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', f); document.body.style.overflow = '' }
  }, [full])

  const patch = (id: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const add = () => setRows((rs) => { const used = new Set(rs.map((r) => r.color)); return [...rs, { id: Date.now(), src: '', color: [1, 2, 3, 4, 5, 6].find((c) => !used.has(c)) ?? 1, on: true }] })
  const save = () => { const a = document.createElement('a'); a.download = 'graph.png'; a.href = plot.current!.image(); a.click() }
  const name = (id: number) => rows.findIndex((r) => r.id === id) + 1

  return (
    <div className="graph" data-full={full}>
      <aside className="panel graph-side" aria-label="Functions">
        <ul className="fn-rows">
          <AnimatePresence initial={false}>
            {rows.map((r, i) => {
              const p = parsed[i]
              return (
                <motion.li key={r.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }}>
                  <div className="fn-row">
                    <button type="button" className="swatch" aria-pressed={r.on} aria-label={`${r.on ? 'Hide' : 'Show'} function ${i + 1}`} style={{ '--c': `var(--c${r.color})` } as React.CSSProperties} onClick={() => patch(r.id, { on: !r.on })}>{i + 1}</button>
                    <input aria-label={`Function ${i + 1}`} aria-invalid={!!p.error || undefined} value={r.src} placeholder="x^2, or r = 1+cos(t)" spellCheck={false} autoCapitalize="off" autoComplete="off" onChange={(e) => patch(r.id, { src: e.target.value })} />
                    <button type="button" className="icon-button" aria-label={`Remove function ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}><Icon name="close" /></button>
                  </div>
                  <div className="fn-note">{p.error ?? (p.value && <Notation tex={`${p.value.curve.polar ? 'r' : 'y'}=${toTex(p.value.curve.node)}`} plain="" />)}</div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
        {rows.length < 6 && <button type="button" className="quiet-button" onClick={add}><Icon name="plus" />Add a function</button>}
        {free.length > 0 && <div className="params"><h2>Sliders</h2>{free.map((k) => <Slider key={k} label={k} min={-10} max={10} step={0.1} value={params[k] ?? 1} onChange={(v) => setParams((p) => ({ ...p, [k]: v }))} />)}</div>}
        <div className="points"><h2>Points in view</h2>
          {found.length ? <ul>{found.slice(0, 40).map((f, i) => <li key={i}><button type="button" onClick={() => plot.current!.show(f)}><span>{KIND[f.kind]}<small>{f.curves.map(name).join(' and ')}</small></span><span className="mono">({pretty(f.x, 6)}, {pretty(f.y, 6)})</span></button></li>)}</ul> : <p className="field-hint">Zeros, peaks and crossings are listed here.</p>}
        </div>
      </aside>
      <div className="plot">
        <canvas ref={canvas} tabIndex={0} role="img" aria-label="Graph. Arrow keys move, plus and minus zoom, zero resets. The points in view are listed beside it." />
        <div className="plot-tools">
          <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => plot.current!.zoom(0.6)}><Icon name="plus" /></button>
          <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => plot.current!.zoom(1 / 0.6)}><Icon name="minus" /></button>
          <button type="button" className="icon-button" aria-label="Reset view" onClick={() => plot.current!.home()}><Icon name="home" /></button>
          <button type="button" className="icon-button" aria-label="Save as image" onClick={save}><Icon name="download" /></button>
          <button type="button" className="icon-button" aria-label={full ? 'Leave full screen' : 'Full screen'} onClick={() => setFull(!full)}><Icon name={full ? 'close' : 'expand'} /></button>
        </div>
      </div>
    </div>
  )
}

/** Everything the canvas does lives outside React, so panning and tracing never re-render the page. */
function createPlot(canvas: HTMLCanvasElement, report: (f: Feature[]) => void) {
  const ctx = canvas.getContext('2d')!
  let w = 0, h = 0, dpr = 1, raf = 0, settle = 0
  let curves: Curve[] = [], feats: Feature[] = []
  let view = { ...HOME }, goal = { ...HOME }
  let mouse: { x: number; y: number } | null = null
  const born = new Map<string, number>()
  const css = (n: string) => getComputedStyle(canvas).getPropertyValue(n).trim()
  const X = (x: number) => (x - view.x) / view.s + w / 2, Y = (y: number) => h / 2 - (y - view.y) / view.s
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw) }
  const search = () => {
    clearTimeout(settle)
    settle = window.setTimeout(() => {
      const [a, b, top] = [goal.x - (w / 2) * goal.s, goal.x + (w / 2) * goal.s, (h / 2) * goal.s]
      feats = features(curves.filter((c) => !c.polar).map((c) => ({ id: c.row.id, f: c.f })), a, b).filter((f) => Math.abs(f.y - goal.y) <= top)
      report(feats); ask()
    }, 160)
  }
  const move = (g: View, now = false) => { goal = { ...g, s: Math.min(1e6, Math.max(1e-10, g.s)) }; if (now || motionReduced()) view = { ...goal }; search(); ask() }
  const zoomAt = (k: number, px = w / 2, py = h / 2, now = false) => {
    const s = Math.min(1e6, Math.max(1e-10, goal.s * k))
    const gx = goal.x + (px - w / 2) * goal.s, gy = goal.y + (h / 2 - py) * goal.s
    move({ x: gx - (px - w / 2) * s, y: gy - (h / 2 - py) * s, s }, now)
  }
  const label = (v: number, step: number) => (Math.abs(v) >= 1e6 || (step < 1e-4 && v) ? v.toExponential(Math.max(0, Math.min(6, Math.floor(Math.log10(Math.abs(v) / step))))) : v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)))).replace('-', '−')

  function draw(now: number) {
    raf = 0
    if (!w || !h) return
    const e = 0.24
    const far = Math.abs(goal.s / view.s - 1) > 1e-3 || Math.hypot(goal.x - view.x, goal.y - view.y) > goal.s * 0.3
    if (far) { view.s *= (goal.s / view.s) ** e; view.x += (goal.x - view.x) * e; view.y += (goal.y - view.y) * e } else view = { ...goal }
    let busy = far
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const [ink, muted, line, line2, surface] = ['--ink', '--muted', '--line', '--line-2', '--surface'].map(css)
    const [x0, x1, y0, y1] = [view.x - (w / 2) * view.s, view.x + (w / 2) * view.s, view.y - (h / 2) * view.s, view.y + (h / 2) * view.s]
    const step = tickStep(90 * view.s, 1), minor = step / 5
    ctx.lineWidth = 1
    ctx.strokeStyle = line
    for (const [st, alpha] of [[minor, 0.35], [step, 1]]) {
      ctx.globalAlpha = alpha; ctx.beginPath()
      for (let v = Math.ceil(x0 / st); v * st <= x1; v++) { const p = Math.round(X(v * st)) + 0.5; ctx.moveTo(p, 0); ctx.lineTo(p, h) }
      for (let v = Math.ceil(y0 / st); v * st <= y1; v++) { const p = Math.round(Y(v * st)) + 0.5; ctx.moveTo(0, p); ctx.lineTo(w, p) }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = muted
    const ax = Math.round(X(0)) + 0.5, ay = Math.round(Y(0)) + 0.5
    ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax, h); ctx.moveTo(0, ay); ctx.lineTo(w, ay); ctx.stroke()

    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'
    for (const c of curves) {
      const key = `${c.row.id}:${c.row.src}`
      if (!born.has(key)) born.set(key, now)
      const t = motionReduced() ? 1 : Math.min(1, (now - born.get(key)!) / 650), p = 1 - (1 - t) ** 3
      if (t < 1) busy = true
      ctx.strokeStyle = css(`--c${c.row.color}`); ctx.lineWidth = 2.4
      ctx.save(); ctx.beginPath()
      if (c.polar) {
        ctx.restore(); ctx.save(); ctx.beginPath()
        const n = 7200, end = 12 * Math.PI * p
        let pen = false
        for (let i = 0; i <= n; i++) { const a = (end * i) / n, r = c.f(a); if (Number.isFinite(r)) { const [px, py] = [X(r * Math.cos(a)), Y(r * Math.sin(a))]; if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true } else pen = false }
        ctx.stroke()
      } else {
        // The curve is revealed left to right. Every point on it is computed, never interpolated.
        ctx.rect(0, 0, w * p, h); ctx.clip(); ctx.beginPath()
        for (const run of trace(c.f, x0, x1, Math.min(2400, Math.ceil(w * 1.5)), h * view.s)) run.forEach(([x, y], i) => { const py = Math.max(-1e5, Math.min(1e5, Y(y))); if (i) ctx.lineTo(X(x), py); else ctx.moveTo(X(x), py) })
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.restore()
    if (!busy) for (const f of feats) { ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 3.5, 0, 7); ctx.fillStyle = surface; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke() }

    ctx.font = `11px ${css('--mono')}`; ctx.fillStyle = muted; ctx.lineWidth = 4; ctx.strokeStyle = surface
    const text = (s: string, x: number, y: number) => { ctx.strokeText(s, x, y); ctx.fillText(s, x, y) }
    ctx.textAlign = 'center'
    for (let v = Math.ceil(x0 / step); v * step <= x1; v++) if (v) text(label(v * step, step), X(v * step), Math.min(h - 8, Math.max(16, ay + 16)))
    ctx.textAlign = 'right'
    for (let v = Math.ceil(y0 / step); v * step <= y1; v++) if (v) text(label(v * step, step), Math.min(w - 8, Math.max(44, ax - 7)), Y(v * step) + 4)

    if (mouse && !drag) {
      const m = mouse
      let hit: { x: number; y: number; name: string; color: string } | null = null
      const near = feats.map((f) => ({ f, d: Math.hypot(X(f.x) - m.x, Y(f.y) - m.y) })).sort((a, b) => a.d - b.d)[0]
      if (near && near.d < 14) hit = { x: near.f.x, y: near.f.y, name: KIND[near.f.kind], color: css(`--c${curves.find((c) => c.row.id === near.f.curves[0])?.row.color ?? 1}`) }
      else {
        const gx = view.x + (m.x - w / 2) * view.s
        const c = curves.filter((k) => !k.polar).map((k) => ({ k, y: k.f(gx) })).filter((k) => Number.isFinite(k.y)).map((k) => ({ ...k, d: Math.abs(Y(k.y) - m.y) })).sort((a, b) => a.d - b.d)[0]
        if (c && c.d < 60) hit = { x: gx, y: c.y, name: '', color: css(`--c${c.k.row.color}`) }
      }
      const at = hit ?? { x: view.x + (m.x - w / 2) * view.s, y: view.y + (h / 2 - m.y) * view.s, name: '', color: muted }
      const [px, py] = [X(at.x), Y(at.y)]
      ctx.strokeStyle = line2; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke(); ctx.setLineDash([])
      if (hit) { ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fillStyle = at.color; ctx.fill(); ctx.strokeStyle = surface; ctx.lineWidth = 2; ctx.stroke() }
      const s = `${at.name ? `${at.name}  ` : ''}${pretty(at.x, 6)}, ${pretty(at.y, 6)}`
      ctx.font = `12px ${css('--mono')}`; ctx.textAlign = 'left'
      const tw = ctx.measureText(s).width + 20, tx = px + 14 + tw > w ? px - 14 - tw : px + 14, ty = Math.max(8, Math.min(h - 38, py - 40))
      ctx.fillStyle = surface; ctx.strokeStyle = line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(tx, ty, tw, 30, 8); ctx.fill(); ctx.stroke()
      ctx.fillStyle = ink; ctx.fillText(s, tx + 10, ty + 19)
    }
    if (busy) ask()
  }

  let drag = false
  const fingers = new Map<number, { x: number; y: number }>()
  const at = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const down = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); drag = fingers.size > 0 }
  const moved = (e: PointerEvent) => {
    const p = at(e), old = fingers.get(e.pointerId)
    mouse = p
    if (!old) return ask()
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== e.pointerId)![1]
      zoomAt(Math.hypot(old.x - other.x, old.y - other.y) / Math.max(1, Math.hypot(p.x - other.x, p.y - other.y)), (p.x + other.x) / 2, (p.y + other.y) / 2, true)
    }
    const share = fingers.size
    move({ ...goal, x: goal.x - ((p.x - old.x) * goal.s) / share, y: goal.y + ((p.y - old.y) * goal.s) / share }, true)
    fingers.set(e.pointerId, p)
  }
  const up = (e: PointerEvent) => { fingers.delete(e.pointerId); drag = fingers.size > 0; if (e.pointerType !== 'mouse') mouse = at(e); ask() }
  const leave = () => { if (!drag) { mouse = null; ask() } }
  const wheel = (e: WheelEvent) => { e.preventDefault(); const p = at(e); zoomAt(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), p.x, p.y) }
  const key = (e: KeyboardEvent) => {
    const d = 60 * goal.s, k = e.key
    const pan = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[k]
    if (e.ctrlKey || e.metaKey || e.altKey || !(pan || '+=-_0'.includes(k))) return
    e.preventDefault()
    if (pan) move({ ...goal, x: goal.x + pan[0], y: goal.y + pan[1] }); else if (k === '0') move({ ...HOME }); else zoomAt('+='.includes(k) ? 0.8 : 1.25)
  }
  const size = new ResizeObserver(([e]) => { w = e.contentRect.width; h = e.contentRect.height; dpr = Math.min(devicePixelRatio, 2); canvas.width = w * dpr; canvas.height = h * dpr; search(); ask() })
  size.observe(canvas)
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', moved); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('keydown', key)
  return {
    setCurves(c: Curve[]) { curves = c; search(); ask() },
    repaint: ask, zoom: (k: number) => zoomAt(k), home: () => move({ ...HOME }), show: (f: Feature) => { move({ ...goal, x: f.x, y: f.y }) },
    image() { const o = document.createElement('canvas'); o.width = canvas.width; o.height = canvas.height; const c = o.getContext('2d')!; c.fillStyle = css('--surface'); c.fillRect(0, 0, o.width, o.height); c.drawImage(canvas, 0, 0); return o.toDataURL('image/png') },
    destroy() { cancelAnimationFrame(raf); clearTimeout(settle); size.disconnect() },
  }
}
