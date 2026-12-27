import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { CopyButton } from '../calculator/Display'
import { bloch, label, measure, PRESETS, probabilities, run, toQasm, type GateName, type Op } from '../quantum/sim'
import { Icon } from '../shell/icons'
import { BarChart } from './charts'
import { Panel, pretty, Slider, ToolPage, useSaved } from './ui'

const GATES: { id: string; gate: GateName; controls: number; name: string }[] = [
  { id: 'H', gate: 'H', controls: 0, name: 'H (Hadamard): makes an equal superposition' }, { id: 'X', gate: 'X', controls: 0, name: 'X: flips 0 and 1' }, { id: 'Y', gate: 'Y', controls: 0, name: 'Y: flips with a phase' }, { id: 'Z', gate: 'Z', controls: 0, name: 'Z: flips the phase of 1' },
  { id: 'S', gate: 'S', controls: 0, name: 'S: quarter-turn phase' }, { id: 'T', gate: 'T', controls: 0, name: 'T: eighth-turn phase' }, { id: 'Rx', gate: 'RX', controls: 0, name: 'Rx: turns about the x axis' }, { id: 'Ry', gate: 'RY', controls: 0, name: 'Ry: turns about the y axis' }, { id: 'Rz', gate: 'RZ', controls: 0, name: 'Rz: turns about the z axis' }, { id: 'P', gate: 'P', controls: 0, name: 'P: adds any phase to 1' },
  { id: 'CX', gate: 'X', controls: 1, name: 'CX (CNOT): flips the target when the control is 1' }, { id: 'CZ', gate: 'Z', controls: 1, name: 'CZ: flips the phase when both are 1' }, { id: 'CCX', gate: 'X', controls: 2, name: 'CCX (Toffoli): flips the target when both controls are 1' }, { id: 'SWAP', gate: 'SWAP', controls: 0, name: 'SWAP: exchanges two qubits' },
]
const turns = (g: GateName) => /^(R.|P)$/.test(g)
const face = (o: Op) => ({ RX: 'Rx', RY: 'Ry', RZ: 'Rz', SWAP: '×' })[o.gate as 'RX'] ?? o.gate
const wires = (o: Op) => [o.target, ...o.controls, ...(o.other !== undefined ? [o.other] : [])]
type Circuit = { n: number; ops: Op[] }

