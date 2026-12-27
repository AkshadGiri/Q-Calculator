import { useRef } from 'react'
import { session } from '../lib/session'
import { useStore } from '../lib/store'
import { pointer, useCanvas } from './loop'
import { ORBITALS, sample } from './orbitals'

const RINGS = [
  { r: 1.18, tilt: 1.25, turn: 0.2, speed: 0.55 }, { r: 1.34, tilt: 1.0, turn: 2.3, speed: -0.38 }, { r: 1.52, tilt: 1.42, turn: 4.1, speed: 0.26 },
]

/** The electron cloud of a real hydrogen orbital. Every successful calculation moves it to the next one. */
export function QuantumCore() {
  const ref = useRef<HTMLCanvasElement>(null)
  const orbital = useStore(session, (s) => s.pulses % ORBITALS.length)
  const sim = useRef<{ now: Float32Array; goal: Float32Array; pulses: number; wave: number; ax: number; ay: number } | null>(null)

  useCanvas(ref, ({ ctx, w, h, time, dt, css }) => {
    const { pulses } = session.get()
    const count = w < 340 ? 900 : 1800
    if (!sim.current) { const p = sample(ORBITALS[pulses % ORBITALS.length], count); sim.current = { now: p, goal: p, pulses, wave: 9, ax: 0, ay: 0 } }
    const s = sim.current
    if (s.pulses !== pulses) { s.pulses = pulses; s.goal = sample(ORBITALS[pulses % ORBITALS.length], s.now.length / 3); s.now = s.now.slice(); s.wave = 0 }
    s.wave += dt
    const ease = 1 - Math.exp(-dt * 4.5)
    if (s.now !== s.goal) for (let i = 0; i < s.now.length; i++) s.now[i] += (s.goal[i] - s.now[i]) * ease
    s.ax += (pointer.y * 0.35 - s.ax) * Math.min(1, dt * 3)
    s.ay += (pointer.x * 0.6 - s.ay) * Math.min(1, dt * 3)

    const breath = 1 + Math.sin(time * 1.1) * 0.012 + Math.exp(-s.wave * 3.2) * 0.09
    const R = Math.min(w, h) * 0.31
    const cx = w / 2, cy = h / 2
    const light = css('--scheme') === 'light'
    const colors = [css('--violet'), css('--accent'), css('--ink')]
    const [sy, cyr] = [Math.sin(time * 0.16 + s.ay), Math.cos(time * 0.16 + s.ay)]
    const [sx, cxr] = [Math.sin(0.32 + s.ax), Math.cos(0.32 + s.ax)]
    // World z points up the screen.
    const project = (x: number, y: number, z: number) => {
      const x1 = x * cyr - y * sy, d1 = x * sy + y * cyr
      const y1 = z * cxr - d1 * sx, d2 = z * sx + d1 * cxr
      const k = 3.6 / (3.6 + d2)
      return [cx + x1 * k * R * breath, cy - y1 * k * R * breath, d2] as const
    }

    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.55)
    glow.addColorStop(0, css('--core-glow')); glow.addColorStop(1, css('--core-glow').replace(/\/.*\)/, '/ 0)'))
    ctx.fillStyle = glow; ctx.globalAlpha = 0.75 + Math.exp(-s.wave * 2.5) * 0.25
    ctx.fillRect(0, 0, w, h)

    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = colors[c]
      for (let i = c; i < s.now.length / 3; i += 3) {
        const [x, y, d] = project(s.now[i * 3], s.now[i * 3 + 1], s.now[i * 3 + 2])
        const near = (1.3 - d) / 2.6
        ctx.globalAlpha = Math.max(0.08, Math.min(0.9, near * (light ? 0.8 : 0.72)))
        const size = 0.8 + near * 1.3
        ctx.fillRect(x, y, size, size)
      }
    }

    RINGS.forEach((ring, n) => {
      const [st, ct, su, cu] = [Math.sin(ring.tilt), Math.cos(ring.tilt), Math.sin(ring.turn + time * 0.05), Math.cos(ring.turn + time * 0.05)]
      const on = (a: number) => {
        const x = Math.cos(a) * ring.r, y = Math.sin(a) * ring.r * st, z = Math.sin(a) * ring.r * ct
        return project(x * cu - y * su, x * su + y * cu, z)
      }
      ctx.strokeStyle = colors[n % 2]; ctx.lineWidth = 1; ctx.globalAlpha = light ? 0.5 : 0.32
      ctx.beginPath()
      for (let k = 0; k <= 72; k++) { const [x, y] = on((k / 72) * Math.PI * 2); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y) }
      ctx.stroke()
      for (const offset of [0, 2.4]) for (let t = 0; t < 14; t++) {
        const [x, y] = on(time * ring.speed + offset - t * 0.035 * Math.sign(ring.speed))
        ctx.fillStyle = t ? colors[n % 2] : colors[2]
        ctx.globalAlpha = (1 - t / 14) * 0.9
        ctx.beginPath(); ctx.arc(x, y, t ? 1.7 * (1 - t / 16) : 2.4, 0, 7); ctx.fill()
      }
    })

    if (s.wave < 1.3) for (const lag of [0, 0.18]) {
      const p = (s.wave - lag) / 1.1
      if (p <= 0 || p >= 1) continue
      ctx.globalAlpha = (1 - p) ** 2 * 0.7; ctx.strokeStyle = colors[1]; ctx.lineWidth = 2 * (1 - p) + 0.4
      ctx.beginPath(); ctx.arc(cx, cy, R * (0.5 + (1 - (1 - p) ** 3) * 1.1), 0, 7); ctx.stroke()
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }, 60, (repaint) => session.subscribe(repaint))

  return (
    <figure className="core">
      <canvas ref={ref} role="img" aria-label={`Electron cloud of the hydrogen ${ORBITALS[orbital].name} orbital`} />
      <figcaption><span>Hydrogen orbital</span><b key={orbital}>{ORBITALS[orbital].name}</b></figcaption>
    </figure>
  )
}

/** The small core in the navigation. Pure CSS; it pulses on each calculation. */
export function MiniCore() {
  const pulses = useStore(session, (s) => s.pulses)
  return (
    <svg className="mini-core" viewBox="0 0 40 40" aria-hidden="true">
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a} 20 20)`}>
          <ellipse cx="20" cy="20" rx="17" ry="6.5" pathLength="100" className="orbit" />
          <ellipse cx="20" cy="20" rx="17" ry="6.5" pathLength="100" className="electron" style={{ animationDelay: `${-a / 40}s` }} />
        </g>
      ))}
      <circle key={pulses} cx="20" cy="20" r="3.2" className={pulses ? 'nucleus hit' : 'nucleus'} />
    </svg>
  )
}
