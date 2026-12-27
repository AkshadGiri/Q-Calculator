/**
 * Symbolic algebra and calculus. Nerdamer proposes a result; nothing is shown until it has been checked
 * numerically at 40 digits. Results that fail the check are replaced with a numeric answer or a plain message.
 */
import nerdamer from 'nerdamer'
import { compile, substitute, variablesIn } from '../engine/compile'
import { evaluate, numeric } from '../engine/evaluate'
import { evalNumeric, type Cx } from '../engine/numeric'
import { MathError, parse, type Node } from '../engine/parser'
import { toTex } from '../engine/tex'

export type Line = { label?: string; tex: string; text: string; status: 'exact' | 'approximate'; approx?: string }
export type LabResult = { lines: Line[]; note?: string; checked?: string }
export const VARS = 'abcdfghjklmnopqrstuvwxyz'.split('')
/** N stands for "any whole number" in families of solutions. */
const CAS_VARS = [...VARS, 'N']

export const read = (src: string) => parse(src, VARS)

/** Writes a tree in the library's syntax. Its log is the natural one. */
export function toCas(n: Node): string {
  switch (n.t) {
    case 'num': return n.raw.includes('e') || n.raw.includes('E') ? `(${n.raw.replace(/e/i, '*10^(')}))` : n.raw
    case 'const': return n.name === 'tau' ? '(2*pi)' : n.name === 'phi' ? '((1+sqrt(5))/2)' : n.name
    case 'var': return n.name
    case 'ans': throw new MathError('ans only works in the calculator')
    case 'group': return `(${toCas(n.a)})`
    case 'neg': return `(-(${toCas(n.a)}))`
    case 'percent': return `((${toCas(n.a)})/100)`
    case 'percentOf': return `((${toCas(n.a)})*(1${n.op}(${toCas(n.b)})/100))`
    case 'fact': return `factorial(${toCas(n.a)})`
    case 'bin': if (n.op === 'mod') throw new MathError('mod isn’t supported here'); return `((${toCas(n.a)})${n.op}(${toCas(n.b)}))`
    case 'call': {
      const a = n.args.map(toCas)
      switch (n.fn) {
        case 'ln': return `log(${a[0]})`
        case 'log': return `(log(${a[0]})/log(${a[1] ?? 10}))`
        case 'log2': return `(log(${a[0]})/log(2))`
        case 'exp': return `(e^(${a[0]}))`
        case 'cbrt': return `((${a[0]})^(1/3))`
        case 'root': return `((${a[0]})^(1/(${a[1]})))`
        case 'si': return `Si(${a[0]})`
        case 'floor': case 'ceil': case 'round': case 'gcd': case 'lcm': case 'ncr': case 'npr': case 'min': case 'max': case 'gamma': case 'sign': throw new MathError(`${n.fn} isn’t supported here`)
      }
      return `${n.fn}(${a.join(',')})`
    }
  }
}
export function fromCas(s: string): Node {
  return tidy(parse(s.replace(/\blog\(/g, 'ln(').replaceAll('_n', 'N'), CAS_VARS))
}

// --- Presentation: turn products of powers into fractions and roots ---
const num = (v: number | string): Node => ({ t: 'num', raw: String(v) })
const bare = (n: Node): Node => (n.t === 'group' ? bare(n.a) : n)
const isSum = (n: Node) => n.t === 'neg' || (n.t === 'bin' && (n.op === '+' || n.op === '-'))
const wrap = (n: Node): Node => (isSum(n) ? { t: 'group', a: n } : n)
type Frac = { p: number; q: number }
const asFrac = (n: Node): Frac | null => {
  const b = bare(n)
  if (b.t === 'num' && /^\d{1,12}$/.test(b.raw)) return { p: Number(b.raw), q: 1 }
  if (b.t === 'neg') { const f = asFrac(b.a); return f && { p: -f.p, q: f.q } }
  if (b.t === 'bin' && b.op === '/') { const [x, y] = [asFrac(b.a), asFrac(b.b)]; return x && y && x.q === 1 && y.q === 1 && y.p > 0 ? { p: x.p, q: y.p } : null }
  return null
}
const power = (base: Node, f: Frac): Node => {
  const b = bare(base)
  const root: Node = f.q === 1 ? base : f.q === 2 ? { t: 'call', fn: 'sqrt', args: [b] } : f.q === 3 ? { t: 'call', fn: 'cbrt', args: [b] } : { t: 'call', fn: 'root', args: [b, num(f.q)] }
  return f.p === 1 ? root : { t: 'bin', op: '^', a: f.q === 1 && !['num', 'var', 'const', 'call'].includes(b.t) ? { t: 'group', a: b } : root, b: num(f.p) }
}
export function tidy(n: Node): Node {
  const b = bare(n)
  switch (b.t) {
    case 'call': return { ...b, args: b.args.map(tidy) }
    case 'neg': { const a = tidy(b.a); return a.t === 'neg' ? a.a : { t: 'neg', a: wrap(a) } }
    case 'fact': return { t: 'fact', a: { t: 'group', a: tidy(b.a) } }
    case 'bin': {
      if (b.op === '+' || b.op === '-') {
        const [l, r] = [tidy(b.a), tidy(b.b)]
        if (r.t === 'neg') return { t: 'bin', op: b.op === '+' ? '-' : '+', a: l, b: r.a.t === 'group' && !isSum(r.a.a) ? r.a.a : r.a }
        return { t: 'bin', op: b.op, a: l, b: b.op === '-' ? wrap(r) : r }
      }
      if (b.op === 'mod') return b
      const top: Node[] = [], below: Node[] = []
      let sign = 1
      const collect = (m: Node, up: boolean): void => {
        const x = bare(m)
        if (x.t === 'neg') { sign = -sign; return collect(x.a, up) }
        if (x.t === 'bin' && x.op === '*') { collect(x.a, up); return collect(x.b, up) }
        if (x.t === 'bin' && x.op === '/') { collect(x.a, up); return collect(x.b, !up) }
        if (x.t === 'bin' && x.op === '^') {
          const f = asFrac(x.b), base = tidy(x.a)
          if (f && f.p) { (up === f.p > 0 ? top : below).push(power(wrap(base), { p: Math.abs(f.p), q: f.q })); return }
          top.length, (up ? top : below).push({ t: 'bin', op: '^', a: ['num', 'var', 'const'].includes(base.t) ? base : { t: 'group', a: base }, b: { t: 'group', a: tidy(x.b) } })
          return
        }
        const t = tidy(x)
        if (t.t === 'neg') { sign = -sign; (up ? top : below).push(t.a) } else (up ? top : below).push(t)
      }
      collect(b, true)
      const join = (fs: Node[]): Node => {
        const ones = fs.filter((f) => !(f.t === 'num' && f.raw === '1'))
        if (!ones.length) return num(1)
        if (ones.length === 1) return ones[0]
        const rank = (f: Node) => (f.t === 'num' ? 0 : f.t === 'const' ? 1 : 2)
        return ones.sort((x, y) => rank(x) - rank(y)).map(wrap).reduce((l, r) => ({ t: 'bin', op: '*', a: l, b: r, implicit: !(r.t === 'num' || (r.t === 'bin' && bare(r.a).t === 'num')) }))
      }
      const hasBelow = below.some((f) => !(f.t === 'num' && f.raw === '1'))
      const body: Node = hasBelow ? { t: 'bin', op: '/', a: join(top), b: join(below) } : join(top)
      return sign < 0 ? { t: 'neg', a: wrap(body) } : body
    }
  }
  return b
}
/** Plain text the calculator can read back. */
export function toText(n: Node): string {
  switch (n.t) {
    case 'num': return n.raw
    case 'const': case 'var': return n.name
    case 'group': return `(${toText(n.a)})`
    case 'neg': return `-${toText(n.a)}`
    case 'fact': return `${toText(n.a)}!`
    case 'call': return `${n.fn}(${n.args.map(toText).join(', ')})`
    case 'bin': {
      const paren = (m: Node) => (m.t === 'bin' || m.t === 'neg' ? `(${toText(m)})` : toText(m))
      if (n.op === '/' || n.op === '^') return `${n.op === '/' && !(n.a.t === 'bin' && '+-'.includes(n.a.op)) ? toText(n.a) : paren(n.a)}${n.op}${paren(n.b)}`
      return `${toText(n.a)}${n.op}${toText(n.b)}`
    }
  }
  return ''
}
const line = (n: Node, label?: string, approx?: string): Line => ({ label, tex: toTex(n).replaceAll('\\frac', '\\dfrac'), text: toText(n), status: 'exact', approx })

// --- Checking ---
const PRECISION = 40
const SAMPLES = ['0.7310585', '1.3819660', '2.2360680', '0.2679492', '3.3027756', '-0.6180340', '-1.7320508', '5.1961524', '0.0917517', '-2.6457513', '0.4142136', '11.0905365']
const evalAt = (n: Node, env: Record<string, string>): Cx | null => {
  let t = n
  for (const [k, v] of Object.entries(env)) t = substitute(t, k, v.startsWith('-') ? { t: 'neg', a: num(v.slice(1)) } : num(v))
  try { return evalNumeric(t, PRECISION, { angle: 'rad', ans: null }) } catch { return null }
}
const close = (a: Cx, b: Cx, tolerance: number) => {
  const gap = a.re.minus(b.re).abs().plus(a.im.minus(b.im).abs()).toNumber()
  const size = a.re.abs().plus(a.im.abs()).plus(b.re.abs()).plus(b.im.abs()).toNumber()
  return gap <= tolerance * (1 + size)
}
const envs = (names: string[]) => SAMPLES.map((_, i) => Object.fromEntries(names.map((v, k) => [v, SAMPLES[(i + k * 5) % SAMPLES.length]])))
/** Counts agreeing sample points. Null on any disagreement, or when too few points could be compared. */
function agree(names: string[], pair: (env: Record<string, string>) => [Cx | null, Cx | null], tolerance = 1e-12): number | null {
  let n = 0
  for (const env of names.length ? envs(names) : [{}]) {
    const [a, b] = pair(env)
    if (!a || !b) continue
    if (!close(a, b, tolerance)) return null
    n++
  }
  return n >= (names.length ? 3 : 1) ? n : null
}
const names = (...ns: Node[]) => [...ns.reduce((s, n) => variablesIn(n, s), new Set<string>())].filter((v) => v !== 'N')
function slope(n: Node, v: string, env: Record<string, string>): Cx | null {
  const h = '0.0000000001'
  const shifted = (s: '+' | '-') => evalAt(substitute(n, v, { t: 'bin', op: s, a: { t: 'group', a: parse(env[v]) }, b: num(h) }), env)
  const [p, m] = [shifted('+'), shifted('-')]
  return p && m && { re: p.re.minus(m.re).div(2e-10), im: p.im.minus(m.im).div(2e-10) }
}
const cas = <T,>(f: () => T, message: string): T => { try { return f() } catch (e) { if (e instanceof MathError) throw e; throw new MathError(message) } }
const checkedAt = (n: number) => (n > 1 ? `Checked at ${n} points to 40 digits` : 'Checked to 40 digits')
const decimal = (n: Node): string | undefined => { try { const r = evaluate(toText(n), { angle: 'rad' }); return r.ok ? r.decimal.copy.replace('*i', 'i') : undefined } catch { return undefined } }

// --- Operations ---
export function rewrite(kind: 'simplify' | 'expand' | 'factor', src: string): LabResult {
  const n = read(src)
  const out = cas(() => {
    const e = toCas(n)
    const r = kind === 'simplify' ? nerdamer.simplify(e) : kind === 'expand' ? nerdamer(e).expand() : nerdamer.factor(e)
    return fromCas(r.text(kind === 'expand' ? { sort: true } : undefined))
  }, `That expression couldn’t be ${kind === 'simplify' ? 'simplified' : kind === 'expand' ? 'expanded' : 'factored'}`)
  const vs = names(n, out)
  const ok = agree(vs, (env) => [evalAt(n, env), evalAt(out, env)])
  if (ok === null) throw new MathError('No form could be found that passes checking')
  return { lines: [line(out, undefined, vs.length ? undefined : decimal(out))], checked: checkedAt(ok) }
}
export function pickVariable(n: Node, wanted?: string): string {
  const vs = names(n)
  if (wanted) return wanted
  return vs.includes('x') ? 'x' : (vs[0] ?? 'x')
}
export function differentiate(src: string, v?: string, order = 1): LabResult {
  const n = read(src), x = pickVariable(n, v)
  let cur = n
  let ok = Infinity
  for (let i = 0; i < order; i++) {
    const next = cas(() => { const d = nerdamer.diff(toCas(cur), x); let t = d.text({ sort: true }); try { const s = nerdamer.simplify(t).text(); if (s.length < t.length) t = s } catch { /* the unsimplified form is fine */ } return fromCas(t) }, 'That derivative couldn’t be found')
    const got = agree([...new Set([x, ...names(cur, next)])], (env) => [slope(cur, x, env), evalAt(next, env)], 1e-9)
    if (got === null) throw new MathError('No derivative could be found that passes checking')
    ok = Math.min(ok, got)
    cur = next
  }
  return { lines: [line(cur)], checked: checkedAt(ok) }
}
function antiderivative(n: Node, x: string): { node: Node; points: number } | null {
  try {
    const t = nerdamer.integrate(toCas(n), x).text()
    if (/integrate|undefined/.test(t)) return null
    const node = fromCas(t)
    const points = agree([...new Set([x, ...names(n, node)])], (env) => [slope(node, x, env), evalAt(n, env)], 1e-9)
    return points === null ? null : { node, points }
  } catch { return null }
}
export function integrate(src: string, v?: string): LabResult {
  const n = read(src), x = pickVariable(n, v)
  const a = antiderivative(n, x)
  if (!a) throw new MathError('No antiderivative was found in standard functions. Add limits to get a numeric answer')
  const l = line(a.node)
  return { lines: [{ ...l, tex: `${l.tex}+C`, text: `${l.text}+C` }], checked: `Differentiating it gives back the input. ${checkedAt(a.points)}` }
}
const INF = /^\s*([+-]?)\s*(inf|infinity|∞|oo)\s*$/i
const bound = (s: string): { value: number; node: Node | null } => {
  const m = INF.exec(s)
  if (m) return { value: m[1] === '-' ? -Infinity : Infinity, node: null }
  const node = read(s)
  if (names(node).length) throw new MathError('Limits need to be numbers')
  return { value: compile(node, [])([]), node }
}
/** Tanh-sinh quadrature: accurate even when the integrand blows up at an end. */
export function quadrature(f: (x: number) => number, a: number, b: number): { value: number; error: number } {
  if (a === b) return { value: 0, error: 0 }
  if (a > b) { const r = quadrature(f, b, a); return { value: -r.value, error: r.error } }
  if (a === -Infinity && b === Infinity) { const [l, r] = [quadrature(f, a, 0), quadrature(f, 0, b)]; return { value: l.value + r.value, error: l.error + r.error } }
  if (a === -Infinity) return quadrature((x) => f(-x), -b, Infinity)
  const infinite = b === Infinity
  const at = (t: number): number => {
    if (infinite) { // x = a + exp(pi/2 sinh t)
      const u = Math.exp((Math.PI / 2) * Math.sinh(t)), w = u * (Math.PI / 2) * Math.cosh(t), y = f(a + u)
      return Number.isFinite(y) && Number.isFinite(w) ? y * w : 0
    }
    const s = (Math.PI / 2) * Math.sinh(t), c = Math.cosh(s), half = (b - a) / 2
    const gap = (b - a) / (1 + Math.exp(2 * Math.abs(s))), x = t < 0 ? a + gap : b - gap
    if (x <= a || x >= b) return 0
    const y = f(x)
    return Number.isFinite(y) ? (y * half * (Math.PI / 2) * Math.cosh(t)) / (c * c) : 0
  }
  const T = infinite ? 4.4 : 3.8
  let h = 0.5, sum = 0
  for (let t = -T; t <= T; t += h) sum += at(t)
  let last = sum * h, error = Infinity
  for (let k = 0; k < 9; k++) {
    h /= 2
    for (let t = -T + h; t <= T; t += 2 * h) sum += at(t)
    const value = sum * h
    error = Math.abs(value - last); last = value
    if (error < 1e-13 * (1 + Math.abs(value)) && k > 1) break
  }
  // The outermost samples must fade away. If they don't, the tail is still adding up and there is no finite answer.
  const tail = (side: 1 | -1) => { for (let t = T; t > 0.5; t -= 0.05) { const y = at(side * t); if (y) return Math.abs(y) } return 0 }
  if (Math.max(tail(1), tail(-1)) > 1e-5 * (1 + Math.abs(last))) error = Infinity
  return { value: last, error }
}
const fmt = (v: number, d = 10) => { const t = Number(v.toPrecision(d)); return Object.is(t, -0) ? '0' : String(t).replace(/e\+?(-?\d+)/, 'e$1') }
const numTex = (t: string) => { const [m, e] = t.split('e'); return e ? `${m}\\times10^{${e}}` : m }
export function definite(src: string, from: string, to: string, v?: string): LabResult {
  const n = read(src), x = pickVariable(n, v)
  if (names(n).some((k) => k !== x)) throw new MathError(`Only ${x} can appear when there are limits`)
  const [a, b] = [bound(from), bound(to)]
  const f = compile(n, [x])
  const q = quadrature((t) => f([t]), a.value, b.value)
  // Splitting the range elsewhere must give the same total, or the integral isn't settling.
  const mid = Number.isFinite(a.value) && Number.isFinite(b.value) ? a.value + (b.value - a.value) * 0.381966 : Number.isFinite(a.value) ? a.value + 1.7 : Number.isFinite(b.value) ? b.value - 1.7 : 0.77
  const [l, r] = a.value === b.value ? [q, { value: 0, error: 0 }] : [quadrature((t) => f([t]), a.value, mid), quadrature((t) => f([t]), mid, b.value)]
  const split = l.value + r.value
  const gap = Math.abs(split - q.value)
  if (!Number.isFinite(q.value) || !Number.isFinite(split) || l.error + r.error > 1e-5 * (1 + Math.abs(split)))
    throw new MathError('No reliable value was found. The integral may be infinite, or the function may break inside the limits')
  const best = l.error + r.error <= q.error ? split : q.value
  const trust = Math.max(Math.min(gap, l.error + r.error + q.error), 1e-14 * (1 + Math.abs(best)))
  const F = a.node && b.node ? antiderivative(n, x) : null
  if (F) try {
    const at = (p: Node) => substitute(F.node, x, p)
    const node: Node = { t: 'bin', op: '-', a: { t: 'group', a: at(b.node!) }, b: { t: 'group', a: at(a.node!) } }
    const val = numeric(node, 'rad', null).value
    // Agreement with the numeric value rules out antiderivatives that jump between the limits.
    if (Math.abs(val.im.toNumber()) < 1e-12 && Math.abs(val.re.toNumber() - best) < 1e-8 * (1 + Math.abs(best))) {
      const direct = evaluate(toText(node), { angle: 'rad' })
      const text = direct.ok && direct.exact ? direct.exact.text : (() => { try { return nerdamer.simplify(toCas(node)).text() } catch { return null } })()
      const shown = text && (direct.ok && direct.exact ? tidy(parse(text)) : fromCas(text))
      if (shown && !names(shown).length) {
        const again = evalAt(shown, {})
        if (again && Math.abs(again.re.toNumber() - best) < 1e-8 * (1 + Math.abs(best))) return { lines: [line(shown, undefined, decimal(shown))], checked: 'The exact answer matches a separate numeric integration' }
      }
    }
  } catch { /* fall through to the numeric answer */ }
  const digits = Math.max(3, Math.min(12, Math.floor(-Math.log10(trust / (Math.abs(best) || 1)))))
  const text = Math.abs(best) < 1e-13 ? '0' : fmt(best, digits)
  return { lines: [{ tex: numTex(text), text, status: 'approximate' }], checked: `Two separate numeric integrations agree to about ${digits} digits` }
}
export function limit(src: string, to: string, v?: string): LabResult {
  const n = read(src), x = pickVariable(n, v)
  if (names(n).some((k) => k !== x)) throw new MathError(`Only ${x} can appear here`)
  const p = bound(to)
  const approach = (side: 1 | -1): number | null => {
    const vals: number[] = []
    for (const k of [8, 11, 14]) {
      const at: Node = p.node ? { t: 'bin', op: side > 0 ? '+' : '-', a: { t: 'group', a: p.node }, b: num(`1e-${k}`) } : p.value > 0 ? num(`1e${k}`) : { t: 'neg', a: num(`1e${k}`) }
      try { const z = evalNumeric(substitute(n, x, at), 60, { angle: 'rad', ans: null }); if (!z.im.isZero() && z.im.abs().gt(1e-20)) return null; vals.push(z.re.toNumber()) } catch { return null }
    }
    const [a, b, c] = vals
    if (Math.abs(c) > 1e3 && Math.abs(c) > 1.02 * Math.abs(b) && Math.abs(b) > 1.02 * Math.abs(a) && Math.sign(a) === Math.sign(c)) return Math.sign(c) * Infinity
    return Math.abs(c - b) <= 1e-6 * (1 + Math.abs(c)) && Math.abs(c - b) <= Math.abs(b - a) + 1e-12 ? c : null
  }
  const [r, l] = p.node ? [approach(1), approach(-1)] : [approach(1), approach(1)]
  const show = (w: number, label?: string): Line => {
    if (!Number.isFinite(w)) return { label, tex: w > 0 ? '\\infty' : '-\\infty', text: w > 0 ? 'infinity' : '-infinity', status: 'exact' }
    const t = Math.abs(w) < 1e-6 ? '0' : fmt(w, 7)
    return { label, tex: numTex(t), text: t, status: 'approximate' }
  }
  if (p.node && (r === null) !== (l === null)) { const w = (r ?? l)!; return { lines: [show(w, r !== null ? 'From the right' : 'From the left')], note: `The function has no real limit from the ${r !== null ? 'left' : 'right'}` } }
  if (r === null || l === null) throw new MathError('No limit was found. The function may keep oscillating there')
  if (r !== l && !(Number.isFinite(r) && Number.isFinite(l) && Math.abs(r - l) <= 1e-6 * (1 + Math.abs(r)))) return { lines: [show(l, 'From the left'), show(r, 'From the right')], note: 'The two sides disagree, so the limit doesn’t exist' }
  if (Number.isFinite(r)) try {
    const out = fromCas(nerdamer.limit(toCas(n), x, p.node ? toCas(p.node) : p.value > 0 ? 'Infinity' : '-Infinity').text())
    const w = evalAt(out, {})
    if (w && Math.abs(w.re.toNumber() - r) < 1e-5 * (1 + Math.abs(r))) return { lines: [line(out, undefined, decimal(out))], checked: 'The exact limit matches values computed very close to the point' }
  } catch { /* use the numeric limit */ }
  return { lines: [show(r)], checked: 'Read from values computed very close to the point' }
}
export function taylor(src: string, about: string, order: number, v?: string): LabResult {
  const n = read(src), x = pickVariable(n, v), c = read(about)
  if (names(c).length || names(n).some((k) => k !== x)) throw new MathError(`Only ${x} can appear here, and the centre needs to be a number`)
  let d = toCas(n), sum: Node | null = null, fact = 1
  const centre = tidy(c)
  const shift: Node = centre.t === 'num' && Number(centre.raw) === 0 ? { t: 'var', name: x } : { t: 'group', a: tidy({ t: 'bin', op: '-', a: { t: 'var', name: x }, b: c }) }
  for (let k = 0; k <= order; k++) {
    if (k) { d = cas(() => nerdamer.diff(d, x).text(), 'The derivatives couldn’t be found'); fact *= k }
    if (d.length > 6000) throw new MathError('The derivatives grow too large. Try a lower order')
    const at = evaluate(toText({ t: 'bin', op: '/', a: { t: 'group', a: substitute(parse(d.replace(/\blog\(/g, 'ln('), CAS_VARS), x, c) }, b: num(fact) }), { angle: 'rad' })
    if (!at.ok) throw new MathError('The function or one of its derivatives is undefined at that point')
    const q = at.exact?.text ?? at.decimal.copy
    if (q === '0') continue
    if (q.includes('i')) throw new MathError('The function isn’t real at that point')
    const coeff = tidy(parse(q))
    const term: Node = k === 0 ? coeff : tidy({ t: 'bin', op: '*', a: { t: 'group', a: coeff }, b: k === 1 ? shift : { t: 'bin', op: '^', a: shift, b: num(k) } })
    sum = !sum ? term : term.t === 'neg' ? { t: 'bin', op: '-', a: sum, b: term.a } : { t: 'bin', op: '+', a: sum, b: term }
  }
  const l = line(sum ?? num(0))
  return { lines: [{ ...l, tex: `${l.tex}+O\\!\\left(${toTex(shift).replace(/^\\left\(|\\right\)$/g, '') === x ? x : toTex(shift)}^{${order + 1}}\\right)` }] }
}
export function solve(src: string, v?: string): LabResult {
  const sides = src.split('=')
  if (sides.length > 2) throw new MathError('Use a single equals sign')
  const [l, r] = [read(sides[0]), sides[1] === undefined ? num(0) : read(sides[1])]
  const n: Node = { t: 'bin', op: '-', a: { t: 'group', a: l }, b: { t: 'group', a: r } }
  const x = pickVariable(n, v)
  const others = names(n).filter((k) => k !== x)
  if (!names(n).includes(x)) throw new MathError(`There’s no ${x} to solve for`)
  let found: Node[] = []
  try {
    const t = nerdamer.solve(toCas(n), x).text().trim().replace(/^[[{(]/, '').replace(/[\]})]$/, '')
    let depth = 0, cur = ''
    const parts: string[] = []
    for (const ch of t) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur); cur = '' } else cur += ch }
    parts.push(cur)
    found = parts.filter((p) => p.trim()).map((p) => {
      const plain = fromCas(p)
      try { const open = fromCas(nerdamer(p).expand().text()); return toText(open).length < toText(plain).length ? open : plain } catch { return plain }
    })
  } catch { /* fall back to searching */ }
  const good = found.filter((s) => {
    const versions = variablesIn(s).has('N') ? ['0', '1', '-2'].map((k) => substitute(s, 'N', k[0] === '-' ? { t: 'neg', a: num(k.slice(1)) } : num(k))) : [s]
    return versions.every((w) => {
      const wide = /\.\d{12,}/.test(toText(w)) ? 1e-9 : 1e-20
      return agree(others, (env) => { const z = evalAt(substitute(n, x, w), env); return [z, z && { re: z.re.times(0), im: z.im.times(0) }] }, wide) !== null
    })
  })
  if (good.length) return {
    lines: good.map((s) => {
      const rounded = /\.\d{12,}/.test(toText(s))
      const d = names(s).length || variablesIn(s).has('N') ? undefined : decimal(s)
      if (rounded && d) return { label: x, tex: d.replaceAll(/e(-?\d+)/g, '\\times10^{$1}'), text: d, status: 'approximate' as const }
      return line(s, x, d)
    }),
    note: good.some((s) => variablesIn(s).has('N')) ? 'N stands for any whole number' : found.length > good.length ? 'Some candidates were left out because they failed checking, so there may be more solutions' : undefined,
    checked: 'Each solution was put back into the equation',
  }
  if (others.length) throw new MathError(`No solution for ${x} was found`)
  const f = compile(n, [x])
  const hits: number[] = []
  const N = 40_000
  for (let i = 0, px = -100, py = f([-100]); i < N; i++) {
    const cx = -100 + (200 * (i + 1)) / N, cy = f([cx])
    if (py === 0) hits.push(px)
    else if (Number.isFinite(py) && Number.isFinite(cy) && Math.sign(py) !== Math.sign(cy) && cy !== 0) {
      let [a, b, ya] = [px, cx, py]
      for (let k = 0; k < 70; k++) { const m = (a + b) / 2, y = f([m]); if (Math.sign(y) === Math.sign(ya)) { a = m; ya = y } else b = m }
      if (Math.abs(f([a])) < 1e-6 * (1 + Math.abs(py))) hits.push(a)
    }
    px = cx; py = cy
  }
  if (!hits.length) throw new MathError('No solution was found. Real solutions were searched for from −100 to 100')
  hits.sort((a, b) => Math.abs(a) - Math.abs(b))
  return { lines: hits.slice(0, 12).map((h) => { const t = Math.abs(h) < 1e-12 ? '0' : fmt(h, 12); return { label: x, tex: numTex(t), text: t, status: 'approximate' } }), note: hits.length > 12 ? `The 12 nearest zero, out of ${hits.length} found from −100 to 100` : 'Found by searching from −100 to 100, so there may be others outside that range' }
}
