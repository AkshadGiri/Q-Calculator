/**
 * Exact evaluation. Values have the form q * sqrt(n) * pi^p, with q a fraction and n squarefree.
 * That covers fractions, surds and the special angles. Anything outside it returns null, and the
 * numeric evaluator takes over.
 */
import { MathError, type FnName, type Node } from './parser'
import * as R from './rational'
import { rat, type Rat } from './rational'

export type Exact = { q: Rat; n: bigint; p: number }
export type Angle = 'rad' | 'deg'
type Ctx = { angle: Angle; ans: Node | null; ansApprox: boolean }

const of = (q: Rat, n = 1n, p = 0): Exact => (q.n === 0n ? { q, n: 1n, p: 0 } : { q, n, p })
const int = (x: number | bigint) => of(rat(BigInt(x)))
const isRat = (x: Exact) => x.n === 1n && x.p === 0

const mul = (a: Exact, b: Exact): Exact => {
  const g = R.bgcd(a.n, b.n)
  return of(R.mul(R.mul(a.q, b.q), rat(g)), (a.n / g) * (b.n / g), a.p + b.p)
}
const inv = (a: Exact): Exact => of(R.div(rat(1n), R.mul(a.q, rat(a.n))), a.n, -a.p)
const neg = (a: Exact): Exact => ({ ...a, q: R.neg(a.q) })
const add = (a: Exact, b: Exact): Exact | null => {
  if (a.q.n === 0n) return b
  if (b.q.n === 0n) return a
  return a.n === b.n && a.p === b.p ? of(R.add(a.q, b.q), a.n, a.p) : null
}

function sqrtOf(a: Exact): Exact | null {
  if (a.q.n < 0n || a.n !== 1n || a.p % 2) return null
  let rest = a.q.n * a.q.d
  if (rest === 0n) return a
  const r = R.iroot(rest, 2n)
  if (r * r === rest) return of(rat(r, a.q.d), 1n, a.p / 2)
  if (rest > 10n ** 15n) return null
  let outside = 1n
  // Any square factor f*f left after this loop would need f above the cube root of the remainder.
  for (let f = 2n; f * f * f <= rest; f++) while (rest % (f * f) === 0n) { rest /= f * f; outside *= f }
  const s = R.iroot(rest, 2n)
  if (s * s === rest) { outside *= s; rest = 1n }
  return of(rat(outside, a.q.d), rest, a.p / 2)
}

function pow(a: Exact, b: Exact): Exact | null {
  if (!isRat(b)) return null
  if (R.isInt(b.q)) {
    const e = b.q.n
    const q = R.powInt(a.q, e)
    if (!q) return null
    if (isRat(a)) return of(q)
    if (R.babs(e) > 1000n) return null
    // sqrt(n)^e = n^floor(e/2) * sqrt(n)^(e mod 2)
    const half = R.floor(rat(e, 2n))
    const surd = R.powInt(rat(a.n), half)
    return surd && of(R.mul(q, surd), e % 2n === 0n ? 1n : a.n, a.p * Number(e))
  }
  if (!isRat(a) || a.q.n < 0n || b.q.d > 64n) return null
  if (a.q.n === 0n) { if (b.q.n < 0n) throw new MathError('Division by zero'); return a }
  const k = b.q.d
  const [n, d] = [R.iroot(a.q.n, k), R.iroot(a.q.d, k)]
  if (n ** k === a.q.n && d ** k === a.q.d) { const q = R.powInt(rat(n, d), b.q.n); return q && of(q) }
  if (k === 2n) { const s = sqrtOf(a); return s && pow(s, of(rat(b.q.n))) }
  return null
}

export function factorial(n: bigint): bigint {
  let r = 1n
  for (let i = 2n; i <= n; i++) r *= i
  return r
}
const MAX_FACTORIAL = 3000n

/** The angle as a multiple of a quarter turn's twelfths: k where angle = k * 15 degrees. Null if not on that grid. */
function gridAngle(a: Exact, angle: Angle): number | null {
  let deg: Rat
  if (a.q.n === 0n) deg = a.q
  else if (angle === 'deg') { if (!isRat(a)) return null; deg = a.q }
  else { if (a.n !== 1n || a.p !== 1) return null; deg = R.mul(a.q, rat(180n)) }
  const k = R.div(R.mod(deg, rat(360n)), rat(15n))
  return R.isInt(k) ? Number(k.n) : null
}
const HALF = of(rat(1n, 2n))
const surd = (n: bigint, d: bigint) => of(rat(1n, d), n)
/** sin at 0, 30, 45, 60, 90 degrees, by 15 degree step. */
const SIN: Record<number, Exact> = { 0: int(0), 2: HALF, 3: surd(2n, 2n), 4: surd(3n, 2n), 6: int(1) }
function sinGrid(k: number): Exact | null {
  k = ((k % 24) + 24) % 24
  if (k > 12) { const v = sinGrid(k - 12); return v && neg(v) }
  return SIN[k > 6 ? 12 - k : k] ?? null
}
const same = (a: Exact, b: Exact) => R.eq(a.q, b.q) && a.n === b.n && a.p === b.p
const angleOut = (steps: number, angle: Angle) => (angle === 'deg' ? int(steps * 15) : of(rat(BigInt(steps), 12n), 1n, 1))

