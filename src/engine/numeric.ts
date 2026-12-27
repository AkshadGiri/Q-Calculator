/** Arbitrary-precision complex evaluation on decimal.js. */
import DecimalBase from 'decimal.js'
import { MathError, type FnName, type Node } from './parser'
import type { Angle } from './exact'

export type Dec = InstanceType<typeof DecimalBase>
type Ctor = typeof DecimalBase
export type Cx = { re: Dec; im: Dec }

const contexts = new Map<number, { D: Ctor; pi: Dec; e: Dec }>()
function context(precision: number) {
  let c = contexts.get(precision)
  if (!c) {
    const D = DecimalBase.clone({ precision, maxE: 9e15, minE: -9e15, toExpNeg: -9e15, toExpPos: 9e15 }) as Ctor
    contexts.set(precision, (c = { D, pi: D.acos(-1), e: D.exp(1) }))
  }
  return c
}
const tooLarge = () => new MathError('The result is too large to compute')

/** Spouge's approximation, carrying enough extra digits to absorb its internal cancellation. */
function gammaPositive(z: Dec, precision: number): Dec {
  const a = Math.ceil(precision * 1.27) + 3
  const { D, pi } = context(precision + Math.ceil(a * 0.45) + 12)
  const x = new D(z.toString()).minus(1)
  let sum = pi.times(2).sqrt()
  let factorial = new D(1)
  let power = D.exp(a - 1)
  const e = D.exp(1)
  for (let k = 1; k < a; k++) {
    const term = new D(a - k).pow(k - 1).times(new D(a - k).sqrt()).times(power).div(factorial)
    sum = sum.plus((k % 2 ? term : term.neg()).div(x.plus(k)))
    factorial = factorial.times(k)
    power = power.div(e)
  }
  const t = x.plus(a)
  return t.ln().times(x.plus(0.5)).minus(t).exp().times(sum)
}

