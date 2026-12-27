import { useRef } from 'react'
import { pointer, useCanvas } from './loop'

type Dot = { x: number; y: number; z: number; vx: number; vy: number }
const FORMULAS = [
  ['iħ ∂ψ/∂t = Ĥψ', 6, 14], ['∇ · E = ρ/ε₀', 74, 9], ['e^{iπ} + 1 = 0', 84, 46], ['∑ 1/n² = π²/6', 4, 58], ['Δx Δp ≥ ħ/2', 66, 82], ['⟨ψ|φ⟩', 40, 90], ['∫ e^{−x²} dx = √π', 24, 34],
] as const

/** Distant grid, drifting nodes and faint formulas. Purely decorative. */
export function Background() {
  const ref = useRef<HTMLCanvasElement>(null)
  const dots = useRef<Dot[]>([])
  const view = useRef({ x: 0, y: 0 })
  useCanvas(ref, ({ ctx, w, h, dt, css }) => {
    if (!dots.current.length)
      dots.current = Array.from({ length: w < 700 ? 22 : 48 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 0.008, vy: (Math.random() - 0.5) * 0.008 }))
    view.current.x += (pointer.x - view.current.x) * dt * 2
    view.current.y += (pointer.y - view.current.y) * dt * 2
    const at = dots.current.map((d) => {
      d.x = (d.x + d.vx * dt + 1) % 1; d.y = (d.y + d.vy * dt + 1) % 1
      return [d.x * w - view.current.x * 26 * d.z, d.y * h - view.current.y * 18 * d.z, d.z] as const
    })
    ctx.strokeStyle = ctx.fillStyle = css('--accent')
    ctx.lineWidth = 1
    const reach = 170
    for (let i = 0; i < at.length; i++) {
      const [x, y, z] = at[i]
      for (let j = i + 1; j < at.length; j++) {
        const d = Math.hypot(x - at[j][0], y - at[j][1])
        if (d < reach) { ctx.globalAlpha = (1 - d / reach) * 0.13; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(at[j][0], at[j][1]); ctx.stroke() }
      }
      ctx.globalAlpha = 0.14 + z * 0.22
      ctx.fillRect(x - z, y - z, z * 2, z * 2)
    }
    ctx.globalAlpha = 1
  }, 30)
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-grid" />
      <canvas ref={ref} />
      {FORMULAS.map(([t, x, y], i) => (
        <span key={t} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 7}s` }}>
          {t.split(/\^\{(.*?)\}/).map((p, k) => (k % 2 ? <sup key={k}>{p}</sup> : p))}
        </span>
      ))}
    </div>
  )
}
