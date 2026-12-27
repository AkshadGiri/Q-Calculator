/** Exact linear algebra, polynomials and number theory on fractions and big integers. */
import { MathError } from '../engine/parser'
import * as R from '../engine/rational'
import { rat, type Rat } from '../engine/rational'

export type Matrix = Rat[][]
const ZERO = rat(0n), ONE = rat(1n)
const sub = (a: Rat, b: Rat) => R.add(a, R.neg(b))
export const ratText = (q: Rat) => (q.d === 1n ? String(q.n) : `${q.n}/${q.d}`)
export const toNumber = (q: Rat) => { const k = BigInt(Math.max(0, R.bitsOf(q.d) - R.bitsOf(q.n) + 80)); return Number((q.n << k) / q.d) / 2 ** Number(k) }

export const transpose = (a: Matrix): Matrix => a[0].map((_, j) => a.map((r) => r[j]))
export function addM(a: Matrix, b: Matrix, sign = 1n): Matrix {
  if (a.length !== b.length || a[0].length !== b[0].length) throw new MathError('A and B need the same size')
  return a.map((r, i) => r.map((v, j) => R.add(v, R.mul(rat(sign), b[i][j]))))
}
export function mulM(a: Matrix, b: Matrix): Matrix {
  if (a[0].length !== b.length) throw new MathError('A needs as many columns as B has rows')
  return a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => R.add(s, R.mul(v, b[k][j])), ZERO)))
}
export function rref(m: Matrix, pivotCols = m[0].length): { m: Matrix; pivots: number[]; det: Rat } {
  const a = m.map((r) => [...r])
  const pivots: number[] = []
  let det = ONE
  for (let c = 0, r = 0; c < pivotCols && r < a.length; c++) {
    const p = a.findIndex((row, i) => i >= r && row[c].n !== 0n)
    if (p < 0) { det = ZERO; continue }
    if (p !== r) { [a[p], a[r]] = [a[r], a[p]]; det = R.neg(det) }
    const v = a[r][c]
    det = R.mul(det, v)
    a[r] = a[r].map((x) => R.div(x, v))
    a.forEach((row, i) => { if (i !== r && row[c].n !== 0n) { const f = row[c]; a[i] = row.map((x, k) => sub(x, R.mul(f, a[r][k]))) } })
    pivots.push(c); r++
  }
  if (pivots.length < a.length) det = ZERO
  return { m: a, pivots, det }
}
const square = (a: Matrix) => { if (a.length !== a[0].length) throw new MathError('This needs a square matrix') }
export const determinant = (a: Matrix) => { square(a); return rref(a).det }
export const rank = (a: Matrix) => rref(a).pivots.length
export const identity = (n: number): Matrix => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)))
export function inverse(a: Matrix): Matrix {
  square(a)
  const r = rref(a.map((row, i) => [...row, ...identity(a.length)[i]]), a.length)
  if (r.pivots.length < a.length) throw new MathError('This matrix has no inverse because its determinant is 0')
  return r.m.map((row) => row.slice(a.length))
}
/** Solves A x = b for a single column b. */
export function solveLinear(a: Matrix, b: Matrix): { kind: 'one' | 'many'; x: Rat[]; free: number[] } | { kind: 'none' } {
  if (b.length !== a.length || b[0].length !== 1) throw new MathError('B needs one column, with as many rows as A')
  const n = a[0].length
  const { m, pivots } = rref(a.map((r, i) => [...r, b[i][0]]), n)
  if (m.some((r) => r.slice(0, n).every((v) => v.n === 0n) && r[n].n !== 0n)) return { kind: 'none' }
  const x = Array.from({ length: n }, () => ZERO)
  pivots.forEach((c, i) => { x[c] = m[i][n] })
  const free = x.map((_, i) => i).filter((i) => !pivots.includes(i))
  return { kind: free.length ? 'many' : 'one', x, free }
}

