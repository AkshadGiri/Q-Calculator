import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { tickStep } from '../graph/analyze'
import { pretty } from './ui'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, set] = useState(600)
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => set(Math.max(240, e.contentRect.width))); o.observe(ref.current!); return () => o.disconnect() }, [])
  return [ref, w] as const
}
const ticks = (lo: number, hi: number, n: number) => { const s = tickStep(hi - lo || 1, n), out: number[] = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : v); return out }
const short = (v: number) => { const a = Math.abs(v); return a >= 1e4 && a < 1e15 ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v) : pretty(v, 4) }

/** The numbers behind a chart, for anyone who would rather read them. */
function Data({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <details className="chart-data"><summary>View as table</summary><div tabIndex={0} role="region" aria-label="Chart data"><table><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></details>
}
const Legend = ({ items }: { items: { name: string; color: number; mark?: 'line' | 'dash' }[] }) => <ul className="legend">{items.map((s) => <li key={s.name}><i data-mark={s.mark} style={{ background: `var(--c${s.color})` }} />{s.name}</li>)}</ul>

export type Series = { name: string; color: number; points: [number, number][] }
type LineProps = { label: string; series: Series[]; x: string; y: string; format?: (v: number) => string; formatX?: (v: number) => string; logX?: boolean; dots?: Series; height?: number; zero?: boolean; equal?: boolean }
export function LineChart({ label, series, x, y, format = pretty, formatX = format, logX, dots, height = 280, zero, equal }: LineProps) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const all = [...series, ...(dots ? [dots] : [])].flatMap((s) => s.points).filter((p) => p.every(Number.isFinite))
  if (!all.length) return <div ref={ref} />
  const [L, R, T, B] = [62, 14, 14, 40], H = equal ? undefined : height
  const lx = (v: number) => (logX ? Math.log10(v) : v)
  let [x0, x1, y0, y1] = [Infinity, -Infinity, zero ? 0 : Infinity, zero ? 0 : -Infinity]
  for (const [a, b] of all) { x0 = Math.min(x0, lx(a)); x1 = Math.max(x1, lx(a)); y0 = Math.min(y0, b); y1 = Math.max(y1, b) }
  if (x0 === x1) { x0 -= 1; x1 += 1 }
  if (y0 === y1) { y0 -= 1; y1 += 1 }
  const pad = (y1 - y0) * 0.06; y1 += pad; if (!zero || y0 < 0) y0 -= pad
  const h = H ?? Math.min(420, Math.max(160, ((w - L - R) * (y1 - y0)) / (x1 - x0) + T + B))
  const px = (v: number) => L + ((lx(v) - x0) / (x1 - x0)) * (w - L - R), py = (v: number) => h - B - ((v - y0) / (y1 - y0)) * (h - T - B)
  const lead = (series[0]?.points ?? []).filter((p) => p.every(Number.isFinite))
  const at = hover === null ? null : lead[Math.min(hover, lead.length - 1)]
  const find = (cx: number) => { let best = 0; lead.forEach((p, i) => { if (Math.abs(px(p[0]) - cx) < Math.abs(px(lead[best][0]) - cx)) best = i }); setHover(best) }
  const xt = logX ? ticks(Math.ceil(x0), Math.floor(x1), 8).filter(Number.isInteger).map((e) => 10 ** e) : ticks(x0, x1, w / 110)
  const every = Math.max(1, Math.ceil(lead.length / 60))
  return (
    <figure className="chart" ref={ref}>
      {series.length > 1 && <Legend items={series} />}
      <svg width={w} height={h} role="img" aria-label={label} onPointerMove={(e) => find(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHover(null)}>
        {ticks(y0, y1, h / 55).map((t) => <g key={t}><line className="grid" x1={L} x2={w - R} y1={py(t)} y2={py(t)} /><text x={L - 8} y={py(t) + 4} textAnchor="end">{short(t)}</text></g>)}
        {xt.map((t) => <text key={t} x={px(t)} y={h - B + 18} textAnchor="middle">{short(t)}</text>)}
        <line className="axis" x1={L} x2={w - R} y1={h - B} y2={h - B} />
        <text x={w - R} y={h - 4} textAnchor="end">{x}</text>
        {series.map((s) => <motion.path key={s.name} d={s.points.filter((p) => p.every(Number.isFinite)).map((p, i) => `${i ? 'L' : 'M'}${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join('')} fill="none" stroke={`var(--c${s.color})`} strokeWidth={2} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: [0.3, 0, 0.1, 1] }} />)}
        {dots?.points.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1])} r={4} fill={`var(--c${dots.color})`} stroke="var(--surface)" strokeWidth={2} />)}
        {at && <><line className="cross" x1={px(at[0])} x2={px(at[0])} y1={T} y2={h - B} />{series.map((s) => { const p = s.points.find((q) => q[0] === at[0]); return p && Number.isFinite(p[1]) && <circle key={s.name} cx={px(p[0])} cy={py(p[1])} r={5} fill={`var(--c${s.color})`} stroke="var(--surface)" strokeWidth={2} /> })}</>}
      </svg>
      {at && <div className="chart-tip" style={{ left: Math.min(Math.max(px(at[0]), 90), w - 90) }}><b>{x} {formatX(at[0])}</b>{series.map((s) => { const p = s.points.find((q) => q[0] === at[0]); return p && <span key={s.name}><i style={{ background: `var(--c${s.color})` }} />{series.length > 1 ? s.name : y} {format(p[1])}</span> })}</div>}
      <Data head={[x, ...(series.length > 1 ? series.map((s) => s.name) : [y])]} rows={lead.filter((_, i) => i % every === 0 || i === lead.length - 1).map((p) => [formatX(p[0]), ...series.map((s) => { const q = s.points.find((k) => k[0] === p[0]); return q ? format(q[1]) : '' })])} />
    </figure>
  )
}

export type Bar = { label: string; value: number; mark?: number; extra?: string }
export function BarChart({ label, bars, names, format = pretty, max, height = 240, touching }: { /** Histogram bins sit side by side. */ touching?: boolean; label: string; bars: Bar[]; /** Column names: category, bar, marker, extra. */ names: string[]; format?: (v: number) => string; max?: number; height?: number }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const marked = bars.some((b) => b.mark !== undefined)
  const [L, R, T, B] = [54, 8, 18, 30]
  const top = max ?? (Math.max(...bars.map((b) => Math.max(b.value, b.mark ?? 0))) * 1.08 || 1)
  const slot = Math.max((w - L - R) / bars.length, 14), W = L + R + slot * bars.length
  const bw = touching ? slot - 2 : Math.min(48, Math.max(slot - Math.max(2, slot * 0.25), 6)), py = (v: number) => height - B - (v / top) * (height - T - B)
  const skip = Math.ceil((Math.max(...bars.map((b) => b.label.length)) * 8 + 8) / slot)
  const tip = hover === null ? null : bars[hover]
  return (
    <figure className="chart" ref={ref}>
      {marked && <Legend items={[{ name: names[1], color: 1 }, { name: names[2], color: 2, mark: 'dash' }]} />}
      <div className="chart-scroll">
        <svg width={W} height={height} role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
          {ticks(0, top, 4).map((t) => <g key={t}><line className="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} /><text x={L - 8} y={py(t) + 4} textAnchor="end">{format(t)}</text></g>)}
          {bars.map((b, i) => {
            const x = L + slot * i + (slot - bw) / 2, y = py(b.value), h = height - B - y, r = Math.min(4, h)
            return (
              <g key={b.label} onPointerEnter={() => setHover(i)}>
                <rect x={L + slot * i} y={T} width={slot} height={height - T - B} fill={hover === i ? 'var(--line)' : 'transparent'} />
                {h > 0.3 && <motion.path style={{ transformOrigin: `0 ${height - B}px` }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.4, ease: [0.2, 0.7, 0.1, 1] }} d={`M${x},${height - B}V${y + r}q0,${-r} ${r},${-r}H${x + bw - r}q${r},0 ${r},${r}V${height - B}Z`} fill="var(--c1)" />}
                {b.mark !== undefined && <line x1={x - 2} x2={x + bw + 2} y1={py(b.mark)} y2={py(b.mark)} stroke="var(--c2)" strokeWidth={3} strokeLinecap="round" />}
                {i % skip === 0 && <text x={x + bw / 2} y={height - B + 18} textAnchor="middle">{b.label}</text>}
              </g>
            )
          })}
          <line className="axis" x1={L} x2={W - R} y1={height - B} y2={height - B} />
        </svg>
        {tip && <div className="chart-tip" style={{ left: Math.min(Math.max(L + slot * (hover! + 0.5), 90), Math.max(90, W - 90)) }}><b>{tip.label}</b><span>{names[1]} {format(tip.value)}</span>{tip.mark !== undefined && <span>{names[2]} {format(tip.mark)}</span>}{tip.extra && <span>{names[3]} {tip.extra}</span>}</div>}
      </div>
      <Data head={names.filter((n, i) => n && (i !== 2 || marked))} rows={bars.map((b) => [b.label, format(b.value), ...(marked ? [format(b.mark ?? 0)] : []), ...(names[3] ? [b.extra] : [])])} />
    </figure>
  )
}
