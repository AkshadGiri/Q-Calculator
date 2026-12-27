import { motion } from 'motion/react'
import { useRef } from 'react'
import { MODES, setTheme, settings, THEMES } from '../lib/settings'
import { useStore } from '../lib/store'
import { useFocusTrap } from '../lib/useFocusTrap'
import { Icon } from './icons'
import { Segmented } from './Segmented'

const SHORTCUTS = [['Ctrl K', 'Search everything'], ['Enter', 'Calculate'], ['Esc', 'Clear the input'], ['↑', 'Bring back the last calculation'], ['Alt 1 2 3', 'Exact, decimal, 50 digits'], ['Alt A', 'Radians or degrees']]
type Flag = 'showFunctions' | 'showHistory' | 'showNotation' | 'simpleMotion'

function Switch({ id, name, note }: { id: Flag; name: string; note: string }) {
  const on = useStore(settings, (s) => s[id])
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => settings.set({ [id]: !on })}>
      <span><b>{name}</b><small>{note}</small></span>
      <i><motion.i layout transition={{ type: 'spring', stiffness: 600, damping: 34 }} /></i>
    </button>
  )
}

export function Settings({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useFocusTrap(box, onClose)
  const { theme, mode, angle } = useStore(settings, (s) => s)
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.aside ref={box} className="sheet" role="dialog" aria-modal="true" aria-label="Settings" initial={{ x: 60 }} animate={{ x: 0 }} exit={{ x: 60 }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}>
        <header><h2>Settings</h2><button type="button" className="icon-button" aria-label="Close settings" onClick={onClose}><Icon name="close" /></button></header>
        <section>
          <h3>Theme</h3>
          <div className="swatches">
            {THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} data-swatch={t.id} onClick={(e) => setTheme(t.id, { x: e.clientX, y: e.clientY })}><i />{t.name}</button>
            ))}
          </div>
        </section>
        <section>
          <h3>Answers</h3>
          <Segmented label="Answer style" value={mode} options={MODES} onChange={(m) => settings.set({ mode: m })} />
          <Segmented label="Angle unit" value={angle} options={[{ id: 'rad', name: 'Radians' }, { id: 'deg', name: 'Degrees' }]} onChange={(a) => settings.set({ angle: a })} />
        </section>
        <section>
          <h3>Workspace</h3>
          <Switch id="showFunctions" name="Function keys" note="Trigonometry, logs, roots and more" />
          <Switch id="showHistory" name="History" note="Past calculations beside the keypad" />
          <Switch id="showNotation" name="Notation" note="Shows how your input was understood" />
          <Switch id="simpleMotion" name="Simple motion" note="Turns off movement and the live background" />
        </section>
        <section>
          <h3>Shortcuts</h3>
          <dl>{SHORTCUTS.map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl>
        </section>
      </motion.aside>
    </motion.div>
  )
}
