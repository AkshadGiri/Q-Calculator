import { useMemo } from 'react'
import { ENGINEERING } from '../formulas/data'
import { LineChart } from './charts'
import { Formulas } from './Formulas'
import { attempt, Field, Panel, pretty, readNumber, ToolPage, useSaved } from './ui'
import { MathError } from '../engine/parser'

export default function Engineering() {
  const [tab, setTab] = useSaved<'formulas' | 'filter'>('eng-tab', 'formulas')
  return <ToolPage id="engineering" tabs={[{ id: 'formulas', name: 'Formulas' }, { id: 'filter', name: 'RLC filter' }]} tab={tab} onTab={setTab}>{tab === 'formulas' ? <Formulas list={ENGINEERING} store="eng" /> : <Filter />}</ToolPage>
}
function Filter() {
  const [p, set] = useSaved('rlc', { r: '50', l: '1', c: '100' })
  const out = useMemo(() => attempt(() => {
    const [R, L, C] = [readNumber(p.r), readNumber(p.l) * 1e-3, readNumber(p.c) * 1e-9]
    if (!(R > 0 && L > 0 && C > 0)) throw new MathError('All three values need to be above 0')
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C)), Q = Math.sqrt(L / C) / R
    // Voltage across the capacitor over the input voltage: 1 / (1 - w^2 LC + jwRC)
    const gain = (f: number) => { const w = 2 * Math.PI * f; return -10 * Math.log10((1 - w * w * L * C) ** 2 + (w * R * C) ** 2) }
    const fs = [...Array.from({ length: 241 }, (_, i) => f0 * 10 ** (-2 + i / 60)), ...Array.from({ length: 61 }, (_, i) => f0 * 10 ** ((i - 30) / 600))].sort((a, b) => a - b)
    const peak = Q > Math.SQRT1_2 ? f0 * Math.sqrt(1 - 1 / (2 * Q * Q)) : null
    return { f0, Q, peak, top: peak && gain(peak), points: fs.map((f): [number, number] => [f, gain(f)]) }
  }), [p])
  const hz = (v: number) => (v >= 1e6 ? `${pretty(v / 1e6, 4)} MHz` : v >= 1e3 ? `${pretty(v / 1e3, 4)} kHz` : `${pretty(v, 4)} Hz`)
  const v = out.value
  return (
    <>
      <Panel><p className="lede">A resistor, inductor and capacitor in series, with the output taken across the capacitor.</p><div className="inputs"><Field label="Resistance" math value={p.r} onChange={(r) => set({ ...p, r })} suffix={<span className="unit">Ω</span>} /><Field label="Inductance" math value={p.l} onChange={(l) => set({ ...p, l })} suffix={<span className="unit">mH</span>} /><Field label="Capacitance" math value={p.c} onChange={(c) => set({ ...p, c })} suffix={<span className="unit">nF</span>} /></div>{out.error && <p className="field-error">{out.error}</p>}</Panel>
      {v && <Panel title="Frequency response"><dl className="stats"><div><dt>Natural frequency</dt><dd>{hz(v.f0)}</dd></div><div><dt>Quality factor Q</dt><dd>{pretty(v.Q, 4)}</dd></div><div><dt>Peak</dt><dd>{v.peak ? `${pretty(v.top!, 3)} dB at ${hz(v.peak)}` : 'None, heavily damped'}</dd></div></dl>
        <LineChart label="Gain against frequency" x="Frequency" y="Gain" logX format={(d) => `${pretty(d, 3)} dB`} formatX={hz} series={[{ name: 'Gain', color: 1, points: v.points }]} height={320} /></Panel>}
    </>
  )
}
