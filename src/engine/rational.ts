/** Exact fractions on bigint. The denominator is always positive and in lowest terms. */
import { MathError } from './parser'

export type Rat = { n: bigint; d: bigint }

export const babs = (x: bigint) => (x < 0n ? -x : x)
export function bgcd(a: bigint, b: bigint): bigint {
  a = babs(a); b = babs(b)
  while (b) [a, b] = [b, a % b]
  return a
}
export function rat(n: bigint, d = 1n): Rat {
  if (d === 0n) throw new MathError('Division by zero')
  if (d < 0n) { n = -n; d = -d }
  const g = bgcd(n, d)
  return g > 1n ? { n: n / g, d: d / g } : { n, d }
}
export const add = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d)
export const mul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d)
export const div = (a: Rat, b: Rat) => rat(a.n * b.d, a.d * b.n)
export const neg = (a: Rat): Rat => ({ n: -a.n, d: a.d })
export const eq = (a: Rat, b: Rat) => a.n === b.n && a.d === b.d
export const cmp = (a: Rat, b: Rat) => { const x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0 }
export const floor = (a: Rat) => { const q = a.n / a.d; return a.n % a.d < 0n ? q - 1n : q }
export const isInt = (a: Rat) => a.d === 1n
/** Remainder that takes the sign of the divisor, so -7 mod 3 is 2. */
export const mod = (a: Rat, b: Rat) => {
  if (b.n === 0n) throw new MathError('Division by zero')
  return add(a, neg(mul(b, rat(floor(div(a, b))))))
}

const MAX_BITS = 60_000
export const bitsOf = (x: bigint) => babs(x).toString(16).length * 4
/** Null when the answer would be too large to be worth writing out. */
export function powInt(a: Rat, e: bigint): Rat | null {
  if (e === 0n) {
    if (a.n === 0n) throw new MathError('0 to the power 0 is undefined')
    return rat(1n)
  }
  if (a.n === 0n) { if (e < 0n) throw new MathError('Division by zero'); return a }
  const unit = babs(a.n) === 1n && a.d === 1n
  if (!unit && Number(babs(e)) * Math.max(bitsOf(a.n), bitsOf(a.d)) > MAX_BITS) return null
  if (unit) return rat(a.n === 1n || e % 2n === 0n ? 1n : -1n)
  const k = babs(e)
  return e > 0n ? { n: a.n ** k, d: a.d ** k } : rat(a.d ** k, a.n ** k)
}

/** Parses a plain or scientific decimal literal. Null when the exponent is extreme. */
export function parseDecimal(raw: string): Rat | null {
  const m = /^(-?)(\d*)\.?(\d*)(?:[eE]([+-]?\d+))?$/.exec(raw)
  if (!m) return null
  const exp = Number(m[4] ?? 0) - m[3].length
  if (Math.abs(exp) > 5000) return null
  const n = BigInt(`${m[2]}${m[3]}` || '0') * (m[1] ? -1n : 1n)
  return exp >= 0 ? rat(n * 10n ** BigInt(exp)) : rat(n, 10n ** BigInt(-exp))
}

/** Largest integer r with r^k <= x, for x >= 0. */
export function iroot(x: bigint, k: bigint): bigint {
  if (x < 2n) return x
  let r = 1n << BigInt(Math.ceil(x.toString(2).length / Number(k)))
  for (;;) {
    const next = ((k - 1n) * r + x / r ** (k - 1n)) / k
    if (next >= r) return r
    r = next
  }
}
