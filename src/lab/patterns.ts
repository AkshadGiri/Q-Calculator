/** Looks for structure in sequences and decimals. Everything here is a conjecture, never a proof. */
import { evaluate } from '../engine/evaluate'
import { MathError } from '../engine/parser'
import * as R from '../engine/rational'
import { rat, type Rat } from '../engine/rational'
import { isPrime, ratText, roots } from './exactMath'

export type Guess = { title: string; /** Formula in calculator syntax. */ expr: string; next: Rat[]; /** Terms beyond the minimum the rule needs. */ support: number }
const ZERO = rat(0n)
const sub = (a: Rat, b: Rat) => R.add(a, R.neg(b))

/** Polynomial in n (n = 1, 2, ...) through the data, if differences settle to a constant with a term to spare. */
function polynomial(a: Rat[]): { coeffs: Rat[]; support: number } | null {
  const lead: Rat[] = []
  let row = a
  while (row.length > 1) {
    lead.push(row[0])
    if (row.every((v) => R.eq(v, row[0]))) {
      let coeffs: Rat[] = [ZERO], basis: Rat[] = [rat(1n)]
      lead.forEach((d, k) => {
        coeffs = Array.from({ length: Math.max(coeffs.length, basis.length) }, (_, i) => R.add(coeffs[i] ?? ZERO, R.mul(d, basis[i] ?? ZERO)))
        // basis *= (n - 1 - k) / (k + 1)
        const shifted = [ZERO, ...basis]
        basis = shifted.map((v, i) => R.div(sub(v, R.mul(rat(BigInt(k + 1)), basis[i] ?? ZERO)), rat(BigInt(k + 1))))
      })
      return { coeffs, support: row.length - 1 }
    }
    row = row.slice(1).map((v, i) => sub(v, row[i]))
  }
  return null
}
const at = (c: Rat[], n: number) => c.reduceRight((s, v) => R.add(R.mul(s, rat(BigInt(n))), v), ZERO)
export function polyText(c: Rat[], v = 'n'): string {
  const terms = c.map((q, k) => ({ q, k })).filter((t) => t.q.n !== 0n).reverse()
  if (!terms.length) return '0'
  return terms.map(({ q, k }, i) => {
    const mag = { n: R.babs(q.n), d: q.d }
    const power = k === 0 ? '' : k === 1 ? v : `${v}^${k}`
    const body = !power ? ratText(mag) : ratText(mag) === '1' ? power : mag.d === 1n ? `${mag.n}*${power}` : `${mag.n === 1n ? '' : `${mag.n}*`}${power}/${mag.d}`
    return `${q.n < 0n ? '-' : i ? '+' : ''}${body}`
  }).join('')
}
/** Shortest linear recurrence, by Berlekamp-Massey over the fractions. a[n] = sum c[i] * a[n-1-i]. */
export function recurrence(a: Rat[]): Rat[] {
  let c: Rat[] = [], best: Rat[] = [], fail = 0, delta = ZERO
  for (let i = 0; i < a.length; i++) {
    const d = c.reduce((s, v, j) => sub(s, R.mul(v, a[i - 1 - j])), a[i])
    if (d.n === 0n) continue
    if (!c.length) { c = Array.from({ length: i + 1 }, () => ZERO); fail = i; delta = d; best = []; continue }
    const k = R.div(d, delta)
    const patch = [...Array.from({ length: i - fail - 1 }, () => ZERO), k, ...best.map((v) => R.neg(R.mul(v, k)))]
    const next = Array.from({ length: Math.max(c.length, patch.length) }, (_, j) => R.add(c[j] ?? ZERO, patch[j] ?? ZERO))
    if (i - c.length >= fail - best.length) { best = c; fail = i; delta = d }
    c = next
  }
  return c
}
function primesFrom(first: bigint, count: number): bigint[] { const out: bigint[] = []; for (let n = first; out.length < count; n++) if (isPrime(n)) out.push(n); return out }

