import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useRoute } from './lib/router'
import { settings } from './lib/settings'
import { useStore } from './lib/store'
import { Home } from './pages/Home'
import { Palette } from './shell/Palette'
import { Settings } from './shell/Settings'
import { Shell } from './shell/Shell'
import { Background } from './visual/Background'

const loadCalculator = () => import('./pages/Calculator')
const Calculator = lazy(loadCalculator)

export function App() {
  const route = useRoute()
  const simple = useStore(settings, (s) => s.simpleMotion)
  const [panel, setPanel] = useState<'palette' | 'settings' | null>(null)
  const close = () => setPanel(null)

  // Fetch the calculator page once the home page has settled, so opening it is instant.
  useEffect(() => { const t = setTimeout(loadCalculator, 800); return () => clearTimeout(t) }, [])
  useEffect(() => { scrollTo(0, 0); document.title = route === 'home' ? 'Quantum Calculator' : 'Calculator | Quantum Calculator' }, [route])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPanel((p) => (p === 'palette' ? null : 'palette')) }
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const mode = ({ Digit1: 'exact', Digit2: 'decimal', Digit3: 'high' } as const)[e.code as 'Digit1']
      if (mode) { e.preventDefault(); settings.set({ mode }) }
      if (e.code === 'KeyA') { e.preventDefault(); settings.set((s) => ({ angle: s.angle === 'rad' ? 'deg' : 'rad' })) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <MotionConfig reducedMotion={simple ? 'always' : 'user'}>
      <Background />
      <Shell onSearch={() => setPanel('palette')} onSettings={() => setPanel('settings')}>
        <AnimatePresence initial={false}>
          <motion.div key={route} className="page" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.34, ease: [0.2, 0.7, 0.1, 1] }}>
            <Suspense fallback={<div className="loading" role="status"><i /><span>Loading the calculator</span></div>}>
              {route === 'home' ? <Home /> : <Calculator />}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </Shell>
      <AnimatePresence>
        {panel === 'palette' && <Palette key="palette" onClose={close} />}
        {panel === 'settings' && <Settings key="settings" onClose={close} />}
      </AnimatePresence>
    </MotionConfig>
  )
}
