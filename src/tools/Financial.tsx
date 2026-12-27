import { useMemo } from 'react'
import { MathError } from '../engine/parser'
import { effective, growth, irr, loan, npv } from '../formulas/finance'
import { LineChart } from './charts'
import { Answer, attempt, Field, Panel, pretty, Problem, readNumber, Select, ToolPage, useSaved } from './ui'

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'AED', 'SGD']
const YEARLY = [{ id: '1', name: 'Yearly' }, { id: '2', name: 'Twice a year' }, { id: '4', name: 'Quarterly' }, { id: '12', name: 'Monthly' }, { id: '365', name: 'Daily' }]
const INDIA = navigator.language.endsWith('IN')
const pct = <span className="unit">%</span>
type Money = (v: number) => string

export default function Financial() {
  const [tab, setTab] = useSaved<'loan' | 'growth' | 'returns' | 'rates'>('fin-tab', 'loan')
  const [cur, setCur] = useSaved('currency', INDIA ? 'INR' : 'USD')
  const money = useMemo<Money>(() => { const f = new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }); return (v) => f.format(Math.abs(v) < 0.005 ? 0 : v) }, [cur])
  return (
    <ToolPage id="financial" tabs={[{ id: 'loan', name: 'Loan' }, { id: 'growth', name: 'Savings growth' }, { id: 'returns', name: 'Cash flows' }, { id: 'rates', name: 'Interest rates' }]} tab={tab} onTab={setTab}>
      {tab !== 'rates' && <div className="currency"><Select label="Currency" value={cur} options={CURRENCIES.map((c) => ({ id: c, name: c }))} onChange={setCur} /></div>}
      {{ loan: <Loan money={money} />, growth: <Growth money={money} />, returns: <Returns money={money} />, rates: <Rates /> }[tab]}
      <p className="field-hint">Estimates only. Lenders and banks round differently and may add fees.</p>
    </ToolPage>
  )
}
function Loan({ money }: { money: Money }) {
  const [p, set] = useSaved('loan', { amount: INDIA ? '2500000' : '250000', rate: INDIA ? '8.5' : '6.5', years: '20', extra: '0' })
  const out = useMemo(() => attempt(() => { const [a, r, y, x] = [p.amount, p.rate, p.years, p.extra || '0'].map((t) => readNumber(t)); return { a, x, plain: loan(a, r, y), with: loan(a, r, y, x) } }), [p])
  const v = out.value
  const line = (l: ReturnType<typeof loan>, a: number, n: number) => Array.from({ length: Math.ceil(n / 12) + 1 }, (_, i): [number, number] => [i, i === 0 ? a : (l.rows[Math.min(i * 12, l.rows.length) - 1]?.balance ?? 0)])
  const span = (n: number) => `${Math.floor(n / 12)} years${n % 12 ? ` ${n % 12} months` : ''}`
  return (
    <>
      <Panel><div className="inputs"><Field label="Amount" math value={p.amount} onChange={(amount) => set({ ...p, amount })} /><Field label="Yearly rate" math value={p.rate} onChange={(rate) => set({ ...p, rate })} suffix={pct} /><Field label="Years" math value={p.years} onChange={(years) => set({ ...p, years })} /><Field label="Extra each month" math value={p.extra} onChange={(extra) => set({ ...p, extra })} /></div></Panel>
      {out.error !== undefined ? <Problem>{out.error}</Problem> : v && <Panel title="Repayment">
        <Answer big label="Monthly payment" text={money(v.plain.monthly + v.x)} />
        <dl className="stats"><div><dt>Total interest</dt><dd>{money(v.with.interestPaid)}</dd></div><div><dt>Total paid</dt><dd>{money(v.with.total)}</dd></div><div><dt>Paid off in</dt><dd>{span(v.with.rows.length)}</dd></div>{v.x > 0 && <div><dt>Interest saved</dt><dd>{money(v.plain.interestPaid - v.with.interestPaid)}</dd></div>}</dl>
        <LineChart label="Balance left by year" x="Year" y="Balance" format={money} formatX={(y) => pretty(y, 4)} zero series={[...(v.x > 0 ? [{ name: 'With extra payments', color: 1, points: line(v.with, v.a, v.plain.rows.length) }, { name: 'Without', color: 2, points: line(v.plain, v.a, v.plain.rows.length) }] : [{ name: 'Balance', color: 1, points: line(v.plain, v.a, v.plain.rows.length) }])]} />
      </Panel>}
    </>
  )
}
function Growth({ money }: { money: Money }) {
  const [p, set] = useSaved('growth', { start: INDIA ? '100000' : '5000', monthly: INDIA ? '10000' : '300', rate: '7', years: '15', per: '12' })
  const out = useMemo(() => attempt(() => { const [s, m, r, y] = [p.start, p.monthly, p.rate, p.years].map((t) => readNumber(t)); return growth(s, m, r, y, Number(p.per)) }), [p])
  const last = out.value?.at(-1)
  return (
    <>
      <Panel><div className="inputs"><Field label="Starting amount" math value={p.start} onChange={(start) => set({ ...p, start })} /><Field label="Added each month" math value={p.monthly} onChange={(monthly) => set({ ...p, monthly })} /><Field label="Yearly rate" math value={p.rate} onChange={(rate) => set({ ...p, rate })} suffix={pct} /><Field label="Years" math value={p.years} onChange={(years) => set({ ...p, years })} /><Select label="Interest added" value={p.per} options={YEARLY} onChange={(per) => set({ ...p, per })} /></div></Panel>
      {out.error !== undefined ? <Problem>{out.error}</Problem> : last && <Panel title="Growth"><Answer big label={`After ${last.year} years`} text={money(last.balance)} /><dl className="stats"><div><dt>You put in</dt><dd>{money(last.paid)}</dd></div><div><dt>Interest earned</dt><dd>{money(last.balance - last.paid)}</dd></div></dl>
        <LineChart label="Balance and money put in, by year" x="Year" y="Balance" format={money} formatX={(y) => pretty(y, 4)} zero series={[{ name: 'Balance', color: 1, points: out.value!.map((r) => [r.year, r.balance]) }, { name: 'Money put in', color: 2, points: out.value!.map((r) => [r.year, r.paid]) }]} /></Panel>}
    </>
  )
}
function Returns({ money }: { money: Money }) {
  const [p, set] = useSaved('returns', { rate: '10', flows: '-100000, 30000, 40000, 50000, 20000' })
  const out = useMemo(() => attempt(() => { const f = p.flows.split(/[\s;]+|,\s+|,(?=-)/).filter(Boolean).map((t) => readNumber(t)); if (f.length < 2) throw new MathError('Enter at least 2 amounts, separated by spaces'); const r = readNumber(p.rate); if (r <= -100) throw new MathError('The rate must be above −100%'); return { npv: npv(r / 100, f), n: f.length, irr: attempt(() => irr(f)) } }), [p])
  const v = out.value
  return (
    <Panel><Field label="Cash flows, one per year" math value={p.flows} onChange={(flows) => set({ ...p, flows })} hint="Start with today. Money out is negative" /><div className="row"><Field label="Discount rate" math value={p.rate} onChange={(rate) => set({ ...p, rate })} suffix={pct} /></div>
      {out.error !== undefined ? <Problem>{out.error}</Problem> : v && <><Answer big label="Net present value" text={money(v.npv)} />
        {v.irr.error !== undefined ? <p className="field-hint">{v.irr.error}</p> : v.irr.value.length ? v.irr.value.map((r) => <Answer key={r} label="Internal rate of return" text={`${pretty(r * 100, 6)}%`} />) : <p className="field-hint">No rate of return between −99% and 1000% fits these amounts</p>}
        {(v.irr.value?.length ?? 0) > 1 && <p className="field-hint">More than one rate fits because the amounts change sign more than once. Trust the present value instead</p>}</>}
    </Panel>
  )
}
function Rates() {
  const [rate, setRate] = useSaved('nominal', '12')
  const out = useMemo(() => attempt(() => { const r = readNumber(rate); if (r <= -100 || r > 1000) throw new MathError('Enter a rate between −100 and 1000'); return [...YEARLY.map((y) => ({ name: y.name, v: effective(r, Number(y.id)) })), { name: 'Continuously', v: effective(r, Infinity) }] }), [rate])
  return <Panel><p className="lede">The same advertised rate earns more when interest is added more often.</p><div className="row"><Field label="Advertised yearly rate" math value={rate} onChange={setRate} suffix={pct} /></div>{out.error !== undefined ? <Problem>{out.error}</Problem> : <table className="plain"><thead><tr><th scope="col">Interest added</th><th scope="col">True yearly rate</th></tr></thead><tbody>{out.value.map((r) => <tr key={r.name}><td>{r.name}</td><td className="mono">{pretty(r.v, 7)}%</td></tr>)}</tbody></table>}</Panel>
}
