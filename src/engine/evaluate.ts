/**
 * The calculator's single entry point. Each input is tried exactly first. The numeric answer is then
 * computed twice at different precisions: the digits on which both runs agree are the verified ones.
 */
import { evalExact, exactTex, exactText, type Angle, type Exact } from './exact'
import { evalNumeric, type Cx, type Dec } from './numeric'
import { MathError, parse, type Node } from './parser'
import * as R from './rational'
import { toTex } from './tex'

export type { Angle } from './exact'
export type Ans = { expr: string; approx: boolean }
export type Shown = {
  text: string
  /** Power of ten, when the value is shown in scientific notation. */
  exp?: number
  tex?: string
  status: 'exact' | 'approximate'
  /** Plain text for the clipboard. */
  copy: string
}
export type EvalOk = { ok: true; inputTex: string; decimal: Shown; high: Shown; exact: Shown | null; digits: number; ans: Ans }
export type EvalResult = EvalOk | { ok: false; message: string }

const DECIMAL_DIGITS = 14
const HIGH_DIGITS = 50
const MAX_EXACT_CHARS = 400
/** Precision pairs, tried in turn until enough digits agree. */
const LEVELS = [[72, 92], [200, 230], [650, 700]] as const

function agreement(a: Cx, b: Cx, cap: number): number {
  const size = b.re.abs().plus(b.im.abs())
  const gap = a.re.minus(b.re).abs().plus(a.im.minus(b.im).abs())
  if (gap.isZero()) return cap
  if (size.isZero()) return 0
  return Math.max(0, Math.min(cap, size.div(gap).e))
}

export function numeric(node: Node, angle: Angle, ans: Node | null): { value: Cx; digits: number } {
  let digits = 0
  let low!: Cx
  let high!: Cx
  for (const [p, q] of LEVELS) {
    low = evalNumeric(node, p, { angle, ans })
    high = evalNumeric(node, q, { angle, ans })
    digits = agreement(low, high, p - 8)
    if (digits >= HIGH_DIGITS + 2) break
  }
  if (digits < 1) {
    const [a, b] = [low, high].map((v) => v.re.abs().plus(v.im.abs()))
    // Noise around zero shrinks as precision grows; at a pole it blows up instead.
    if (b.lt(a.times(1e-20)) && a.lt(1e-300)) return { value: { re: b.times(0), im: b.times(0) }, digits: HIGH_DIGITS }
    if (b.gt(a.times(1e20))) throw new MathError('The result is undefined here')
    throw new MathError('This can’t be resolved reliably, even at 700 digits')
  }
  // Drop a real or imaginary part that is only rounding noise.
  const size = high.re.abs().plus(high.im.abs())
  const chop = (x: Dec) => (x.abs().lt(size.times(1e-55)) ? x.times(0) : x)
  return { value: { re: chop(high.re), im: chop(high.im) }, digits: Math.min(digits, HIGH_DIGITS) }
}

function formatReal(x: Dec, digits: number): { text: string; exp?: number } {
  if (x.isZero()) return { text: '0' }
  const r = x.toSignificantDigits(digits)
  if (r.e >= 15 || r.e < -6) {
    const [m] = r.toExponential().split('e')
    return { text: m, exp: r.e }
  }
  return { text: r.toFixed() }
}
const plain = (f: { text: string; exp?: number }) => (f.exp === undefined ? f.text : `${f.text}e${f.exp}`)

function show(z: Cx, digits: number, exact: Exact | null): Shown {
  if (z.im.isZero()) {
    const f = formatReal(z.re, digits)
    const copy = plain(f)
    const q = exact && exact.n === 1n && exact.p === 0 ? exact.q : null
    const shown = q && R.parseDecimal(copy)
    return { ...f, copy, status: q && shown && R.eq(q, shown) ? 'exact' : 'approximate' }
  }
  const im = formatReal(z.im.abs(), digits)
  const unit = `${plain(im) === '1' ? '' : im.exp === undefined ? im.text : `${im.text}×10^${im.exp} `}i`
  const re = formatReal(z.re, digits)
  const reText = re.exp === undefined ? re.text : `${re.text}×10^${re.exp}`
  const text = z.re.isZero() ? `${z.im.lt(0) ? '-' : ''}${unit}` : `${reText} ${z.im.lt(0) ? '-' : '+'} ${unit}`
  const copy = `${z.re.isZero() ? '' : plain(re)}${z.im.lt(0) ? '-' : z.re.isZero() ? '' : '+'}${plain(im)}*i`
  return { text, copy, status: 'approximate' }
}

export function evaluate(src: string, opts: { angle: Angle; ans?: Ans }): EvalResult {
  try {
    const tree = parse(src)
    const ansTree = opts.ans ? parse(opts.ans.expr) : null
    const exact = evalExact(tree, { angle: opts.angle, ans: ansTree, ansApprox: opts.ans?.approx ?? false })
    const text = exact && exactText(exact)
    const fits = exact && text && text.length <= MAX_EXACT_CHARS
    // Once a short exact form exists, work from it: it is free of cancellation.
    const { value, digits } = numeric(fits ? parse(text) : tree, opts.angle, ansTree)
    const high = show(value, HIGH_DIGITS, exact)
    return {
      ok: true,
      inputTex: toTex(tree),
      decimal: show(value, DECIMAL_DIGITS, exact),
      high,
      exact: fits ? { text, tex: exactTex(exact), copy: text, status: 'exact' } : null,
      digits,
      ans: fits ? { expr: text, approx: false } : { expr: `(${show(value, 60, null).copy})`, approx: true },
    }
  } catch (e) {
    if (e instanceof MathError) return { ok: false, message: e.message }
    if (e instanceof RangeError) return { ok: false, message: 'The result is too large to compute' }
    // decimal.js refuses to reduce angles that need more digits of pi than it stores.
    if (e instanceof Error && e.message.includes('DecimalError')) return { ok: false, message: 'This needs more precision than the calculator carries' }
    throw e
  }
}