export function evalNumeric(root: Node, precision: number, opts: { angle: Angle; ans: Node | null }): Cx {
  const { D, pi, e } = context(precision)
  const ZERO = new D(0)
  const real = (re: Dec): Cx => ({ re, im: ZERO })
  const check = (z: Cx): Cx => {
    if (z.re.isNaN() || z.im.isNaN()) throw new MathError('The result is undefined')
    if (!z.re.isFinite() || !z.im.isFinite()) throw tooLarge()
    return z
  }
  const isZero = (z: Cx) => z.re.isZero() && z.im.isZero()
  const mul = (a: Cx, b: Cx): Cx =>
    a.im.isZero() && b.im.isZero() ? real(a.re.times(b.re)) : { re: a.re.times(b.re).minus(a.im.times(b.im)), im: a.re.times(b.im).plus(a.im.times(b.re)) }
  const div = (a: Cx, b: Cx): Cx => {
    if (isZero(b)) throw new MathError('Division by zero')
    if (a.im.isZero() && b.im.isZero()) return real(a.re.div(b.re))
    const m = b.re.times(b.re).plus(b.im.times(b.im))
    const n = mul(a, { re: b.re, im: b.im.neg() })
    return { re: n.re.div(m), im: n.im.div(m) }
  }
  const expReal = (x: Dec) => { if (x.gt(1e8)) throw tooLarge(); return x.lt(-1e8) ? ZERO : x.exp() }
  const exp = (z: Cx): Cx => {
    const m = expReal(z.re)
    return z.im.isZero() ? real(m) : { re: m.times(z.im.cos()), im: m.times(z.im.sin()) }
  }
  const ln = (z: Cx): Cx => {
    if (isZero(z)) throw new MathError('The logarithm of 0 is undefined')
    if (z.im.isZero()) return z.re.gt(0) ? real(z.re.ln()) : { re: z.re.neg().ln(), im: pi }
    return { re: D.hypot(z.re, z.im).ln(), im: D.atan2(z.im, z.re) }
  }
  const pow = (a: Cx, b: Cx): Cx => {
    if (isZero(b)) { if (isZero(a)) throw new MathError('0 to the power 0 is undefined'); return real(new D(1)) }
    if (isZero(a)) { if (b.re.lt(0)) throw new MathError('Division by zero'); return a }
    if (b.im.isZero()) {
      if (a.im.isZero() && (a.re.gt(0) || b.re.isInteger())) {
        // Size check first: decimal.js would otherwise grind through huge powers.
        if (!a.re.abs().eq(1) && b.re.times(a.re.abs().log(10)).abs().gt(1e8)) {
          if (b.re.times(a.re.abs().log(10)).lt(0)) return real(ZERO)
          throw tooLarge()
        }
        return real(a.re.pow(b.re))
      }
      if (b.re.isInteger() && b.re.abs().lte(1000)) {
        let r = real(new D(1))
        for (let k = b.re.abs().toNumber(), s = a; k; k >>= 1, s = mul(s, s)) if (k & 1) r = mul(r, s)
        return b.re.lt(0) ? div(real(new D(1)), r) : r
      }
    }
    return exp(mul(b, ln(a)))
  }
  const sqrt = (z: Cx): Cx => {
    if (z.im.isZero()) return z.re.gte(0) ? real(z.re.sqrt()) : { re: ZERO, im: z.re.neg().sqrt() }
    return pow(z, real(new D(0.5)))
  }
  const gamma = (x: Dec): Dec => {
    if (x.isInteger() && x.lte(0)) throw new MathError('This is undefined at zero and negative whole numbers')
    if (x.gt(1e7)) throw tooLarge()
    if (x.isInteger() && x.lte(500)) { let f = new D(1); for (let k = x.toNumber() - 1; k > 1; k--) f = f.times(k); return f }
    if (x.lt(0.5)) return pi.div(x.times(pi).sin().times(gamma(new D(1).minus(x))))
    return new D(gammaPositive(x, precision).toString())
  }
  /** Power series for the error function and the sine integral. */
  const series = (fn: 'erf' | 'si', x: Dec): Dec => {
    if (fn === 'erf' && x.abs().gt(45)) return new D(D.sign(x))
    if (fn === 'si' && x.abs().gt(400)) throw new MathError('si only covers inputs up to 400 here')
    const x2 = x.times(x)
    const tiny = new D(10).pow(-precision - 5)
    let power = x, sum = x
    for (let n = 1; ; n++) {
      power = fn === 'erf' ? power.times(x2).times(2).div(2 * n + 1) : power.times(x2).neg().div(2 * n * (2 * n + 1))
      const term = fn === 'erf' ? power : power.div(2 * n + 1)
      sum = sum.plus(term)
      if (term.abs().lte(tiny) && x2.lt(n * n)) break
    }
    return fn === 'erf' ? sum.times(2).div(pi.sqrt()).times(x2.neg().exp()) : sum
  }
  /** Treats a value within rounding noise of a whole number as that number. */
  const snap = (x: Dec) => {
    const r = x.round()
    return x.minus(r).abs().lt(D.max(1, x.abs()).times(new D(10).pow(12 - precision))) ? r : x
  }
  const toRad = (x: Dec) => (opts.angle === 'deg' ? x.mod(360).times(pi).div(180) : x)
  const fromRad = (x: Dec) => (opts.angle === 'deg' ? x.times(180).div(pi) : x)

  function call(fn: FnName, zs: Cx[]): Cx {
    const z = zs[0]
    switch (fn) {
      case 'exp': return exp(z)
      case 'ln': return ln(z)
      case 'log': {
        const base = zs.length === 2 ? zs[1] : real(new D(10))
        if (base.im.isZero() && base.re.eq(1)) throw new MathError('A logarithm can’t have base 1')
        return div(ln(z), ln(base))
      }
      case 'log2': return div(ln(z), ln(real(new D(2))))
      case 'sqrt': return sqrt(z)
      case 'root': return pow(z, div(real(new D(1)), zs[1]))
      case 'abs': return real(z.im.isZero() ? z.re.abs() : D.hypot(z.re, z.im))
      case 'sin': case 'cos': if (!z.im.isZero()) {
        if (opts.angle === 'deg') throw new MathError('Switch to radians for angles that aren’t real')
        return fn === 'sin'
          ? { re: z.re.sin().times(z.im.cosh()), im: z.re.cos().times(z.im.sinh()) }
          : { re: z.re.cos().times(z.im.cosh()), im: z.re.sin().times(z.im.sinh()).neg() }
      }
    }
    if (zs.some((v) => !v.im.isZero())) throw new MathError(`${fn} only works with real numbers here`)
    const x = z.re
    const xs = zs.map((v) => v.re)
    const between = (ok: boolean, range: string) => { if (!ok) throw new MathError(`${fn} needs a value ${range}`) }
    switch (fn) {
      case 'sin': return real(toRad(x).sin())
      case 'cos': return real(toRad(x).cos())
      case 'tan': { const r = toRad(x); return real(r.sin().div(r.cos())) }
      case 'sec': return div(real(new D(1)), real(toRad(x).cos()))
      case 'csc': return div(real(new D(1)), real(toRad(x).sin()))
      case 'cot': { const r = toRad(x); return div(real(r.cos()), real(r.sin())) }
      case 'erf': case 'si': return real(series(fn, x))
      case 'asin': between(x.abs().lte(1), 'between −1 and 1'); return real(fromRad(x.asin()))
      case 'acos': between(x.abs().lte(1), 'between −1 and 1'); return real(fromRad(x.acos()))
      case 'atan': return real(fromRad(x.atan()))
      case 'sinh': case 'cosh': if (x.abs().gt(1e5)) throw tooLarge(); return real(fn === 'sinh' ? x.sinh() : x.cosh())
      case 'tanh': return real(x.abs().gt(1e5) ? new D(x.lt(0) ? -1 : 1) : x.tanh())
      case 'asinh': return real(x.asinh())
      case 'acosh': between(x.gte(1), 'of 1 or more'); return real(x.acosh())
      case 'atanh': between(x.abs().lt(1), 'between −1 and 1, not including them'); return real(x.atanh())
      case 'cbrt': return real(x.cbrt())
      case 'sign': return real(new D(D.sign(x)))
      case 'floor': return real(snap(x).floor())
      case 'ceil': return real(snap(x).ceil())
      case 'round': return real(x.round())
      case 'gamma': return real(gamma(x))
      case 'min': return real(D.min(...xs))
      case 'max': return real(D.max(...xs))
      default: throw new MathError(`${fn} needs whole numbers`)
    }
  }

  function go(node: Node): Cx {
    switch (node.t) {
      case 'num': return check(real(new D(node.raw)))
      case 'const':
        switch (node.name) {
          case 'pi': return real(pi)
          case 'tau': return real(pi.times(2))
          case 'e': return real(e)
          case 'phi': return real(new D(5).sqrt().plus(1).div(2))
          case 'i': return { re: ZERO, im: new D(1) }
        }
      case 'var': throw new MathError(`“${node.name}” has no value here`)
      case 'ans': if (!opts.ans) throw new MathError('There’s no previous answer yet'); return go(opts.ans)
      case 'group': return go(node.a)
      case 'neg': { const a = go(node.a); return { re: a.re.neg(), im: a.im.neg() } }
      case 'percent': return div(go(node.a), real(new D(100)))
      case 'percentOf': {
        const share = div(go(node.b), real(new D(100)))
        return check(mul(go(node.a), { re: node.op === '+' ? share.re.plus(1) : new D(1).minus(share.re), im: node.op === '+' ? share.im : share.im.neg() }))
      }
      case 'fact': {
        const a = go(node.a)
        if (!a.im.isZero()) throw new MathError('Factorial only works with real numbers here')
        return check(real(gamma(a.re.plus(1))))
      }
      case 'call': return check(call(node.fn, node.args.map(go)))
      case 'bin': {
        const [a, b] = [go(node.a), go(node.b)]
        switch (node.op) {
          case '+': return check({ re: a.re.plus(b.re), im: a.im.plus(b.im) })
          case '-': return check({ re: a.re.minus(b.re), im: a.im.minus(b.im) })
          case '*': return check(mul(a, b))
          case '/': return check(div(a, b))
          case '^': return check(pow(a, b))
          case 'mod': {
            if (!a.im.isZero() || !b.im.isZero()) throw new MathError('mod only works with real numbers')
            if (b.re.isZero()) throw new MathError('Division by zero')
            return check(real(a.re.minus(b.re.times(snap(a.re.div(b.re)).floor()))))
          }
        }
      }
    }
  }
  try {
    return go(root)
  } catch (err) {
    // When decimal.js throws part-way it can leave a constructor's precision raised, which would slow
    // every later calculation. Start from fresh constructors instead.
    if (!(err instanceof MathError)) contexts.clear()
    throw err
  }
}
