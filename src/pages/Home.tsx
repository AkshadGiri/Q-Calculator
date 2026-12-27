import { motion, useMotionValue, useSpring } from 'motion/react'
import type { ReactNode } from 'react'
import { Display } from '../calculator/Display'
import { hrefFor } from '../lib/router'
import { edit } from '../lib/session'
import { Icon } from '../shell/icons'
import { TOOLS, type Tool } from '../tools'
import { QuantumCore } from '../visual/QuantumCore'

const ease = [0.2, 0.7, 0.1, 1] as const
const EXAMPLES = ['1/3 + 1/6', 'sin(π/3)', '√8 × √6', '2^100', 'e^(i π)', '200 + 10%']

/** Leans slightly toward the pointer. */
function Magnetic({ children }: { children: ReactNode }) {
  const [x, y] = [useMotionValue(0), useMotionValue(0)]
  const spring = { stiffness: 260, damping: 18 }
  return (
    <motion.div className="magnetic" style={{ x: useSpring(x, spring), y: useSpring(y, spring) }} onPointerLeave={() => { x.set(0); y.set(0) }}
      onPointerMove={(e) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * 0.18); y.set((e.clientY - r.top - r.height / 2) * 0.25) }}>{children}</motion.div>
  )
}

function Card({ tool, index }: { tool: Tool; index: number }) {
  const light = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  const body = (
    <>
      <motion.div layoutId={`tool-${tool.id}`} className="tool-glyph">{tool.glyph}</motion.div>
      <h3>{tool.name}</h3>
      <p>{tool.blurb}</p>
      <span className="card-state">{tool.route ? <>Open <Icon name="arrow" /></> : `Arrives in phase ${tool.phase}`}</span>
    </>
  )
  return (
    <motion.li initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -40px' }} transition={{ duration: 0.45, ease, delay: (index % 3) * 0.06 }}>
      {tool.route ? <a className="card" href={hrefFor(tool.route)} onPointerMove={light}>{body}</a> : <div className="card planned-card" onPointerMove={light}>{body}</div>}
    </motion.li>
  )
}

export function Home() {
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <h1 aria-label="Quantum Calculator">
            {['Quantum', 'Calculator'].map((w, i) => (
              <span className="line" key={w} aria-hidden="true"><motion.span initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.85, ease, delay: 0.05 + i * 0.09 }}>{w}</motion.span></span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35, duration: 0.5 }}>Exact answers where they exist. Fifty verified digits where they don’t.</motion.p>
        </div>
        <motion.div className="hero-core" initial={{ opacity: 0, scale: 0.86 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease }}><QuantumCore /></motion.div>
        <motion.div className="console" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6, ease }}>
          <Display compact />
          <div className="console-foot">
            <div className="examples" role="group" aria-label="Examples">{EXAMPLES.map((x) => <button key={x} type="button" onClick={() => edit(x, x.length, true)}>{x}</button>)}</div>
            <Magnetic><a className="primary" href={hrefFor('calculator')}>Open the full keypad <Icon name="arrow" /></a></Magnetic>
          </div>
        </motion.div>
      </section>
      <section className="instruments" aria-labelledby="instruments">
        <header><h2 id="instruments">Instruments</h2><p>Nine tools, one engine. The calculator is ready now and the rest are being built.</p></header>
        <ul>{TOOLS.map((t, i) => <Card key={t.id} tool={t} index={i} />)}</ul>
      </section>
    </div>
  )
}
