import { useMemo } from 'react'
import { PHYSICS } from '../formulas/data'
import { LineChart } from './charts'
import { Formulas } from './Formulas'
import { Panel, pretty, Slider, ToolPage, useSaved } from './ui'

const WORLDS = [{ name: 'Earth', g: 9.80665 }, { name: 'Moon', g: 1.62 }, { name: 'Mars', g: 3.71 }, { name: 'Jupiter', g: 24.79 }]
export default function Physics() {
  const [tab, setTab] = useSaved<'formulas' | 'projectile'>('phys-tab', 'formulas')
  return <ToolPage id="physics" tabs={[{ id: 'formulas', name: 'Formulas' }, { id: 'projectile', name: 'Projectile' }]} tab={tab} onTab={setTab}>{tab === 'formulas' ? <Formulas list={PHYSICS} store="phys" /> : <Projectile />}</ToolPage>
}
function Projectile() {
  const [p, set] = useSaved('projectile', { v: 25, a: 45, h: 0, world: 'Earth' })
  const g = WORLDS.find((w) => w.name === p.world)!.g
  const r = useMemo(() => {
    const t = (p.a * Math.PI) / 180, vx = p.v * Math.cos(t), vy = p.v * Math.sin(t)
    const time = (vy + Math.sqrt(vy * vy + 2 * g * p.h)) / g
    return { time, range: vx * time, top: p.h + (vy > 0 ? (vy * vy) / (2 * g) : 0), points: Array.from({ length: 121 }, (_, i): [number, number] => { const s = (time * i) / 120; return [vx * s, Math.max(0, p.h + vy * s - (g * s * s) / 2)] }) }
  }, [p, g])
  const m = (v: number) => `${pretty(v, 4)} m`
  return (
    <>
      <Panel><div className="inputs"><Slider label="Speed" min={1} max={100} step={1} value={p.v} onChange={(v) => set({ ...p, v })} show={`${p.v} m/s`} /><Slider label="Angle" min={0} max={90} step={1} value={p.a} onChange={(a) => set({ ...p, a })} show={`${p.a}°`} /><Slider label="Starting height" min={0} max={100} step={1} value={p.h} onChange={(h) => set({ ...p, h })} show={`${p.h} m`} /></div>
        <div className="chips" role="group" aria-label="Gravity">{WORLDS.map((w) => <button key={w.name} type="button" aria-pressed={w.name === p.world} onClick={() => set({ ...p, world: w.name })}>{w.name}</button>)}</div></Panel>
      <Panel title="Path"><dl className="stats"><div><dt>Distance</dt><dd>{m(r.range)}</dd></div><div><dt>Highest point</dt><dd>{m(r.top)}</dd></div><div><dt>Time in the air</dt><dd>{pretty(r.time, 4)} s</dd></div></dl>
        <LineChart label="Path of the projectile" x="Distance" y="Height" format={m} series={[{ name: 'Path', color: 1, points: r.points }]} zero equal /><p className="field-hint">Air resistance is ignored. Both axes use the same scale unless the path is very steep or very flat.</p></Panel>
    </>
  )
}
