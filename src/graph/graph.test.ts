import { describe, expect, it } from 'vitest'
import { compile } from '../engine/compile'
import { evaluate } from '../engine/evaluate'
import { parse } from '../engine/parser'
import { bloch, PRESETS, probabilities, run, toQasm } from '../quantum/sim'
import { extrema, trace, zeros } from './analyze'

describe('graphing', () => {
  it('the fast evaluator agrees with the exact engine', () => {
    for (const e of ['sin(0.7)+cos(2)^3', '5!/gamma(3.5)', 'ln(3)*log(50)/log(8,2)', '2^-3.5', '-7 mod 3', '200+10%', 'erf(0.8)', 'si(5)', 'si(25)', 'sec(1)+csc(1)+cot(1)', 'ncr(10,3)+npr(5,2)', 'asinh(2)+atanh(0.3)', 'root(27,3)', 'round(-2.5)', 'gamma(-1.5)']) {
      const r = evaluate(e, { angle: 'rad' })
      if (!r.ok) throw new Error(e + r.message)
      expect(compile(parse(e), [])([]), e).toBeCloseTo(Number(r.decimal.copy), 9)
    }
  })
  it('never joins an asymptote or a jump', () => {
    expect(trace(Math.tan, -5, 5, 1000, 10).length).toBe(5)
    expect(trace((x) => 1 / x, -5, 5.01, 1000, 10).length).toBe(2)
    expect(trace(Math.floor, 0.5, 3.5, 300, 4).length).toBe(4)
    expect(trace((x) => x ** 3 * 50, -5, 5, 200, 4).length).toBe(1)
    const root = trace(Math.sqrt, -5, 5, 100, 10)
    expect(root.length).toBe(1); expect(root[0][0][0]).toBeCloseTo(0, 6)
  })
  it('finds zeros and turning points', () => {
    expect(zeros((x) => x * x - 2, -5, 5).map((x) => x.toFixed(6))).toEqual(['-1.414214', '1.414214'])
    expect(zeros(Math.tan, -2, 2).length).toBe(1)
    expect(extrema(Math.sin, 0, 6).map((e) => e.kind)).toEqual(['peak', 'trough'])
    expect(extrema((x) => 1 / (x * x), -3, 3.1)).toEqual([])
  })
})
describe('quantum circuits', () => {
  const p = (name: string) => { const c = PRESETS.find((x) => x.name === name)!; return probabilities(run(c.n, c.ops)).map((v) => +v.toFixed(4)) }
  it('presets behave as described', () => {
    expect(p('Bell pair')).toEqual([0.5, 0, 0, 0.5])
    expect(p('GHZ state')).toEqual([0.5, 0, 0, 0, 0, 0, 0, 0.5])
    expect(p('Grover search')[5]).toBe(0.9453)
    expect(p('Interference')).toEqual([1, 0])
    expect(p('Fourier transform')).toEqual(Array(8).fill(0.125))
  })
  it('Fourier phases advance by an eighth of a turn', () => {
    const c = PRESETS.find((x) => x.name === 'Fourier transform')!, s = run(c.n, c.ops)
    for (let k = 0; k < 8; k++) { expect(s.re[k]).toBeCloseTo(Math.cos((2 * Math.PI * k) / 8) / Math.sqrt(8), 9); expect(s.im[k]).toBeCloseTo(Math.sin((2 * Math.PI * k) / 8) / Math.sqrt(8), 9) }
  })
  it('Bloch vectors', () => {
    expect(bloch(run(1, [{ gate: 'H', target: 0, controls: [] }]), 0).map((v) => +v.toFixed(6))).toEqual([1, 0, 0])
    expect(bloch(run(1, [{ gate: 'H', target: 0, controls: [] }, { gate: 'S', target: 0, controls: [] }]), 0).map((v) => +v.toFixed(6))).toEqual([0, 1, 0])
    expect(Math.hypot(...bloch(run(2, PRESETS[0].ops), 0))).toBeCloseTo(0, 9)
  })
  it('exports QASM', () => expect(toQasm(2, PRESETS[0].ops)).toContain('ctrl @ x q[0], q[1];'))
})
