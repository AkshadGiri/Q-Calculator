/** Turns calculator input into a syntax tree. Every error is written for the person typing. */

export class MathError extends Error {}

export type BinOp = '+' | '-' | '*' | '/' | '^' | 'mod'
export type Node =
  | { t: 'num'; raw: string }
  | { t: 'const'; name: ConstName }
  | { t: 'var'; name: string }
  | { t: 'ans' }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: BinOp; a: Node; b: Node; implicit?: boolean }
  /** `200 + 10%` means "200 plus ten percent of 200", as on a desk calculator. */
  | { t: 'percentOf'; op: '+' | '-'; a: Node; b: Node }
  | { t: 'percent'; a: Node }
  | { t: 'fact'; a: Node }
  | { t: 'group'; a: Node }
  | { t: 'call'; fn: FnName; args: Node[] }

export type ConstName = 'pi' | 'e' | 'tau' | 'phi' | 'i'

const CONSTANTS: Record<string, ConstName> = { pi: 'pi', π: 'pi', e: 'e', tau: 'tau', τ: 'tau', phi: 'phi', φ: 'phi', i: 'i' }

/** Accepted argument counts per function: [min, max]. */
export const FUNCTIONS = {
  sin: [1, 1], cos: [1, 1], tan: [1, 1], sec: [1, 1], csc: [1, 1], cot: [1, 1], erf: [1, 1], si: [1, 1], asin: [1, 1], acos: [1, 1], atan: [1, 1],
  sinh: [1, 1], cosh: [1, 1], tanh: [1, 1], asinh: [1, 1], acosh: [1, 1], atanh: [1, 1],
  ln: [1, 1], log: [1, 2], log2: [1, 1], exp: [1, 1], sqrt: [1, 1], cbrt: [1, 1], root: [2, 2],
  abs: [1, 1], sign: [1, 1], floor: [1, 1], ceil: [1, 1], round: [1, 1], gamma: [1, 1],
  gcd: [2, 20], lcm: [2, 20], ncr: [2, 2], npr: [2, 2], min: [1, 50], max: [1, 50],
} as const satisfies Record<string, readonly [number, number]>
export type FnName = keyof typeof FUNCTIONS

const ALIASES: Record<string, FnName> = {
  arcsin: 'asin', arccos: 'acos', arctan: 'atan', log10: 'log', arsinh: 'asinh', arcosh: 'acosh', artanh: 'atanh',
  choose: 'ncr', ncr: 'ncr', npr: 'npr', ceiling: 'ceil',
}
const lookupFn = (name: string): FnName | undefined => {
  const n = name.toLowerCase()
  return Object.hasOwn(FUNCTIONS, n) ? (n as FnName) : Object.hasOwn(ALIASES, n) ? ALIASES[n] : undefined
}

type Token = { k: 'num' | 'id' | 'op' | 'end'; v: string }
const MAX_LENGTH = 2000
const MAX_DEPTH = 200

const REPLACE: Record<string, string> = { '×': '*', '·': '*', '⋅': '*', '÷': '/', '−': '-', '–': '-', '[': '(', ']': ')', '{': '(', '}': ')' }
const SUPERSCRIPT: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }

function tokenize(src: string, vars: readonly string[]): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const c = REPLACE[src[i]] ?? src[i]
    if (/\s/.test(c)) { i++; continue }
    if (/[\d.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i))
      const next = m && src[i + m[0].length]
      if (!m || next === '.') throw new MathError('That number has a misplaced decimal point')
      out.push({ k: 'num', v: m[0] })
      i += m[0].length
      continue
    }
    if (SUPERSCRIPT[c]) {
      let digits = ''
      while (SUPERSCRIPT[src[i]]) digits += SUPERSCRIPT[src[i++]]
      out.push({ k: 'op', v: '^' }, { k: 'num', v: digits })
      continue
    }
    if (/[a-zA-Z]/.test(c)) {
      const m = /^[a-zA-Z]+\d*/.exec(src.slice(i))![0]
      // Trailing digits only belong to a name when it is a known function (log2, log10).
      const word = vars.includes(m) || lookupFn(m) ? m : /^[a-zA-Z]+/.exec(m)![0]
      out.push({ k: 'id', v: word })
      i += word.length
      continue
    }
    if (/[πτφ]/.test(c)) { out.push({ k: 'id', v: c }); i++; continue }
    if ('+-*/^()!%,|√∛'.includes(c)) {
      if (c === '*' && src[i + 1] === '*') { out.push({ k: 'op', v: '^' }); i += 2; continue }
      out.push({ k: 'op', v: c }); i++; continue
    }
    throw new MathError(`“${src[i]}” isn’t a symbol the calculator knows`)
  }
  out.push({ k: 'end', v: '' })
  return out
}