export default function Quantum() {
  const [c, setC] = useSaved<Circuit>('circuit', { n: PRESETS[0].n, ops: PRESETS[0].ops })
  const [held, setHeld] = useState('H')
  const [sel, setSel] = useState<number | null>(null)
  const [upto, setUpto] = useState<number | null>(null)
  const [shots, setShots] = useState<{ key: string; counts: number[] } | null>(null)
  const steps = Math.min(upto ?? c.ops.length, c.ops.length)
  const key = JSON.stringify([c, steps])
  const state = useMemo(() => run(c.n, c.ops.slice(0, steps)), [c, steps])
  const probs = useMemo(() => probabilities(state), [state])
  const counts = shots?.key === key ? shots.counts : null
  const preset = PRESETS.find((p) => JSON.stringify([p.n, p.ops]) === JSON.stringify([c.n, c.ops]))
  const change = (ops: Op[], n = c.n) => { setC({ n, ops }); setUpto(null) }
  const edit = (i: number, op: Op) => change(c.ops.map((o, k) => (k === i ? op : o)))
  const gate = GATES.find((g) => g.id === held)!

  const add = (target: number) => {
    const others = Array.from({ length: c.n }, (_, i) => i).filter((i) => i !== target).sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)
    if (gate.controls > others.length || (gate.gate === 'SWAP' && !others.length) || c.ops.length >= 40) return
    change([...c.ops, { gate: gate.gate, target, controls: others.slice(0, gate.controls).sort(), ...(gate.gate === 'SWAP' ? { other: others[0] } : {}), ...(turns(gate.gate) ? { angle: Math.PI / 2 } : {}) }])
    setSel(turns(gate.gate) || gate.controls || gate.gate === 'SWAP' ? c.ops.length : null)
  }
  const press = (i: number, q: number) => {
    const o = c.ops[i]
    if (sel !== i) return setSel(i)
    if (q === o.target || q === o.other) return setSel(null)
    if (o.gate === 'SWAP') return edit(i, { ...o, other: q })
    edit(i, { ...o, controls: o.controls.includes(q) ? o.controls.filter((x) => x !== q) : [...o.controls, q].sort() })
  }
  const shift = (d: number) => { const j = sel! + d; if (j < 0 || j >= c.ops.length) return; const ops = [...c.ops]; [ops[sel!], ops[j]] = [ops[j], ops[sel!]]; change(ops); setSel(j) }
  const size = (n: number) => { if (n >= 1 && n <= 6) { change(c.ops.filter((o) => wires(o).every((w) => w < n)), n); setSel(null) } }
  const o = sel !== null ? c.ops[sel] : undefined
  const phase = (i: number) => (probs[i] < 1e-12 ? 'none' : `${pretty((Math.atan2(state.im[i], state.re[i]) * 180) / Math.PI, 4)}°`)

  return (
    <ToolPage id="quantum" wide>
      <Panel title="Circuit">
        <div className="chips" role="group" aria-label="Example circuits">{PRESETS.map((p) => <button key={p.name} type="button" aria-pressed={preset === p} onClick={() => { change(p.ops, p.n); setSel(null) }}>{p.name}</button>)}</div>
        {preset && <p className="field-hint">{preset.note}</p>}
        <div className="gates" role="group" aria-label="Gates">{GATES.map((g) => <button key={g.id} type="button" title={g.name} aria-label={g.name} aria-pressed={held === g.id} onClick={() => setHeld(g.id)}>{g.id}</button>)}</div>
        <p className="gate-note">{gate.name}. Press + on a wire to add it.</p>
        <div className="circuit" role="group" aria-label="Circuit wires">
          <div className="wire-names">{Array.from({ length: c.n }, (_, q) => <span key={q} className="mono">q{q} |0⟩</span>)}</div>
          {c.ops.map((op, i) => {
            const w = wires(op), [lo, hi] = [Math.min(...w), Math.max(...w)]
            return (
              <motion.div key={i} className="step" data-sel={sel === i} data-later={i >= steps} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 32 }}>
                {hi > lo && <i className="link" style={{ top: 26 + lo * 52, height: (hi - lo) * 52 }} />}
                {Array.from({ length: c.n }, (_, q) => {
                  const role = q === op.target || q === op.other ? 'gate' : op.controls.includes(q) ? 'control' : 'empty'
                  return <button key={q} type="button" data-role={role} aria-label={`Step ${i + 1}, qubit ${q}: ${role === 'gate' ? face(op) : role}${sel === i && role !== 'gate' ? '. Press to toggle a control' : ''}`} onClick={() => press(i, q)}><span>{role === 'gate' ? (op.gate === 'X' && op.controls.length ? '⊕' : face(op)) : ''}</span></button>
                })}
              </motion.div>
            )
          })}
          <div className="step add">{Array.from({ length: c.n }, (_, q) => <button key={q} type="button" aria-label={`Add ${gate.id} on qubit ${q}`} disabled={gate.controls >= c.n || (gate.gate === 'SWAP' && c.n < 2)} onClick={() => add(q)}><span>+</span></button>)}</div>
        </div>
        {o && <div className="op-editor">
          <p><b>Step {sel! + 1}: {face(o)}</b> {o.gate === 'SWAP' ? 'Press another wire in this column to choose the pair.' : 'Press other wires in this column to add or remove controls.'}</p>
          {turns(o.gate) && <Slider label="Angle" min={-180} max={180} step={1} value={Math.round(((o.angle ?? 0) * 180) / Math.PI)} onChange={(d) => edit(sel!, { ...o, angle: (d * Math.PI) / 180 })} show={`${Math.round(((o.angle ?? 0) * 180) / Math.PI)}°`} />}
          <div className="row"><button type="button" className="quiet-button" disabled={sel === 0} onClick={() => shift(-1)}>Move earlier</button><button type="button" className="quiet-button" disabled={sel === c.ops.length - 1} onClick={() => shift(1)}>Move later</button><button type="button" className="quiet-button" onClick={() => { change(c.ops.filter((_, i) => i !== sel)); setSel(null) }}>Remove</button></div>
        </div>}
        <div className="row circuit-foot">
          <div className="stepper"><button type="button" className="icon-button" aria-label="Fewer qubits" disabled={c.n === 1} onClick={() => size(c.n - 1)}><Icon name="minus" /></button><span>{c.n} {c.n === 1 ? 'qubit' : 'qubits'}</span><button type="button" className="icon-button" aria-label="More qubits" disabled={c.n === 6} onClick={() => size(c.n + 1)}><Icon name="plus" /></button></div>
          {c.ops.length > 0 && <Slider label="Run through step" min={0} max={c.ops.length} step={1} value={steps} onChange={(v) => setUpto(v === c.ops.length ? null : v)} show={`${steps} of ${c.ops.length}`} />}
          {c.ops.length > 0 && <button type="button" className="quiet-button" onClick={() => { change([]); setSel(null) }}>Clear</button>}
        </div>
      </Panel>
      <div className="two uneven">
        <Panel title="Measurement outcomes">
          <BarChart label="Probability of each outcome" names={['Outcome', 'Probability', 'Measured share', 'Phase']} max={1} format={(v) => `${pretty(v * 100, 4)}%`} bars={probs.map((p, i) => ({ label: label(i, c.n), value: p, mark: counts ? counts[i] / 1024 : undefined, extra: phase(i) }))} />
          <div className="row"><button type="button" className="primary" onClick={() => setShots({ key, counts: measure(probs, 1024) })}>Measure 1024 times</button><p className="field-hint">{counts ? 'Simulated shots vary a little around the true probability, as on real hardware.' : 'Labels read q0 first, from left to right.'}</p></div>
        </Panel>
        <Panel title="Each qubit">
          <div className="blochs">{Array.from({ length: c.n }, (_, q) => <Bloch key={q} q={q} v={bloch(state, q)} />)}</div>
          <p className="field-hint">A short arrow means the qubit is entangled with others, so it has no definite state of its own.</p>
        </Panel>
      </div>
      <Panel title="OpenQASM 3"><div className="code"><pre tabIndex={0}>{toQasm(c.n, c.ops)}</pre><CopyButton text={toQasm(c.n, c.ops)} /></div></Panel>
    </ToolPage>
  )
}
function Bloch({ q, v: [x, y, z] }: { q: number; v: [number, number, number] }) {
  // Oblique view: x comes toward the viewer, y goes right, z goes up.
  const px = 50 + 36 * (y - x * 0.45), py = 50 - 36 * (z - x * 0.32)
  const n = (v: number) => pretty(Math.abs(v) < 5e-4 ? 0 : v, 3)
  return (
    <figure className="bloch"><svg viewBox="0 0 100 100" role="img" aria-label={`Qubit ${q}: x ${n(x)}, y ${n(y)}, z ${n(z)}`}>
      <circle cx="50" cy="50" r="36" /><ellipse cx="50" cy="50" rx="36" ry="11.5" /><path d="M50 14V86M14 50H86" /><text x="50" y="9">0</text><text x="50" y="98">1</text>
      <motion.line x1="50" y1="50" initial={false} animate={{ x2: px, y2: py }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} className="arrow" /><motion.circle r="3.6" className="tip" initial={false} animate={{ cx: px, cy: py }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} />
    </svg><figcaption><b>q{q}</b><span className="mono">{n(x)}, {n(y)}, {n(z)}</span></figcaption></figure>
  )
}