export function explain(a: Rat[], ahead = 5): Guess[] {
  if (a.length < 3) throw new MathError('Enter at least 3 terms')
  const n = a.length, out: Guess[] = []
  const p = polynomial(a)
  if (p && p.support >= 1) out.push({ title: p.coeffs.length < 2 ? 'Constant' : p.coeffs.length === 2 ? 'Arithmetic sequence' : `Polynomial of degree ${p.coeffs.length - 1}`, expr: polyText(p.coeffs), next: Array.from({ length: ahead }, (_, i) => at(p.coeffs, n + 1 + i)), support: p.support })
  if (a.every((v) => v.n !== 0n)) {
    const ratios = a.slice(1).map((v, i) => R.div(v, a[i]))
    const q = polynomial(ratios)
    if (q && q.support >= 1 && !(q.coeffs.length === 1 && q.coeffs[0].n === q.coeffs[0].d)) {
      const next: Rat[] = []
      for (let i = 0, v = a[n - 1]; i < ahead; i++) next.push((v = R.mul(v, at(q.coeffs, n + i))))
      const r = q.coeffs[0], geometric = q.coeffs.length === 1
      out.push({ title: geometric ? 'Geometric sequence' : 'Each term is the last one times a pattern in n', expr: geometric ? `${ratText(a[0]) === '1' ? '' : `(${ratText(a[0])})*`}(${ratText(r)})^(n-1)` : `ans*(${polyText(q.coeffs)})`, next, support: q.support })
    }
  }
  const c = recurrence(a)
  if (c.length && n - 2 * c.length >= 1 && !out.some((g) => g.title === 'Geometric sequence')) {
    const all = [...a]
    for (let i = 0; i < ahead; i++) all.push(c.reduce((s, v, j) => R.add(s, R.mul(v, all[all.length - 1 - j])), ZERO))
    const words = c.map((v, i) => ({ v, i })).filter((t) => t.v.n !== 0n).map(({ v, i }, k) => {
      const m = ratText({ n: R.babs(v.n), d: v.d })
      return `${v.n < 0n ? (k ? '− ' : '−') : k ? '+ ' : ''}${m === '1' ? '' : m.includes('/') ? `(${m})` : m}a(n−${i + 1})`
    })
    if (!p || p.support < 1) out.push({ title: 'Linear recurrence', expr: `a(n) = ${words.join(' ')}`, next: all.slice(n), support: n - 2 * c.length })
  }
  if (a.every(R.isInt) && isPrime(a[0].n)) {
    const ps = primesFrom(a[0].n, n + ahead)
    if (a.every((v, i) => v.n === ps[i])) out.push({ title: 'Consecutive prime numbers', expr: '', next: ps.slice(n).map((v) => rat(v)), support: n - 1 })
  }
  return out.sort((x, y) => y.support - x.support)
}

/** Lenstra-Lenstra-Lovasz reduction on small integer lattices. Returns the reduced rows. */
export function lll(rows: bigint[][]): bigint[][] {
  const b = rows.map((r) => [...r]), n = b.length
  const dot = (x: bigint[], y: bigint[]) => x.reduce((s, v, i) => s + v * y[i], 0n)
  const near = (p: bigint, q: bigint) => { const t = 2n * p + q; const f = t / (2n * q); return t < 0n && t % (2n * q) ? f - 1n : f }
  const gs = () => {
    const d: bigint[] = [], l: bigint[][] = b.map(() => [])
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let u = dot(b[i], b[j])
      for (let k = 0; k < j; k++) u = (d[k] * u - l[i][k] * l[j][k]) / (k ? d[k - 1] : 1n)
      if (j < i) l[i][j] = u; else d[i] = u
    }
    return { d, l }
  }
  for (let k = 1, guard = 0; k < n && guard < 5000; guard++) {
    for (let j = k - 1; j >= 0; j--) { const { d, l } = gs(); const q = near(l[k][j], d[j]); if (q) b[k] = b[k].map((v, i) => v - q * b[j][i]) }
    const { d, l } = gs()
    if (4n * (d[k] * (k > 1 ? d[k - 2] : 1n) + l[k][k - 1] ** 2n) >= 3n * d[k - 1] ** 2n) k++
    else { [b[k], b[k - 1]] = [b[k - 1], b[k]]; k = Math.max(1, k - 1) }
  }
  return b
}