function call(fn: FnName, args: Exact[], node: Node[], ctx: Ctx): Exact | null {
  const [a, b] = args
  const rats = args.every(isRat)
  const ints = rats && args.every((x) => R.isInt(x.q))
  switch (fn) {
    case 'sin': case 'cos': case 'tan': {
      const k = gridAngle(a, ctx.angle)
      if (k === null) return null
      if (fn === 'sin') return sinGrid(k)
      if (fn === 'cos') return sinGrid(k + 6)
      const [s, c] = [sinGrid(k), sinGrid(k + 6)]
      if (!s || !c) return null
      if (c.q.n === 0n) throw new MathError('tan is undefined at this angle')
      return mul(s, inv(c))
    }
    case 'asin': case 'acos':
      for (let k = -6; k <= 6; k++) { const v = sinGrid(k); if (v && same(v, a)) return angleOut(fn === 'asin' ? k : 6 - k, ctx.angle) }
      return null
    case 'atan':
      for (const k of [-4, -3, -2, 0, 2, 3, 4]) if (same(mul(sinGrid(k)!, inv(sinGrid(k + 6)!)), a)) return angleOut(k, ctx.angle)
      return null
    case 'sec': case 'csc': { const v = call(fn === 'sec' ? 'cos' : 'sin', args, node, ctx); if (v?.q.n === 0n) throw new MathError(`${fn} is undefined at this angle`); return v && inv(v) }
    case 'cot': { const [c, s] = [call('cos', args, node, ctx), call('sin', args, node, ctx)]; if (s?.q.n === 0n) throw new MathError('cot is undefined at this angle'); return c && s && mul(c, inv(s)) }
    case 'erf': case 'si': return a.q.n === 0n ? a : null
    case 'sinh': case 'tanh': case 'asinh': case 'atanh': return a.q.n === 0n ? a : null
    case 'cosh': case 'exp': return a.q.n === 0n ? int(1) : null
    case 'sqrt': return sqrtOf(a)
    case 'cbrt': {
      if (!isRat(a)) return null
      const v = pow({ ...a, q: { n: R.babs(a.q.n), d: a.q.d } }, of(rat(1n, 3n)))
      return v && (a.q.n < 0n ? neg(v) : v)
    }
    case 'root': return isRat(b) && b.q.n !== 0n ? pow(a, inv(b)) : null
    case 'ln': return isRat(a) && R.eq(a.q, rat(1n)) ? int(0) : null
    case 'log': case 'log2': {
      const base = fn === 'log2' ? int(2) : args.length === 2 ? b : int(10)
      return isRat(a) && isRat(base) ? logExact(a.q, base.q) : null
    }
    case 'abs': return a.q.n < 0n ? neg(a) : a
    case 'sign': return int(a.q.n > 0n ? 1 : a.q.n < 0n ? -1 : 0)
    case 'floor': return rats ? int(R.floor(a.q)) : null
    case 'ceil': return rats ? int(-R.floor(R.neg(a.q))) : null
    case 'round': return rats ? int((a.q.n < 0n ? -1n : 1n) * R.floor(R.add({ n: R.babs(a.q.n), d: a.q.d }, rat(1n, 2n)))) : null
    case 'gamma': return ints && a.q.n > 0n && a.q.n <= MAX_FACTORIAL ? int(factorial(a.q.n - 1n)) : null
    case 'gcd': case 'lcm': {
      if (!rats) return null
      if (!ints) throw new MathError(`${fn} needs whole numbers`)
      const xs = args.map((x) => R.babs(x.q.n))
      return int(xs.reduce((x, y) => (fn === 'gcd' ? R.bgcd(x, y) : x && y ? (x / R.bgcd(x, y)) * y : 0n)))
    }
    case 'ncr': case 'npr': {
      if (!rats) return null
      const [n, r] = [a.q.n, b.q.n]
      if (!ints || n < 0n || r < 0n) throw new MathError(`${fn === 'ncr' ? 'nCr' : 'nPr'} needs whole numbers that aren’t negative`)
      if (r > n) return int(0)
      const k = fn === 'ncr' && r > n - r ? n - r : r
      if (k > MAX_FACTORIAL) throw new MathError('The result is too large to compute')
      let v = 1n
      for (let i = 0n; i < k; i++) v *= n - i
      return int(fn === 'ncr' ? v / factorial(k) : v)
    }
    case 'min': case 'max':
      return rats ? args.reduce((x, y) => (R.cmp(x.q, y.q) < 0 === (fn === 'min') ? x : y)) : null
  }
  return null
}

