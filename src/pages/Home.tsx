import { motion, useMotionValue, useSpring } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { Display } from '../calculator/Display'
import { hrefFor, TOOL_IDS, type ToolId } from '../lib/router'
import { edit } from '../lib/session'
import { settings } from '../lib/settings'
import { useStore } from '../lib/store'
import { Icon } from '../shell/icons'
import { inOrder, type Tool } from '../tools'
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

function Card({ tool, arranging, onMove, onOver }: { tool: Tool; arranging: boolean; onMove: (d: number) => void; onOver: (id: ToolId) => void }) {
  const light = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  const last = useRef(0)
  // Swaps places with whichever card is under the pointer. The pause stops two cards trading back and forth.
  const drag = (e: PointerEvent | MouseEvent | TouchEvent) => {
    if (!('clientX' in e) || Date.now() - last.current < 260) return
    const over = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<HTMLElement>('li[data-tool]')?.dataset.tool).find((id) => id && id !== tool.id)
    if (over) { last.current = Date.now(); onOver(over as ToolId) }
  }
  const body = <><motion.div layoutId={arranging ? undefined : `tool-${tool.id}`} className="tool-glyph">{tool.glyph}</motion.div><h3>{tool.name}</h3><p>{tool.blurb}</p></>
  return (
    <motion.li data-tool={tool.id} layout={arranging} drag={arranging} dragSnapToOrigin dragElastic={0.9} onDrag={drag} whileDrag={{ scale: 1.04, zIndex: 5 }} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -40px' }} transition={{ duration: 0.45, ease, layout: { type: 'spring', stiffness: 420, damping: 36 } }}>
      {arranging ? (
        <div className="card arranging">{body}<div className="move"><button type="button" aria-label={`Move ${tool.name} earlier`} onClick={() => onMove(-1)}><Icon name="arrow" /></button><button type="button" aria-label={`Move ${tool.name} later`} onClick={() => onMove(1)}><Icon name="arrow" /></button></div></div>
      ) : <a className="card" href={hrefFor(tool.id)} onPointerMove={light}>{body}<span className="card-state">Open <Icon name="arrow" /></span></a>}
    </motion.li>
  )
}

function Instruments() {
  const order = useStore(settings, (s) => s.order)
  const [arranging, setArranging] = useState(false)
  const tools = inOrder(order)
  const place = (id: ToolId, to: number) => { const ids = tools.map((t) => t.id).filter((x) => x !== id); ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id); settings.set({ order: ids }) }
  return (
    <section className="instruments" aria-labelledby="instruments">
      <header><div><h2 id="instruments">Instruments</h2><p>{arranging ? 'Drag a card, or use its arrows. The sidebar follows the same order.' : 'Nine tools that share one engine.'}</p></div>
        <div className="row">{arranging && order.join() !== TOOL_IDS.join() && <button type="button" className="text-button" onClick={() => settings.set({ order: [...TOOL_IDS] })}>Reset</button>}<button type="button" className="quiet-button" aria-pressed={arranging} onClick={() => setArranging(!arranging)}>{arranging ? 'Done' : 'Arrange'}</button></div></header>
      <ul>{tools.map((t, i) => <Card key={t.id} tool={t} arranging={arranging} onMove={(d) => place(t.id, i + d)} onOver={(o) => place(t.id, tools.findIndex((x) => x.id === o))} />)}</ul>
    </section>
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
      <Instruments />
    </div>
  )
}
