import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { hrefFor, useRoute } from '../lib/router'
import { session } from '../lib/session'
import { settings, setTheme, THEMES } from '../lib/settings'
import { useStore } from '../lib/store'
import { dismiss, toasts } from '../lib/toast'
import { inOrder, toolFor } from '../tools'
import { MiniCore } from '../visual/QuantumCore'
import { Icon } from './icons'


function Status() {
  const busy = useStore(session, (s) => s.busy)
  const ms = useStore(session, (s) => s.ms)
  const failed = useStore(session, (s) => s.committed && s.result?.ok === false)
  const text = busy ? 'Computing' : failed ? 'Check input' : ms === null ? 'Ready' : `Solved in ${ms < 1 ? '<1' : Math.round(ms)} ms`
  return <span className="status" data-state={busy ? 'busy' : failed ? 'error' : 'ready'}><i />{text}</span>
}

export function Shell({ children, onSearch, onSettings }: { children: ReactNode; onSearch: () => void; onSettings: () => void }) {
  const route = useRoute()
  const open = useStore(settings, (s) => s.navOpen)
  const theme = useStore(settings, (s) => s.theme)
  const next = THEMES[(THEMES.findIndex((t) => t.id === theme) + 1) % THEMES.length]
  const order = useStore(settings, (s) => s.order)
  const nav = [{ route: 'home' as const, name: 'Home', icon: <Icon name="home" /> }, ...inOrder(order).map((t) => ({ route: t.id, name: t.short, icon: t.glyph }))]
  return (
    <div className="shell" data-nav={open ? 'open' : 'closed'}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <nav className="sidebar" aria-label="Tools">
        <a className="brand" href={hrefFor('home')} aria-label="Quantum Calculator home"><MiniCore /><span>Quantum</span></a>
        <ul>
          {nav.map((n) => (
            <li key={n.route}>
              <a href={hrefFor(n.route)} aria-current={route === n.route ? 'page' : undefined} aria-label={n.name} title={open ? undefined : n.name}>
                {route === n.route && <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
                {n.icon}<span>{n.name}</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className="collapse" aria-expanded={open} aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'} onClick={() => settings.set({ navOpen: !open })}><Icon name="panel" /><span>Collapse</span></button>
      </nav>
      <header className="topbar">
        <div className="crumbs" aria-label="Breadcrumb" role="navigation">
          <a href={hrefFor('home')}>Quantum Calculator</a>
          <AnimatePresence mode="popLayout" initial={false}>
            {route !== 'home' && <motion.span key={route} aria-current="page" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}>{toolFor(route).name}</motion.span>}
          </AnimatePresence>
        </div>
        <Status />
        <button type="button" className="search-button" onClick={onSearch}><Icon name="search" /><span>Search</span><kbd>Ctrl K</kbd></button>
        <button type="button" className="icon-button" data-tip={`${next.name} theme`} aria-label={`Switch to ${next.name} theme`} onClick={(e) => setTheme(next.id, { x: e.clientX, y: e.clientY })}><Icon name="sun" /></button>
        <button type="button" className="icon-button top-settings" data-tip="Settings" aria-label="Settings" onClick={onSettings}><Icon name="settings" /></button>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <nav className="tabbar" aria-label="Main">
        {[{ route: 'home' as const, name: 'Home', icon: 'home' as const }, { route: 'calculator' as const, name: 'Calculator', icon: 'calculator' as const }].map((n) => (
          <a key={n.route} href={hrefFor(n.route)} aria-current={route === n.route ? 'page' : undefined}>
            {route === n.route && <motion.span layoutId="tab-active" className="nav-active" />}<Icon name={n.icon} /><span>{n.name}</span>
          </a>
        ))}
        <button type="button" onClick={onSearch}>{!['home', 'calculator'].includes(route) && <motion.span layoutId="tab-active" className="nav-active" />}<Icon name="grid" /><span>Tools</span></button>
        <button type="button" onClick={onSettings}><Icon name="settings" /><span>Settings</span></button>
      </nav>
      <Toasts />
    </div>
  )
}

function Toasts() {
  const list = useStore(toasts, (s) => s.list)
  return (
    <div className="toasts" role="status">
      <AnimatePresence mode="popLayout">
        {list.map((t) => (
          <motion.div key={t.id} layout className="toast" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: 'spring', stiffness: 440, damping: 34 }}>
            <span>{t.text}</span>
            {t.action && <button type="button" onClick={() => { t.action!.run(); dismiss(t.id) }}>{t.action.label}</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
