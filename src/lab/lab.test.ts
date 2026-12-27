import { describe, expect, it } from 'vitest'
import { evaluate } from '../engine/evaluate'
import { rat, type Rat } from '../engine/rational'
import * as M from './exactMath'
import { explain, identify } from './patterns'
import { histogram, regress, summarize } from './stats'
import * as S from './symbolic'

const m = (rows: (number | string)[][]): M.Matrix => rows.map((r) => r.map((v) => { const [a, b] = String(v).split('/'); return rat(BigInt(a), BigInt(b ?? 1)) }))
const t = (a: M.Matrix) => a.map((r) => r.map(M.ratText).join(' ')).join('; ')
const val = (r: S.LabResult) => { const x = evaluate(r.lines[0].text, { angle: 'rad' }); return x.ok ? Number(x.decimal.copy) : NaN }

describe('matrices', () => {
  it('determinant, inverse, rank', () => {
    expect(M.ratText(M.determinant(m([[2, 1, 1], [1, 3, 2], [1, 0, 0]])))).toBe('-1')
    expect(M.ratText(M.determinant(m([[0, 1], [1, 0]])))).toBe('-1')
    expect(M.ratText(M.determinant(m([[1, 2], [2, 4]])))).toBe('0')
    expect(t(M.inverse(m([[1, 2], [3, 4]])))).toBe('-2 1; 3/2 -1/2')
    expect(() => M.inverse(m([[1, 2], [2, 4]]))).toThrow(/no inverse/)
    expect(M.rank(m([[1, 2, 3], [4, 5, 6], [7, 8, 9]]))).toBe(2)
  })
  it('solves systems', () => {
    const one = M.solveLinear(m([[2, 1], [1, 3]]), m([[3], [5]]))
    expect(one.kind === 'one' && one.x.map(M.ratText)).toEqual(['4/5', '7/5'])
    expect(M.solveLinear(m([[1, 1], [1, 1]]), m([[1], [2]])).kind).toBe('none')
    expect(M.solveLinear(m([[1, 1], [2, 2]]), m([[1], [2]])).kind).toBe('many')
  })
  it('eigenvalues, including repeated and complex ones', () => {
    const ev = (a: M.Matrix) => M.roots(M.charPoly(a)).map((r) => [r.expr, r.times])
    expect(ev(m([[2, 0], [0, 2]]))).toEqual([['2', 2]])
    expect(ev(m([[2, 1], [1, 2]]))).toEqual([['1', 1], ['3', 1]])
    expect(ev(m([[0, -1], [1, 0]]))).toEqual([['1*i', 1], ['-1*i', 1]])
    expect(ev(m([[1, 2, 3], [4, 5, 6], [7, 8, 9]])).length).toBe(3)
    const sum = M.roots(M.charPoly(m([[4, 1, 0, 2], [1, 3, 1, 0], [0, 1, 2, 1], [2, 0, 1, 5]]))).reduce((s, r) => s + r.re * r.times, 0)
    expect(sum).toBeCloseTo(14, 9)
  })
})
describe('number theory', () => {
  it('primes and factors', () => {
    expect([2n, 97n, 561n, 1n, 1000000007n, 2n ** 61n - 1n, 3215031751n].map(M.isPrime)).toEqual([true, true, false, false, true, true, false])
    expect(M.factorize(360n)).toEqual([[2n, 3], [3n, 2], [5n, 1]])
    expect(M.factorize(1000000007n * 998244353n)).toEqual([[998244353n, 1], [1000000007n, 1]])
    expect(M.factorize(10403n ** 2n)).toEqual([[101n, 2], [103n, 2]])
    const f = M.factorize(360n)
    expect([M.totient(f), M.divisorCount(f), M.divisorSum(f)]).toEqual([96n, 24n, 1170n])
    expect(M.bezout(240n, 46n)).toEqual({ g: 2n, x: -9n, y: 47n })
    expect(M.modpow(3n, 200n, 13n)).toBe(9n)
  })
})
describe('patterns', () => {
  const seq = (...a: number[]) => explain(a.map((v) => rat(BigInt(v))))
  const next = (g: { next: Rat[] }) => g.next.slice(0, 3).map(M.ratText).join(' ')
  it('sequences', () => {
    expect(seq(1, 4, 9, 16, 25)[0]).toMatchObject({ expr: 'n^2' }); expect(next(seq(1, 4, 9, 16, 25)[0])).toBe('36 49 64')
    expect(next(seq(1, 1, 2, 3, 5, 8, 13)[0])).toBe('21 34 55')
    expect(next(seq(3, 6, 12, 24)[0])).toBe('48 96 192')
    expect(next(seq(1, 2, 6, 24, 120)[0])).toBe('720 5040 40320')
    expect(seq(2, 3, 5, 7, 11, 13).some((g) => /prime/.test(g.title) && next(g) === '17 19 23')).toBe(true)
    expect(seq(1, 3, 6, 10, 15)[0].expr).toBe('n^2/2+n/2')
    expect(seq(3, 1, 4, 1, 5)).toEqual([])
  })
  it('closed forms', () => {
    const top = (s: string) => identify(s)[0]?.expr
    expect(top('1.6449340668482264')).toBe('pi^2/6')
    expect(top('1.6180339887498949')).toMatch(/sqrt\(5\)/)
    expect(top('0.7853981633974483')).toBe('pi/4')
    expect(top('0.142857142857142857')).toBe('1/7')
    expect(top('3.1462643699419723')).toMatch(/sqrt\(2\).*sqrt\(3\)|sqrt\(3\).*sqrt\(2\)|sqrt/)
    expect(top('0.7236481902735512')).toBeUndefined()
  })
})
describe('statistics', () => {
  it('summary and regression', () => {
    const s = summarize([2, 4, 4, 4, 5, 5, 7, 9])
    expect([s.mean, s.median, s.popSd, s.modes[0], s.q1, s.q3]).toEqual([5, 4.5, 2, 4, 4, 5.5])
    expect(s.variance).toBeCloseTo(32 / 7, 12)
    expect(regress([1, 2, 3], [2, 4, 6])).toEqual({ slope: 2, intercept: 0, r: 1 })
    const h = histogram([1, 2, 2, 3, 3, 3, 4, 4, 5, 9.5]); expect(h.reduce((a, b) => a + b.count, 0)).toBe(10)
    expect(histogram([2, 4, 4, 4, 5, 5, 7, 9, 11, 12, 12, 15]).map((b) => b.count)).toEqual([4, 4, 3, 1])
    expect(histogram([0.1, 0.2, 0.3, 0.4, 0.5]).reduce((a, b) => a + b.count, 0)).toBe(5)
  })
})
describe('symbolic', () => {
  it('algebra', () => {
    expect(S.rewrite('expand', '(x+2)^2').lines[0].text).toBe('x^2+4*x+4')
    expect(S.rewrite('simplify', 'sin(x)^2+cos(x)^2').lines[0].text).toBe('1')
    expect(S.rewrite('factor', 'x^2-5x+6').lines[0].tex).toMatch(/x-?.*x/)
  })
  it.each(['x^3', 'sin(x)*x', 'exp(-x^2)', 'ln(x)/x', 'log(x)', 'sqrt(x^2+1)', '2^x', 'atan(x)', 'x^x', 'cbrt(x)', '1/(1+exp(-x))', 'a*x^2+b*x'])('derivative of %s', (f) => { expect(S.differentiate(f).checked).toMatch(/Checked/) })
  it('second derivative', () => expect(S.differentiate('x^4', 'x', 2).lines[0].text).toBe('12*x^2'))
  it.each(['x*sin(x)', 'exp(-x^2)', '1/(x^2+1)', 'ln(x)', '1/(x^3+1)', 'sin(x)^2', 'sqrt(1-x^2)', 'tan(x)', 'cos(x)*exp(x)', 'log(x)', 'sin(x)/x', '1/x'])('antiderivative of %s', (f) => { expect(S.integrate(f).checked).toMatch(/gives back/) })
  it('admits when there is no antiderivative', () => expect(() => S.integrate('x^x')).toThrow(/No antiderivative/))
  it('definite integrals', () => {
    expect(S.definite('x^2', '0', '3').lines[0].text).toBe('9')
    expect(S.definite('sin(x)', '0', 'pi').lines[0].text).toBe('2')
    expect(val(S.definite('exp(-x^2)', '-inf', 'inf'))).toBeCloseTo(Math.sqrt(Math.PI), 9)
    expect(val(S.definite('x^x', '0', '1'))).toBeCloseTo(0.7834305107121344, 9)
    expect(val(S.definite('1/sqrt(x)', '0', '1'))).toBeCloseTo(2, 6)
    expect(val(S.definite('1/x^2', '1', 'inf'))).toBeCloseTo(1, 9)
    expect(() => S.definite('1/x', '0', '1')).toThrow(/reliable/)
    for (const [f, a, b] of [['1/(1-x)', '0', '1'], ['1/x', '1', 'inf'], ['1/x', '-1', '1'], ['tan(x)', '0', 'pi'], ['x', '0', 'inf'], ['1/x', '-1', '2']]) expect(() => S.definite(f, a, b), f).toThrow(/reliable/)
    expect(val(S.definite('1/(1+x^2)', '-inf', 'inf'))).toBeCloseTo(Math.PI, 9)
    expect(val(S.definite('abs(x)', '-1', '2'))).toBeCloseTo(2.5, 6)
    expect(val(S.definite('sin(50x)^2', '0', '10'))).toBeCloseTo(5 - Math.sin(1000) / 200, 8)
    expect(() => S.definite('1/x^2', '-1', '1')).toThrow(/reliable/)
  })
  it('limits', () => {
    expect(S.limit('sin(x)/x', '0').lines[0].text).toBe('1')
    expect(S.limit('(1+1/x)^x', 'inf').lines[0].text).toBe('e')
    expect(S.limit('1/x', '0').note).toMatch(/disagree/)
    expect(S.limit('1/x^2', '0').lines[0].text).toBe('infinity')
    expect(S.limit('abs(x)/x', '0').lines.map((l) => l.text)).toEqual(['-1', '1'])
    expect(() => S.limit('sin(1/x)', '0')).toThrow(/No limit/)
    expect(S.limit('x/(x+1)', 'inf').lines[0].text).toBe('1')
  })
  it('series', () => {
    expect(S.taylor('exp(x)', '0', 3).lines[0].text).toBe('1+x+x^2/2+x^3/6')
    expect(S.taylor('sin(x)', '0', 5).lines[0].text).toBe('x-x^3/6+x^5/120')
    expect(S.taylor('ln(x)', '1', 2).lines[0].tex).toContain('x-1')
  })
  it('equations', () => {
    const xs = (e: string) => S.solve(e).lines.map((l) => l.approx ?? l.text).sort()
    expect(xs('x^2-5x+6=0')).toEqual(['2', '3'])
    expect(xs('2x+3=7')).toEqual(['2'])
    expect(S.solve('x^2=2').lines.length).toBe(2)
    expect(S.solve('x^2+1=0').lines.length).toBe(2)
    expect(S.solve('sin(x)=1/2').note).toMatch(/whole number/)
    expect(S.solve('x^5-x-1=0').lines.length).toBe(5)
    expect(Number(S.solve('cos(x)=x').lines[0].approx ?? S.solve('cos(x)=x').lines[0].text)).toBeCloseTo(0.7390851332, 8)
    expect(S.solve('a*x+b=0').lines[0].text).toMatch(/b/)
    expect(() => S.solve('x^2=-1=2')).toThrow(/single/)
  })
})
