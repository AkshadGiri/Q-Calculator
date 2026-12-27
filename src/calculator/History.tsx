import { AnimatePresence, motion } from 'motion/react'
import { clearHistory, history, recall, removeEntry, togglePin } from '../lib/session'
import { settings } from '../lib/settings'
import { useStore } from '../lib/store'
import { Icon } from '../shell/icons'
import { shownFor } from './Display'
import { Notation } from './Notation'

export function History() {
  const entries = useStore(history, (s) => s.entries)
  const mode = useStore(settings, (s) => s.mode)
  const sorted = [...entries.filter((e) => e.pinned), ...entries.filter((e) => !e.pinned)]
  return (
    <aside className="history" aria-label="History">
      <header><h2>History</h2>{entries.some((e) => !e.pinned) && <button type="button" className="text-button" onClick={clearHistory}>Clear</button>}</header>
      <ol>
        <AnimatePresence initial={false} mode="popLayout">
          {sorted.map((e) => {
            const s = shownFor(e.res, mode)
            return (
              <motion.li key={e.id} layout="position" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <button type="button" className="recall" aria-label={`Reuse ${e.src}, which equals ${s.text}`} onClick={() => recall(e)}>
                  <Notation tex={e.res.inputTex} plain={e.src} />
                  <b>{s.tex ? <Notation tex={s.tex} plain={s.text} /> : <>{s.text.replaceAll('-', '−')}{s.exp !== undefined && <> × 10<sup>{s.exp}</sup></>}</>}</b>
                </button>
                <button type="button" className="icon-button pin" aria-pressed={!!e.pinned} aria-label={e.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(e.id)}><motion.span className="swap" key={String(!!e.pinned)} initial={{ scale: e.pinned ? 0.3 : 1, rotate: e.pinned ? -40 : 0 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}><Icon name="pin" /></motion.span></button>
                <button type="button" className="icon-button" aria-label="Delete" onClick={() => removeEntry(e.id)}><Icon name="trash" /></button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
      {!entries.length && <p className="empty">Calculations you finish with Enter are kept here. Select one to reuse it.</p>}
    </aside>
  )
}
