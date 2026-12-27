import { AnimatePresence, motion } from 'motion/react'
import { Display } from '../calculator/Display'
import { History } from '../calculator/History'
import { Keypad } from '../calculator/Keypad'
import { settings } from '../lib/settings'
import { useStore } from '../lib/store'
import { TOOLS } from '../tools'

export default function Calculator() {
  const showHistory = useStore(settings, (s) => s.showHistory)
  const tool = TOOLS[0]
  return (
    <div className="calculator-page" data-history={showHistory}>
      <header className="tool-head">
        <motion.div layoutId="tool-calculator" className="tool-glyph">{tool.glyph}</motion.div>
        <div><h1>{tool.name}</h1><p>{tool.blurb}</p></div>
      </header>
      <div className="instrument"><Display /><Keypad /></div>
      <AnimatePresence initial={false}>
        {showHistory && <motion.div className="history-slot" key="history" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}><History /></motion.div>}
      </AnimatePresence>
    </div>
  )
}
