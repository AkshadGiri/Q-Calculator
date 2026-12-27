import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CopyButton } from '../calculator/Display'
import { Notation } from '../calculator/Notation'
import { createClient, type Reply } from '../engine/client'
import { evaluate } from '../engine/evaluate'
import { MathError } from '../engine/parser'
import type { LabRequest } from '../lab/worker'
import type { ToolId } from '../lib/router'
import { Segmented } from '../shell/Segmented'
import { toolFor } from '../tools'

/** State that survives a reload. */
export function useSaved<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, set] = useState<T>(() => { try { return JSON.parse(localStorage.getItem(`qc:${key}`) ?? 'null') ?? initial } catch { return initial } })
  useEffect(() => { try { localStorage.setItem(`qc:${key}`, JSON.stringify(v)) } catch { /* storage full or blocked */ } }, [key, v])
  return [v, set]
}
/** Reads a typed number. Arithmetic such as 3*10^5 and separators such as 2,00,000 are fine. */
export function readNumber(text: string, allowInfinite = false): number {
  const r = evaluate(text.replace(/(\d),(?=\d{2,3}(\D|$|,))/g, '$1').replace(/(\d),(?=\d)/g, '$1'), { angle: 'rad' })
  if (!r.ok) throw new MathError(r.message)
  const n = Number(r.high.copy)
  if (Number.isNaN(n)) throw new MathError('Enter a real number')
  if (!allowInfinite && !Number.isFinite(n)) throw new MathError('That number is too large here')
  return n
}
export function attempt<T>(f: () => T): { value: T; error?: undefined } | { value?: undefined; error: string } {
  try { return { value: f() } } catch (e) { if (e instanceof MathError) return { error: e.message }; throw e }
}
/** Numbers for people: up to `digits` significant figures, with separators or powers of ten. */
export function pretty(v: number, digits = 8): string {
  if (!Number.isFinite(v)) return v === Infinity ? '∞' : v === -Infinity ? '−∞' : 'undefined'
  if (v === 0) return '0'
  const a = Math.abs(v)
  if (a >= 1e12 || a < 1e-4) { const [m, e] = v.toExponential(digits - 1).split('e'); return `${m.replace(/\.?0+$/, '')}\u00a0×\u00a010${[...String(Number(e))].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join('')}`.replace('-', '−') }
  return v.toLocaleString('en-US', { maximumSignificantDigits: digits }).replace('-', '−')
}

export function ToolPage<T extends string>({ id, tabs, tab, onTab, children, wide }: { id: ToolId; tabs?: { id: T; name: string }[]; tab?: T; onTab?: (t: T) => void; children: ReactNode; wide?: boolean }) {
  const tool = toolFor(id)
  const strip = useRef<HTMLDivElement>(null)
  // On a phone the chosen section can sit past the edge of the strip.
  useEffect(() => { const s = strip.current, b = s?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (s && b) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2 }, [tab])
  return (
    <div className="tool-page" data-wide={wide}>
      <header className="tool-head">
        <motion.div layoutId={`tool-${id}`} className="tool-glyph">{tool.glyph}</motion.div>
        <div><h1>{tool.name}</h1><p>{tool.blurb}</p></div>
      </header>
      {tabs && <div className="tabs" ref={strip}><Segmented label="Section" value={tab!} options={tabs} onChange={(t) => onTab!(t)} /></div>}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab ?? 'only'} className="tool-body" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.22 }}>{children}</motion.div>
      </AnimatePresence>
    </div>
  )
}
export const Panel = ({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) => (
  <section className={`panel ${className}`}>{title && <h2>{title}</h2>}{children}</section>
)
type FieldProps = { label: ReactNode; value: string; onChange: (v: string) => void; error?: string; hint?: string; suffix?: ReactNode; math?: boolean; placeholder?: string; multiline?: boolean }
export function Field({ label, value, onChange, error, hint, suffix, math, placeholder, multiline }: FieldProps) {
  const id = useId()
  const common = { id, value, placeholder, spellCheck: false, autoComplete: 'off', autoCapitalize: 'off', 'aria-invalid': !!error || undefined, 'aria-describedby': error || hint ? `${id}-note` : undefined }
  return (
    <div className="field" data-math={math}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box">{multiline ? <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} /> : <input {...common} onChange={(e) => onChange(e.target.value)} />}{suffix}</div>
      {(error || hint) && <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{error ?? hint}</p>}
    </div>
  )
}
export function Select({ label, value, options, onChange, bare }: { label: string; value: string; options: { id: string; name: string }[]; onChange: (v: string) => void; bare?: boolean }) {
  const id = useId()
  const control = <select id={id} aria-label={bare ? label : undefined} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
  return bare ? control : <div className="field"><label htmlFor={id}>{label}</label><div className="field-box">{control}</div></div>
}
export function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show?: string }) {
  return <label className="slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /><output>{show ?? value}</output></label>
}
export const Problem = ({ children }: { children: ReactNode }) => <motion.p role="status" className="problem quiet" initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }}>{children}</motion.p>

export function Answer({ label, tex, text, copy = text, approx, big, status }: { label?: ReactNode; tex?: string; text: string; /** What the copy button gives, when that differs from what is shown. */ copy?: string; approx?: string; big?: boolean; status?: 'exact' | 'approximate' }) {
  return (
    <div className="answer-row" data-big={big}>
      {label && <span className="answer-label">{label}</span>}
      <div className="answer-value"><motion.div key={text} initial={{ opacity: 0.2, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>{tex ? <Notation tex={tex} plain={text} /> : <span className="mono">{text}</span>}</motion.div>
        {approx && approx !== text && <small>≈ {approx.replace('-', '−')}</small>}</div>
      {status && <span className="tag" data-status={status}>{status === 'exact' ? 'Exact' : 'Approximate'}</span>}
      <CopyButton text={copy} />
    </div>
  )
}

const sendLab = createClient(() => new Worker(new URL('../lab/worker.ts', import.meta.url), { type: 'module' }), 10_000)
/** Runs a lab request as its inputs settle. The previous answer stays, dimmed, until the next one is ready. */
export function useLab<T>(req: LabRequest | null): { reply: Reply<T> | null; busy: boolean } {
  const key = JSON.stringify(req)
  const [state, set] = useState<{ key: string; reply: Reply<T> | null }>({ key: 'null', reply: null })
  useEffect(() => {
    if (!req) return set({ key, reply: null })
    let live = true
    const t = setTimeout(() => sendLab<T>(req).then((reply) => live && set({ key, reply })), 220)
    return () => { live = false; clearTimeout(t) }
    // The key captures everything in the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { reply: state.reply, busy: state.key !== key }
}
