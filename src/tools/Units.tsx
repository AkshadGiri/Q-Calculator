import { useMemo, useState } from 'react'
import { CopyButton } from '../calculator/Display'
import { evaluate } from '../engine/evaluate'
import { convertExpr, QUANTITIES, quantity } from '../formulas/units'
import { Field, Panel, pretty, Problem, Select, ToolPage, useSaved } from './ui'

export default function Units() {
  const [s, set] = useSaved('units', { q: 'length', from: 'mi', value: '26.2' })
  const [find, setFind] = useState('')
  const q = quantity(s.q) ?? QUANTITIES[0], from = q.units.find((u) => u.id === s.from) ?? q.units[0]
  const word = find.trim().toLowerCase()
  const hits = word ? QUANTITIES.filter((x) => x.name.toLowerCase().includes(word) || x.units.some((u) => u.name.toLowerCase().includes(word) || u.id.toLowerCase() === word)) : QUANTITIES
  const rows = useMemo(() => {
    const check = evaluate(s.value, { angle: 'rad' })
    if (!check.ok) return check.message
    return q.units.map((u) => ({ u, r: evaluate(u === from ? s.value : convertExpr(s.value, from, u), { angle: 'rad' }) }))
  }, [q, from, s.value])
  return (
    <ToolPage id="units">
      <div className="formula-layout">
        <nav className="panel formula-list" aria-label="Quantities"><Field label="Find a unit" value={find} onChange={setFind} placeholder="acre, psi, kWh" />{hits.map((x) => <button key={x.id} type="button" aria-pressed={x.id === q.id} onClick={() => set({ ...s, q: x.id, from: (word && x.units.find((u) => u.name.toLowerCase().includes(word) || u.id.toLowerCase() === word)?.id) || x.units[0].id })}>{x.name}</button>)}{!hits.length && <p className="field-hint">No unit matches “{find}”</p>}</nav>
        <div className="formula-pick"><Select label="Quantity" value={q.id} options={QUANTITIES} onChange={(id) => set({ ...s, q: id, from: quantity(id).units[0].id })} /></div>
        <Panel>
          <div className="inputs"><Field label="Amount" math value={s.value} onChange={(value) => set({ ...s, value })} /><Select label="From" value={from.id} options={q.units.map((u) => ({ id: u.id, name: `${u.name} (${u.id})` }))} onChange={(id) => set({ ...s, from: id })} /></div>
          {typeof rows === 'string' ? <Problem>{rows}</Problem> : <ul className="unit-rows" aria-live="polite">{rows.map(({ u, r }) => r.ok && (
            <li key={u.id} data-from={u === from}><button type="button" onClick={() => set({ ...s, from: u.id, value: r.exact && /^-?\d+$/.test(r.exact.text) ? r.exact.text : r.decimal.copy })}><span>{u.name}</span><b className="mono">{r.decimal.exp === undefined ? pretty(Number(r.decimal.copy), 14) : pretty(Number(r.decimal.copy), 10)} <i>{u.id}</i></b></button><span className="tag" data-status={r.decimal.status}>{r.decimal.status === 'exact' ? 'Exact' : 'Rounded'}</span><CopyButton text={r.decimal.copy} /></li>
          ))}</ul>}
          <p className="field-hint">Select a row to convert from that unit instead.</p>
        </Panel>
      </div>
    </ToolPage>
  )
}
