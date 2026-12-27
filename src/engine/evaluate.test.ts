import { describe, expect, it } from 'vitest'
import { evaluate, type EvalOk } from './evaluate'

const ok = (s: string, angle: 'rad' | 'deg' = 'rad', ans?: EvalOk['ans']) => {
  const r = evaluate(s, { angle, ans })
  if (!r.ok) throw new Error(`${s}: ${r.message}`)
  return r
}
const err = (s: string, angle: 'rad' | 'deg' = 'rad') => {
  const r = evaluate(s, { angle })
  if (r.ok) throw new Error(`${s} should fail, got ${r.decimal.text}`)
  return r.message
}
const dec = (s: string, angle: 'rad' | 'deg' = 'rad') => {
  const d = ok(s, angle).decimal
  return d.exp === undefined ? d.text : `${d.text}e${d.exp}`
}

describe('arithmetic', () => {
  it.each([
    ['0.1+0.2', '0.3'], ['2+3*4', '14'], ['(2+3)*4', '20'], ['-2^2', '-4'], ['2^3^2', '512'], ['2^-1', '0.5'],
    ['10/4', '2.5'], ['1/3', '0.33333333333333'], ['200+10%', '220'], ['200-10%', '180'], ['50%', '0.5'], ['200*10%', '20'],
    ['17 mod 5', '2'], ['-7 mod 3', '2'], ['5!', '120'], ['3!!', '720'], ['2(3+4)', '14'], ['(1+1)(2+2)', '8'],
    ['6÷2×3−1', '8'], ['2e3', '2000'], ['1.5e-10', '1.5e-10'], ['2^100', '1.2676506002282e30'], ['√16', '4'], ['5²', '25'],
    ['(2+3', '5'], ['--3', '3'], ['.5+.5', '1'], ['0*5', '0'],
  ])('%s = %s', (s, want) => expect(dec(s)).toBe(want))
})

describe('exact answers', () => {
  it.each([
    ['1/3+1/6', '1/2'], ['sqrt(8)', '2*sqrt(2)'], ['sqrt(2)*sqrt(6)', '2*sqrt(3)'], ['1/sqrt(3)', 'sqrt(3)/3'],
    ['sin(pi/3)', 'sqrt(3)/2'], ['cos(pi)', '-1'], ['tan(pi/4)', '1'], ['atan(1)', 'pi/4'], ['pi/2+pi/3', '5*pi/6'],
    ['ln(e^3)', '3'], ['log(1000)', '3'], ['log(8,2)', '3'], ['sqrt(2)^2', '2'], ['8^(1/3)', '2'], ['ncr(5,2)', '10'],
    ['gcd(84,36)', '12'], ['lcm(4,6)', '12'], ['sin(pi)', '0'], ['sin(1000000*pi)', '0'], ['sqrt(1/2)', 'sqrt(2)/2'], ['2^100', '1267650600228229401496703205376'],
  ])('%s = %s', (s, want) => {
    const r = ok(s)
    expect(r.exact?.text).toBe(want)
  })
  it('handles degrees', () => {
    expect(ok('sin(30)', 'deg').exact?.text).toBe('1/2')
    expect(ok('cos(-405)', 'deg').exact?.text).toBe('sqrt(2)/2')
    expect(ok('asin(1/2)', 'deg').exact?.text).toBe('30')
  })
  it('never labels a rounded display as exact', () => {
    expect(ok('1/3').decimal.status).toBe('approximate')
    expect(ok('1/4').decimal.status).toBe('exact')
    expect(ok('exp(1)').exact).toBeNull()
  })
})

describe('high precision', () => {
  it.each([
    ['pi', '3.1415926535897932384626433832795028841971693993751'],
    ['e', '2.7182818284590452353602874713526624977572470937'],
    ['ln(2)', '0.69314718055994530941723212145817656807550013436026'],
    ['gamma(1/2)', '1.7724538509055160272981674833411451827975494561224'],
    ['sin(1)', '0.84147098480789650665250232163029899962256306079837'],
    ['1/7', '0.14285714285714285714285714285714285714285714285714'],
  ])('%s', (s, want) => expect(ok(s).high.text).toBe(want))
  it('keeps digits through cancellation', () => {
    expect(dec('exp(1e-90)-1')).toBe('1e-90')
    expect(dec('sqrt(1e80+1)-1e40')).toBe('5e-41')
    expect(dec('sin(1e60)')).toBe('0.83038976521934')
  })
  it('agrees with IEEE doubles across the functions', () => {
    const x = 0.7
    const table: Record<string, number> = {
      sin: Math.sin(x), cos: Math.cos(x), tan: Math.tan(x), asin: Math.asin(x), acos: Math.acos(x), atan: Math.atan(x),
      sinh: Math.sinh(x), cosh: Math.cosh(x), tanh: Math.tanh(x), asinh: Math.asinh(x), acosh: NaN, atanh: Math.atanh(x),
      exp: Math.exp(x), ln: Math.log(x), log: Math.log10(x), log2: Math.log2(x), sqrt: Math.sqrt(x), cbrt: Math.cbrt(x),
    }
    for (const [f, want] of Object.entries(table)) if (!Number.isNaN(want)) expect(Number(dec(`${f}(0.7)`)), f).toBeCloseTo(want, 12)
    expect(Number(dec('acosh(2)'))).toBeCloseTo(Math.acosh(2), 12)
  })
})

