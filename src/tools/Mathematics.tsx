import { useMemo } from 'react'
import { evaluate } from '../engine/evaluate'
import { MathError, parse } from '../engine/parser'
import { evalExact } from '../engine/exact'
import { toTex } from '../engine/tex'
import type { Rat } from '../engine/rational'
import * as M from '../lab/exactMath'
import { explain, type Match } from '../lab/patterns'
import { histogram, parseList, regress, summarize } from '../lab/stats'
import type { LabResult } from '../lab/symbolic'
import type { LabRequest } from '../lab/worker'
import { Segmented } from '../shell/Segmented'
import { BarChart, LineChart } from './charts'
import { Answer, attempt, Field, Panel, pretty, Problem, Slider, ToolPage, useLab, useSaved } from './ui'

const TABS = [{ id: 'algebra', name: 'Algebra' }, { id: 'calculus', name: 'Calculus' }, { id: 'matrices', name: 'Matrices' }, { id: 'statistics', name: 'Statistics' }, { id: 'numbers', name: 'Number theory' }, { id: 'patterns', name: 'Patterns' }] as const
type Tab = (typeof TABS)[number]['id']

export default function Mathematics() {
  const [tab, setTab] = useSaved<Tab>('math-tab', 'algebra')
  return (
    <ToolPage id="mathematics" tabs={[...TABS]} tab={tab} onTab={setTab}>
      {{ algebra: <Algebra />, calculus: <Calculus />, matrices: <Matrices />, statistics: <Statistics />, numbers: <Numbers />, patterns: <Patterns /> }[tab]}
    </ToolPage>
  )
}
const Examples = ({ items, onPick }: { items: string[]; onPick: (s: string) => void }) => <div className="examples" role="group" aria-label="Examples">{items.map((e) => <button key={e} type="button" onClick={() => onPick(e)}>{e}</button>)}</div>

