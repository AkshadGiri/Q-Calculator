import { useMemo, useState } from 'react'
import { Notation } from '../calculator/Notation'
import { compile } from '../engine/compile'
import { MathError, parse } from '../engine/parser'
import type { Formula, Variable } from '../formulas/data'
import { quantity } from '../formulas/units'
import { Answer, attempt, Field, Panel, pretty, Problem, readNumber, Select, useSaved } from './ui'

const cache = new Map<string, number>()
const factor = (expr: string) => { let v = cache.get(expr); if (v === undefined) cache.set(expr, (v = readNumber(expr))); return v }
const unitOf = (v: Variable, id?: string) => v.q ? (quantity(v.q).units.find((u) => u.id === (id ?? v.unit)) ?? quantity(v.q).units[0]) : null
const symbol = (v: Variable) => v.tex ?? (v.s.length > 1 && v.s !== 'Re' ? `${v.s[0]}_{${v.s.slice(1)}}` : v.s === 'Re' ? '\\mathit{Re}' : v.s)

/** One formula at a time: choose the unknown, fill in the rest, in whatever units are handy. */
export function Formulas({ list, store }: { list: Formula[]; store: string }) {
  const [id, setId] = useSaved(`${store}-id`, list[0].id)
  const f = list.find((x) => x.id === id) ?? list[0]
  const topics = [...new Set(list.map((x) => x.topic))]
  return (
    <div className="formula-layout">
      <nav className="panel formula-list" aria-label="Formulas">
        {topics.map((t) => <div key={t}><h2>{t}</h2>{list.filter((x) => x.topic === t).map((x) => <button key={x.id} type="button" aria-pressed={x.id === f.id} onClick={() => setId(x.id)}>{x.name}</button>)}</div>)}
      </nav>
      <div className="formula-pick"><Select label="Formula" value={f.id} options={list.map((x) => ({ id: x.id, name: x.name }))} onChange={setId} /></div>
      <Solver key={f.id} f={f} />
    </div>
  )
}
function Solver({ f }: { f: Formula }) {
  const start = f.vars.find((v) => v.value === undefined)!.s
  const [want, setWant] = useState(start)
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(f.vars.map((v) => [v.s, v.value ?? ''])))
  const [units, setUnits] = useState<Record<string, string>>(() => Object.fromEntries(f.vars.map((v) => [v.s, unitOf(v)?.id ?? ''])))
  const names = useMemo(() => f.vars.map((v) => v.s), [f])
  const target = f.vars.find((v) => v.s === want)!
  const out = useMemo(() => attempt(() => {
    const env = f.vars.map((v) => {
      if (v.s === want) return NaN
      if (!vals[v.s].trim()) throw new MathError(`Enter ${v.name.toLowerCase()}`)
      const u = unitOf(v, units[v.s])
      const n = attempt(() => readNumber(vals[v.s]))
      if (n.error !== undefined) throw new MathError(`${v.name}: ${n.error}`)
      return u ? n.value * factor(u.k) + factor(u.plus ?? '0') : n.value
    })
    const si = compile(parse(f.solve[want], names), names)(env)
    if (!Number.isFinite(si)) throw new MathError('No real answer exists for these values')
    const u = unitOf(target, units[want])
    if (!u) return si
    // Taking away an offset such as 273.15 leaves rounding noise in the last places.
    return u.plus ? Number(((si - factor(u.plus)) / factor(u.k)).toFixed(6)) : si / factor(u.k)
  }), [f, names, vals, units, want, target])
  // Changing the unknown keeps the numbers consistent: the last answer becomes an input.
  const choose = (s: string) => { if (out.value !== undefined) setVals((v) => ({ ...v, [want]: String(Number(out.value!.toPrecision(10))) })); setWant(s) }
  const unitPicker = (v: Variable) => v.q && <Select bare label={`Unit for ${v.name}`} value={units[v.s]} options={quantity(v.q).units.map((u) => ({ id: u.id, name: u.id }))} onChange={(u) => setUnits({ ...units, [v.s]: u })} />
  return (
    <Panel className="solver">
      <h2>{f.name}</h2>
      <div className="formula-tex"><Notation tex={`\\displaystyle ${f.tex}`} plain={f.name} /></div>
      <div className="field"><span className="label" id="find">Find</span><div className="chips" role="group" aria-labelledby="find">{f.vars.map((v) => <button key={v.s} type="button" aria-pressed={v.s === want} onClick={() => v.s !== want && choose(v.s)}>{v.name}</button>)}</div></div>
      <div className="inputs">{f.vars.filter((v) => v.s !== want).map((v) => <Field key={v.s} math label={<>{v.name} <Notation tex={symbol(v)} plain={v.s} /></>} value={vals[v.s]} onChange={(x) => setVals({ ...vals, [v.s]: x })} suffix={unitPicker(v)} />)}</div>
      <div className="lab-answer" aria-live="polite">{out.error !== undefined ? <Problem>{out.error}</Problem> : <div className="with-unit"><Answer big label={target.name} text={pretty(out.value!, 8)} copy={String(Number(out.value!.toPrecision(12)))} />{unitPicker(target)}</div>}</div>
      {f.note && <p className="field-hint">{f.note}</p>}
    </Panel>
  )
}