export type Match = { expr: string; value: string; /** Digits matched beyond what a chance fit of this size would give. */ surplus: number }
const FAMILIES: string[][] = [
  ['1'], ['pi'], ['pi^2'], ['1/pi'], ['e'], ['ln(2)'], ['sqrt(pi)'], ['1', 'pi'], ['1', 'pi^2'], ['1', 'e'], ['1', 'ln(2)'], ['1', 'ln(3)'], ['ln(2)', 'ln(3)'], ['ln(2)', 'pi'],
  ...[2, 3, 5, 6, 7].map((n) => ['1', `sqrt(${n})`]), ['sqrt(2)', 'sqrt(3)'], ['1', 'cbrt(2)', 'cbrt(4)'],
]
const highText = (expr: string) => { const r = evaluate(expr, { angle: 'rad' }); if (!r.ok) throw new MathError(r.message); return r.high.copy }

/** Finds short closed forms that agree with every digit supplied. */
export function identify(input: string): Match[] {
  const typed = input.trim()
  const literal = /^-?\d*\.?\d+$/.test(typed)
  const text = literal ? typed : highText(typed)
  if (!/^-?\d*\.?\d+$/.test(text)) throw new MathError('Enter a real number of ordinary size, such as 1.6449340668')
  const value = R.parseDecimal(text)!
  const digits = Math.min(48, text.replace(/^-?0*\.?0*/, '').replace('.', '').length)
  const places = text.split('.')[1]?.length ?? 0
  if (places < 6 || digits < 7) throw new MathError('Give at least 7 digits, with 6 or more after the point. More digits make a match more convincing')
  if (value.n === 0n) return []
  const P = Math.min(places, 48), scale = 10n ** BigInt(P)
  const fixed = (q: Rat) => { const t = R.mul(q, rat(scale)); return R.floor(R.add(t, rat(1n, 2n))) }
  const constant = (e: string) => fixed(R.parseDecimal(highText(e))!)
  const found: Match[] = []
  const tryRelation = (xs: bigint[], build: (c: bigint[]) => string | null) => {
    const m = xs.length
    const rows = xs.map((x, i) => [...Array.from({ length: m }, (_, j) => (i === j ? 1n : 0n)), x])
    const c = lll(rows)[0].slice(0, m)
    if (c[0] === 0n && m === 2) return
    const size = c.reduce((s, v) => s + (v ? Math.max(1, v.toString().replace('-', '').length) : 0), 0)
    const expr = build(c)
    if (!expr || P - size < 4) return
    const r = evaluate(expr, { angle: 'rad' })
    if (!r.ok) return
    const got = R.parseDecimal(r.high.copy)
    if (!got) return
    const gap = R.babs(fixed(got) - fixed(value))
    if (gap > 1n) return
    if (!found.some((f) => f.value === r.high.text)) found.push({ expr: r.exact?.text ?? expr, value: r.high.text, surplus: P - size })
  }
  const v = fixed(value)
  for (const family of FAMILIES) tryRelation([v, ...family.map(constant)], (c) => {
    if (!c[0]) return null
    const parts = family.map((f, i) => ({ f, q: rat(-c[i + 1], c[0]) })).filter((p) => p.q.n)
    return parts.length ? parts.map(({ f, q }, i) => {
      const m = ratText({ n: R.babs(q.n), d: q.d })
      return `${q.n < 0n ? '-' : i ? '+' : ''}${f === '1' ? m : m === '1' ? f : `${m.includes('/') ? `(${m})` : m}*${f}`}`
    }).join('') : null
  })
  for (const degree of [2, 3, 4]) {
    const powers = [rat(1n)]
    for (let i = 1; i <= degree; i++) powers.push(R.mul(powers[i - 1], value))
    tryRelation(powers.map(fixed), (c) => {
      const root = roots(c.map((x) => rat(x))).find((r) => r.expr && !r.im && Math.abs(r.re - Number(text)) < 1e-5 * (1 + Math.abs(r.re)))
      return root?.expr ?? null
    })
  }
  return found.sort((a, b) => b.surplus - a.surplus).slice(0, 5)
}
