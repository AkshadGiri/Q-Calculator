import { MathError } from '../engine/parser'

export type Summary = { n: number; sum: number; mean: number; median: number; modes: number[]; min: number; max: number; q1: number; q3: number; variance: number; sd: number; popVariance: number; popSd: number }
const total = (a: number[]) => { let s = 0, c = 0; for (const x of a) { const y = x - c, t = s + y; c = t - s - y; s = t } return s } // Kahan summation
/** Linear interpolation between order statistics, as in Excel's QUARTILE.INC. */
export const quantile = (sorted: number[], p: number) => { const i = (sorted.length - 1) * p, lo = Math.floor(i); return sorted[lo] + (i - lo) * ((sorted[lo + 1] ?? sorted[lo]) - sorted[lo]) }

export function summarize(a: number[]): Summary {
  if (!a.length) throw new MathError('Enter some numbers')
  const s = [...a].sort((x, y) => x - y), n = a.length, sum = total(a), mean = sum / n
  const ss = total(a.map((x) => (x - mean) ** 2))
  const counts = new Map<number, number>()
  a.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1))
  const top = Math.max(...counts.values())
  return { n, sum, mean, median: quantile(s, 0.5), modes: top > 1 ? [...counts].filter(([, c]) => c === top).map(([x]) => x).sort((x, y) => x - y) : [], min: s[0], max: s[n - 1], q1: quantile(s, 0.25), q3: quantile(s, 0.75), variance: n > 1 ? ss / (n - 1) : NaN, sd: n > 1 ? Math.sqrt(ss / (n - 1)) : NaN, popVariance: ss / n, popSd: Math.sqrt(ss / n) }
}
export function regress(x: number[], y: number[]): { slope: number; intercept: number; r: number } {
  if (x.length !== y.length) throw new MathError(`The lists need the same length. They have ${x.length} and ${y.length} values`)
  if (x.length < 2) throw new MathError('Enter at least 2 pairs')
  const [mx, my] = [total(x) / x.length, total(y) / y.length]
  const sxy = total(x.map((v, i) => (v - mx) * (y[i] - my))), sxx = total(x.map((v) => (v - mx) ** 2)), syy = total(y.map((v) => (v - my) ** 2))
  if (!sxx) throw new MathError('The x values are all the same, so there is no line through them')
  return { slope: sxy / sxx, intercept: my - (sxy / sxx) * mx, r: syy ? sxy / Math.sqrt(sxx * syy) : NaN }
}
export function histogram(a: number[]): { from: number; to: number; count: number }[] {
  const s = [...a].sort((x, y) => x - y), [lo, hi] = [s[0], s.at(-1)!]
  if (lo === hi) return [{ from: lo, to: hi, count: a.length }]
  const iqr = quantile(s, 0.75) - quantile(s, 0.25)
  // Whichever common rule gives finer bins, so short lists still show a shape.
  const raw = Math.min(iqr ? (2 * iqr) / Math.cbrt(a.length) : Infinity, (hi - lo) / (Math.log2(a.length) + 1))
  const p = 10 ** Math.floor(Math.log10(Math.max(raw, (hi - lo) / 30)))
  const w = [1, 2, 5, 10].map((m) => m * p).find((v) => v >= raw * 0.99 && (hi - lo) / v <= 30)!
  const start = Math.floor(lo / w + 1e-9) * w, k = Math.floor((hi - start) / w + 1e-9) + 1
  const bins = Array.from({ length: k }, (_, i) => ({ from: start + i * w, to: start + (i + 1) * w, count: 0 }))
  a.forEach((x) => bins[Math.min(k - 1, Math.floor((x - start) / w + 1e-9))].count++)
  return bins
}
export const parseList = (s: string) => s.split(/[\s,;]+/).filter(Boolean).map((t) => { const v = Number(t); if (!Number.isFinite(v)) throw new MathError(`“${t}” isn’t a number`); return v })