function LabAnswer({ req }: { req: LabRequest | null }) {
  const { reply, busy } = useLab<LabResult>(req)
  return (
    <div className="lab-answer" data-busy={busy && !!reply} aria-live="polite">
      {!reply && busy && <p className="field-hint">Working it out</p>}
      {reply && 'error' in reply && <Problem>{reply.error}</Problem>}
      {reply && 'value' in reply && <>
        {reply.value.lines.map((l, i) => <Answer key={i} label={l.label} tex={l.tex} text={l.text} approx={l.approx} status={l.status} big={reply.value.lines.length < 3} />)}
        {reply.value.note && <p className="field-hint">{reply.value.note}</p>}
        {reply.value.checked && <p className="checked">{reply.value.checked}</p>}
      </>}
    </div>
  )
}
function Algebra() {
  const [op, setOp] = useSaved<'solve' | 'simplify' | 'expand' | 'factor'>('alg-op', 'solve')
  const [src, setSrc] = useSaved('alg-src', 'x^2 - 5x + 6 = 0')
  const examples = { solve: ['x^2 - 5x + 6 = 0', 'x^3 = 2x - 1', 'sin(x) = 1/2', 'a*x + b = c', 'cos(x) = x'], simplify: ['(x^2-1)/(x-1)', 'sin(x)^2 + cos(x)^2', '(x+1)^2 - (x-1)^2'], expand: ['(x+2)^5', '(a+b)^3', '(x-1)(x+1)(x+3)'], factor: ['x^3 - 6x^2 + 11x - 6', 'x^4 - 1', 'x^2*y - y'] }[op]
  return (
    <Panel>
      <Segmented label="Operation" value={op} options={[{ id: 'solve', name: 'Solve' }, { id: 'simplify', name: 'Simplify' }, { id: 'expand', name: 'Expand' }, { id: 'factor', name: 'Factor' }]} onChange={(o) => { setOp(o); if (o !== 'solve' && src.includes('=')) setSrc({ simplify: '(x^2-1)/(x-1)', expand: '(x+2)^5', factor: 'x^4 - 1' }[o]) }} />
      <Field label={op === 'solve' ? 'Equation' : 'Expression'} math value={src} onChange={setSrc} />
      <Examples items={examples} onPick={setSrc} />
      <LabAnswer req={src.trim() ? (op === 'solve' ? { op, src } : { op, src }) : null} />
    </Panel>
  )
}
function Calculus() {
  const [op, setOp] = useSaved<'diff' | 'integrate' | 'limit' | 'taylor'>('calc-op', 'diff')
  const [src, setSrc] = useSaved('calc-src', 'x^2 * sin(x)')
  const [order, setOrder] = useSaved('calc-order', 1)
  const [bounds, setBounds] = useSaved('calc-bounds', { on: false, from: '0', to: 'pi' })
  const [to, setTo] = useSaved('calc-to', '0')
  const [series, setSeries] = useSaved('calc-series', { about: '0', order: 5 })
  const req: LabRequest | null = !src.trim() ? null : op === 'diff' ? { op, src, order } : op === 'limit' ? { op, src, to } : op === 'taylor' ? { op, src, ...series } : bounds.on ? { op: 'definite', src, from: bounds.from, to: bounds.to } : { op, src }
  return (
    <Panel>
      <Segmented label="Operation" value={op} options={[{ id: 'diff', name: 'Derivative' }, { id: 'integrate', name: 'Integral' }, { id: 'limit', name: 'Limit' }, { id: 'taylor', name: 'Series' }]} onChange={setOp} />
      <Field label="Function" math value={src} onChange={setSrc} />
      <div className="row">
        {op === 'diff' && <Slider label="Times" min={1} max={5} step={1} value={order} onChange={setOrder} />}
        {op === 'integrate' && <><Segmented label="Kind of integral" value={bounds.on ? 'on' : 'off'} options={[{ id: 'off', name: 'Antiderivative' }, { id: 'on', name: 'Between limits' }]} onChange={(v) => setBounds({ ...bounds, on: v === 'on' })} />
          {bounds.on && <><Field label="From" math value={bounds.from} onChange={(from) => setBounds({ ...bounds, from })} /><Field label="To" math value={bounds.to} onChange={(t) => setBounds({ ...bounds, to: t })} /></>}</>}
        {op === 'limit' && <Field label="As x approaches" math value={to} onChange={setTo} hint="Use inf or -inf for infinity" />}
        {op === 'taylor' && <><Field label="Around" math value={series.about} onChange={(about) => setSeries({ ...series, about })} /><Slider label="Order" min={1} max={10} step={1} value={series.order} onChange={(o) => setSeries({ ...series, order: o })} /></>}
      </div>
      <Examples items={{ diff: ['x^2 * sin(x)', 'x^x', 'ln(x)/x'], integrate: ['x*sin(x)', '1/(x^3+1)', 'exp(-x^2)', 'x^x'], limit: ['sin(x)/x', '(1+x)^(1/x)', 'abs(x)/x'], taylor: ['exp(x)', 'sin(x)', 'ln(1+x)', '1/(1-x)'] }[op]} onPick={setSrc} />
      <LabAnswer req={req} />
    </Panel>
  )
}

