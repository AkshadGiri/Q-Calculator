import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { EvalOk, Shown } from '../engine/evaluate'
import { commit, edit, history, insert, recall, session } from '../lib/session'
import { MODES, settings, type Mode } from '../lib/settings'
import { useStore } from '../lib/store'
import { toast } from '../lib/toast'
import { Icon } from '../shell/icons'
import { Segmented } from '../shell/Segmented'
import { Notation } from './Notation'

const touch = matchMedia('(pointer: coarse)').matches
export const shownFor = (r: EvalOk, mode: Mode): Shown => (mode === 'exact' ? (r.exact ?? r.decimal) : mode === 'high' ? r.high : r.decimal)
const minus = (s: string) => s.replaceAll('-', '−')
/** Thin gaps every three digits in the whole-number part. */
const group = (s: string) => s.replace(/^(-?)(\d{5,})(?=\.|$)/, (_, sign, d: string) => sign + d.replace(/\B(?=(\d{3})+$)/g, '\u2009'))

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1400); return () => clearTimeout(t) }, [done])
  const copy = () => navigator.clipboard.writeText(text).then(() => setDone(true), () => toast('Your browser blocked copying'))
  return (
    <button type="button" className="icon-button" data-tip={done ? 'Copied' : 'Copy answer'} aria-label={done ? 'Copied' : 'Copy answer'} onClick={copy}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={String(done)} className="swap" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 28 }}><Icon name={done ? 'check' : 'copy'} /></motion.span>
      </AnimatePresence>
    </button>
  )
}

/** The answer is in the page at once; each character only fades and settles into place. */
function Value({ shown, settled }: { shown: Shown; settled: boolean }) {
  const spoken = shown.exp === undefined ? shown.text : `${shown.text} times 10 to the power ${shown.exp}`
  const text = minus(group(shown.text))
  const long = text.length > 34 ? 'xs' : text.length > 22 ? 's' : text.length > 14 ? 'm' : 'l'
  if (shown.tex && !/^-?\d+$/.test(shown.text))
    return <motion.div key={shown.tex} className="value typeset" data-size={shown.text.length > 60 ? 'xs' : shown.text.length > 24 ? 's' : 'l'} initial={{ opacity: 0.2, y: settled ? 10 : 0 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}><Notation tex={shown.tex} plain={shown.text} /></motion.div>
  return (
    <div className="value" data-size={long} key={settled ? 'settled' : 'preview'}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true">
        {[...text].map((c, i) => <motion.span key={`${i}${c}`} initial={{ opacity: 0.15, y: settled ? '0.28em' : 0 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, delay: settled ? Math.min(i * 0.012, 0.2) : 0, ease: [0.2, 0.7, 0.1, 1] }}>{c}</motion.span>)}
        {shown.exp !== undefined && <span className="power"> × 10<sup>{minus(String(shown.exp))}</sup></span>}
      </span>
    </div>
  )
}

function Precision({ shown, digits }: { shown: Shown; digits: number }) {
  const exact = shown.status === 'exact'
  const lit = exact ? 50 : digits
  return (
    <div className="precision" data-exact={exact}>
      <span className="ticks" aria-hidden="true" style={{ '--lit': lit / 50 } as React.CSSProperties}><i /></span>
      <span>{exact ? 'Exact' : `Approximate, ${digits} digits verified`}</span>
    </div>
  )
}

export function Display({ compact = false }: { compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const { src, result, committed, caret, caretRev } = useStore(session, (s) => s)
  const { mode, angle, showNotation } = useStore(settings, (s) => s)
  const ok = result?.ok ? result : null
  const shown = ok && shownFor(ok, mode)

  useLayoutEffect(() => {
    if (!caretRev) return
    const el = input.current!
    if (el !== document.activeElement && !touch) el.focus({ preventScroll: true })
    el.setSelectionRange(caret, caret)
    if (caret === src.length) el.scrollLeft = el.scrollWidth
    // Runs only when code moves the caret, never while someone is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caretRev])

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); void commit() }
    else if (e.key === 'Escape') { e.preventDefault(); edit('') }
    else if (e.key === 'ArrowUp' && history.get().entries[0]) { e.preventDefault(); recall(history.get().entries[0]) }
    else if (e.key.length === 1 && session.get().committed) { e.preventDefault(); insert(e.key) }
  }
  return (
    <section className="display" data-committed={committed && !!ok} aria-label="Calculation">
      <div className="display-bar">
        <Segmented label="Answer style" value={mode} options={MODES} onChange={(m) => settings.set({ mode: m })} />
        <Segmented label="Angle unit" value={angle} options={[{ id: 'rad', name: 'Rad', title: 'Radians' }, { id: 'deg', name: 'Deg', title: 'Degrees' }]} onChange={(a) => settings.set({ angle: a })} />
      </div>
      <div className="entry">
        <input ref={input} value={src} aria-label="Expression" placeholder="Try sin(π/3) or 2^100" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={2000} inputMode={touch && !compact ? 'none' : 'text'}
          autoFocus={!touch} data-long={src.length > 26}
          onChange={(e) => edit(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onSelect={(e) => session.set({ caret: e.currentTarget.selectionStart ?? src.length })} onKeyDown={onKeyDown} />
        {compact && <button type="button" className="equals-inline" aria-label="Calculate" onClick={() => void commit()}>=</button>}
      </div>
      <div className="understood">
        <AnimatePresence mode="popLayout" initial={false}>
          {showNotation && ok && src && <motion.div key={committed ? 'done' : 'typing'} initial={{ opacity: 0, y: committed ? 18 : 0 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 360, damping: 32 }}><Notation tex={ok.inputTex} plain={src} /></motion.div>}
        </AnimatePresence>
      </div>
      <div className="answer" aria-live={committed ? 'polite' : 'off'}>
        {shown && <Value shown={shown} settled={committed} />}
        {result && !result.ok && <motion.p key={result.message} className={committed ? 'problem' : 'problem quiet'} initial={{ opacity: 0, x: committed ? -6 : 0 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>{result.message}</motion.p>}
        {!result && <div className="value idle" data-size="l" aria-hidden="true">0</div>}
      </div>
      <footer>
        {ok && shown ? <><Precision shown={shown} digits={ok.digits} />{mode === 'exact' && !ok.exact && <span className="note">No exact form found, so this is a decimal</span>}<CopyButton text={shown.copy} /></> : <span className="note">Answers appear as you type. Press Enter to keep one.</span>}
      </footer>
    </section>
  )
}