/** Polynomials are coefficient lists, constant term first. */
export type Poly = Rat[]
const trim = (p: Poly): Poly => { let n = p.length; while (n > 1 && p[n - 1].n === 0n) n--; return p.slice(0, n) }
export function charPoly(a: Matrix): Poly { // Faddeev-LeVerrier
  square(a)
  const n = a.length
  const c: Poly = Array.from({ length: n + 1 }, () => ZERO)
  c[n] = ONE
  let m = identity(n)
  for (let k = 1; k <= n; k++) {
    if (k > 1) m = addM(mulM(a, m), identity(n).map((r) => r.map((v) => R.mul(v, c[n - k + 1]))))
    const t = mulM(a, m).reduce((s, r, i) => R.add(s, r[i]), ZERO)
    c[n - k] = R.neg(R.div(t, rat(BigInt(k))))
  }
  return c
}
function divmod(a: Poly, b: Poly): [Poly, Poly] {
  let r = trim(a)
  const q: Poly = Array.from({ length: Math.max(1, a.length - b.length + 1) }, () => ZERO)
  while (r.length >= b.length && !(r.length === 1 && r[0].n === 0n)) {
    const k = r.length - b.length, f = R.div(r.at(-1)!, b.at(-1)!)
    q[k] = f
    r = r.map((v, i) => (i >= k ? sub(v, R.mul(f, b[i - k])) : v))
    r = r.length === 1 ? [ZERO] : trim(r.slice(0, -1))
  }
  return [trim(q), r]
}
const isZero = (p: Poly) => p.length === 1 && p[0].n === 0n
const polyGcd = (a: Poly, b: Poly): Poly => { while (!isZero(b)) [a, b] = [b, divmod(a, b)[1]]; return a.map((v) => R.div(v, a.at(-1)!)) }
const derivative = (p: Poly): Poly => (p.length < 2 ? [ZERO] : p.slice(1).map((v, i) => R.mul(v, rat(BigInt(i + 1)))))
const evalPoly = (p: Poly, x: Rat) => p.reduceRight((s, c) => R.add(R.mul(s, x), c), ZERO)

export type Root = { /** Expression the calculator engine can read, when an exact form exists. */ expr?: string; re: number; im: number; times: number }
/** Every root with its multiplicity: exact for rational and quadratic factors, numeric otherwise. */
export function roots(poly: Poly): Root[] {
  const p = trim(poly)
  if (p.length < 2) return []
  const out: Root[] = []
  // Yun's method splits the polynomial by multiplicity, so repeated roots stay accurate.
  let g = polyGcd(p, derivative(p)), w = divmod(p, g)[0]
  for (let times = 1; w.length > 1; times++) {
    const y = polyGcd(w, g)
    simpleRoots(divmod(w, y)[0]).forEach((r) => out.push({ ...r, times }))
    w = y; g = divmod(g, y)[0]
  }
  return out.sort((a, b) => a.re - b.re || b.im - a.im)
}
function simpleRoots(p: Poly): Omit<Root, 'times'>[] {
  const out: Omit<Root, 'times'>[] = []
  const lcm = p.reduce((l, c) => (l / R.bgcd(l, c.d)) * c.d, 1n)
  let ints = p.map((c) => (c.n * lcm) / c.d)
  if (ints[0] === 0n) { out.push({ expr: '0', re: 0, im: 0 }); p = p.slice(1); ints = ints.slice(1) }
  const lead = R.babs(ints.at(-1)!), tail = R.babs(ints[0])
  if (p.length > 3 && lead < 10n ** 6n && tail < 10n ** 9n) {
    const divs = (n: bigint) => { const d: bigint[] = []; for (let i = 1n; i * i <= n; i++) if (n % i === 0n) { d.push(i); if (i * i !== n) d.push(n / i) } return d }
    for (const a of divs(tail)) for (const b of divs(lead)) for (const s of [1n, -1n]) {
      const x = rat(s * a, b)
      if (x.d === b && p.length > 3 && evalPoly(p, x).n === 0n) { out.push({ expr: ratText(x), re: toNumber(x), im: 0 }); p = divmod(p, [R.neg(x), ONE])[0] }
    }
  }
  if (p.length === 2) { const x = R.neg(R.div(p[0], p[1])); out.push({ expr: ratText(x), re: toNumber(x), im: 0 }) }
  else if (p.length === 3) {
    const [c, b, a] = p
    const d = sub(R.mul(b, b), R.mul(rat(4n), R.mul(a, c)))
    const mid = ratText(R.div(R.neg(b), R.mul(rat(2n), a))), two = R.mul(rat(2n), a)
    const half = R.div(R.mul(d, ONE), R.mul(two, two)) // (sqrt(d)/2a)^2
    const [m, h] = [toNumber(R.div(R.neg(b), two)), Math.sqrt(Math.abs(toNumber(half)))]
    for (const s of ['+', '-'] as const) {
      const k = s === '+' ? 1 : -1
      const h2 = { n: R.babs(half.n), d: half.d }, [rn, rd] = [R.iroot(h2.n, 2n), R.iroot(h2.d, 2n)]
      const whole = rn * rn === h2.n && rd * rd === h2.d
      if (whole && half.n >= 0n) { const x = R.add(R.div(R.neg(b), two), rat(BigInt(k) * rn, rd)); out.push({ expr: ratText(x), re: toNumber(x), im: 0 }); continue }
      const surd = whole ? ratText(rat(rn, rd)) : `sqrt(${ratText(h2)})`
      out.push({ expr: `${mid === '0' ? '' : mid}${s === '+' && mid === '0' ? '' : s}${surd}${half.n < 0n ? '*i' : ''}`, re: half.n < 0n ? m : m + k * h, im: half.n < 0n ? k * h : 0 })
    }
  } else if (p.length > 3) out.push(...durandKerner(p.map((c) => toNumber(R.div(c, p.at(-1)!)))))
  return out
}
function durandKerner(c: number[]): { re: number; im: number }[] {
  const n = c.length - 1, radius = 1 + Math.max(...c.slice(0, n).map(Math.abs))
  const z = Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * k) / n + 0.4; return [Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7] })
  for (let it = 0; it < 2000; it++) {
    let moved = 0
    for (let i = 0; i < n; i++) {
      let [r, m] = [1, 0]
      const [x, y] = z[i]
      for (let k = n - 1; k >= 0; k--) [r, m] = [r * x - m * y + c[k], r * y + m * x]
      let [dr, di] = [1, 0]
      z.forEach(([a, b], j) => { if (j !== i) [dr, di] = [dr * (x - a) - di * (y - b), dr * (y - b) + di * (x - a)] })
      const q = dr * dr + di * di
      const [ex, ey] = [(r * dr + m * di) / q, (m * dr - r * di) / q]
      z[i] = [x - ex, y - ey]
      moved = Math.max(moved, Math.hypot(ex, ey))
    }
    if (moved < 1e-15 * radius) break
  }
  return z.map(([re, im]) => ({ re, im: Math.abs(im) < 1e-10 * (1 + Math.abs(re)) ? 0 : im }))
}

