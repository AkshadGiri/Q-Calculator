import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { backspace, commit, edit, insert } from '../lib/session'
import { settings } from '../lib/settings'
import { useStore } from '../lib/store'

type Key = { label: ReactNode; say: string; text?: string; run?: () => void; kind?: 'op' | 'equals' | 'soft'; keys?: string[] }
const sup = (a: string, b: string) => <>{a}<sup>{b}</sup></>
const FN: [Key, Key][] = [
  [{ label: 'sin', say: 'sine', text: 'sin(' }, { label: sup('sin', '−1'), say: 'inverse sine', text: 'asin(' }],
  [{ label: 'cos', say: 'cosine', text: 'cos(' }, { label: sup('cos', '−1'), say: 'inverse cosine', text: 'acos(' }],
  [{ label: 'tan', say: 'tangent', text: 'tan(' }, { label: sup('tan', '−1'), say: 'inverse tangent', text: 'atan(' }],
  [{ label: 'π', say: 'pi', text: 'π' }, { label: 'φ', say: 'golden ratio', text: 'φ' }],
  [{ label: sup('x', '2'), say: 'squared', text: '^2' }, { label: sup('x', '3'), say: 'cubed', text: '^3' }],
  [{ label: sup('x', 'y'), say: 'to the power', text: '^', keys: ['^'] }, { label: <><sup>n</sup>√x</>, say: 'any root, x then n', text: 'root(' }],
  [{ label: '√', say: 'square root', text: '√(' }, { label: '∛', say: 'cube root', text: '∛(' }],
  [{ label: 'ln', say: 'natural logarithm', text: 'ln(' }, { label: sup('e', 'x'), say: 'e to the power', text: 'e^' }],
  [{ label: 'log', say: 'logarithm base 10', text: 'log(' }, { label: sup('10', 'x'), say: '10 to the power', text: '10^' }],
  [{ label: '|x|', say: 'absolute value', text: 'abs(' }, { label: 'Γ', say: 'gamma function', text: 'gamma(' }],
  [{ label: 'n!', say: 'factorial', text: '!', keys: ['!'] }, { label: 'nCr', say: 'combinations, n then r', text: 'ncr(' }],
  [{ label: '%', say: 'percent', text: '%', keys: ['%'] }, { label: 'mod', say: 'remainder', text: ' mod ' }],
  [{ label: 'e', say: "Euler's number", text: 'e', keys: ['e'] }, { label: 'i', say: 'imaginary unit', text: 'i', keys: ['i'] }],
]
const PLAIN: Key[] = [
  { label: '(', say: 'open bracket', text: '(', keys: ['('] }, { label: ')', say: 'close bracket', text: ')', keys: [')'] }, { label: ',', say: 'comma', text: ',', keys: [','] },
  { label: 'EE', say: 'times ten to the power', text: 'E' }, { label: '1/x', say: 'reciprocal', text: '^-1' }, { label: 'Ans', say: 'previous answer', text: 'ans' },
]
const n = (d: string): Key => ({ label: d, say: d, text: d, keys: [d] })
const op = (label: string, say: string, text: string, ...keys: string[]): Key => ({ label, say, text, kind: 'op', keys })
const MAIN: Key[] = [
  n('7'), n('8'), n('9'), op('÷', 'divide', '÷', '/'), { label: '⌫', say: 'delete', run: backspace, kind: 'soft', keys: ['Backspace'] },
  n('4'), n('5'), n('6'), op('×', 'multiply', '×', '*'), { label: 'AC', say: 'clear', run: () => edit(''), kind: 'soft', keys: ['Escape'] },
  n('1'), n('2'), n('3'), op('−', 'minus', '-', '-'), { label: '=', say: 'equals', run: () => void commit(), kind: 'equals', keys: ['Enter', '='] },
  n('0'), { ...n('.'), say: 'point' }, { label: '±', say: 'negative', text: '-' }, op('+', 'plus', '+', '+'),
]

function Button({ k, down }: { k: Key; down: string | null }) {
  const press = () => (k.run ? k.run() : insert(k.text!))
  return (
    <motion.button type="button" className="key" data-kind={k.kind} data-down={(down !== null && k.keys?.includes(down)) || undefined} aria-label={k.say} onPointerDown={(e) => e.pointerType === 'mouse' && e.preventDefault()} onClick={press} whileTap={{ scale: 0.94, y: 1 }} transition={{ type: 'spring', stiffness: 900, damping: 30 }}>
      <span key={k.say}>{k.label}</span>
    </motion.button>
  )
}

export function Keypad() {
  const [second, setSecond] = useState(false)
  const [down, setDown] = useState<string | null>(null)
  const functions = useStore(settings, (s) => s.showFunctions)
  const pad = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const on = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && setDown(e.key)
    const off = () => setDown(null)
    addEventListener('keydown', on); addEventListener('keyup', off); addEventListener('blur', off)
    return () => { removeEventListener('keydown', on); removeEventListener('keyup', off); removeEventListener('blur', off) }
  }, [])
  // One light follows the pointer beneath the translucent keys, so moving it never re-renders anything.
  const light = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect()
    pad.current!.style.setProperty('--mx', `${e.clientX - r.left}px`)
    pad.current!.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  return (
    <div className="keypad" ref={pad} onPointerMove={light} data-functions={functions}>
      <span className="keypad-light" aria-hidden="true" />
      {functions && (
        <div className="keys fn" role="group" aria-label="Functions">
          <motion.button type="button" className="key" data-kind="soft" aria-pressed={second} aria-label="2nd: second functions" onClick={() => setSecond(!second)} whileTap={{ scale: 0.94 }}>2nd</motion.button>
          {FN.map((pair) => <Button key={pair[0].say} k={pair[second ? 1 : 0]} down={down} />)}
          {PLAIN.map((k) => <Button key={k.say} k={k} down={down} />)}
        </div>
      )}
      <div className="keys main" role="group" aria-label="Numbers">{MAIN.map((k) => <Button key={k.say} k={k} down={down} />)}</div>
    </div>
  )
}
