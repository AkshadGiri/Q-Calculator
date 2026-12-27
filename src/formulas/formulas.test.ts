import { describe, expect, it } from 'vitest'
import { compile } from '../engine/compile'
import { evaluate } from '../engine/evaluate'
import { parse } from '../engine/parser'
import { ENGINEERING, PHYSICS } from './data'
import * as D from './dev'
import { effective, growth, irr, loan, npv } from './finance'
import { convertExpr, QUANTITIES, quantity } from './units'

describe.each([...PHYSICS, ...ENGINEERING])('$name', (f) => {
  const names = f.vars.map((v) => v.s)
  it('has a rule for every variable, and all of them agree', () => {
    expect(Object.keys(f.solve).sort()).toEqual([...names].sort())
    const fn = Object.fromEntries(names.map((n) => [n, compile(parse(f.solve[n], names), names)]))
    // Pick every value but the first-solved one, then recover each of the others from the rest.
    const head = names.find((n) => f.vars.find((v) => v.s === n)!.value === undefined)!
    const env = names.map((n, i) => { const [lo, hi] = f.range?.[n] ?? [2 + i, 3 + i]; return (lo + hi) / 2 })
    const h = names.indexOf(head)
    env[h] = fn[head](env)
    expect(Number.isFinite(env[h])).toBe(true)
    for (const n of names) expect(fn[n](env) / env[names.indexOf(n)], n).toBeCloseTo(1, 9)
  })
  it('uses known units and exactly one starting unknown', () => {
    for (const v of f.vars) if (v.q) expect(quantity(v.q).units.some((u) => u.id === (v.unit ?? u.id)), v.s).toBe(true)
    expect(f.vars.filter((v) => v.value === undefined).length).toBe(1)
  })
})
describe('units', () => {
  const conv = (q: string, x: string, a: string, b: string) => { const u = quantity(q).units; const r = evaluate(convertExpr(x, u.find((k) => k.id === a)!, u.find((k) => k.id === b)!), { angle: 'rad' }); return r.ok ? [r.decimal.copy, r.decimal.status] : r.message }
  it('known conversions', () => {
    expect(conv('length', '1', 'mi', 'km')).toEqual(['1.609344', 'exact'])
    expect(conv('temperature', '100', '°C', '°F')).toEqual(['212', 'exact'])
    expect(conv('temperature', '-40', '°F', '°C')).toEqual(['-40', 'exact'])
    expect(conv('angle', '180', '°', 'rad')).toEqual(['3.1415926535898', 'approximate'])
    expect(conv('data', '1', 'GiB', 'MB')).toEqual(['1073.741824', 'exact'])
    expect(conv('pressure', '1', 'atm', 'psi')[0]).toMatch(/^14\.6959487/)
    expect(conv('speed', '100', 'km/h', 'mph')[0]).toMatch(/^62\.1371192/)
    expect(conv('length', '1', 'pc', 'ly')[0]).toMatch(/^3\.2615637/)
    expect(conv('luminance', '1', 'fL', 'cd/m²')[0]).toMatch(/^3\.4262590/)
  })
  it('every unit survives a round trip', () => { for (const q of QUANTITIES) for (const u of q.units) { const r = evaluate(convertExpr(convertExpr('7', u, q.units[0]), q.units[0], u), { angle: 'rad' }); expect(r.ok && r.decimal.copy, u.name).toBe('7') } })
})
describe('finance', () => {
  it('loans', () => {
    const l = loan(200000, 6, 30)
    expect(l.monthly).toBeCloseTo(1199.10, 2); expect(l.rows.length).toBe(360); expect(l.rows.at(-1)!.balance).toBe(0)
    expect(loan(1200, 0, 1).monthly).toBe(100)
    expect(loan(200000, 6, 30, 200).rows.length).toBeLessThan(300)
  })
  it('growth, returns and rates', () => {
    expect(growth(1000, 0, 5, 10, 1).at(-1)!.balance).toBeCloseTo(1628.894627, 5)
    expect(growth(0, 100, 12, 1, 12).at(-1)!.balance).toBeCloseTo(1268.2503, 3)
    expect(npv(0.1, [-1000, 500, 500, 500])).toBeCloseTo(243.426, 3)
    expect(irr([-1000, 500, 500, 500]).map((x) => x.toFixed(5))).toEqual(['0.23375'])
    expect(irr([-100, 230, -132]).map((x) => +x.toFixed(6))).toEqual([0.1, 0.2])
    expect(effective(12, 12)).toBeCloseTo(12.682503, 6)
  })
})
describe('developer tools', () => {
  it('bases and bits', () => {
    expect(D.readInt('0xFF', 16)).toBe(255n); expect(D.readInt('-1010', 2)).toBe(-10n)
    expect(() => D.readInt('129', 8)).toThrow(/9/)
    expect(D.showInt(-1n, 16, 8)).toBe('FF'); expect(D.wrapBits(200n, 8, true)).toBe(-56n)
    expect(D.bitwise('A >> B', -8n, 1n, 8, true)).toBe(-4n); expect(D.bitwise('A >> B', 248n, 1n, 8, false)).toBe(124n)
    expect(D.bitwise('Rotate left', 0x81n, 1n, 8, false)).toBe(3n); expect(D.bitwise('NOT A', 0n, 0n, 8, false)).toBe(255n)
    expect(D.grouped('10101010', 4)).toBe('1010 1010')
  })
  it('floats and text', () => {
    expect(D.floatBits(0.1, 64).exact).toBe('0.1000000000000000055511151231257827021181583404541015625')
    expect(D.floatBits(1, 32).hex).toBe('3F800000'); expect(D.floatBits(-2.5, 64)).toMatchObject({ sign: '1', power: 1, exact: '-2.5' })
    expect(D.fromBase64(D.toBase64('नमस्ते ✓'))).toBe('नमस्ते ✓')
    expect(D.readTime('1700000000').toISOString()).toBe('2023-11-14T22:13:20.000Z'); expect(D.readTime('1700000000000').getTime()).toBe(1700000000000)
  })
})