export function modpow(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n % m
  for (b = ((b % m) + m) % m; e > 0n; e >>= 1n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m }
  return r
}
const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n]
/** Proven for n below 3.3 * 10^24 with these bases; above that a "prime" is only overwhelmingly likely. */
export const PROVEN_BELOW = 3317044064679887385961981n
export function isPrime(n: bigint): boolean {
  if (n < 2n) return false
  for (const p of BASES) if (n % p === 0n) return n === p
  let d = n - 1n, s = 0
  while (!(d & 1n)) { d >>= 1n; s++ }
  return BASES.every((a) => {
    let x = modpow(a, d, n)
    if (x === 1n || x === n - 1n) return true
    for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) return true }
    return false
  })
}
export function factorize(n: bigint): [bigint, number][] {
  const found = new Map<bigint, number>()
  const add = (p: bigint) => found.set(p, (found.get(p) ?? 0) + 1)
  for (let p = 2n; p < 2000n && p * p <= n; p += p === 2n ? 1n : 2n) while (n % p === 0n) { add(p); n /= p }
  const split = (m: bigint) => {
    if (m === 1n) return
    if (isPrime(m)) return add(m)
    const r = R.iroot(m, 2n)
    if (r * r === m) { split(r); split(r); return }
    for (let c = 1n; ; c++) { // Pollard's rho, Brent's variant
      let x = 2n, y = 2n, q = 1n, d = 1n, ys = y
      const f = (v: bigint) => (v * v + c) % m
      for (let step = 1; d === 1n; step *= 2) {
        x = y
        for (let i = 0; i < step; i++) y = f(y)
        for (let k = 0; k < step && d === 1n; k += 128) {
          ys = y
          for (let i = 0; i < Math.min(128, step - k); i++) { y = f(y); q = (q * R.babs(x - y)) % m }
          d = R.bgcd(q, m)
        }
      }
      if (d === m) do { ys = f(ys); d = R.bgcd(R.babs(x - ys), m) } while (d === 1n)
      if (d !== m) { split(d); split(m / d); return }
    }
  }
  split(n)
  return [...found].sort((a, b) => (a[0] < b[0] ? -1 : 1))
}
export const totient = (f: [bigint, number][]) => f.reduce((t, [p, e]) => t * p ** BigInt(e - 1) * (p - 1n), 1n)
export const divisorCount = (f: [bigint, number][]) => f.reduce((t, [, e]) => t * BigInt(e + 1), 1n)
export const divisorSum = (f: [bigint, number][]) => f.reduce((t, [p, e]) => (t * (p ** BigInt(e + 1) - 1n)) / (p - 1n), 1n)
/** g = a*x + b*y */
export function bezout(a: bigint, b: bigint): { g: bigint; x: bigint; y: bigint } {
  let [r0, r1, x0, x1, y0, y1] = [a, b, 1n, 0n, 0n, 1n]
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [x0, x1] = [x1, x0 - q * x1]; [y0, y1] = [y1, y0 - q * y1] }
  return r0 < 0n ? { g: -r0, x: -x0, y: -y0 } : { g: r0, x: x0, y: y0 }
}
