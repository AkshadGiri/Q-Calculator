/** Mathematical notation for the parsed input, so people can see how it was understood. */
import type { FnName, Node } from './parser'

const NAMES: Partial<Record<FnName, string>> = {
  asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}', asinh: '\\sinh^{-1}', acosh: '\\cosh^{-1}', atanh: '\\tanh^{-1}',
  log2: '\\log_{2}', gamma: '\\Gamma', sin: '\\sin', cos: '\\cos', tan: '\\tan', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh',
  sec: '\\sec', csc: '\\csc', cot: '\\cot', si: '\\operatorname{Si}',
  ln: '\\ln', min: '\\min', max: '\\max', gcd: '\\gcd',
}
const CONSTS = { pi: '\\pi', e: 'e', tau: '\\tau', phi: '\\varphi', i: 'i' }
const bare = (n: Node): string => toTex(n.t === 'group' ? n.a : n)
const startsWithDigit = (s: string) => /^\d/.test(s)

export function toTex(n: Node): string {
  switch (n.t) {
    case 'num': {
      const [m, e] = n.raw.toLowerCase().split('e')
      return e === undefined ? m : `${m}\\times10^{${Number(e)}}`
    }
    case 'const': return CONSTS[n.name]
    case 'var': return /^[a-zA-Z]$/.test(n.name) ? n.name : `${n.name[0]}_{${n.name.slice(1)}}`
    case 'ans': return '\\mathrm{ans}'
    case 'group': return `\\left(${toTex(n.a)}\\right)`
    case 'neg': return `-${toTex(n.a)}`
    case 'percent': return `${toTex(n.a)}\\%`
    case 'percentOf': return `${toTex(n.a)}${n.op}${toTex(n.b)}\\%`
    case 'fact': return `${toTex(n.a)}!`
    case 'bin': {
      if (n.op === '/') return `\\frac{${bare(n.a)}}{${bare(n.b)}}`
      if (n.op === '^') return `{${toTex(n.a)}}^{${bare(n.b)}}`
      const [a, b] = [toTex(n.a), toTex(n.b)]
      if (n.op === '*') return n.implicit && !startsWithDigit(b) ? `${a}\\,${b}` : `${a}\\times ${b}`
      return n.op === 'mod' ? `${a}\\bmod ${b}` : `${a}${n.op}${b}`
    }
    case 'call': {
      const args = n.args.map(toTex)
      const [a, b] = args
      switch (n.fn) {
        case 'sqrt': return `\\sqrt{${a}}`
        case 'cbrt': return `\\sqrt[3]{${a}}`
        case 'root': return `\\sqrt[${b}]{${a}}`
        case 'abs': return `\\left|${a}\\right|`
        case 'floor': return `\\left\\lfloor ${a}\\right\\rfloor`
        case 'ceil': return `\\left\\lceil ${a}\\right\\rceil`
        case 'exp': return `e^{${a}}`
        case 'ncr': return `\\binom{${a}}{${b}}`
        case 'log': return `\\log_{${b ?? 10}}\\left(${a}\\right)`
      }
      return `${NAMES[n.fn] ?? `\\operatorname{${n.fn}}`}\\left(${args.join(',\\,')}\\right)`
    }
  }
}
