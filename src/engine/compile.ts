/** Compiles a syntax tree to a fast double-precision function, for graphs. Radians only. */
import { MathError, type Node } from './parser'

export type Fn = (env: number[]) => number

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
export function gamma(x: number): number {
  if (x <= 0 && Number.isInteger(x)) return NaN
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x))
  if (x > 171.7) return Infinity
  x -= 1
  const t = x + 7.5
  const s = LANCZOS.reduce((a, c, i) => (i ? a + c / (x + i) : c), 0)
  const v = Math.sqrt(2 * Math.PI) * t ** ((x + 0.5) / 2) * Math.exp(-t) * t ** ((x + 0.5) / 2) * s
  return Number.isInteger(x) && x < 20 ? Math.round(v) : v
}
function erf(x: number): number {
  if (Math.abs(x) > 6) return Math.sign(x)
  let p = x, s = x
  for (let n = 1; n < 200 && Math.abs(p) > 1e-17 * Math.abs(s); n++) s += p *= (2 * x * x) / (2 * n + 1)
  return (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * s
}
function si(x: number): number {
  if (Math.abs(x) > 18) { // asymptotic form
    const a = Math.abs(x)
    let f = 0, g = 0
    // Terms n!/a^(n+1) shrink until n is about a, then grow, so stop at the smallest.
    for (let n = 0, term = 1 / a; n < a && term > 1e-18; n++, term *= n / a) { const s = n % 4 < 2 ? 1 : -1; if (n % 2) g += s * term; else f += s * term }
    return Math.sign(x) * (Math.PI / 2 - f * Math.cos(a) - g * Math.sin(a))
  }
  let p = x, s = x
  for (let n = 1; n < 100; n++) { p *= (-x * x) / (2 * n * (2 * n + 1)); s += p / (2 * n + 1) }
  return s
}
const igcd = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a }
const whole = (...xs: number[]) => xs.every(Number.isInteger)
const perm = (n: number, r: number) => { let v = 1; for (let i = 0; i < r; i++) v *= n - i; return v }
/** Real power. A negative base with an odd-denominator exponent is left undefined, as in the calculator. */
const pow = (a: number, b: number) => (a === 0 && b === 0 ? NaN : a ** b)

const F: Record<string, (...x: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x),
  asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  ln: Math.log, log: (x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)), log2: Math.log2, exp: Math.exp, sqrt: Math.sqrt, cbrt: Math.cbrt, root: (x, n) => pow(x, 1 / n),
  abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil, round: (x) => Math.sign(x) * Math.round(Math.abs(x)), gamma, erf, si,
  gcd: (...x) => (whole(...x) ? x.reduce(igcd) : NaN), lcm: (...x) => (whole(...x) ? x.reduce((a, b) => (a && b ? Math.abs(a * b) / igcd(a, b) : 0)) : NaN),
  npr: (n, r) => (whole(n, r) && r >= 0 && n >= 0 ? perm(n, r) : NaN), ncr: (n, r) => (whole(n, r) && r >= 0 && n >= 0 ? Math.round(perm(n, r) / perm(r, r)) : NaN),
  min: Math.min, max: Math.max,
}

export function compile(node: Node, vars: readonly string[]): Fn {
  const go = (n: Node): Fn => {
    switch (n.t) {
      case 'num': { const v = Number(n.raw); return () => v }
      case 'const': {
        if (n.name === 'i') throw new MathError('Graphs and formulas here use real numbers only')
        const v = { pi: Math.PI, tau: 2 * Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2 }[n.name]
        return () => v
      }
      case 'var': { const i = vars.indexOf(n.name); if (i < 0) throw new MathError(`“${n.name}” has no value here`); return (e) => e[i] }
      case 'ans': throw new MathError('ans only works in the calculator')
      case 'group': return go(n.a)
      case 'neg': { const a = go(n.a); return (e) => -a(e) }
      case 'percent': { const a = go(n.a); return (e) => a(e) / 100 }
      case 'percentOf': { const [a, b] = [go(n.a), go(n.b)]; const s = n.op === '+' ? 1 : -1; return (e) => a(e) * (1 + (s * b(e)) / 100) }
      case 'fact': { const a = go(n.a); return (e) => gamma(a(e) + 1) }
      case 'call': {
        const f = F[n.fn], a = n.args.map(go)
        if (a.length === 1) { const [g] = a; return (e) => f(g(e)) }
        return (e) => f(...a.map((g) => g(e)))
      }
      case 'bin': {
        const [a, b] = [go(n.a), go(n.b)]
        switch (n.op) {
          case '+': return (e) => a(e) + b(e)
          case '-': return (e) => a(e) - b(e)
          case '*': return (e) => a(e) * b(e)
          case '/': return (e) => a(e) / b(e)
          case '^': return (e) => pow(a(e), b(e))
          case 'mod': return (e) => { const [x, y] = [a(e), b(e)]; return x - y * Math.floor(x / y) }
        }
      }
    }
  }
  return go(node)
}

export function variablesIn(node: Node, found = new Set<string>()): Set<string> {
  if (node.t === 'var') found.add(node.name)
  if ('a' in node) variablesIn(node.a, found)
  if ('b' in node) variablesIn(node.b, found)
  if ('args' in node) node.args.forEach((a) => variablesIn(a, found))
  return found
}
export function substitute(node: Node, name: string, value: Node): Node {
  if (node.t === 'var') return node.name === name ? { t: 'group', a: value } : node
  const out = { ...node } as Node
  if ('a' in out) out.a = substitute(out.a, name, value)
  if ('b' in out) out.b = substitute(out.b, name, value)
  if ('args' in out) out.args = out.args.map((a) => substitute(a, name, value))
  return out
}