type Cells = string[][]
const resize = (c: Cells, r: number, k: number): Cells => Array.from({ length: r }, (_, i) => Array.from({ length: k }, (_, j) => c[i]?.[j] ?? '0'))
const cell = (s: string): Rat => { const v = evalExact(parse(s.trim() || '0'), { angle: 'rad', ans: null, ansApprox: false }); if (!v || v.n !== 1n || v.p) throw new MathError(`“${s}” needs to be a whole number, fraction or decimal`); return v.q }
const matTex = (m: M.Matrix) => `\\begin{pmatrix}${m.map((r) => r.map((v) => (v.d === 1n ? String(v.n) : `${v.n < 0n ? '-' : ''}\\tfrac{${v.n < 0n ? -v.n : v.n}}{${v.d}}`)).join('&')).join('\\\\')}\\end{pmatrix}`
const matText = (m: M.Matrix) => `[${m.map((r) => `[${r.map(M.ratText).join(', ')}]`).join(', ')}]`
function Grid({ name, cells, onChange }: { name: string; cells: Cells; onChange: (c: Cells) => void }) {
  const [r, k] = [cells.length, cells[0].length]
  return (
    <div className="matrix">
      <header><h2>{name}</h2>
        <label>Rows <select value={r} onChange={(e) => onChange(resize(cells, Number(e.target.value), k))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Columns <select value={k} onChange={(e) => onChange(resize(cells, r, Number(e.target.value)))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label></header>
      <div className="cells" style={{ gridTemplateColumns: `repeat(${k}, minmax(0, 1fr))` }}>
        {cells.map((row, i) => row.map((v, j) => <input key={`${i}-${j}`} aria-label={`${name} row ${i + 1}, column ${j + 1}`} value={v} onFocus={(e) => e.target.select()} onChange={(e) => onChange(cells.map((rr, a) => (a === i ? rr.map((x, b) => (b === j ? e.target.value : x)) : rr)))} />))}
      </div>
    </div>
  )
}
const MAT_OPS = [['det', 'Determinant of A'], ['inv', 'Inverse of A'], ['rank', 'Rank of A'], ['rref', 'Row-reduced A'], ['T', 'Transpose of A'], ['eig', 'Eigenvalues of A'], ['mul', 'A × B'], ['add', 'A + B'], ['sub', 'A − B'], ['solve', 'Solve A x = B']] as const
function Matrices() {
  const [a, setA] = useSaved<Cells>('mat-a', [['2', '1', '0'], ['1', '3', '1'], ['0', '1', '2']])
  const [b, setB] = useSaved<Cells>('mat-b', [['1'], ['2'], ['3']])
  const [op, setOp] = useSaved<(typeof MAT_OPS)[number][0]>('mat-op', 'det')
  const needsB = ['mul', 'add', 'sub', 'solve'].includes(op)
  const out = useMemo(() => attempt(() => {
    const A = a.map((r) => r.map(cell)), B = needsB ? b.map((r) => r.map(cell)) : []
    const mat = (m: M.Matrix) => <Answer big tex={matTex(m)} text={matText(m)} status="exact" />
    const one = (t: string, tex = t) => <Answer big tex={tex} text={t} status="exact" />
    const r = (q: Rat) => one(M.ratText(q), toTex(parse(M.ratText(q))).replaceAll('\\frac', '\\dfrac'))
    switch (op) {
      case 'det': return r(M.determinant(A))
      case 'inv': return mat(M.inverse(A))
      case 'rank': return one(String(M.rank(A)))
      case 'rref': return mat(M.rref(A).m)
      case 'T': return mat(M.transpose(A))
      case 'mul': return mat(M.mulM(A, B))
      case 'add': return mat(M.addM(A, B))
      case 'sub': return mat(M.addM(A, B, -1n))
      case 'solve': {
        const s = M.solveLinear(A, B)
        if (s.kind === 'none') return <Problem>No solution. The equations contradict each other</Problem>
        return <>{mat(s.x.map((v) => [v]))}{s.kind === 'many' && <p className="field-hint">There are infinitely many solutions. This one sets {s.free.map((i) => `x${i + 1}`).join(' and ')} to 0</p>}</>
      }
      case 'eig': return <>{M.roots(M.charPoly(A)).map((e, i) => {
        const ev = e.expr ? evaluate(e.expr, { angle: 'rad' }) : null
        const n = `${pretty(e.re, 10)}${e.im ? ` ${e.im < 0 ? '−' : '+'} ${pretty(Math.abs(e.im), 10)}i` : ''}`
        const text = ev?.ok ? (ev.exact?.text ?? e.expr!) : n
        return <Answer key={i} label={e.times > 1 ? `Appears ${e.times} times` : undefined} tex={ev?.ok ? (ev.exact?.tex ?? ev.inputTex) : undefined} text={text} approx={ev?.ok ? n : undefined} status={ev?.ok ? 'exact' : 'approximate'} />
      })}</>
    }
  }), [a, b, op, needsB])
  return (
    <>
      <div className="two"><Panel><Grid name="A" cells={a} onChange={setA} /></Panel>{needsB && <Panel><Grid name="B" cells={b} onChange={setB} /></Panel>}</div>
      <Panel><div className="chips" role="group" aria-label="Operation">{MAT_OPS.map(([id, name]) => <button key={id} type="button" aria-pressed={op === id} onClick={() => setOp(id)}>{name}</button>)}</div>
        <div className="lab-answer" aria-live="polite">{out.error !== undefined ? <Problem>{out.error}</Problem> : out.value}</div></Panel>
    </>
  )
}

function Statistics() {
  const [xs, setXs] = useSaved('stat-x', '2 4 4 4 5 5 7 9 11 12 12 15')
  const [ys, setYs] = useSaved('stat-y', '')
  const one = useMemo(() => attempt(() => { const v = parseList(xs); return { v, s: summarize(v), bins: histogram(v) } }), [xs])
  const two = useMemo(() => (ys.trim() ? attempt(() => { const [x, y] = [parseList(xs), parseList(ys)]; return { x, y, ...regress(x, y) } }) : null), [xs, ys])
  const s = one.value?.s, f = two?.value
  const ends = f && [Math.min(...f.x), Math.max(...f.x)]
  return (
    <>
      <Panel><div className="two"><Field label="Values" multiline value={xs} onChange={setXs} error={one.error} hint="Separate numbers with spaces, commas or new lines" /><Field label="Paired values (optional)" multiline value={ys} onChange={setYs} error={two?.error} hint="Add a second list to fit a line" /></div></Panel>
      {s && <Panel title="Summary"><dl className="stats">{([['Count', s.n], ['Sum', s.sum], ['Mean', s.mean], ['Median', s.median], ['Mode', s.modes.length ? s.modes.map((m) => pretty(m)).join(', ') : 'None'], ['Smallest', s.min], ['Largest', s.max], ['Lower quartile', s.q1], ['Upper quartile', s.q3], ['Standard deviation (sample)', s.sd], ['Standard deviation (population)', s.popSd], ['Variance (sample)', s.variance]] as [string, number | string][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{typeof v === 'string' ? v : Number.isNaN(v) ? 'Needs 2 values' : pretty(v)}</dd></div>)}</dl></Panel>}
      {one.value && <Panel title="Distribution"><BarChart touching label="Histogram of the values" bars={one.value.bins.map((b) => ({ label: `${pretty(b.from, 4)}–${pretty(b.to, 4)}`, value: b.count }))} names={['Range', 'Count']} /></Panel>}
      {f && ends && <Panel title="Best-fit line">
        <Answer big text={`y = ${pretty(f.slope, 6)}x ${f.intercept < 0 ? '−' : '+'} ${pretty(Math.abs(f.intercept), 6)}`} label={`r = ${Number.isNaN(f.r) ? 'undefined' : pretty(f.r, 5)}`} status="approximate" />
        <LineChart label="Values with their best-fit line" x="x" y="y" series={[{ name: 'Fitted line', color: 1, points: [...new Set([...f.x, ...ends])].sort((a, b) => a - b).map((x) => [x, f.slope * x + f.intercept]) }]} dots={{ name: 'Data', color: 2, points: f.x.map((x, i) => [x, f.y[i]]) }} /></Panel>}
    </>
  )
}

const whole = (s: string) => { const t = s.replace(/[\s,_]/g, ''); if (!/^-?\d+$/.test(t)) throw new MathError('Enter a whole number'); return BigInt(t) }
function Numbers() {
  const [n, setN] = useSaved('nt-n', '360360')
  const [abm, setAbm] = useSaved('nt-abm', { a: '240', b: '46', m: '97' })
  const info = useMemo(() => attempt(() => {
    const v = whole(n)
    if (v < 1n || v >= 10n ** 24n) throw new MathError('Enter a whole number from 1 up to 24 digits')
    const f = M.factorize(v)
    return { v, f, prime: f.length === 1 && f[0][1] === 1, phi: M.totient(f), count: M.divisorCount(f), sum: M.divisorSum(f) }
  }), [n])
  const pair = useMemo(() => attempt(() => {
    const [a, b, m] = [whole(abm.a), whole(abm.b), whole(abm.m)]
    if (m < 1n || b < 0n) throw new MathError('b can’t be negative, and m needs to be 1 or more')
    if (b.toString().length > 400 || m.toString().length > 400) throw new MathError('Those numbers are too long')
    const z = M.bezout(a, b), i = M.bezout(((a % m) + m) % m, m)
    return { z, a, b, m, pow: M.modpow(a, b, m), inv: i.g === 1n ? ((i.x % m) + m) % m : null }
  }), [abm])
  const i = info.value, p = pair.value
  return (
    <div className="two">
      <Panel title="One number"><Field label="Whole number" math value={n} onChange={setN} error={info.error} />
        {i && <><Answer big label={i.v === 1n ? 'Neither prime nor composite' : i.prime ? 'Prime' : 'Prime factors'} tex={i.f.map(([q, e]) => `${q}${e > 1 ? `^{${e}}` : ''}`).join('\\times ') || '1'} text={i.f.map(([q, e]) => `${q}${e > 1 ? `^${e}` : ''}`).join('*') || '1'} status="exact" />
          <dl className="stats"><div><dt>Divisors</dt><dd>{String(i.count)}</dd></div><div><dt>Sum of divisors</dt><dd>{String(i.sum)}</dd></div><div><dt>Euler’s totient</dt><dd>{String(i.phi)}</dd></div><div><dt>In binary</dt><dd>{i.v.toString(2)}</dd></div></dl></>}
      </Panel>
      <Panel title="Modular arithmetic"><div className="row">{(['a', 'b', 'm'] as const).map((k) => <Field key={k} label={k} math value={abm[k]} onChange={(v) => setAbm({ ...abm, [k]: v })} />)}</div>
        {pair.error && <Problem>{pair.error}</Problem>}
        {p && <><Answer label="gcd(a, b)" text={String(p.z.g)} status="exact" /><Answer label="As a combination" text={`${p.z.g} = ${p.a}·(${p.z.x}) + ${p.b}·(${p.z.y})`} status="exact" /><Answer label="aᵇ mod m" text={String(p.pow)} status="exact" />
          {p.inv !== null ? <Answer label="Inverse of a mod m" text={String(p.inv)} status="exact" /> : <p className="field-hint">a has no inverse mod m, because they share a factor</p>}</>}
      </Panel>
    </div>
  )
}

function Patterns() {
  const [seq, setSeq] = useSaved('pat-seq', '1, 1, 2, 3, 5, 8, 13, 21')
  const [dec, setDec] = useSaved('pat-dec', '1.6449340668482264')
  const found = useMemo(() => (seq.trim() ? attempt(() => explain(seq.split(/[\s,;]+/).filter(Boolean).slice(0, 60).map(cell))) : null), [seq])
  const { reply, busy } = useLab<Match[]>(dec.trim() ? { op: 'identify', src: dec } : null)
  const tex = (e: string) => { try { return toTex(parse(e, ['n'])).replaceAll('\\frac', '\\dfrac').replaceAll('\\mathrm{ans}', 'a(n)') } catch { return undefined } }
  return (
    <>
      <p className="lede">These tools suggest formulas that fit your numbers. A match is a lead worth proving, not a proof.</p>
      <div className="two">
        <Panel title="What comes next?"><Field label="Sequence" math value={seq} onChange={setSeq} hint="Whole numbers, fractions or decimals. More terms make a match more convincing" error={found?.error} />
          <Examples items={['1, 4, 9, 16, 25', '3, 6, 12, 24', '1, 2, 6, 24, 120', '2, 3, 5, 7, 11, 13']} onPick={setSeq} />
          {found?.value && (found.value.length ? found.value.map((g) => (
            <div className="guess" key={g.title}><h3>{g.title}</h3>
              {g.expr && (g.expr.startsWith('a(n)') ? <p className="mono">{g.expr}</p> : g.expr.startsWith('ans') ? <Answer label="a(n+1)" tex={tex(g.expr)} text={g.expr.replace('ans', 'a(n)')} /> : <Answer label="a(n)" tex={tex(g.expr)} text={g.expr} />)}
              <p>Next: <span className="mono">{g.next.map(M.ratText).join(', ')}</span></p>
              <p className="field-hint">{g.support} {g.support === 1 ? 'term' : 'terms'} beyond the minimum agree{g.support === 1 ? 's' : ''} with this rule</p></div>
          )) : <Problem>No simple rule fits these terms</Problem>)}
        </Panel>
        <Panel title="What is this number?"><Field label="Decimal, or any expression" math value={dec} onChange={setDec} hint="Give at least 7 digits. Around 15 is much better" />
          <Examples items={['1.6449340668482264', '2.7320508075688773', '0.5493061443340548', 'atan(1)+1/3']} onPick={setDec} />
          <div className="lab-answer" data-busy={busy} aria-live="polite">
            {reply && 'error' in reply && <Problem>{reply.error}</Problem>}
            {reply && 'value' in reply && (reply.value.length ? reply.value.map((m, i) => <div className="guess" key={m.expr}><Answer big={!i} tex={tex(m.expr)} text={m.expr} approx={m.value} /><p className="field-hint">Matches {m.surplus} more digits than chance would explain</p></div>) : <Problem>No short closed form fits every digit</Problem>)}
          </div>
        </Panel>
      </div>
    </>
  )
}