/** Names listed in `vars` are read as variables, ahead of any constant or function with that name. */
export function parse(src: string, vars: readonly string[] = []): Node {
  if (!src.trim()) throw new MathError('Enter an expression')
  if (src.length > MAX_LENGTH) throw new MathError('That expression is too long')
  const tokens = tokenize(src, vars)
  let pos = 0
  let depth = 0
  const peek = () => tokens[pos]
  const isOp = (v: string) => peek().k === 'op' && peek().v === v
  const eat = (v: string) => (isOp(v) ? (pos++, true) : false)
  const nest = <T>(f: () => T): T => {
    if (++depth > MAX_DEPTH) throw new MathError('That expression is nested too deeply')
    const r = f()
    depth--
    return r
  }
  /** Closing brackets missing at the very end are supplied automatically. */
  const close = (v: string) => {
    if (!eat(v) && peek().k !== 'end') throw new MathError(`Expected “${v}” before “${peek().v}”`)
  }

  function sum(): Node {
    let a = product()
    for (;;) {
      const op = isOp('+') ? '+' : isOp('-') ? '-' : null
      if (!op) return a
      pos++
      const b = product()
      a = b.t === 'percent' ? { t: 'percentOf', op, a, b: b.a } : { t: 'bin', op, a, b }
    }
  }
  const startsOperand = () => {
    const p = peek()
    return p.k === 'num' || (p.k === 'id' && p.v.toLowerCase() !== 'mod') || (p.k === 'op' && (p.v === '(' || p.v === '√' || p.v === '∛'))
  }
  function product(): Node {
    let a = unary()
    for (;;) {
      if (eat('*')) a = { t: 'bin', op: '*', a, b: unary() }
      else if (eat('/')) a = { t: 'bin', op: '/', a, b: unary() }
      else if (peek().k === 'id' && peek().v.toLowerCase() === 'mod') { pos++; a = { t: 'bin', op: 'mod', a, b: unary() } }
      else if (startsOperand()) {
        const before = tokens[pos - 1]
        if (before.k === 'num' && peek().k === 'num') throw new MathError('There’s an operator missing between two numbers')
        if (before.v === '%') throw new MathError('% means percent here. For a remainder, write “a mod b”')
        a = { t: 'bin', op: '*', a, b: power(), implicit: true }
      } else return a
    }
  }
  function unary(): Node {
    if (eat('-')) return nest(() => ({ t: 'neg', a: unary() }))
    if (eat('+')) return nest(unary)
    return power()
  }
  function power(): Node {
    const base = postfix()
    return eat('^') ? nest(() => ({ t: 'bin', op: '^', a: base, b: unary() })) : base
  }
  function postfix(): Node {
    let a = primary()
    for (;;) {
      if (eat('!')) a = { t: 'fact', a }
      else if (eat('%')) a = { t: 'percent', a }
      else return a
    }
  }
  function primary(): Node {
    const tok = peek()
    pos++
    if (tok.k === 'num') return { t: 'num', raw: tok.v }
    if (tok.k === 'end') { pos--; throw new MathError('The expression is incomplete') }
    if (tok.k === 'id') {
      if (vars.includes(tok.v)) return { t: 'var', name: tok.v }
      const fn = lookupFn(tok.v)
      if (fn) {
        if (!eat('(')) throw new MathError(`Put the input of ${tok.v} in brackets, like ${tok.v}(2)`)
        return nest(() => {
          const args = [sum()]
          while (eat(',')) args.push(sum())
          close(')')
          const [lo, hi] = FUNCTIONS[fn]
          if (args.length < lo || args.length > hi) throw new MathError(`${tok.v} needs ${lo === hi ? lo : `${lo} to ${hi}`} input${hi === 1 ? '' : 's'}`)
          return { t: 'call', fn, args }
        })
      }
      if (tok.v.toLowerCase() === 'ans') return { t: 'ans' }
      const c = Object.hasOwn(CONSTANTS, tok.v) ? CONSTANTS[tok.v] : CONSTANTS[tok.v.toLowerCase()]
      if (typeof c === 'string') return { t: 'const', name: c }
      throw new MathError(`“${tok.v}” isn’t a known function or constant`)
    }
    if (tok.v === '(') return nest(() => { const a = sum(); close(')'); return { t: 'group', a } })
    if (tok.v === '|') return nest(() => { const a = sum(); close('|'); return { t: 'call', fn: 'abs', args: [a] } })
    if (tok.v === '√' || tok.v === '∛') return nest(() => {
      const a = postfix()
      return { t: 'call', fn: tok.v === '√' ? 'sqrt' : 'cbrt', args: [a.t === 'group' ? a.a : a] }
    })
    throw new MathError(tok.v === ')' ? 'There’s a closing bracket with nothing to close' : `A value is missing before “${tok.v}”`)
  }

  const tree = sum()
  if (peek().k !== 'end') throw new MathError(peek().v === ')' ? 'There’s an extra closing bracket' : `Unexpected “${peek().v}”`)
  return tree
}
