/** State-vector simulation of small circuits. Qubit 0 is the leftmost bit of every basis label. */
export type GateName = 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T' | 'RX' | 'RY' | 'RZ' | 'P' | 'SWAP'
export type Op = { gate: GateName; target: number; controls: number[]; /** Second wire of a SWAP. */ other?: number; angle?: number }
export type State = { n: number; re: Float64Array; im: Float64Array }
type M = [number, number, number, number, number, number, number, number]

const R = Math.SQRT1_2
export function matrix(gate: GateName, t = 0): M {
  const [c, s] = [Math.cos(t / 2), Math.sin(t / 2)]
  switch (gate) { // [re, im] of a00, a01, a10, a11
    case 'H': return [R, 0, R, 0, R, 0, -R, 0]
    case 'X': case 'SWAP': return [0, 0, 1, 0, 1, 0, 0, 0]
    case 'Y': return [0, 0, 0, -1, 0, 1, 0, 0]
    case 'Z': return [1, 0, 0, 0, 0, 0, -1, 0]
    case 'S': return [1, 0, 0, 0, 0, 0, 0, 1]
    case 'T': return [1, 0, 0, 0, 0, 0, R, R]
    case 'P': return [1, 0, 0, 0, 0, 0, Math.cos(t), Math.sin(t)]
    case 'RX': return [c, 0, 0, -s, 0, -s, c, 0]
    case 'RY': return [c, 0, -s, 0, s, 0, c, 0]
    case 'RZ': return [c, -s, 0, 0, 0, 0, c, s]
  }
}
export function zero(n: number): State {
  const re = new Float64Array(2 ** n)
  re[0] = 1
  return { n, re, im: new Float64Array(2 ** n) }
}
export function apply({ n, re, im }: State, op: Op) {
  if (op.gate === 'SWAP') {
    const [a, b] = [op.target, op.other!]
    const cx = (control: number, target: number, extra: number[]) => apply({ n, re, im }, { gate: 'X', target, controls: [control, ...extra] })
    cx(a, b, []); cx(b, a, op.controls); cx(a, b, [])
    return
  }
  const [ar, ai, br, bi, cr, ci, dr, di] = matrix(op.gate, op.angle)
  const bit = 1 << (n - 1 - op.target)
  const mask = op.controls.reduce((m, c) => m | (1 << (n - 1 - c)), 0)
  for (let i = 0; i < re.length; i++) {
    if (i & bit || (i & mask) !== mask) continue
    const j = i | bit
    const [r0, i0, r1, i1] = [re[i], im[i], re[j], im[j]]
    re[i] = ar * r0 - ai * i0 + br * r1 - bi * i1; im[i] = ar * i0 + ai * r0 + br * i1 + bi * r1
    re[j] = cr * r0 - ci * i0 + dr * r1 - di * i1; im[j] = cr * i0 + ci * r0 + dr * i1 + di * r1
  }
}
export function run(n: number, ops: Op[]): State { const s = zero(n); ops.forEach((o) => apply(s, o)); return s }
export const probabilities = (s: State) => Array.from(s.re, (r, i) => r * r + s.im[i] ** 2)
export const label = (i: number, n: number) => i.toString(2).padStart(n, '0')

/** Bloch vector of one qubit with the others traced out. Its length is 1 only when the qubit isn't entangled. */
export function bloch(s: State, q: number): [number, number, number] {
  const bit = 1 << (s.n - 1 - q)
  let [x, y, z] = [0, 0, 0]
  for (let i = 0; i < s.re.length; i++) {
    if (i & bit) continue
    const j = i | bit
    x += 2 * (s.re[i] * s.re[j] + s.im[i] * s.im[j])
    y += 2 * (s.re[i] * s.im[j] - s.im[i] * s.re[j])
    z += s.re[i] ** 2 + s.im[i] ** 2 - s.re[j] ** 2 - s.im[j] ** 2
  }
  return [x, y, z]
}
export function measure(probs: number[], shots: number, random = Math.random): number[] {
  const counts = probs.map(() => 0)
  const total = probs.reduce((a, b) => a + b, 0)
  for (let k = 0; k < shots; k++) {
    let u = random() * total, i = 0
    while (i < probs.length - 1 && (u -= probs[i]) >= 0) i++
    // Rounding can land past the last possible outcome; step back to one that can happen.
    while (probs[i] === 0 && i > 0) i--
    counts[i]++
  }
  return counts
}

const g = (gate: GateName, target: number, controls: number[] = [], angle?: number): Op => ({ gate, target, controls, angle })
const swap = (target: number, other: number): Op => ({ gate: 'SWAP', target, other, controls: [] })
export const PRESETS: { name: string; note: string; n: number; ops: Op[] }[] = [
  { name: 'Bell pair', n: 2, note: 'Two entangled qubits. They always agree: 00 or 11, never 01 or 10.', ops: [g('H', 0), g('X', 1, [0])] },
  { name: 'GHZ state', n: 3, note: 'Three qubits that all agree when measured.', ops: [g('H', 0), g('X', 1, [0]), g('X', 2, [1])] },
  { name: 'Superposition', n: 3, note: 'Every outcome is equally likely.', ops: [g('H', 0), g('H', 1), g('H', 2)] },
  { name: 'Grover search', n: 3, note: 'Finds the marked state 101 with 94.5% probability after two rounds.', ops: [g('H', 0), g('H', 1), g('H', 2), ...[0, 1].flatMap(() => [g('X', 1), g('Z', 2, [0, 1]), g('X', 1), g('H', 0), g('H', 1), g('H', 2), g('X', 0), g('X', 1), g('X', 2), g('Z', 2, [0, 1]), g('X', 0), g('X', 1), g('X', 2), g('H', 0), g('H', 1), g('H', 2)])] },
  { name: 'Fourier transform', n: 3, note: 'The quantum Fourier transform of 001. All outcomes are equally likely; the answer is in the phases.', ops: [g('X', 2), g('H', 0), g('P', 0, [1], Math.PI / 2), g('P', 0, [2], Math.PI / 4), g('H', 1), g('P', 1, [2], Math.PI / 2), g('H', 2), swap(0, 2)] },
  { name: 'Interference', n: 1, note: 'Two Hadamards cancel out, so the qubit returns to 0 with certainty.', ops: [g('H', 0), g('H', 0)] },
]
export function toQasm(n: number, ops: Op[]): string {
  const name = { H: 'h', X: 'x', Y: 'y', Z: 'z', S: 's', T: 't', RX: 'rx', RY: 'ry', RZ: 'rz', P: 'p', SWAP: 'swap' }
  const lines = ops.map((o) => {
    const wires = [...o.controls, o.target, ...(o.other !== undefined ? [o.other] : [])].map((q) => `q[${q}]`).join(', ')
    const mod = o.controls.length ? `ctrl${o.controls.length > 1 ? `(${o.controls.length})` : ''} @ ` : ''
    return `${mod}${name[o.gate]}${o.angle !== undefined && /^(R.|P)$/.test(o.gate) ? `(${o.angle})` : ''} ${wires};`
  })
  return ['OPENQASM 3.0;', 'include "stdgates.inc";', `qubit[${n}] q;`, `bit[${n}] c;`, ...lines, 'c = measure q;'].join('\n')
}
