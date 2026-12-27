import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { go } from '../lib/router'
import { clearHistory, insert } from '../lib/session'
import { MODES, setTheme, settings, THEMES } from '../lib/settings'
import { useFocusTrap } from '../lib/useFocusTrap'
import { TOOLS } from '../tools'
import { Icon } from './icons'

type Command = { group: string; name: string; hint?: string; words?: string; run?: () => void }
const use = (text: string) => () => { insert(text); go('calculator') }
const FUNCS: [string, string, string][] = [
  ['Sine', 'sin(', 'trigonometry'], ['Cosine', 'cos(', 'trigonometry'], ['Tangent', 'tan(', 'trigonometry'], ['Inverse sine', 'asin(', 'arcsin'], ['Inverse cosine', 'acos(', 'arccos'], ['Inverse tangent', 'atan(', 'arctan'],
  ['Square root', 'sqrt(', 'radical'], ['Cube root', 'cbrt(', 'radical'], ['Any root: root(x, n)', 'root(', 'nth'], ['Natural logarithm', 'ln(', ''], ['Logarithm: log(x, base)', 'log(', 'log10'], ['Exponential', 'exp(', 'e power'],
  ['Hyperbolic sine', 'sinh(', ''], ['Hyperbolic cosine', 'cosh(', ''], ['Hyperbolic tangent', 'tanh(', ''], ['Gamma function', 'gamma(', 'factorial'], ['Combinations: nCr(n, r)', 'ncr(', 'choose binomial'], ['Permutations: nPr(n, r)', 'npr(', ''],
  ['Greatest common divisor', 'gcd(', 'factor'], ['Least common multiple', 'lcm(', ''], ['Absolute value', 'abs(', 'modulus'], ['Golden ratio', 'φ', 'phi constant'], ['Remainder', ' mod ', 'modulo'], ['Error function', 'erf(', 'gaussian normal'], ['Sine integral', 'si(', ''],
]
const COMMANDS: Command[] = [
  { group: 'Go to', name: 'Home', run: () => go('home') },
  ...TOOLS.map((t) => ({ group: 'Go to', name: t.name, words: t.blurb, run: () => go(t.id) })),
  ...MODES.map((m) => ({ group: 'Answers', name: `Show answers as ${m.name.toLowerCase()}`, words: 'mode precision', run: () => settings.set({ mode: m.id }) })),
  { group: 'Answers', name: 'Use radians', words: 'angle', run: () => settings.set({ angle: 'rad' }) },
  { group: 'Answers', name: 'Use degrees', words: 'angle', run: () => settings.set({ angle: 'deg' }) },
  { group: 'Answers', name: 'Clear history', run: clearHistory },
  ...THEMES.map((t) => ({ group: 'Theme', name: `${t.name} theme`, words: 'color appearance dark light', run: () => setTheme(t.id) })),
  ...FUNCS.map(([name, text, words]) => ({ group: 'Insert', name, hint: text.replace('(', '( )').trim(), words, run: use(text) })),
]

export function Palette({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  useFocusTrap(box, onClose)
  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return COMMANDS.filter((c) => { const t = `${c.name} ${c.hint ?? ''} ${c.words ?? ''}`.toLowerCase(); return words.every((w) => t.includes(w)) })
  }, [query])
  useEffect(() => { document.getElementById(`cmd-${active}`)?.scrollIntoView({ block: 'nearest' }) }, [active])
  const pick = (c?: Command) => { if (c?.run) { onClose(); c.run() } }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const move = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (move && found.length) { e.preventDefault(); setActive((a) => (a + move + found.length) % found.length) }
    if (e.key === 'Enter') { e.preventDefault(); pick(found[active]) }
  }
  return (
    <motion.div className="scrim palette-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div ref={box} className="palette" role="dialog" aria-modal="true" aria-label="Command palette"
        initial={{ y: -14, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: -8, scale: 0.99 }} transition={{ type: 'spring', stiffness: 480, damping: 34 }}>
        <label className="palette-search">
          <Icon name="search" />
          <input data-autofocus value={query} placeholder="Search tools, functions and settings" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="cmds" aria-activedescendant={found.length ? `cmd-${active}` : undefined}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }} onKeyDown={onKeyDown} />
          <kbd>Esc</kbd>
        </label>
        <div id="cmds" role="listbox" aria-label="Commands" className="palette-list">
          {found.map((c, i) => (
            <div key={c.name}>
              {c.group !== found[i - 1]?.group && <p className="palette-group" role="presentation">{c.group}</p>}
              <div id={`cmd-${i}`} role="option" aria-selected={i === active} aria-disabled={!c.run} className="palette-item" onPointerMove={() => i !== active && setActive(i)} onClick={() => pick(c)}>
                {i === active && <motion.span layoutId="palette-active" className="palette-active" transition={{ type: 'spring', stiffness: 700, damping: 46 }} />}
                <span>{c.name}</span>{c.hint && <small>{c.hint}</small>}
              </div>
            </div>
          ))}
          {!found.length && <p className="empty">Nothing matches “{query}”. Try “root” or “theme”.</p>}
        </div>
      </motion.div>
    </motion.div>
  )
}
