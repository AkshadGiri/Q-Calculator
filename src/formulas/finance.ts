import { MathError } from '../engine/parser'

export type LoanRow = { month: number; interest: number; principal: number; balance: number }
export function payment(amount: number, yearlyRate: number, months: number): number {
  const r = yearlyRate / 1200
  return r === 0 ? amount / months : (amount * r) / -Math.expm1(-months * Math.log1p(r))
}
export function loan(amount: number, yearlyRate: number, years: number, extra = 0) {
  const months = Math.round(years * 12)
  if (!(amount > 0) || !(months >= 1) || months > 1200 || !(yearlyRate >= 0) || !(extra >= 0)) throw new MathError('Use an amount above 0, a rate of 0 or more, and a term up to 100 years')
  const monthly = payment(amount, yearlyRate, months)
  const rows: LoanRow[] = []
  let balance = amount, interestPaid = 0
  while (balance > 1e-9 * amount && rows.length < months + 1) {
    const interest = (balance * yearlyRate) / 1200
    const principal = Math.min(balance, monthly + extra - interest)
    balance -= principal; interestPaid += interest
    if (balance < 1e-9 * amount) balance = 0
    rows.push({ month: rows.length + 1, interest, principal, balance })
  }
  return { monthly, rows, interestPaid, total: amount + interestPaid }
}
/** Balance at the end of each year. Deposits are made at the end of every month. */
export function growth(start: number, monthly: number, yearlyRate: number, years: number, perYear: number) {
  if (!(years >= 1) || years > 100 || !(yearlyRate > -100) || !(start >= 0) || !(monthly >= 0)) throw new MathError('Use amounts of 0 or more and a term from 1 to 100 years')
  const r = (1 + yearlyRate / 100 / perYear) ** (perYear / 12) - 1
  const out = [{ year: 0, balance: start, paid: start }]
  let b = start
  for (let y = 1; y <= Math.round(years); y++) { for (let m = 0; m < 12; m++) b = b * (1 + r) + monthly; out.push({ year: y, balance: b, paid: start + monthly * 12 * y }) }
  return out
}
export const npv = (rate: number, flows: number[]) => flows.reduce((s, f, i) => s + f / (1 + rate) ** i, 0)
/** Every rate from -99% to 1000% at which the present value is zero. */
export function irr(flows: number[]): number[] {
  if (!flows.some((f) => f > 0) || !flows.some((f) => f < 0)) throw new MathError('A rate of return needs at least one payment out and one payment in')
  const out: number[] = []
  let prev = -0.99, pv = npv(prev, flows)
  for (let i = 1; i <= 4000; i++) {
    const rate = -0.99 + 10.99 * (i / 4000) ** 2, v = npv(rate, flows)
    if (v === 0) out.push(rate)
    else if (pv !== 0 && Math.sign(v) !== Math.sign(pv)) {
      let [a, b] = [prev, rate]
      for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (Math.sign(npv(m, flows)) === Math.sign(pv)) a = m; else b = m }
      out.push((a + b) / 2)
    }
    prev = rate; pv = v
  }
  return out
}
export const effective = (nominal: number, perYear: number) => (perYear === Infinity ? Math.expm1(nominal / 100) : (1 + nominal / 100 / perYear) ** perYear - 1) * 100