function logExact(x: Rat, base: Rat): Exact | null {
  if (x.n <= 0n || base.n <= 0n || R.eq(base, rat(1n))) return null
  const guess = (lnRat(x) / lnRat(base))
  if (!Number.isFinite(guess)) return null
  for (const d of [1, 2, 3, 4, 5, 6]) {
    const n = Math.round(guess * d)
    if (Math.abs(guess * d - n) > 1e-9 || Math.abs(n) > 20_000) continue
    const [l, r] = [R.powInt(base, BigInt(n)), R.powInt(x, BigInt(d))]
    if (l && r && R.eq(l, r)) return of(rat(BigInt(n), BigInt(d)))
  }
  return null
}
const lnBig = (x: bigint) => { const s = x.toString(); return Math.log(Number(s.slice(0, 15))) + Math.max(0, s.length - 15) * Math.LN10 }
const lnRat = (x: Rat) => lnBig(x.n) - lnBig(x.d)

const strip = (n: Node): Node => (n.t === 'group' ? strip(n.a) : n)

export function evalExact(node: Node, ctx: Ctx): Exact | null {
  const go = (n: Node) => evalExact(n, ctx)
  switch (node.t) {
    case 'num': { const q = R.parseDecimal(node.raw); return q && of(q) }
    case 'const': return node.name === 'pi' ? of(rat(1n), 1n, 1) : node.name === 'tau' ? of(rat(2n), 1n, 1) : null
    case 'var': return null
    case 'ans': return ctx.ans && !ctx.ansApprox ? evalExact(ctx.ans, { ...ctx, ans: null }) : null
    case 'group': return go(node.a)
    case 'neg': { const a = go(node.a); return a && neg(a) }
    case 'percent': { const a = go(node.a); return a && mul(a, of(rat(1n, 100n))) }
    case 'fact': {
      const a = go(node.a)
      if (!a || !isRat(a) || !R.isInt(a.q)) return null
      if (a.q.n < 0n) throw new MathError('Factorial is undefined for negative whole numbers')
      return a.q.n <= MAX_FACTORIAL ? int(factorial(a.q.n)) : null
    }
    case 'percentOf': {
      const [a, b] = [go(node.a), go(node.b)]
      const f = b && add(int(1), mul(b, of(rat(node.op === '+' ? 1n : -1n, 100n))))
      return a && f && mul(a, f)
    }
    case 'call': {
      // ln(e^x) is x, even though e itself has no exact form here.
      if (node.fn === 'ln') {
        const x = strip(node.args[0])
        if (x.t === 'const' && x.name === 'e') return int(1)
        if (x.t === 'bin' && x.op === '^' && strip(x.a).t === 'const' && (strip(x.a) as { name: string }).name === 'e') return go(x.b)
        if (x.t === 'call' && x.fn === 'exp') return go(x.args[0])
      }
      const args = node.args.map(go)
      return args.every((x) => x !== null) ? call(node.fn, args, node.args, ctx) : null
    }
    case 'bin': {
      const [a, b] = [go(node.a), go(node.b)]
      if (node.op === '/' && b?.q.n === 0n) throw new MathError('Division by zero')
      if (node.op === '^' && b?.q.n === 0n && strip(node.a).t === 'const') return int(1)
      if (!a || !b) return null
      switch (node.op) {
        case '+': return add(a, b)
        case '-': return add(a, neg(b))
        case '*': return mul(a, b)
        case '/': return mul(a, inv(b))
        case '^': return pow(a, b)
        case 'mod': return isRat(a) && isRat(b) ? of(R.mod(a.q, b.q)) : null
      }
    }
  }
}

export function exactText({ q, n, p }: Exact): string {
  const sym = (pw: number, s: string) => (pw === 1 ? s : `${s}^${pw}`)
  const parts: string[] = []
  const top = R.babs(q.n)
  if (n !== 1n) parts.push(`sqrt(${n})`)
  if (p > 0) parts.push(sym(p, 'pi'))
  if (top !== 1n || !parts.length) parts.unshift(String(top))
  const below = [...(q.d !== 1n ? [String(q.d)] : []), ...(p < 0 ? [sym(-p, 'pi')] : [])]
  const denominator = below.length > 1 ? `(${below.join('*')})` : below[0]
  return `${q.n < 0n ? '-' : ''}${parts.join('*')}${denominator ? `/${denominator}` : ''}`
}

export function exactTex({ q, n, p }: Exact): string {
  const sym = (pw: number) => (pw === 1 ? '\\pi' : `\\pi^{${pw}}`)
  const parts: string[] = []
  const top = R.babs(q.n)
  if (n !== 1n) parts.push(`\\sqrt{${n}}`)
  if (p > 0) parts.push(sym(p))
  if (top !== 1n || !parts.length) parts.unshift(String(top))
  const below = `${q.d !== 1n ? q.d : ''}${p < 0 ? sym(-p) : ''}`
  const num = parts.join('\\,')
  return `${q.n < 0n ? '-' : ''}${below ? `\\dfrac{${num}}{${below}}` : num}`
}
