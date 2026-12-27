import { MathError } from '../engine/parser'

export const BASES = [{ id: 10, name: 'Decimal' }, { id: 16, name: 'Hex' }, { id: 2, name: 'Binary' }, { id: 8, name: 'Octal' }] as const
/** Reads a whole number in the given base. Prefixes 0x, 0b and 0o, spaces and underscores are accepted. */
export function readInt(text: string, base: number): bigint {
  const t = text.trim().toLowerCase().replace(/[\s_]/g, ''), negative = t.startsWith('-')
  let body = t.replace(/^[+-]/, '')
  const prefix = { 16: '0x', 2: '0b', 8: '0o' }[base]
  if (prefix && body.startsWith(prefix)) body = body.slice(2)
  if (!body) throw new MathError('Enter a whole number')
  let v = 0n
  for (const c of body) {
    const d = /[0-9a-z]/.test(c) ? parseInt(c, 36) : 99
    if (d >= base) throw new MathError(`“${c}” isn’t a base ${base} digit`)
    v = v * BigInt(base) + BigInt(d)
  }
  return negative ? -v : v
}
export const wrapBits = (v: bigint, bits: number, signed: boolean) => (signed ? BigInt.asIntN(bits, v) : BigInt.asUintN(bits, v))
/** Non-decimal bases show the stored bits, so negative numbers appear in two's complement. */
export const showInt = (v: bigint, base: number, bits: number) => (base === 10 ? String(v) : BigInt.asUintN(bits, v).toString(base).toUpperCase())
export const grouped = (s: string, n: number) => s.replace(new RegExp(`(?<=\\w)(?=(\\w{${n}})+$)`, 'g'), ' ')

export function bitwise(op: string, a: bigint, b: bigint, bits: number, signed: boolean): bigint {
  const n = BigInt.asUintN(bits, b), ua = BigInt.asUintN(bits, a), w = BigInt(bits)
  const s = n % w
  switch (op) {
    case 'AND': return wrapBits(a & b, bits, signed)
    case 'OR': return wrapBits(a | b, bits, signed)
    case 'XOR': return wrapBits(a ^ b, bits, signed)
    case 'NOT A': return wrapBits(~a, bits, signed)
    case 'A << B': return wrapBits(n >= w ? 0n : a << n, bits, signed)
    case 'A >> B': return wrapBits((signed ? wrapBits(a, bits, true) : ua) >> n, bits, signed)
    case 'Rotate left': return wrapBits((ua << s) | (ua >> (w - s)), bits, signed)
  }
  throw new MathError('Unknown operation')
}
export function floatBits(x: number, bits: 32 | 64) {
  const view = new DataView(new ArrayBuffer(8))
  if (bits === 32) view.setFloat32(0, x); else view.setFloat64(0, x)
  const raw = bits === 32 ? BigInt(view.getUint32(0)) : view.getBigUint64(0)
  const text = raw.toString(2).padStart(bits, '0'), e = bits === 32 ? 8 : 11
  const stored = bits === 32 ? view.getFloat32(0) : x
  return { sign: text[0], exponent: text.slice(1, 1 + e), fraction: text.slice(1 + e), hex: raw.toString(16).toUpperCase().padStart(bits / 4, '0'), stored, exact: exactDecimal(stored), power: parseInt(text.slice(1, 1 + e), 2) - (2 ** (e - 1) - 1) }
}
/** The full decimal expansion of the double, with nothing rounded away. */
function exactDecimal(x: number): string {
  if (!Number.isFinite(x)) return String(x)
  if (x === 0) return Object.is(x, -0) ? '-0' : '0'
  let k = 0, m = Math.abs(x)
  while (!Number.isInteger(m)) { m *= 2; k++ }
  const digits = (BigInt(m) * 5n ** BigInt(k)).toString().padStart(k + 1, '0')
  return `${x < 0 ? '-' : ''}${k ? `${digits.slice(0, -k)}.${digits.slice(-k)}` : digits}`
}
export const toBase64 = (s: string) => { let b = ''; new TextEncoder().encode(s).forEach((c) => (b += String.fromCharCode(c))); return btoa(b) }
export const fromBase64 = (s: string) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.trim().replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))) } catch { throw new MathError('That isn’t valid Base64 text') } }
/** Reads seconds, milliseconds, microseconds or nanoseconds since 1970, judged by size, or any date text. */
export function readTime(s: string): Date {
  const t = s.trim()
  let d: Date
  if (/^-?\d+(\.\d+)?$/.test(t)) { const n = Number(t), a = Math.abs(n); d = new Date(a < 1e11 ? n * 1000 : a < 1e14 ? n : a < 1e17 ? n / 1000 : n / 1e6) } else d = new Date(t)
  if (Number.isNaN(d.getTime())) throw new MathError('Enter a timestamp such as 1700000000, or a date such as 2026-12-27 18:30')
  return d
}