describe('edges', () => {
  it('knows undefined points', () => {
    expect(err('tan(90)', 'deg')).toMatch(/undefined/i)
    expect(err('tan(pi/2)')).toMatch(/undefined/i)
    expect(err('1/0')).toMatch(/zero/i)
    expect(err('1/(sin(pi))')).toMatch(/zero/i)
    expect(err('0^0')).toMatch(/undefined/i)
    expect(err('ln(0)')).toMatch(/undefined/i)
    expect(err('asin(2)')).toMatch(/between/i)
    expect(err('gamma(-2)')).toMatch(/undefined/i)
    expect(err('(-3)!')).toMatch(/undefined/i)
  })
  it('explains bad input', () => {
    expect(err('10%3')).toMatch(/mod/)
    expect(err('2+')).toMatch(/incomplete/i)
    expect(err('foo+1')).toMatch(/foo/)
    expect(err('2 3')).toMatch(/operator/i)
    expect(err('sin 3')).toMatch(/bracket/i)
    expect(err('1.2.3')).toMatch(/number/i)
    expect(err('')).toMatch(/enter/i)
    expect(err('('.repeat(3000) + '1')).toMatch(/long|nested/i)
    expect(err('ncr(5)')).toMatch(/needs 2/i)
  })
  it('stops runaway sizes quickly', () => {
    const t = Date.now()
    expect(err('9^9^9^9')).toMatch(/large/i)
    expect(err('exp(1e30)')).toMatch(/large/i)
    expect(err('sin(1e9000)')).toMatch(/precision/i)
    expect(err('(10^9)!^(10^12)')).toMatch(/large/i)
    expect(Date.now() - t).toBeLessThan(3000)
  })
  it('is unaffected by an earlier precision failure', () => {
    err('sin(1e9000)')
    const t = Date.now()
    expect(ok('sin(1)').high.text).toBe('0.84147098480789650665250232163029899962256306079837')
    expect(Date.now() - t).toBeLessThan(500)
  })
  it('returns complex values', () => {
    expect(ok('sqrt(-4)').decimal.text).toBe('2i')
    expect(ok('(1+2i)(3-i)').decimal.text).toBe('5 + 5i')
    expect(ok('(-8)^(1/3)').decimal.text).toBe('1 + 1.7320508075689i')
    expect(ok('cbrt(-8)').decimal.text).toBe('-2')
    expect(ok('e^(i*pi)').decimal.text).toBe('-1')
  })
  it('chains ans without losing precision or gaining false exactness', () => {
    expect(ok('ans*3', 'rad', ok('1/3').ans).exact?.text).toBe('1')
    const s = ok('ans*2', 'rad', ok('exp(1)').ans)
    expect(s.exact).toBeNull()
    expect(s.high.text.startsWith('5.43656365691809047072057494270532499551449418')).toBe(true)
    expect(err('ans+1')).toMatch(/previous/i)
  })
  it('large factorials', () => {
    expect(dec('170!')).toBe('7.257415615308e306')
    expect(dec('20000!')).toMatch(/^1\.819206320230\d*e77337$/)
  })
  it('handles exact values too long to write out', () => {
    expect(dec('1000!')).toBe('4.0238726007709e2567')
    expect(ok('2^5000').exact).toBeNull()
    expect(ok('ncr(1000,500)').exact?.text.length).toBe(300)
  })
  it('renders notation', () => {
    expect(ok('1/2').inputTex).toBe('\\frac{1}{2}')
    expect(ok('sqrt(2)^(1+1)').inputTex).toBe('{\\sqrt{2}}^{1+1}')
  })
})
